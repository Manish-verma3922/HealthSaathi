import crypto from "node:crypto";
import mongoose from "mongoose";
import PatientProfile from "../../models/PatientProfile.js";
import AiChatSession from "../models/AiChatSession.js";
import AiInsight, { USABLE_INSIGHT_STATUSES } from "../models/AiInsight.js";
import AiLearningCase from "../models/AiLearningCase.js";
import { aiConfig, MAX_MESSAGE_LENGTH, MAX_MESSAGES_PER_SESSION } from "../config.js";
import { respondToPatient } from "../services/assistant.js";
import { EMERGENCY_NUMBERS } from "../services/safety.js";
import { recordFeedback } from "../services/feedbackLearning.js";
import { recordLessonVote } from "../services/chatLearner.js";
import { modelInfo } from "../services/training.js";
import { localModelReady } from "../services/ollama.js";

const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

const publicSession = (session) => ({
  _id: session._id,
  title: session.title,
  patient: session.patient,
  lastTriage: session.lastTriage,
  messages: session.messages,
  createdAt: session.createdAt,
  updatedAt: session.updatedAt,
});

const readPatientDetails = (body = {}) => {
  const age = Number(body.age);
  const gender = ["male", "female", "other"].includes(body.gender) ? body.gender : "";
  return {
    forSelf: body.forSelf !== false,
    ...(Number.isInteger(age) && age >= 0 && age <= 120 ? { age } : {}),
    gender,
    pregnant: gender === "female" && body.pregnant === true,
  };
};

const yearsSince = (date) => (date ? Math.floor((Date.now() - new Date(date)) / (365.25 * 24 * 3600 * 1000)) : undefined);

// Health details the assistant may use: the session's own details, plus the signed-in
// patient's saved profile when the conversation is about themselves.
const buildProfile = async (req, session) => {
  const profile = { ...session.patient?.toObject?.() ?? session.patient };
  if (req.user?.role === "patient" && profile.forSelf !== false) {
    const saved = await PatientProfile.findOne({ user: req.user._id })
      .select("dateOfBirth gender bloodGroup allergies chronicConditions currentMedications").lean();
    if (saved) {
      profile.age ??= yearsSince(saved.dateOfBirth);
      if (!profile.gender && ["male", "female", "other"].includes(saved.gender)) profile.gender = saved.gender;
      Object.assign(profile, {
        bloodGroup: saved.bloodGroup,
        allergies: saved.allergies,
        chronicConditions: saved.chronicConditions,
        currentMedications: saved.currentMedications,
      });
    }
  }
  return profile;
};

// Loads req.aiSession: signed-in users own their sessions; visitors prove it with a token.
export const loadSession = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    if (!mongoose.isValidObjectId(sessionId)) return res.status(404).json({ message: "Conversation not found." });
    const session = await AiChatSession.findById(sessionId).select("+guestTokenHash");
    const ownsAsUser = session?.user && req.user && String(session.user) === String(req.user._id);
    const guestToken = req.get("x-ai-guest-token");
    const ownsAsGuest = session && !session.user && guestToken && session.guestTokenHash === hashToken(guestToken);
    if (!ownsAsUser && !ownsAsGuest) return res.status(404).json({ message: "Conversation not found." });
    req.aiSession = session;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const getStatus = async (_req, res, next) => {
  try {
    const [learnedConditions, casesLearned, model, localReady] = await Promise.all([
      AiInsight.countDocuments({ status: { $in: USABLE_INSIGHT_STATUSES } }),
      AiLearningCase.countDocuments({ status: "learned" }),
      modelInfo(),
      localModelReady(),
    ]);
    return res.json({
      // "ai" = Claude; "local" = the free Ollama model writing from the trained model;
      // "basic" = the assistant's own trained model and rules.
      mode: aiConfig().claudeEnabled ? "ai" : localReady ? "local" : "basic",
      model: model ? { trainedAt: model.trainedAt, diseases: model.stats?.diseases, answers: model.stats?.answers } : null,
      learnedConditions,
      casesLearned,
      emergencyNumbers: EMERGENCY_NUMBERS,
    });
  } catch (error) {
    return next(error);
  }
};

export const createSession = async (req, res, next) => {
  try {
    const guestToken = req.user ? null : crypto.randomBytes(24).toString("hex");
    const session = await AiChatSession.create({
      user: req.user?._id,
      guestTokenHash: guestToken ? hashToken(guestToken) : undefined,
      patient: readPatientDetails(req.body),
    });
    return res.status(201).json({ session: publicSession(session), ...(guestToken && { guestToken }) });
  } catch (error) {
    return next(error);
  }
};

