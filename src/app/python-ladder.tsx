"use client";

import { useState } from "react";
import { AskMentor } from "./ask-mentor";
import {
  ranks,
  twoSum,
  otherFamilies,
  type Rung,
} from "../content/python-ladder";

const families = [
  { name: "Two Sum & pair matching", rungs: twoSum },
  ...otherFamilies,
];

function Walkthrough({
  rung,
  onLesson,
  family,
  level,
}: {
  rung: Rung;
  family: number;
  level: number;
  onLesson: (id: string) => void;
}) {
  return (
    <>
      <div className="mentor-heading">
        <h2>{rung.title}</h2>
        <AskMentor
          title={rung.title}
          target={{ kind: "problem", family, level }}
        />
      </div>
      <p>{rung.prompt}</p>
      <p>
        <code>{rung.example}</code>
      </p>
      <h3>Prerequisites</h3>
      <ul>
        {rung.prerequisites.map(([id, skill]) => (
          <li key={id}>
            <button className="link" onClick={() => onLesson(id)}>
              {skill} ↗
            </button>
          </li>
        ))}
      </ul>
      <label className="dsa-label">
        Try it first <small>(scratchpad, not graded or saved)</small>
        <textarea
          spellCheck={false}
          placeholder="Write your approach or try the Python here…"
        />
      </label>
      <details>
        <summary>Hint · what changed?</summary>
        <p>{rung.change}</p>
      </details>
      <details>
        <summary>How to solve it · reasoning and trace</summary>
        <p>{rung.reasoning}</p>
        <p>
          <strong>Trace:</strong> {rung.trace}
        </p>
      </details>
      <details>
        <summary>Python solution · line by line</summary>
        <pre aria-label="Runnable Python solution">
          {rung.lines.map(([line]) => line).join("\n")}
        </pre>
        <ol className="dsa-lines">
          {rung.lines.map(([line, why], i) => (
            <li key={i}>
              <code>{line.trim()}</code>
              <span>{why}</span>
            </li>
          ))}
        </ol>
        <p>
          <strong>Complexity:</strong> {rung.cost}
        </p>
        <p>
          <strong>Common trap:</strong> {rung.trap}
        </p>
      </details>
      <details>
        <summary>Check your solution · test cases</summary>
        <pre>{rung.checks.join("\n")}</pre>
      </details>
    </>
  );
}

export function PythonLadder({
  family,
  level,
  setFamily,
  setLevel,
  onLesson,
}: {
  family: number;
  level: number;
  setFamily: (i: number) => void;
  setLevel: (i: number) => void;
  onLesson: (id: string) => void;
}) {
  const current = families[family];
  return (
    <div className="dsa-ladder" aria-label="Interview Problem Ladder">
      <h1>Interview Problem Ladder</h1>
      <p>
        Practice choosing an approach, not just typing the pattern. Try the
        prompt first, then reveal the reasoning or the full solution.
      </p>
      <label className="dsa-label">
        Problem family
        <select
          value={family}
          onChange={(e) => setFamily(Number(e.target.value))}
        >
          {families.map(({ name }, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="dsa-switch" role="group" aria-label="Problem difficulty">
        {current.rungs.map((_, i) => (
          <button
            key={ranks[i]}
            type="button"
            aria-pressed={level === i}
            onClick={() => setLevel(i)}
          >
            {ranks[i]}
          </button>
        ))}
      </div>
      <article key={family + "-" + level}>
        <small>{ranks[level].toUpperCase()}</small>
        <Walkthrough
          rung={current.rungs[level]}
          onLesson={onLesson}
          family={family}
          level={level}
        />
      </article>
      {level + 1 < current.rungs.length && (
        <button type="button" onClick={() => setLevel(level + 1)}>
          Next · {ranks[level + 1]} →
        </button>
      )}
    </div>
  );
}
