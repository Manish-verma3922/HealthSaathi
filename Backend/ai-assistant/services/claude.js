import Anthropic from "@anthropic-ai/sdk";
import { aiConfig } from "../config.js";

let client = null;
const getClient = () => {
  // Reads ANTHROPIC_API_KEY (or ANTHROPIC_AUTH_TOKEN) from the environment.
  if (!client) client = new Anthropic({ timeout: 90_000, maxRetries: 1 });
  return client;
};

export class ClaudeUnavailableError extends Error {}

// One Claude request that must answer with JSON matching `schema`.
// Throws ClaudeUnavailableError when Claude is not configured, declines, or fails,
// so callers can fall back to the rule-based engine.
export const askClaudeForJson = async ({ system, messages, schema, maxTokens = 8000, effort }) => {
  const config = aiConfig();
  if (!config.claudeEnabled) throw new ClaudeUnavailableError("Claude is not configured.");

  // If a safety classifier declines, Anthropic re-runs the request on its recommended
  // fallback model. Only some models accept this (not Haiku), so it is sent only for them.
  const fallback = /^claude-(opus-5|fable-5|sonnet-5-5)/.test(config.model)
    ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }
    : {};

  let response;
  try {
    response = await getClient().beta.messages.create({
      model: config.model,
      max_tokens: maxTokens,
      ...fallback,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages,
      output_config: {
        effort: effort || config.effort,
        format: { type: "json_schema", schema },
      },
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("AI assistant: Anthropic API key was rejected.");
    } else if (error instanceof Anthropic.RateLimitError) {
      console.error("AI assistant: Anthropic rate limit reached.");
    } else if (error instanceof Anthropic.APIError) {
      console.error(`AI assistant: Anthropic API error ${error.status}: ${error.message}`);
    } else {
      console.error("AI assistant: Claude request failed:", error.message);
    }
    throw new ClaudeUnavailableError("Claude request failed.");
  }

  if (response.stop_reason === "refusal") throw new ClaudeUnavailableError("Claude declined this request.");
  if (response.stop_reason === "max_tokens") throw new ClaudeUnavailableError("Claude's answer was cut off.");

  const text = response.content.filter((block) => block.type === "text").map((block) => block.text).join("");
  try {
    return JSON.parse(text);
  } catch {
    throw new ClaudeUnavailableError("Claude returned an unreadable answer.");
  }
};
