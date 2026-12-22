import type { Call } from "../lib/cost";
import { useState, useEffect } from "react";
type Receipt = { label: string; calls: Call[]; time: string };
const key = "studio.costs.v1";
function total(calls: Call[]) {
  const unknown = calls.some((c) => c.usd === null);
  const known = calls.reduce((sum, c) => sum + (c.usd ?? 0), 0);
  return unknown && known === 0
    ? "Cost unavailable"
    : "$" + known.toFixed(7) + (unknown ? " + unpriced calls" : "");
}
export function useReceipts() {
  const [entries, set] = useState<Receipt[]>([]);
  useEffect(() => {
    function refresh() {
      try {
        set(JSON.parse(sessionStorage.getItem(key) || "[]"));
      } catch {}
    }
    refresh();
    window.addEventListener("studio-costs", refresh);
    return () => window.removeEventListener("studio-costs", refresh);
  }, []);
  function record(label: string, calls: Call[]) {
    let prior = entries;
    try {
      prior = JSON.parse(sessionStorage.getItem(key) || "[]");
    } catch {}
    const next = [
      { label, calls, time: new Date().toLocaleTimeString() },
      ...prior,
    ];
    set(next);
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event("studio-costs"));
    } catch {}
  }
  const latest = entries[0];
  const view = (
    <details className="receipt">
      <summary>
        {latest
          ? latest.label + " · " + total(latest.calls) + " · Details"
          : "View AI costs"}
      </summary>
      <p>
        Estimated model spend in this tab ·{" "}
        <strong>{total(entries.flatMap((e) => e.calls))}</strong>
      </p>
      <p>
        Standard API rates in USD. Local syntax checks, loading models and
        reading saved drills use no AI tokens. Hosting and database costs are
        excluded.
      </p>
      <div style={{ maxHeight: 280, overflow: "auto" }}>
        {entries.map((entry, i) => (
          <div key={i}>
            <strong>
              {entry.time} · {entry.label} · {total(entry.calls)}
            </strong>
            {entry.calls.map((c, j) => (
              <p key={j}>
                {j ? "Retry " + j : "Call 1"} · {c.model} · {c.input ?? "?"} in
                / {c.output ?? "?"} out · {total([c])}
                {c.status === 200 ? "" : " · " + (c.status ?? "Interrupted")}
              </p>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
  return { record, view };
}
