// Defense in depth, not a promise to recognize every kind of secret.
// Keep actual outputs out of telemetry and preserve all non-sensitive test lines.
const hiddenUrl = "[REDACTED DATABASE URL]";
const localEndpoint =
  /\[REDACTED DATABASE URL; local endpoint (?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?\]/;

function maskDatabaseUrl(input: string) {
  try {
    const url = new URL(input);
    if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
      const endpoint = url.hostname + (url.port ? ":" + url.port : "");
      return `[REDACTED DATABASE URL; local endpoint ${endpoint}]`;
    }
  } catch {
    // A malformed URL may still contain secrets.
  }
  return hiddenUrl;
}

export function redactBossOutput(value: string) {
  return value
    .replace(/\bpostgres(?:ql)?:\/\/[^\s"'<>]+/gi, maskDatabaseUrl)
    .replace(
      /(\b(?:DATABASE_URL|PGPASSWORD|(?:[A-Z][A-Z0-9_]*_)?(?:DB_URL|PASSWORD|API_KEY|TOKEN|SECRET|DSN)|[A-Z][A-Z0-9_]*_PASS)[ \t]*[:=][ \t]*)((?:"[^"\r\n]*"|'[^'\r\n]*'|[^\r\n]+))/gi,
      (_, prefix: string, val: string) =>
        prefix + (localEndpoint.exec(val)?.[0] ?? "[REDACTED]"),
    );
}
