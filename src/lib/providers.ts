export class PracticeError extends Error {}
export type Profile = {
  id: string;
  provider: string;
  model: string;
  key: string;
  url?: string;
};
export function profiles(): Profile[] {
  const env = process.env;
  const selected =
    env.LLM_PROVIDER?.trim().toLowerCase() ||
    (env.LLM_BASE_URL ? "compatible" : "openai");
  const result: Profile[] = [];
  const providers = ["openai", "anthropic", "gemini", "compatible"];
  for (const provider of providers) {
    const primary = provider === selected;
    const prefix = provider === "compatible" ? "LLM" : provider.toUpperCase();
    const key =
      env[prefix + "_API_KEY"]?.trim() ||
      (primary && !env.LLM_BASE_URL ? env.LLM_API_KEY?.trim() : undefined);
    let url: string | undefined;
    if (provider === "compatible") {
      if (!env.LLM_BASE_URL) continue;
      try {
        const base = new URL(env.LLM_BASE_URL);
        const local =
          !env.VERCEL &&
          env.NODE_ENV !== "production" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
        if (
          base.username ||
          base.password ||
          base.search ||
          base.hash ||
          (!local && base.protocol !== "https:") ||
          (local && !["http:", "https:"].includes(base.protocol))
        )
          continue;
        if (!key && !local) continue;
        url = base.href.replace(/\/+$/, "") + "/chat/completions";
      } catch {
        continue;
      }
    } else if (!key) continue;
    const models =
      env[prefix + "_MODELS"] ||
      (primary ? env.LLM_MODEL : undefined) ||
      (provider === "openai" ? "gpt-4.1-mini" : "");
    for (const model of new Set(
      models
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )) {
      result.push({
        id: provider + "/" + model,
        provider,
        model,
        key: key || "",
        url,
      });
    }
  }
  return result.sort(
    (a, b) => Number(b.provider === selected) - Number(a.provider === selected),
  );
}
export function profile(id?: string) {
  const available = profiles();
  const chosen =
    id === undefined || id === ""
      ? available[0]
      : available.find((p) => p.id === id);
  if (!chosen)
    throw new PracticeError(
      "No matching model. Check your server model list, API key and base URL.",
    );
  return chosen;
}
