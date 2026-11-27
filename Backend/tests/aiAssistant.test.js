// AI assistant: rule-based parts always run; the API and learning flow run against a
// real MongoDB when TEST_MONGODB_URI is set (see integration.test.js). Claude is never
// called here — ANTHROPIC_API_KEY is cleared so the built-in engine answers.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { detectEmergency, scrubPersonalData } from "../ai-assistant/services/safety.js";
import { detectAge, detectDurationDays, detectLanguage, extractSymptoms } from "../ai-assistant/services/symptoms.js";
import { basicReply } from "../ai-assistant/services/basicEngine.js";

test("emergency rules catch English and Hinglish red flags", () => {
  assert.equal(detectEmergency("mere papa ke seene mein dard ho raha hai").emergency, true);
  assert.equal(detectEmergency("I can't breathe properly").emergency, true);
  assert.equal(detectEmergency("baccha behosh ho gaya").emergency, true);
  assert.equal(detectEmergency("I want to end my life").emergency, true);
  assert.equal(detectEmergency("mujhe 2 din se bukhar hai").emergency, false);
  assert.equal(detectEmergency("I feel fit but have a cold").emergency, false);
});

test("symptom helpers read duration, age, language and symptoms", () => {
  assert.equal(detectDurationDays("3 din se bukhar hai"), 3);
  assert.equal(detectDurationDays("2 weeks of cough"), 14);
  assert.equal(detectDurationDays("kal se sir dard"), 1);
  assert.equal(detectAge("meri umar 34 saal hai"), 34);
  assert.equal(detectLanguage("mujhe bukhar hai aur sir dard bhi"), "hinglish");
  assert.equal(detectLanguage("I have a headache"), "en");
  assert.deepEqual(extractSymptoms("bukhar aur khansi hai").sort(), ["cough", "fever"]);
  assert.equal(scrubPersonalData("call me on 9876543210 or a@b.com"), "call me on [phone] or [email]");
});

test("basic engine asks questions first, then gives an assessment", () => {
  const first = basicReply({ userTexts: ["mujhe bukhar hai"] });
  assert.equal(first.assessment.stage, "gathering");
  assert.ok(first.assessment.followUpQuestions.length > 0);

  const second = basicReply({ userTexts: ["mujhe bukhar hai", "2 din se, umar 30 saal, badan dard bhi"] });
  assert.equal(second.assessment.stage, "assessment");
  assert.equal(second.assessment.possibleConditions[0].name, "Viral fever");
  assert.ok(second.assessment.medicines.some((m) => /paracetamol/i.test(m.name)));
  assert.ok(second.assessment.tests.some((t) => /CBC/.test(t.name)));
  assert.ok(second.assessment.homeRemedies.length > 0);
});

test("basic engine hides doses for children and drops NSAIDs in pregnancy", () => {
  const child = basicReply({ userTexts: ["bukhar", "3 din se"], patient: { age: 6 } });
  assert.equal(child.assessment.triage, "see_doctor_soon");
  assert.ok(child.assessment.medicines.every((m) => !/every 6 hours/.test(m.dose)));

  const pregnant = basicReply({ userTexts: ["period pain jaisa dard", "2 din se"], patient: { age: 28, pregnant: true } });
  assert.ok(pregnant.assessment.medicines.every((m) => !/ibuprofen/i.test(m.name)));
});

// --- API + learning (needs MongoDB) -------------------------------------------------

const baseUri = process.env.TEST_MONGODB_URI;
const skip = baseUri ? false : "set TEST_MONGODB_URI to run integration tests";
let server;
let baseUrl;

const request = async (method, path, body, headers = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
};

