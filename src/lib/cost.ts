export interface Call {
  model: string;
  input: number | null;
  output: number | null;
  usd: number | null;
  status: number | null;
}
// Standard global API rates, USD per million tokens. https://platform.claude.com/docs/en/about-claude/pricing
const rates: Record<string, [number, number, number]> = {
  "openai/gpt-6-luna": [0.1, 0.5, 0.01],
  "openai/gpt-6.1-terra": [1, 5, 0.05],
  "anthropic/claude-haiku-5-5": [0.1, 0.5, 0.01],
  "anthropic/claude-sonnet-5-5": [2, 10, 0.1],
  "anthropic/claude-sonnet-4-6": [3, 15, 0.3],
  "anthropic/claude-haiku-4-5": [1, 5, 0.1],
  "anthropic/claude-sonnet-4-5": [3, 15, 0.3],
};
export function meter(call: Call, usage: Record<string, number> | undefined) {
  if (!usage) return;
  const input =
    usage.input_tokens ?? usage.prompt_tokens ?? usage.promptTokenCount;
  const output =
    usage.output_tokens ??
    usage.completion_tokens ??
    usage.candidatesTokenCount;
  if (
    !Number.isSafeInteger(input) ||
    !Number.isSafeInteger(output) ||
    input < 0 ||
    output < 0
  )
    return;
  const reads = usage.cache_read_input_tokens || 0,
    writes = usage.cache_creation_input_tokens || 0;
  call.input = input + reads + writes;
  call.output = output + (usage.thoughtsTokenCount || 0);
  const key = call.model.replace(/-\d{8}$/, "");
  const rate =
    key === "anthropic/claude-haiku-5-5" && call.input > 100000
      ? [0.5, 2.5, 0.05]
      : rates[key];
  const cached = Math.max(
    0,
    Math.min(
      input,
      (usage as { prompt_tokens_details?: { cached_tokens: number } })
        .prompt_tokens_details?.cached_tokens ?? 0,
    ),
  );
  if (rate)
    call.usd =
      (rate[0] * (input - cached + 1.25 * writes) +
        rate[1] * call.output +
        rate[2] * (reads + cached)) /
      1e6;
}