export const listSessions = async (req, res, next) => {
  try {
    const sessions = await AiChatSession.find({ user: req.user._id })
      .select("title lastTriage updatedAt createdAt")
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean();
    return res.json({ sessions });
  } catch (error) {
    return next(error);
  }
};

export const getSession = (req, res) => res.json({ session: publicSession(req.aiSession) });

export const updatePatient = async (req, res, next) => {
  try {
    req.aiSession.patient = readPatientDetails(req.body);
    await req.aiSession.save();
    return res.json({ session: publicSession(req.aiSession) });
  } catch (error) {
    return next(error);
  }
};

export const sendMessage = async (req, res, next) => {
  try {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) return res.status(400).json({ message: "Please type your question." });
    if (text.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ message: `Please keep a message under ${MAX_MESSAGE_LENGTH} characters.` });
    }
    const session = req.aiSession;
    if (session.messages.length >= MAX_MESSAGES_PER_SESSION) {
      return res.status(409).json({ message: "This conversation is full. Please start a new one." });
    }

    const profile = await buildProfile(req, session);
    const answer = await respondToPatient({ session, text, profile });

    if (!session.messages.length) session.title = text.slice(0, 80);
    session.messages.push({ role: "user", text });
    session.messages.push({ role: "assistant", text: answer.text, engine: answer.engine, assessment: answer.assessment });
    session.lastTriage = answer.assessment.triage || session.lastTriage;
    session.symptoms = [...new Set([...(session.symptoms || []), ...(answer.assessment.symptoms || [])])].slice(0, 30);
    await session.save();

    const [userMessage, assistantMessage] = session.messages.slice(-2);
    return res.status(201).json({ userMessage, assistantMessage, lastTriage: session.lastTriage });
  } catch (error) {
    return next(error);
  }
};

// Body: { helpful: boolean, comment? }. The assistant learns from it (see feedbackLearning.js).
export const giveFeedback = async (req, res, next) => {
  try {
    const message = req.aiSession.messages.id(req.params.messageId);
    if (!message || message.role !== "assistant") return res.status(404).json({ message: "Message not found." });
    if (typeof req.body?.helpful !== "boolean") return res.status(400).json({ message: "Say whether the answer helped." });
    const previousHelpful = typeof message.feedback?.helpful === "boolean" ? message.feedback.helpful : undefined;
    const comment = typeof req.body.comment === "string" ? req.body.comment.trim().slice(0, 500) : "";
    message.feedback = { helpful: req.body.helpful, comment, at: new Date() };
    await req.aiSession.save();
    await recordFeedback({ message, previousHelpful })
      .catch((error) => console.error("AI assistant: could not learn from feedback:", error.message));
    await recordLessonVote({ session: req.aiSession, message })
      .catch((error) => console.error("AI assistant: could not update a chat lesson:", error.message));
    return res.json({ message: "Thanks for the feedback.", feedback: message.feedback });
  } catch (error) {
    return next(error);
  }
};

export const renameSession = async (req, res, next) => {
  try {
    const title = typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 120) : "";
    if (!title) return res.status(400).json({ message: "Please enter a title." });
    req.aiSession.title = title;
    await req.aiSession.save();
    return res.json({ session: publicSession(req.aiSession) });
  } catch (error) {
    return next(error);
  }
};

// Answers the last patient message again (like "Regenerate" in chat apps).
export const regenerate = async (req, res, next) => {
  try {
    const session = req.aiSession;
    const last = session.messages[session.messages.length - 1];
    const question = session.messages[session.messages.length - 2];
    if (last?.role !== "assistant" || question?.role !== "user") {
      return res.status(409).json({ message: "There is no answer to regenerate." });
    }
    const earlier = { messages: session.messages.slice(0, -2) };
    const profile = await buildProfile(req, session);
    const answer = await respondToPatient({ session: earlier, text: question.text, profile });
    last.set({ text: answer.text, engine: answer.engine, assessment: answer.assessment, feedback: undefined });
    session.lastTriage = answer.assessment.triage || session.lastTriage;
    await session.save();
    return res.json({ assistantMessage: session.messages[session.messages.length - 1], lastTriage: session.lastTriage });
  } catch (error) {
    return next(error);
  }
};

export const deleteSession = async (req, res, next) => {
  try {
    await req.aiSession.deleteOne();
    return res.json({ message: "Conversation deleted." });
  } catch (error) {
    return next(error);
  }
};
