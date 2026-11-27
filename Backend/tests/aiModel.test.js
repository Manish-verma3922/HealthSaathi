import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { findAnswer, predictDiseases, symptomTokens } from "../ai-assistant/services/model.js";
import { buildModel, readTrainingFolder } from "../ai-assistant/services/training.js";
import { basicReply } from "../ai-assistant/services/basicEngine.js";

const DATASET = [
  { name: "Jaundice", symptoms: [{ name: "yellowish skin", share: 1 }, { name: "dark urine", share: 1 }, { name: "itching", share: 0.9 }], precautions: ["Drink plenty of water"] },
  { name: "Malaria", symptoms: [{ name: "high fever", share: 1 }, { name: "chills", share: 1 }, { name: "sweating", share: 0.9 }, { name: "vomiting", share: 0.6 }], precautions: ["Use mosquito net"] },
  { name: "Fungal infection", symptoms: [{ name: "itching", share: 1 }, { name: "skin rash", share: 1 }], precautions: ["Keep the area dry"] },
];

const writeTrainingFolder = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hs-training-"));
  fs.mkdirSync(path.join(dir, "diseases"));
  fs.mkdirSync(path.join(dir, "qa"));
  fs.writeFileSync(path.join(dir, "diseases", "mine.csv"), [
    "Disease,Symptoms,Precautions,Specialist,Triage",
    'Dandruff,"rusi, sir mein khujli","Anti-dandruff shampoo hafte mein 2 baar",Dermatologist,self_care',
    'Dandruff,"rusi, safed papdi",,,',
    "Broken row,,,,",
    'Typo,"a, b",,,urgent',
  ].join("\n"));
  fs.writeFileSync(path.join(dir, "qa", "faq.csv"), [
    "question,answer,answer_en",
    'hello|namaste,"Namaste! Takleef bataiye.","Hello! Tell me what is wrong."',
    'bukhar mein kya khayein,"Khichdi, daliya, soup aur khoob paani.",',
  ].join("\n"));
  fs.writeFileSync(path.join(dir, "synonyms.csv"), "word,means\nrusi,dandruff flakes\npeela peshab,dark urine\n");
  fs.mkdirSync(path.join(dir, "disease_medicines"));
  fs.writeFileSync(path.join(dir, "disease_medicines", "meds.csv"), [
    "disease,medicine,dose,how_to_take,duration,prescription,caution",
    "Dandruff,Ketoconazole 2% shampoo,Hafte mein 2 baar,Geele baalon par,2-4 hafte,no,",
    "Dandruff,Diclofenac 1% gel,Din mein 3 baar,,,no,",
    "Dandruff,Strong cream,2 baar roz,Raat ko,7 din,yes,",
    "Unknown thing,Paracetamol 500 mg,,,,no,",
  ].join("\n"));
  return dir;
};

test("symptom words are understood in Hinglish and English", () => {
  const tokens = symptomTokens("mujhe sir dard aur bukhar hai");
  assert.ok(tokens.includes("headache"));
  assert.ok(tokens.includes("fever"));
  assert.ok(!tokens.includes("mujhe"));
});

test("the training folder is read, with problems reported instead of crashing", async () => {
  const files = await readTrainingFolder(writeTrainingFolder());
  assert.equal(files.diseases.length, 3);
  assert.equal(files.answers.length, 2);
  assert.deepEqual(files.answers[0].questions, ["hello", "namaste"]);
  assert.equal(files.synonyms.length, 2);
  assert.ok(files.warnings.some((w) => /needs "disease" and "symptoms"/.test(w)));
  assert.ok(files.warnings.some((w) => /triage "urgent"/.test(w)));
});

