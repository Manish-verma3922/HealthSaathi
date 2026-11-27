// Health Saathi AI assistant — everything lives in this folder.
// app.js mounts the router at /api/ai-assistant; server.js starts the learner.
export { default as aiAssistantRouter } from "./routes/assistant.routes.js";
export { startAiLearning, stopAiLearning, runLearning } from "./services/learner.js";
