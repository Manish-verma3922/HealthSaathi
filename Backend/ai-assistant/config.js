// Settings for the AI health assistant, read from the environment on each call
// so tests and the running server always see the current values.
export const aiConfig = () => ({
  // With no key the assistant still works, using the built-in rule-based engine.
  claudeEnabled: Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN),
  model: process.env.AI_ASSISTANT_MODEL || "claude-opus-5-5",
  // low | medium | high — how deeply Claude thinks before answering a patient.
  effort: process.env.AI_ASSISTANT_EFFORT || "medium",
  // How often (minutes) the assistant studies newly completed consultations.
  learnEveryMinutes: Number(process.env.AI_LEARN_EVERY_MINUTES || 30),
  // A learned pattern is used for patients only once this many different doctors
  // and cases agree (or an admin approves it).
  trustMinDoctors: Number(process.env.AI_TRUST_MIN_DOCTORS || 2),
  trustMinCases: Number(process.env.AI_TRUST_MIN_CASES || 3),
  // How close (0–1) a patient's message must be to a question in your Q&A files to get its answer.
  answerMinMatch: Number(process.env.AI_ANSWER_MIN_MATCH || 0.6),
  // Free local language model (Ollama). Set OLLAMA_MODEL to turn it on: it then writes the chat
  // replies in its own words from what the trained model found. Off when empty.
  localEnabled: Boolean(process.env.OLLAMA_MODEL),
  localModel: process.env.OLLAMA_MODEL || "",
  localUrl: (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, ""),
  // Seconds to wait for a reply before falling back to the trained model's own text.
  localTimeoutSeconds: Number(process.env.OLLAMA_TIMEOUT_SECONDS || 90),
});

export const MAX_MESSAGES_PER_SESSION = 60;
export const MAX_MESSAGE_LENGTH = 2000;
