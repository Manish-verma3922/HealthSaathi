// Trains the assistant's own model (services/model.js) from:
// - the disease dataset in MongoDB (AiDisease, loaded by `npm run ai:import-data`),
// - your files in data/training/ (diseases, their medicines, questions & answers, synonyms — see data/training/README.md),
// - patterns learned from platform doctors' consultations (trusted or approved AiInsight),
// - questions & answers learned from the assistant's own chats (trusted or approved AiChatLesson).
// The model is saved in MongoDB (AiModel) and every server picks up a new one within a minute.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import AiDisease from "../models/AiDisease.js";
import AiInsight, { USABLE_INSIGHT_STATUSES } from "../models/AiInsight.js";
import AiModel from "../models/AiModel.js";
import AiChatLesson, { USABLE_LESSON_STATUSES } from "../models/AiChatLesson.js";
import { readCsv } from "./csv.js";
import { buildSynonyms, findAnswer, predictDiseases, trainAnswers, trainClassifier } from "./model.js";
import { conditionKey, symptomLabeller } from "./symptoms.js";

const here = path.dirname(fileURLToPath(import.meta.url));
export const TRAINING_DIR = path.join(here, "..", "data", "training");
const MODEL_KEY = "main";
const TRIAGE_LEVELS = ["self_care", "see_doctor_soon", "see_doctor_today"];
// Who the knowledge came from; a higher number wins when the same disease appears twice.
const SOURCE_RANK = { dataset: 1, doctors: 2, yours: 3 };
// How many of a disease's symptoms (most common first) a patient's words are matched against.
// Diseases with many example rows need room, or their less common symptoms are never recognised.
const MAX_SYMPTOMS_PER_DISEASE = 80;

const splitList = (value) => String(value ?? "").split(/[,;|\n]/).map((item) => item.trim()).filter(Boolean);
// Advice may contain commas ("Dhool, dhuan aur parag se bachein"); separate pieces of advice with "|"
// when they do. Without any "|", commas separate them as before.
const splitAdvice = (value) => (String(value ?? "").includes("|")
  ? String(value).split(/[|\n]/).map((item) => item.trim()).filter(Boolean)
  : splitList(value));
const lowerKeys = (row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.trim().toLowerCase().replace(/\s+/g, "_"), String(value ?? "").trim()]));

// Every .csv / .csv.gz file in data/training/<folder> (or the single file data/training/<name>).
export const trainingFiles = (folder, dir = TRAINING_DIR) => {
  const target = path.join(dir, folder);
  if (!fs.existsSync(target)) return [];
  if (fs.statSync(target).isFile()) return [target];
  return fs.readdirSync(target).filter((name) => /\.csv(\.gz)?$/i.test(name)).sort().map((name) => path.join(target, name));
};

const readRows = async (files) => {
  const rows = [];
  for (const file of files) {
    let line = 1;
    for await (const row of readCsv(file)) {
      line += 1;
      rows.push({ ...lowerKeys(row), _where: `${path.basename(file)} line ${line}` });
    }
  }
  return rows;
};

// Reads data/training/. Returns rows ready for training and any problems found.
export const readTrainingFolder = async (dir = TRAINING_DIR) => {
  const warnings = [];
  const diseases = [];
  for (const row of await readRows(trainingFiles("diseases", dir))) {
    const name = row.disease || row.name;
    const symptoms = splitList(row.symptoms);
    if (!name || !symptoms.length) {
      warnings.push(`${row._where}: needs "disease" and "symptoms" — skipped.`);
      continue;
    }
    const triage = row.triage?.toLowerCase();
    if (triage && !TRIAGE_LEVELS.includes(triage)) warnings.push(`${row._where}: triage "${row.triage}" is not one of ${TRIAGE_LEVELS.join(", ")} — ignored.`);
    diseases.push({
      name, symptoms, precautions: splitAdvice(row.precautions), specialist: row.specialist || "",
      triage: TRIAGE_LEVELS.includes(triage) ? triage : "",
    });
  }

  const answers = [];
  for (const row of await readRows(trainingFiles("qa", dir))) {
    const questions = String(row.question || "").split("|").map((q) => q.trim()).filter(Boolean);
    if (!questions.length || !row.answer) {
      warnings.push(`${row._where}: needs "question" and "answer" — skipped.`);
      continue;
    }
    answers.push({ questions, answer: row.answer, answerEn: row.answer_en || "" });
  }

  // Which medicines are used for a disease. Prescription-only ones never get a dose.
  const medicines = [];
  for (const row of await readRows(trainingFiles("disease_medicines", dir))) {
    if (!row.disease || !row.medicine) {
      warnings.push(`${row._where}: needs "disease" and "medicine" — skipped.`);
      continue;
    }
    const prescription = /^(y|yes|haan|ha|true|1|rx)$/i.test(row.prescription || "");
    medicines.push({
      disease: row.disease,
      name: row.medicine,
      dose: prescription ? "Doctor tay karenge" : row.dose || "Packet par likhe anusaar / pharmacist se poochein",
      howToTake: prescription ? "" : row.how_to_take || "",
      duration: prescription ? "" : row.duration || "",
      requiresPrescription: prescription,
      caution: row.caution || "",
      _where: row._where,
    });
  }

  const synonyms = [];
  // synonyms.csv plus any files in synonyms/ (e.g. one per book the assistant learned from).
  for (const row of await readRows([...trainingFiles("synonyms.csv", dir), ...trainingFiles("synonyms", dir)])) {
    if (!row.word || !row.means) {
      warnings.push(`${row._where}: needs "word" and "means" — skipped.`);
      continue;
    }
    synonyms.push({ word: row.word, means: row.means });
  }
  return { diseases, answers, synonyms, medicines, warnings };
};

