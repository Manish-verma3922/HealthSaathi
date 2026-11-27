import { test } from "node:test";
import assert from "node:assert/strict";
import { learnableReplies, parseLesson } from "../ai-assistant/services/chatLearner.js";
import { statusFromVote } from "../ai-assistant/models/AiChatLesson.js";
import { buildModel } from "../ai-assistant/services/training.js";
import { findAnswer } from "../ai-assistant/services/model.js";

test("keeps only useful, clean lessons from the local model", () => {
  const good = {
    useful: true,
    questions: ["thyroid ki goli ke baad chai kab pi sakte hai", "tea after thyroid tablet", "tea after thyroid tablet", "hi"],
    answer: "Thyroid ki goli khaali pet lein aur 30-45 minute baad chai piyein. Call 9876543210.",
    answer_en: "Take the thyroid tablet on an empty stomach and wait 30-45 minutes before tea.",
  };
  const lesson = parseLesson(JSON.stringify(good));
  assert.deepEqual(lesson.questions, ["thyroid ki goli ke baad chai kab pi sakte hai", "tea after thyroid tablet"]);
  assert.match(lesson.answer, /\[phone\]/);
  assert.equal(lesson.answerEn.startsWith("Take the thyroid"), true);

  assert.equal(parseLesson("not json"), null);
  assert.equal(parseLesson({ ...good, useful: false }), null);
  assert.equal(parseLesson({ ...good, answer: "Haan." }), null);
  assert.equal(parseLesson({ ...good, answer: "थायरॉइड की गोली खाली पेट लें और आधे घंटे बाद चाय पिएं।" }), null);
});

test("studies the language model's answers to real questions only", () => {
  const user = (text) => ({ role: "user", text });
  const assistant = (engine, extra = {}) => ({ role: "assistant", text: "Jawab", engine, ...extra });
  const messages = [
    assistant("basic"),
    user("thyroid ki goli ke baad chai kab piyein?"),
    assistant("local", { assessment: { stage: "gathering" } }),
    user("Ye bhi hai: sir dard. 3 din se."),
    assistant("local", { assessment: { stage: "gathering" } }),
    user("khansi aur bukhar hai 2 hafte se"),
    assistant("local", { assessment: { stage: "assessment" } }),
    user("neend nahi aati kya karu"),
    assistant("basic"),
    user("dolo 650 kis kaam aati hai"),
    assistant("local", { feedback: { helpful: false } }),
    user("sugar mein kya khana chahiye"),
    assistant("claude", { feedback: { helpful: true } }),
  ];
  const found = learnableReplies(messages);
  assert.deepEqual(found.map((r) => r.question), ["thyroid ki goli ke baad chai kab piyein?", "sugar mein kya khana chahiye"]);
  // Already-studied messages are skipped.
  assert.deepEqual(learnableReplies(messages, 11).map((r) => r.question), ["sugar mein kya khana chahiye"]);
});

test("a lesson follows the patient's vote", () => {
  assert.equal(statusFromVote(true), "trusted");
  assert.equal(statusFromVote(false), "rejected");
  assert.equal(statusFromVote(undefined), "learning");
});

test("learned chat lessons become answers in the trained model", () => {
  const files = { diseases: [], answers: [], synonyms: [], medicines: [] };
  const chatLessons = [{ questions: ["thyroid ki goli ke baad chai kab piyein", "tea after thyroid tablet"], answer: "30-45 minute baad.", answerEn: "After 30-45 minutes." }];
  const { model, stats } = buildModel({ files, chatLessons });
  assert.equal(stats.fromChats, 1);
  assert.equal(stats.answers, 1);
  const found = findAnswer(model.answers, "thyroid tablet ke baad tea kab");
  assert.equal(found.answer, "30-45 minute baad.");
});
