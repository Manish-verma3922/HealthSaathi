// Learns from the assistant's own chats with patients, using the free local model (Ollama).
// When a chat has been quiet for a while, the local model reads each answer the assistant wrote in
// its own words (questions the trained model didn't know) and turns the useful ones into a general
// question & answer (AiChatLesson). A lesson joins the trained model's Q&A only after the patient
// tapped 👍 on that answer or an admin approved it; the model is then retrained.
import AiChatSession from "../models/AiChatSession.js";
import AiChatLesson, { statusFromVote, USABLE_LESSON_STATUSES } from "../models/AiChatLesson.js";
import { aiConfig } from "../config.js";
import { askLocalModel, LocalModelUnavailableError } from "./ollama.js";
import { scrubPersonalData } from "./safety.js";
import { answerFromModel, retrain } from "./training.js";

// A chat is studied once it has been quiet this long, so a conversation is not read half-way.
const QUIET_MINUTES = 15;
// Replies written by a language model; the trained model's own replies are already in its data.
const LEARNABLE_ENGINES = ["local", "claude"];
// Tap answers ("Ye bhi hai: ...", "3 din se") are not questions.
const NOT_A_QUESTION = /^(ye bhi hai|inme se kuch nahi|\d+\s*(din|hafte|mahine)\s*se)/i;

const SYSTEM = `You help a health assistant learn from its chats. You get a short chat between a patient and the assistant of an Indian healthcare app.
Decide whether the assistant's LAST answer teaches something useful for OTHER patients who ask the same question.
Return JSON: {"useful": true|false, "questions": [...], "answer": "...", "answer_en": "..."}.
- "useful" is false when: the question only makes sense for this one patient's situation, it is small talk, the answer is unsure, wrong, unsafe, or only asks questions back.
- "questions": 3 to 5 short ways patients ask this question, mixing Hinglish (Hindi in English letters) and English. Each must make sense on its own.
- "answer": the answer in 2 to 4 short Hinglish sentences (Hindi words in English letters, no Devanagari), in your own words, keeping only what the assistant said.
- "answer_en": the same answer in simple English.
- Never include names, phone numbers, ages, places or anything about this patient.
- Never include a dose for prescription medicines, children or pregnancy; say the doctor will decide.
- Keep any "see a doctor / go to hospital if ..." advice.`;

const clean = (value, max) => scrubPersonalData(String(value ?? "")).replace(/\s+/g, " ").trim().slice(0, max);

// Checks what the local model returned. Returns { questions, answer, answerEn } or null.
export const parseLesson = (raw) => {
  let data;
  try {
    data = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!data || data.useful !== true) return null;
  const questions = [...new Set((Array.isArray(data.questions) ? data.questions : [])
    .map((q) => clean(q, 200)).filter((q) => q.length >= 6))].slice(0, 5);
  const answer = clean(data.answer, 1500);
  const answerEn = clean(data.answer_en, 1500);
  if (!questions.length || answer.length < 20) return null;
  // Hinglish questions and answer only (a Devanagari answer is dropped).
  if (/[ऀ-ॿ]/.test(answer) || questions.some((q) => /[ऀ-ॿ]/.test(q))) return null;
  return { questions, answer, answerEn };
};

// The replies in one chat worth studying: [{ message, question, context }].
export const learnableReplies = (messages, from = 0) => {
  const found = [];
  for (let i = Math.max(1, from); i < messages.length; i += 1) {
    const message = messages[i];
    const question = messages[i - 1];
    if (message.role !== "assistant" || question.role !== "user") continue;
    if (!LEARNABLE_ENGINES.includes(message.engine)) continue;
    // Final symptom assessments come from the trained model itself; emergencies follow fixed rules.
    if (message.assessment?.stage && message.assessment.stage !== "gathering") continue;
    if (message.feedback?.helpful === false) continue;
    const asked = question.text.trim();
    if (asked.length < 8 || NOT_A_QUESTION.test(asked)) continue;
    found.push({ message, question: asked, context: messages.slice(Math.max(0, i - 5), i - 1) });
  }
  return found;
};

const studyReply = async ({ question, context, message }) => {
  const chat = [
    ...context.map((m) => `${m.role === "user" ? "Patient" : "Assistant"}: ${clean(m.text, 600)}`),
    `Patient: ${clean(question, 800)}`,
    `Assistant (last answer): ${clean(message.text, 1500)}`,
  ].join("\n");
  const raw = await askLocalModel({
    messages: [{ role: "system", content: SYSTEM }, { role: "user", content: chat }],
    maxTokens: 500,
    json: true,
    temperature: 0.1,
  });
  return parseLesson(raw);
};

let running = false;

// Studies quiet chats not read yet. Returns counts for the admin panel.
export const runChatLearning = async ({ limit = 20 } = {}) => {
  const summary = { chats: 0, studied: 0, learned: 0, trusted: 0 };
  if (!aiConfig().localEnabled) return { ...summary, off: true };
  if (running) return { ...summary, busy: true };
  running = true;
  try {
    const quietSince = new Date(Date.now() - QUIET_MINUTES * 60_000);
    const sessions = await AiChatSession.find({
      updatedAt: { $lte: quietSince },
      $expr: { $gt: [{ $size: "$messages" }, { $ifNull: ["$learnedMessages", 0] }] },
    }).sort({ updatedAt: 1 }).limit(limit);

    for (const session of sessions) {
      summary.chats += 1;
      let stopped = false;
      for (const reply of learnableReplies(session.messages, session.learnedMessages || 0)) {
        // Already covered by your Q&A files.
        const known = await answerFromModel(reply.question).catch(() => null);
        if (known?.similarity >= aiConfig().answerMinMatch) continue;
        let lesson;
        try {
          lesson = await studyReply(reply);
        } catch (error) {
          if (!(error instanceof LocalModelUnavailableError)) throw error;
          // Ollama is off or busy: try this chat again next time.
          stopped = true;
          break;
        }
        summary.studied += 1;
        if (!lesson) continue;
        const helpful = reply.message.feedback?.helpful;
        const status = statusFromVote(helpful);
        await AiChatLesson.updateOne(
          { session: session._id, messageId: reply.message._id },
          { $setOnInsert: { ...lesson, helpful, status } },
          { upsert: true },
        );
        summary.learned += 1;
        if (status === "trusted") summary.trusted += 1;
      }
      if (stopped) break;
      // Remember how far this chat was read without changing when it was last used.
      await AiChatSession.updateOne({ _id: session._id }, { $set: { learnedMessages: session.messages.length } }, { timestamps: false });
    }
    if (summary.trusted) await retrain().catch((error) => console.error("AI model training failed:", error.message));
    return summary;
  } finally {
    running = false;
  }
};

// A patient voted on an answer: a lesson learned from it follows the vote (unless an admin reviewed it).
export const recordLessonVote = async ({ session, message }) => {
  const lesson = await AiChatLesson.findOne({ session: session._id, messageId: message._id });
  if (!lesson) return;
  const helpful = message.feedback.helpful;
  const wasUsable = USABLE_LESSON_STATUSES.includes(lesson.status);
  lesson.helpful = helpful;
  if (!lesson.reviewedAt) lesson.status = statusFromVote(helpful);
  await lesson.save();
  if (wasUsable !== USABLE_LESSON_STATUSES.includes(lesson.status)) {
    retrain().catch((error) => console.error("AI model training failed:", error.message));
  }
};
