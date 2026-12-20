import { meter, type Call } from "./cost";
import type { Chunk } from "../content/legacy";
import { lex } from "./leak-validator";

import { profile, PracticeError } from "./providers";
export { PracticeError };
class Retryable extends PracticeError {}
const format = {
  type: "json_schema",
  schema: {
    type: "object",
    properties: {
      scenario: { type: "string" },
      values: { type: "array", items: { type: "string" } },
    },
    required: ["scenario", "values"],
    additionalProperties: false,
  },
};
export async function ask(
  instruction: string,
  id?: string,
  retry = false,
  calls: Call[] = [],
) {
  const { provider, model, key, url: custom } = profile(id);
  const messages = [{ role: "user", content: instruction }];
  const [url, headers, body]: [string, Record<string, string>, object] =
    provider === "anthropic"
      ? [
          "https://api.anthropic.com/v1/messages",
          { "x-api-key": key, "anthropic-version": "2023-06-01" },
          {
            model,
            messages,
            max_tokens: retry ? 4096 : 2048,
            output_config: { format },
          },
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
            custom || "https://api.openai.com/v1/chat/completions",
            key ? { Authorization: "Bearer " + key } : {},
            custom
              ? { model, messages }
              : { model, messages, response_format: { type: "json_object" } },
          ];
  const send = async (payload: object) => {
    const entry: Call = {
      model: provider + "/" + model,
      input: null,
      output: null,
      usd: null,
      status: null,
    };
    calls.push(entry);
    const result = await fetch(url, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(16500),
      redirect: "error",
      cache: "no-store",
    });
    entry.status = result.status;
    return result;
  };
  let response = await send(body);
  if (
    provider === "anthropic" &&
    response.status === 400 &&
    /output_config|json_schema|structured output/i.test(await response.text())
  ) {
    response = await send({ model, messages, max_tokens: retry ? 4096 : 2048 });
  }
  if (!response.ok)
    throw new PracticeError(
      "Provider returned HTTP " +
        response.status +
        ". Check credentials, model and quota.",
    );
  const data = await response.json().catch(() => null);
  meter(calls.at(-1)!, data?.usage ?? data?.usageMetadata);
  if (!data) throw new Retryable("Provider returned an unreadable response.");
  if (data.stop_reason === "refusal")
    throw new PracticeError(
      "The model declined this drill. Try another model.",
    );
  if (
    data.stop_reason === "max_tokens" ||
    data.choices?.[0]?.finish_reason === "length"
  )
    throw new Retryable(
      "The model reached its output limit. Try a different model.",
    );
  const raw =
    data.choices?.[0]?.message?.content ??
    data.content
      ?.filter((b: { type?: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("") ??
    data.candidates?.[0]?.content?.parts
      ?.filter((b: { thought?: boolean }) => !b.thought)
      .map((b: { text: string }) => b.text)
      .join("");
  if (typeof raw !== "string" || !raw.trim())
    throw new Retryable("Provider returned no answer text. Try another model.");
  const start = raw.indexOf("{"),
    end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return {
        data: JSON.parse(raw.slice(start, end + 1)),
        model: provider + "/" + model,
      };
    } catch {}
  }
  throw new Retryable(
    "The provider failed to produce a JSON object. Try another model.",
  );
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
    throw new Retryable("Generated drill exceeded the lesson scope. Retry.");
  };
  if (!Array.isArray(values) || values.length !== example.length) invalid();
  // Discard incidental prose instead of rejecting an otherwise valid exercise.
  const context =
    typeof scenario === "string" &&
    /^[- A-Za-z0-9,.’'!?]{8,180}$/.test(scenario.trim()) &&
    !lex(scenario).some((t) => c.allowed.includes(t) && /^[A-Za-z]/.test(t))
      ? scenario.trim() + "\n"
      : "";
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
    prompt: context + c.name + " · " + fill(task),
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
export async function generate(c: Chunk, id?: string, calls: Call[] = []) {
  const choices = c.pattern.cases[0].map((_, i) =>
    canRename(c, i)
      ? "fresh descriptive lowerCamelCase name"
      : c.pattern.cases.map((row) => row[i]),
  );
  const instruction =
    "Write one realistic software drill as JSON only with scenario (one sentence of context, no code or requirements, 8-180 letters spaces commas periods only, no syntax names) and values (array of strings). Task template " +
    c.pattern.task +
    ". Each @number is a zero based slot. For each slot choose from the corresponding list or supply a fresh name as instructed. Keep names distinct. " +
    JSON.stringify(choices);
  const selected = profile(id).id;
  function assemble(data: unknown, model: string) {
    try {
      return { ...mutation(c, data), model, fallback: false };
    } catch (error) {
      if (!(error instanceof Retryable)) throw error;
      // Invalid substitutions never reach the solution. Reuse a complete curated case.
      const rep = c.reps[Math.floor(Math.random() * c.reps.length)];
      return {
        prompt: rep.prompt,
        solution: rep.answer,
        model,
        fallback: true,
      };
    }
  }
  try {
    const { data, model } = await ask(instruction, selected, false, calls);
    return assemble(data, model);
  } catch (error) {
    if (!(error instanceof Retryable)) throw error;
    const { data, model } = await ask(
      instruction +
        " Return only one JSON object. Use exactly " +
        choices.length +
        " strings for values. Do not explain or repeat syntax. Keep the scenario short.",
      selected,
      true,
      calls,
    );
    return assemble(data, model);
  }
}