// Builds the model from plain data (no database), so it can be tested on its own.
// datasetDiseases: AiDisease records; doctorInsights: usable AiInsight records; files: readTrainingFolder();
// chatLessons: usable AiChatLesson records.
export const buildModel = ({ datasetDiseases = [], doctorInsights = [], files, chatLessons = [] }) => {
  const synonymPairs = buildSynonyms(files.synonyms);
  const info = {};
  const examples = [];
  const weights = {}; // key -> symptom -> total weight, to order each disease's symptoms

  const addDisease = (name, source, { precautions = [], specialist = "", triage = "" } = {}) => {
    const key = conditionKey(name);
    if (!key) return null;
    const current = info[key];
    if (!current) {
      info[key] = { name, symptoms: [], precautions: [...precautions], specialist, triage, source };
    } else {
      // Advice from the more trusted source (your files > doctors > dataset) is listed first.
      const ours = SOURCE_RANK[source] > SOURCE_RANK[current.source];
      current.precautions = [...new Set(ours ? [...precautions, ...current.precautions] : [...current.precautions, ...precautions])];
      if (SOURCE_RANK[source] >= SOURCE_RANK[current.source]) {
        Object.assign(current, { name, source, specialist: specialist || current.specialist, triage: triage || current.triage });
      }
    }
    weights[key] ||= {};
    return key;
  };
  const addSymptoms = (key, symptoms, weightOf) => {
    symptoms.forEach((symptom, index) => {
      const weight = weightOf(symptom, index);
      weights[key][symptom] = (weights[key][symptom] || 0) + weight;
      examples.push({ key, text: symptom, weight });
    });
  };

  // Public dataset: each symptom counts by how often it appears with the disease.
  for (const disease of datasetDiseases) {
    const key = addDisease(disease.name, "dataset", { precautions: disease.precautions });
    if (key) addSymptoms(key, disease.symptoms.map((s) => s.name), (_s, index) => disease.symptoms[index].share * 5);
  }
  // Doctors on the platform: each symptom counts once per case it was seen in.
  for (const insight of doctorInsights) {
    const key = addDisease(insight.condition, "doctors", { precautions: (insight.advice || []).slice(0, 6).map((a) => a.name) });
    if (key) addSymptoms(key, (insight.symptoms || []).map((s) => s.name), (_s, index) => insight.symptoms[index].count);
  }
  // Your files: every row is one example and outweighs the public dataset.
  for (const row of files.diseases) {
    const key = addDisease(row.name, "yours", row);
    if (key) addSymptoms(key, row.symptoms, () => 2);
  }

  for (const [key, entry] of Object.entries(info)) {
    entry.symptoms = Object.entries(weights[key]).sort((a, b) => b[1] - a[1]).map(([symptom]) => symptom).slice(0, MAX_SYMPTOMS_PER_DISEASE);
  }

  const warnings = [];
  for (const { disease, _where, ...medicine } of files.medicines || []) {
    const entry = info[conditionKey(disease)];
    if (!entry) {
      warnings.push(`${_where}: no disease named "${disease}" in the dataset or diseases/*.csv — skipped.`);
      continue;
    }
    entry.medicines ||= [];
    if (!entry.medicines.some((m) => m.name.toLowerCase() === medicine.name.toLowerCase())) entry.medicines.push(medicine);
  }

  const classifier = trainClassifier({ examples, info, synonyms: synonymPairs });
  const answers = trainAnswers([
    ...files.answers,
    ...chatLessons.map(({ questions, answer, answerEn }) => ({ questions, answer, answerEn })),
  ]);
  const count = (source) => Object.values(info).filter((entry) => entry.source === source).length;
  return {
    model: { classifier, answers, synonyms: files.synonyms },
    stats: {
      diseases: classifier.classes.length,
      fromDataset: count("dataset"),
      fromDoctors: count("doctors"),
      fromYourFiles: count("yours"),
      answers: files.answers.length + chatLessons.length,
      fromChats: chatLessons.length,
      synonyms: files.synonyms.length,
      medicines: (files.medicines || []).length,
      examples: examples.length,
    },
    warnings,
  };
};

