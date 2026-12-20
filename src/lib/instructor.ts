import type { Chunk } from "../content/types";
import { lex } from "./leak-validator";

export class PracticeError extends Error {}
export async function ask(instruction: string) {
  const provider = process.env.LLM_PROVIDER?.trim().toLowerCase() || "openai";
  const model =
    process.env.LLM_MODEL?.trim() ||
    (provider === "openai" ? "gpt-4.1-mini" : "");
  const key = (
    {
      openai: process.env.OPENAI_API_KEY,
      anthropic: process.env.ANTHROPIC_API_KEY,
      gemini: process.env.GEMINI_API_KEY,
    } as Record<string, string | undefined>
  )[provider];
  if (!key || typeof key !== "string" || !model)
    throw new PracticeError("Configure the provider key and model on Vercel.");
  const messages = [{ role: "user", content: instruction }];
  const [url, headers, body]: [string, Record<string, string>, object] =
    provider === "anthropic"
      ? [
          "https://api.anthropic.com/v1/messages",
          { "x-api-key": key, "anthropic-version": "2023-06-01" },
          { model, messages, max_tokens: 500 },
        ]
      : provider === "gemini"
        ? [
            "https://generativelanguage.googleapis.com/v1beta/models/" +
              encodeURIComponent(model) +
              ":generateContent",
            { "x-goog-api-key": key },
            {
              contents: [{ parts: [{ text: instruction }] }],
              generationConfig: { responseMimeType: "application/json" },
            },
          ]
        : [
            "https://api.openai.com/v1/chat/completions",
            { Authorization: "Bearer " + key },
            { model, messages, response_format: { type: "json_object" } },
          ];
  const response = await fetch(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(18000),
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok)
    throw new PracticeError(
      "Provider returned HTTP " +
        response.status +
        ". Check credentials, model and quota.",
    );
  const data = await response.json();
  const raw =
    data.choices?.[0]?.message?.content ??
    data.content?.[0]?.text ??
    data.candidates?.[0]?.content?.parts?.[0]?.text;
  try {
    return { data: JSON.parse(raw), model: provider + "/" + model };
  } catch {
    throw new PracticeError("The model returned incomplete JSON. Retry.");
  }
}

// Keep the code pattern under curriculum control. Only substitute validated data.
export function mutation(c: Chunk, raw: unknown) {
  const { scenario, values } = (raw ?? {}) as {
    scenario: string;
    values: string[];
  };
  const { cases, task, syntax } = c.pattern;
  const example = cases[0];
  const invalid = () => {
    throw new PracticeError(
      "Generated drill exceeded the lesson scope. Retry.",
    );
  };
  if (
    typeof scenario !== "string" ||
    !/^[- A-Za-z0-9,.]{8,180}$/.test(scenario) ||
    !Array.isArray(values) ||
    values.length !== example.length
  )
    invalid();
  if (lex(scenario).some((t) => c.allowed.includes(t) && /^[A-Za-z]/.test(t)))
    invalid();
  const args = example.map((v, i) => {
    const next = values[i];
    if (typeof next !== "string") invalid();
    if (cases.some((row) => row[i] === next)) return next;
    if (
      !canRename(c, i) ||
      !/^[A-Za-z][A-Za-z0-9_]{0,28}$/.test(next) ||
      /^(class|return|if|else|func|def|go|import|var|const|for|while|break|type|defer|from|in|as|await|async|nil|true|false|let|default|select|table|group|order|user|where|join|map|range|package|switch|case|try|except|with|lambda|pass|and|or|not|is|None|True|False)$/i.test(
        next,
      )
    )
      invalid();
    return next;
  });
  if (new Set(args).size < new Set(example).size) invalid();
  const fill = (s: string) => s.replace(/@(\d)/g, (_, i) => args[Number(i)]);
  return {
    prompt: scenario + "\n" + c.name + " · " + fill(task),
    solution: fill(syntax),
  };
}
function canRename(c: Chunk, i: number) {
  return (
    ![
      "imp",
      "collections",
      "modelImport",
      "base",
      "tool",
      "sync",
      "work",
      "copy",
      "pair",
      "slicePy",
      "stride",
      "keyValue",
      "component",
      "instance",
      "tag",
      "props",
      "text",
      "member",
      "keyType",
      "dirs",
      "mod",
      "uv",
      "metadata",
    ].includes(c.id) &&
    c.pattern.cases.every((row) => /^[a-z][A-Za-z0-9_]*$/.test(row[i]))
  );
}
export async function generate(c: Chunk) {
  const choices = c.pattern.cases[0].map((_, i) =>
    canRename(c, i)
      ? "fresh descriptive lowerCamelCase name"
      : c.pattern.cases.map((row) => row[i]),
  );
  const { data, model } = await ask(
    "Write one realistic software drill as JSON only with scenario (one sentence of context, no code or requirements, 8-180 letters spaces commas periods only, no syntax names) and values (array of strings). Task template " +
      c.pattern.task +
      ". Each @number is a zero based slot. For each slot choose from the corresponding list or supply a fresh name as instructed. Keep names distinct. " +
      JSON.stringify(choices),
  );
  return { ...mutation(c, data), model };
}
