// Defense in depth, not a promise to recognize every kind of secret.
// Keep actual outputs out of telemetry and preserve all non-sensitive test lines.
export function redactBossOutput(value: string) {
  return value
    .replace(/\bpostgres(?:ql)?:\/\/[^\s"'<>]+/gi, "[REDACTED DATABASE URL]")
    .replace(
      /(\b(?:DATABASE_URL|(?:[A-Z][A-Z0-9_]*_)?(?:DB_URL|PASSWORD|API_KEY|TOKEN|SECRET|DSN)|[A-Z][A-Z0-9_]*_PASS)[ \t]*[:=][ \t]*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\r\n]+)/gi,
      "$1[REDACTED]",
    );
}