test("the model learns diseases from the dataset, your files and doctors", async () => {
  const files = await readTrainingFolder(writeTrainingFolder());
  const doctorInsights = [{ condition: "Viral fever", symptoms: [{ name: "fever", count: 4 }, { name: "body ache", count: 3 }], advice: [{ name: "Rest", count: 2 }] }];
  const { model, stats } = buildModel({ datasetDiseases: DATASET, doctorInsights, files });
  assert.equal(stats.fromDataset, 3);
  assert.equal(stats.fromYourFiles, 2);
  assert.equal(stats.fromDoctors, 1);

  const jaundice = predictDiseases(model.classifier, "yellowish skin and dark urine, also itching");
  assert.equal(jaundice[0].name, "Jaundice");
  assert.deepEqual(jaundice[0].matchedSymptoms.sort(), ["dark urine", "itching", "yellowish skin"]);

  // Hinglish, through the built-in symptom words.
  const malaria = predictDiseases(model.classifier, "tez bukhar, kapkapi aur pasina, ulti bhi");
  assert.equal(malaria[0]?.name, "Malaria", JSON.stringify(malaria));

  // Your own disease, with its specialist and triage.
  const dandruff = predictDiseases(model.classifier, "rusi aur safed papdi");
  assert.equal(dandruff[0].name, "Dandruff");
  assert.equal(dandruff[0].specialist, "Dermatologist");
  assert.equal(dandruff[0].triage, "self_care");
  assert.equal(dandruff[0].source, "yours");

  assert.deepEqual(predictDiseases(model.classifier, "hello"), []);
});

test("questions are matched to your answers", async () => {
  const { model } = buildModel({ files: await readTrainingFolder(writeTrainingFolder()) });
  assert.equal(findAnswer(model.answers, "Namaste").similarity, 1);
  assert.match(findAnswer(model.answers, "bukhar mein kya khayein?").answer, /Khichdi/);
  assert.ok(findAnswer(model.answers, "mere ghutne mein dard hai").similarity < 0.3);
});

test("the basic engine answers from your Q&A and prefers your diseases", async () => {
  const greeting = basicReply({ userTexts: ["mujhe bukhar hai", "hello"], knownAnswer: { answer: "Namaste!", answerEn: "Hello!", similarity: 1 } });
  assert.equal(greeting.reply, "Namaste!");

  // A symptom message needs a very close match, so a check-up still starts.
  const fever = basicReply({ userTexts: ["mujhe bukhar hai"], knownAnswer: { answer: "Dawa order karein", similarity: 0.65 } });
  assert.notEqual(fever.reply, "Dawa order karein");

  const { model } = buildModel({ datasetDiseases: DATASET, files: await readTrainingFolder(writeTrainingFolder()) });
  const userTexts = ["sir mein khujli aur rusi", "2 hafte se, umar 25 saal"];
  const diseaseMatches = predictDiseases(model.classifier, userTexts.join("\n"));
  const reply = basicReply({ userTexts, diseaseMatches });
  assert.equal(reply.assessment.possibleConditions[0].name, "Dandruff");
  assert.equal(reply.assessment.specialist, "Dermatologist");
  assert.equal(reply.assessment.triage, "self_care");
});

test("medicines from your files come with the disease, safely", async () => {
  const files = await readTrainingFolder(writeTrainingFolder());
  const { model, warnings } = buildModel({ datasetDiseases: DATASET, files });
  assert.ok(warnings.some((w) => /no disease named "Unknown thing"/.test(w)));

  const userTexts = ["sir mein khujli aur rusi", "2 hafte se"];
  const diseaseMatches = predictDiseases(model.classifier, userTexts.join("\n"));
  const adult = basicReply({ userTexts, patient: { age: 30 }, diseaseMatches }).assessment.medicines;
  assert.equal(adult.find((m) => /Ketoconazole/.test(m.name)).dose, "Hafte mein 2 baar");
  // Prescription-only: never a dose, even if the file has one.
  const rx = adult.find((m) => m.name === "Strong cream");
  assert.equal(rx.requiresPrescription, true);
  assert.equal(rx.dose, "Doctor tay karenge");

  const pregnant = basicReply({ userTexts, patient: { age: 28, pregnant: true }, diseaseMatches }).assessment.medicines;
  assert.ok(pregnant.every((m) => !/diclofenac/i.test(m.name)));
  assert.ok(pregnant.every((m) => m.requiresPrescription || /doctor ya pharmacist/.test(m.dose)));
});
