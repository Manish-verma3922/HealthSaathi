// Talks to a local Ollama server (https://ollama.com) — a free language model running on your own machine.
import { aiConfig } from "../config.js";

export class LocalModelUnavailableError extends Error {}

// One chat request. messages: [{ role: "system" | "user" | "assistant", content }]. Returns the reply text.
// Throws LocalModelUnavailableError when Ollama is off, not installed, too slow or returns nothing,
// so callers can fall back to the trained model's own reply.
// json: true asks for a JSON object back (the text is still returned; the caller parses it).
export const askLocalModel = async ({ messages, maxTokens = 400, json = false, temperature = 0.3 }) => {
  const config = aiConfig();
  if (!config.localEnabled) throw new LocalModelUnavailableError("Local model is not configured.");

  let response;
  try {
    response = await fetch(`${config.localUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.localModel,
        messages,
        stream: false,
        // Keep the model loaded between messages so later replies start quickly.
        keep_alive: "30m",
        ...(json && { format: "json" }),
        options: { temperature, num_predict: maxTokens, num_ctx: 4096 },
      }),
      signal: AbortSignal.timeout(config.localTimeoutSeconds * 1000),
    });
  } catch (error) {
    console.error(`AI assistant: local model (${config.localModel}) not reachable at ${config.localUrl}:`, error.message);
    throw new LocalModelUnavailableError("Local model request failed.");
  }
  if (!response.ok) {
    console.error(`AI assistant: local model error ${response.status}: ${(await response.text().catch(() => "")).slice(0, 200)}`);
    throw new LocalModelUnavailableError("Local model returned an error.");
  }
  const data = await response.json().catch(() => null);
  const text = data?.message?.content?.trim();
  if (!text) throw new LocalModelUnavailableError("Local model returned an empty reply.");
  return text;
};

// Whether Ollama is running and has the configured model, for the status endpoint.
export const localModelReady = async () => {
  const config = aiConfig();
  if (!config.localEnabled) return false;
  try {
    const response = await fetch(`${config.localUrl}/api/tags`, { signal: AbortSignal.timeout(2000) });
    const { models = [] } = await response.json();
    const wanted = config.localModel.includes(":") ? config.localModel : `${config.localModel}:latest`;
    return models.some((model) => model.name === wanted || model.model === wanted);
  } catch {
    return false;
  }
};