// In-memory copy of the saved model, checked against the database at most once a minute.
let cache = { model: null, synonyms: null, label: (name) => name, trainedAt: 0, checkedAt: 0 };
let training = null;

const remember = (model, trainedAt) => {
  cache = {
    model,
    synonyms: buildSynonyms(model.synonyms),
    label: symptomLabeller(model.synonyms),
    trainedAt: new Date(trainedAt).getTime(),
    checkedAt: Date.now(),
  };
};

let queued = null;

// Trains a new model from everything available and saves it. Returns { stats, warnings, trainedAt }.
// A call made while training is running waits for it and then trains again, so it sees the latest data.
export const retrain = () => {
  if (training) {
    queued ||= training.catch(() => {}).then(() => {
      queued = null;
      return retrain();
    });
    return queued;
  }
  training = trainAndSave().finally(() => {
    training = null;
  });
  return training;
};

const trainAndSave = async () => {
  const [datasetDiseases, doctorInsights, files, chatLessons] = await Promise.all([
    AiDisease.find().lean(),
    AiInsight.find({ status: { $in: USABLE_INSIGHT_STATUSES } }).select("condition symptoms advice").lean(),
    readTrainingFolder(),
    AiChatLesson.find({ status: { $in: USABLE_LESSON_STATUSES } }).select("questions answer answerEn").lean(),
  ]);
  const { model, stats, warnings: modelWarnings } = buildModel({ datasetDiseases, doctorInsights, files, chatLessons });
  const warnings = [...files.warnings, ...modelWarnings];
  const trainedAt = new Date();
  const data = zlib.gzipSync(JSON.stringify(model));
  await AiModel.updateOne({ key: MODEL_KEY }, { $set: { trainedAt, stats: { ...stats, warnings: warnings.length }, data } }, { upsert: true });
  remember(model, trainedAt);
  return { stats, warnings, trainedAt };
};

// The current model. Trains one the first time if none is saved yet.
export const getModel = async () => {
  if (cache.model && Date.now() - cache.checkedAt < 60_000) return cache;
  if (mongoose.connection.readyState !== 1) return cache;
  cache.checkedAt = Date.now();
  const meta = await AiModel.findOne({ key: MODEL_KEY }).select("trainedAt").lean();
  if (!meta) {
    await retrain();
    return cache;
  }
  if (!cache.model || meta.trainedAt.getTime() > cache.trainedAt) {
    const saved = await AiModel.findOne({ key: MODEL_KEY }).lean();
    remember(JSON.parse(zlib.gunzipSync(saved.data.buffer ?? saved.data).toString("utf8")), saved.trainedAt);
  }
  return cache;
};

export const modelInfo = async () => AiModel.findOne({ key: MODEL_KEY }).select("trainedAt stats").lean();

// Each symptom once, by its Hinglish name ("weight loss" and "wazan kam" are the same thing).
const uniqueLabels = (symptoms, label) => [...new Set(symptoms.map(label))];

// Names in the patient's own script: "bukhar" for Roman text, "बुखार" for Devanagari, so the same
// symptom isn't shown twice. Falls back to every name when none is in that script.
const DEVANAGARI = /[ऀ-ॿ]/;
const inScriptOf = (text, labels) => {
  const hindi = DEVANAGARI.test(text);
  const same = labels.filter((name) => DEVANAGARI.test(name) === hindi);
  return same.length ? same : labels;
};

// Diseases the model thinks fit what the patient wrote (see predictDiseases for the shape), plus the
// symptoms in the words patients use: matchedLabels / otherLabels ("weight loss" -> "wazan kam").
export const predictFromModel = async (text, limit = 3) => {
  const { model, synonyms, label } = await getModel();
  if (!model) return [];
  return predictDiseases(model.classifier, text, { limit, synonyms }).map((disease) => {
    const matchedLabels = inScriptOf(text, uniqueLabels(disease.matchedSymptoms, label));
    return {
      ...disease,
      matchedLabels,
      otherLabels: inScriptOf(text, uniqueLabels(disease.otherSymptoms, label).filter((name) => !matchedLabels.includes(name))),
    };
  });
};

// The closest question from your Q&A files, or null.
export const answerFromModel = async (text) => {
  const { model } = await getModel();
  return model ? findAnswer(model.answers, text) : null;
};
