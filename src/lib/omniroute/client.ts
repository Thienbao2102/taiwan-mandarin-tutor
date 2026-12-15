import OpenAI from "openai";

export const DEFAULT_OMNIROUTE_BASE_URL =
  "https://omniroute-production-840d4e3e.up.railway.app/v1";
export const DEFAULT_OMNIROUTE_MODEL = "auto";

export interface OmniRouteConfig {
  baseURL: string;
  apiKey: string;
  model: string;
  configured: boolean;
}

export function getOmniRouteConfig(): OmniRouteConfig {
  const baseURL = (
    process.env.OMNIROUTE_BASE_URL || DEFAULT_OMNIROUTE_BASE_URL
  ).replace(/\/+$/, "");
  const apiKey = (process.env.OMNIROUTE_API_KEY || "").trim();
  const model = (process.env.OMNIROUTE_MODEL || DEFAULT_OMNIROUTE_MODEL).trim();

  return {
    baseURL,
    apiKey,
    model,
    configured: apiKey.length > 0 && apiKey !== "your_omniroute_api_key_here",
  };
}

export function createOmniRouteClient(): {
  client: OpenAI;
  config: OmniRouteConfig;
} | null {
  const config = getOmniRouteConfig();
  if (!config.configured) {
    return null;
  }

  const client = new OpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    timeout: 45_000,
    maxRetries: 1,
  });

  return { client, config };
}

/**
 * Safely parses JSON returned by LLMs even if wrapped in markdown code fences.
 */
export function extractJsonObject<T>(rawText: string): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();

  const candidates = [trimmed];
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch?.[1]) {
    candidates.unshift(fenceMatch[1].trim());
  }

  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      // Try next candidate
    }
  }
  return null;
}
