import { extraGraders } from "./grading-models";
export class PracticeError extends Error {}
export type Profile = {
  id: string;
  provider: string;
  model: string;
  key: string;
  url?: string;
};
export function profiles(grading=false): Profile[] {
  const env = process.env;
  const configured =
    env.LLM_PROVIDER?.trim().toLowerCase() ||
    (env.LLM_BASE_URL ? "compatible" : "openai");
  const selected = configured === "google" ? "gemini" : configured;
  const result: Profile[] = [];
  const providers = ["openai", "anthropic", "gemini", "compatible"];
  for (const provider of providers) {
    const primary = provider === selected;
    const prefix = provider === "compatible" ? "LLM" : provider.toUpperCase();
    const key =
      env[prefix + "_API_KEY"]?.trim() ||
      (provider === "openai" ? env.Open_AI_API_Key?.trim() : undefined) ||
      (provider === "gemini" ? env.Google_AI_Snowball_Studio?.trim() || env.GOOGLE_API_KEY?.trim() || env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() : undefined) ||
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
    const defaults =
      env[prefix + "_MODELS"]?.trim() ||
      (provider === "gemini" ? env.GOOGLE_MODELS?.trim() : undefined) ||
      (primary ? env.LLM_MODEL : undefined) ||
      (provider === "openai" ? "gpt-4.1-mini" : provider === "gemini" ? extraGraders("gemini").join(",") : "");
    const tiers = [env.LLM_FAST_MODEL, env.LLM_REVIEW_MODEL]
      .map((v) => v?.trim())
      .map((v) =>
        v?.startsWith(provider + "/")
          ? v.slice(provider.length + 1)
          : primary && !v?.includes("/")
            ? v
            : "",
      );
    const models = [...tiers, defaults, ...(grading ? extraGraders(provider) : [])].join(",");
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
export function profile(id?: string, grading=false) {
  const available = profiles(grading);
  const fast = process.env.LLM_FAST_MODEL?.trim();
  const chosen =
    id === undefined || id === ""
      ? fast
        ? available.find((p) => p.id === fast || p.model === fast)
        : available[0]
      : available.find((p) => p.id === id);
  if (!chosen)
    throw new PracticeError(
      "No matching model. Check your server model list, API key and base URL.",
    );
  return chosen;
}

export function reviewProfile(preferredId?: string) {
  const review = process.env.LLM_REVIEW_MODEL?.trim();
  if (!review) return profile(preferredId);
  return profile(
    profiles().find((p) => p.id === review || p.model === review)?.id ?? review,
  );
}
