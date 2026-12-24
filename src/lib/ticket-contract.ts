import type { Chunk } from "../content/types";

// An exercise with a named schema, callable, request route or configuration
// contract cannot safely be joined to an independently renamed prerequisite.
export function hasNamedContract(chunk: Chunk) {
  return (
    /^ri[A-Z]/.test(chunk.id) ||
    /\b(?:CREATE TABLE|ALTER TABLE|REFERENCES|INSERT INTO|DELETE FROM|SELECT\b[^;\n]*\bFROM|UPDATE\s+[\w@.]+\s+SET)\b/i.test(
      chunk.syntax,
    ) ||
    /\b(?:func|def|class|type|struct|interface)\s+[\w@]+|\b(?:HandleFunc|ServeHTTP|PathValue)\(|\b(?:GET|POST|PATCH|DELETE) \/|\b(?:services:|DATABASE_URL:|NEXT_PUBLIC_)/.test(
      chunk.syntax,
    ) ||
    ["service", "steps", "client", "allow", "evict", "httpRequestLog"].includes(
      chunk.id,
    )
  );
}