before(async () => {
  if (skip) return;
  Object.assign(process.env, {
    JWT_SECRET: process.env.JWT_SECRET || "integration-test-secret-with-at-least-32-chars",
    NODE_ENV: "test",
    API_RATE_LIMIT: "100000",
    AI_MESSAGE_RATE_LIMIT: "1000",
    AI_TRUST_MIN_DOCTORS: "2",
    AI_TRUST_MIN_CASES: "2",
  });
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_AUTH_TOKEN;
  await mongoose.connect(baseUri, { dbName: `healthsathi_ai_test_${Date.now()}` });
  const { default: app } = await import("../app.js");
  server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/ai-assistant`;
});

after(async () => {
  if (skip) return;
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test("visitors chat with a private session and get emergency advice", { skip }, async () => {
  const status = await request("GET", "/status");
  assert.equal(status.body.mode, "basic");

  const created = await request("POST", "/sessions", { age: 40, gender: "male" });
  assert.equal(created.status, 201);
  const { session, guestToken } = created.body;
  assert.ok(guestToken);
  const guest = { "x-ai-guest-token": guestToken };

  // Without the token the conversation is hidden.
  assert.equal((await request("GET", `/sessions/${session._id}`)).status, 404);

  const first = await request("POST", `/sessions/${session._id}/messages`, { text: "mujhe bukhar hai" }, guest);
  assert.equal(first.status, 201);
  assert.equal(first.body.assistantMessage.assessment.stage, "gathering");

  const second = await request("POST", `/sessions/${session._id}/messages`, { text: "2 din se hai, badan dard bhi" }, guest);
  assert.equal(second.body.assistantMessage.assessment.stage, "assessment");

  const feedback = await request("POST", `/sessions/${session._id}/messages/${second.body.assistantMessage._id}/feedback`, { helpful: true }, guest);
  assert.equal(feedback.status, 200);

  const emergency = await request("POST", `/sessions/${session._id}/messages`, { text: "ab seene mein dard aur saans phool rahi hai" }, guest);
  assert.equal(emergency.body.assistantMessage.engine, "safety");
  assert.equal(emergency.body.assistantMessage.assessment.triage, "emergency");
  assert.equal(emergency.body.lastTriage, "emergency");
});

test("the assistant learns from completed consultations and admins can review it", { skip }, async () => {
  const { default: User } = await import("../models/User.js");
  const { default: DoctorProfile } = await import("../models/DoctorProfile.js");
  const { default: Appointment } = await import("../models/Appointment.js");
  const { runLearning } = await import("../ai-assistant/index.js");
  const jwt = (await import("jsonwebtoken")).default;

  const patient = await User.create({ fullName: "AI Patient", email: "ai-patient@example.com", mobile: "9222200001", password: "x-password-1", role: "patient" });
  const doctors = [];
  for (const n of [1, 2]) {
    const user = await User.create({ fullName: `Dr AI ${n}`, email: `ai-doc${n}@example.com`, mobile: `922220001${n}`, password: "x-password-1", role: "doctor" });
    doctors.push(await DoctorProfile.create({
      user: user._id, name: `Dr AI ${n}`, registrationNumber: `AI-${n}`, specialization: "General Physician",
      qualification: "MBBS", experience: 5, consultationFee: 300, isListed: true,
    }));
  }
  const now = Date.now();
  for (const [index, doctor] of doctors.entries()) {
    await Appointment.create({
      patient: patient._id, doctor: doctor._id, scheduledAt: new Date(now - (index + 1) * 3600_000), status: "completed",
      completedAt: new Date(), patientNote: "3 din se bukhar aur badan dard, phone 9876543210",
      doctorNote: "Drink plenty of fluids and rest well. Get a CBC done if fever continues beyond 3 days.",
      ePrescription: { diagnosis: "Viral fever", items: [{ name: "Paracetamol 650", dosage: "650 mg", frequency: "Thrice a day", durationDays: 3 }], issuedAt: new Date() },
    });
  }

  const summary = await runLearning();
  assert.equal(summary.learned, 2);

  const admin = await User.create({ fullName: "AI Admin", email: "ai-admin@example.com", mobile: "9222200009", password: "x-password-1", role: "admin" });
  const adminAuth = { Authorization: `Bearer ${jwt.sign({ sub: String(admin._id), role: "admin", v: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" })}` };
  const insights = await request("GET", "/admin/insights", undefined, adminAuth);
  const insight = insights.body.insights[0];
  assert.equal(insight.condition, "Viral fever");
  assert.equal(insight.status, "trusted");
  assert.equal(insight.doctorCount, 2);
  assert.equal(insight.medicines[0].name, "Paracetamol 650");
  assert.ok(insight.symptoms.some((s) => s.name === "fever"));
  // Learned advice keeps no contact details.
  assert.ok(!JSON.stringify(insight).includes("9876543210"));

  // Patients now see that platform doctors informed the answer.
  const { body: { session, guestToken } } = await request("POST", "/sessions", { age: 30 });
  const guest = { "x-ai-guest-token": guestToken };
  await request("POST", `/sessions/${session._id}/messages`, { text: "bukhar hai" }, guest);
  const answer = await request("POST", `/sessions/${session._id}/messages`, { text: "2 din se, badan dard bhi" }, guest);
  assert.equal(answer.body.assistantMessage.assessment.learnedFrom[0].condition, "Viral fever");
  assert.ok(answer.body.assistantMessage.assessment.doctors.length > 0);

  const rejected = await request("PATCH", `/admin/insights/${insight._id}`, { status: "rejected" }, adminAuth);
  assert.equal(rejected.body.insight.status, "rejected");
  const stats = await request("GET", "/admin/stats", undefined, adminAuth);
  assert.equal(stats.body.casesLearned, 2);
  assert.equal((await request("GET", "/admin/stats")).status, 401);
});

test("the assistant uses the medicine library and learns from patient feedback", { skip }, async () => {
  const { default: AiComposition } = await import("../ai-assistant/models/AiComposition.js");
  const { default: AiMedicine } = await import("../ai-assistant/models/AiMedicine.js");
  const { default: AiDisease } = await import("../ai-assistant/models/AiDisease.js");
  const { default: AiFeedbackStat } = await import("../ai-assistant/models/AiFeedbackStat.js");
  await AiComposition.create([
    {
      _id: 1, key: "paracetamol 500mg", salts: [{ name: "Paracetamol", strength: "500mg" }], saltKeys: ["paracetamol"],
      uses: "fever and pain", sideEffects: ["Nausea"], interactions: [{ drug: "Warfarin", brands: "Warf", severity: "SERIOUS" }],
    },
    { _id: 2, key: "warfarin 5mg", salts: [{ name: "Warfarin", strength: "5mg" }], saltKeys: ["warfarin"], uses: "prevent blood clots", interactions: [] },
  ]);
  await AiMedicine.create([
    { name: "Calpol 500 Tablet", nameKey: "calpol 500 tablet", composition: 1, price: 15 },
    { name: "Crocin 500 Tablet", nameKey: "crocin 500 tablet", composition: 1, price: 20 },
    { name: "Warf 5 Tablet", nameKey: "warf 5 tablet", composition: 2, price: 60 },
  ]);
  await AiDisease.create({ name: "Jaundice", symptoms: [{ name: "yellowish skin", share: 1 }, { name: "dark urine", share: 1 }, { name: "itching", share: 0.9 }], precautions: ["Drink plenty of water"] });
  // The assistant's model learns the new disease when it is retrained.
  const { retrain } = await import("../ai-assistant/services/training.js");
  await retrain();

  const { body: { session, guestToken } } = await request("POST", "/sessions", { age: 45 });
  const guest = { "x-ai-guest-token": guestToken };
  const send = (text) => request("POST", `/sessions/${session._id}/messages`, { text }, guest);

  // A medicine question is answered from the library.
  const info = await send("Crocin kis kaam aati hai?");
  assert.equal(info.body.assistantMessage.assessment.medicineInfo[0].composition, "Paracetamol 500mg");
  assert.equal(info.body.assistantMessage.assessment.medicineInfo[0].cheapest[0].name, "Calpol 500 Tablet");

  // Suggested paracetamol clashes with warfarin the patient takes, and gets a cheaper brand.
  await send("mujhe bukhar hai, main warfarin leta hoon");
  const answer = await send("2 din se hai, badan dard bhi");
  const assessment = answer.body.assistantMessage.assessment;
  assert.ok(assessment.interactionWarnings.some((w) => /warfarin/i.test(w)), JSON.stringify(assessment.interactionWarnings));
  const paracetamol = assessment.medicines.find((m) => /paracetamol/i.test(m.name));
  assert.equal(paracetamol.alternatives[0].name, "Calpol 500 Tablet");

  // Regenerate replaces the last answer; rename changes the title.
  const again = await request("POST", `/sessions/${session._id}/regenerate`, {}, guest);
  assert.equal(again.status, 200);
  const renamed = await request("PATCH", `/sessions/${session._id}`, { title: "Fever chat" }, guest);
  assert.equal(renamed.body.session.title, "Fever chat");
  const messages = (await request("GET", `/sessions/${session._id}`, undefined, guest)).body.session.messages;
  assert.equal(messages.length, 6);

  // Feedback is filed under the condition; changing a vote moves it, not doubles it.
  const answerId = messages[5]._id;
  const before = (await AiFeedbackStat.findOne({ conditionKey: "viral fever" }).lean()) || { helpful: 0, notHelpful: 0, goodExamples: [] };
  await request("POST", `/sessions/${session._id}/messages/${answerId}/feedback`, { helpful: true }, guest);
  await request("POST", `/sessions/${session._id}/messages/${answerId}/feedback`, { helpful: true }, guest);
  let stat = await AiFeedbackStat.findOne({ conditionKey: "viral fever" }).lean();
  assert.equal(stat.helpful, before.helpful + 1);
  assert.equal(stat.goodExamples.length, before.goodExamples.length + 1);
  await request("POST", `/sessions/${session._id}/messages/${answerId}/feedback`, { helpful: false, comment: "Too long" }, guest);
  stat = await AiFeedbackStat.findOne({ conditionKey: "viral fever" }).lean();
  assert.equal(stat.helpful, before.helpful);
  assert.equal(stat.notHelpful, before.notHelpful + 1);
  assert.equal(stat.complaints[0].comment, "Too long");
  assert.ok(stat.symptoms.some((s) => s.name === "fever"));

  // Symptoms not in the built-in knowledge are matched against the disease dataset.
  const { body: second } = await request("POST", "/sessions", { age: 30 });
  const guest2 = { "x-ai-guest-token": second.guestToken };
  await request("POST", `/sessions/${second.session._id}/messages`, { text: "yellowish skin and dark urine" }, guest2);
  const jaundice = await request("POST", `/sessions/${second.session._id}/messages`, { text: "since 4 days, also itching" }, guest2);
  assert.equal(jaundice.body.assistantMessage.assessment.possibleConditions[0].name, "Jaundice");
});
