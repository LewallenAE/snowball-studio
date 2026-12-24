"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { client } from "./login";
import { mentorLocationKey, type MentorLocation } from "./mentor-thread-store";
import { useMentorSize } from "./use-mentor-size";
import { MentorChat } from "./ask-mentor";
import type { MentorMode, MentorTarget } from "../lib/mentor-types";

type Point = { x: number; y: number };
type Bounds = Point & { width: number; height: number };
const size = 48;
const margin = 12;
const positionKey = "snowball.mentor.position.v1";

function viewport(): Bounds {
  const visual = window.visualViewport;
  return {
    x: visual?.offsetLeft ?? 0,
    y: visual?.offsetTop ?? 0,
    width: visual?.width ?? window.innerWidth,
    height: visual?.height ?? window.innerHeight,
  };
}
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(Math.max(lo, hi), Math.max(lo, n));

function fit(p: Point, box: Bounds): Point {
  return {
    x: clamp(p.x, box.x + margin, box.x + box.width - size - margin),
    y: clamp(p.y, box.y + margin, box.y + box.height - size - margin),
  };
}

export function FloatingMentor({
  title,
  target,
  scope,
  location,
}: {
  title: string;
  target: MentorTarget;
  scope: string;
  location: MentorLocation;
}) {
  const [box, setBox] = useState<Bounds | null>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<MentorMode>("fast");
  const dot = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const pressed = useRef<{
    id: number;
    start: Point;
    base: Point;
    moved: boolean;
    latest: Point;
  } | null>(null);
  const dragged = useRef(false);
  const panelId = useId();
  const instructionsId = useId();
  const point = box
    ? fit(position ?? { x: box.x + box.width, y: box.y + box.height }, box)
    : null;

  const session = client.useSession();
  const userId = session.data?.user.id;
  const { panelStyle, handleProps } = useMentorSize(point, box);

  useEffect(() => {
    const update = () => setBox(viewport());
    update();
    try {
      const stored = JSON.parse(localStorage.getItem(positionKey) ?? "null");
      if (Number.isFinite(stored?.x) && Number.isFinite(stored?.y))
        setPosition({ x: stored.x, y: stored.y });
    } catch {}
    window.addEventListener("resize", update);
    const visual = window.visualViewport;
    visual?.addEventListener("resize", update);
    visual?.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      visual?.removeEventListener("resize", update);
      visual?.removeEventListener("scroll", update);
    };
  }, []);

  useEffect(() => {
    if (open) panel.current?.focus({ preventScroll: true });
  }, [open]);

  const resume = JSON.stringify(location);
  useEffect(() => {
    if (!open) return;
    try {
      sessionStorage.setItem(mentorLocationKey, resume);
    } catch {}
  }, [open, resume]);

  function storePosition(p: Point) {
    try {
      localStorage.setItem(positionKey, JSON.stringify(p));
    } catch {}
  }
  function pointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || pressed.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const base = { x: rect.left, y: rect.top };
    pressed.current = {
      id: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      base,
      moved: false,
      latest: base,
    };
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pointerMove(e: PointerEvent<HTMLButtonElement>) {
    const p = pressed.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.start.x,
      dy = e.clientY - p.start.y;
    if (!p.moved && Math.hypot(dx, dy) < 7) return;
    p.moved = true;
    dragged.current = true;
    p.latest = fit({ x: p.base.x + dx, y: p.base.y + dy }, viewport());
    setPosition(p.latest);
  }
  function pointerEnd(e: PointerEvent<HTMLButtonElement>) {
    const p = pressed.current;
    if (!p || p.id !== e.pointerId) return;
    pressed.current = null;
    if (p.moved) storePosition(p.latest);
  }
  function close() {
    try {
      sessionStorage.removeItem(mentorLocationKey);
    } catch {}
    setOpen(false);
    dot.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className="mentor-widget"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      <button
        ref={dot}
        type="button"
        className="mentor-dot"
        aria-label="Ask Mentor"
        aria-controls={panelId}
        aria-expanded={open}
        aria-describedby={instructionsId}
        title="Ask Mentor · drag to move"
        style={
          point
            ? { left: point.x, top: point.y, right: "auto", bottom: "auto" }
            : undefined
        }
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerEnd}
        onPointerCancel={pointerEnd}
        onLostPointerCapture={pointerEnd}
        onClick={(e) => {
          if (e.detail !== 0 && dragged.current) {
            dragged.current = false;
            return;
          }
          if (open) close();
          else setOpen(true);
        }}
        onKeyDown={(e) => {
          if (!point || !box) return;
          const moves: Record<string, Point> = {
            ArrowUp: { x: 0, y: -24 },
            ArrowDown: { x: 0, y: 24 },
            ArrowLeft: { x: -24, y: 0 },
            ArrowRight: { x: 24, y: 0 },
          };
          const delta = moves[e.key];
          if (!delta) return;
          e.preventDefault();
          const next = fit({ x: point.x + delta.x, y: point.y + delta.y }, box);
          setPosition(next);
          storePosition(next);
        }}
      >
        <svg
          width="25"
          height="25"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 4.5h14a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H11L6 21v-3.5H5A2.5 2.5 0 0 1 2.5 15V7A2.5 2.5 0 0 1 5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="11" r="1" fill="currentColor" />
          <circle cx="12" cy="11" r="1" fill="currentColor" />
          <circle cx="16" cy="11" r="1" fill="currentColor" />
        </svg>
      </button>
      <span id={instructionsId} className="sr-only">
        Tap to open. Drag or press an arrow key to move.
      </span>
      <section
        ref={panel}
        id={panelId}
        role="dialog"
        aria-label="Ask Mentor"
        tabIndex={-1}
        className="mentor-panel"
        hidden={!open}
        style={panelStyle}
      >
        <MentorChat
          key={userId ? "account:" + userId : "guest"}
          scope={scope}
          account={!!userId}
          enabled={open && !session.isPending}
          title={title}
          target={target}
          close={close}
          mode={mode}
          setMode={setMode}
        />
        {handleProps && (
          <button {...handleProps}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
              <path
                d="M3 13 13 3M8 13l5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </section>
    </div>
  );
}
