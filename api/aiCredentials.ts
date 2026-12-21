export type AiConfig = {
  provider: "groq" | "gemini";
  apiKey: string;
  model: string;
  source: "managed" | "personal";
};

export function configuredAi(env: Record<string, string | undefined>): AiConfig | null {
  const provider = env.AI_PROVIDER === "gemini" ? "gemini" : "groq";
  const apiKey = (provider === "gemini" ? env.GEMINI_API_KEY : env.GROQ_API_KEY)?.trim();
  const model = env.AI_MODEL?.trim() || (provider === "groq" ? "openai/gpt-oss-120b" : "");
  if (!apiKey || !model) return null;
  return { provider, apiKey, model, source: "managed" };
}

export function suppliedAiConfig(provider: unknown, key: unknown, model: unknown): AiConfig | null {
  if (
    (provider !== "groq" && provider !== "gemini") ||
    typeof key !== "string" ||
    !key.trim() ||
    typeof model !== "string" ||
    !model.trim()
  )
    return null;
  return { provider, apiKey: key.trim(), model: model.trim(), source: "personal" };
}
