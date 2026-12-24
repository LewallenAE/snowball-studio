"use client";

import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type PointerEvent,
} from "react";

type Point = { x: number; y: number };
type Dimensions = { width: number; height: number };
type Bounds = Point & Dimensions;
type Direction = 1 | -1;

export const mentorSizeKey = "snowball.mentor.size.v1";
export const defaultMentorSize: Dimensions = { width: 440, height: 530 };
const minWidth = 320;
const minHeight = 352;
const maxWidth = 920;
const maxHeight = 800;
const sheetBreakpoint = 640;
const dotSize = 48;
const margin = 12;
const gap = 10;

const bound = (value: number, minimum: number, maximum: number) =>
  Math.min(maximum, Math.max(Math.min(minimum, maximum), value));

export function readMentorSize(raw: string | null): Dimensions | null {
  try {
    const size = JSON.parse(raw ?? "null");
    if (Number.isFinite(size?.width) && Number.isFinite(size?.height)) {
      return {
        width: bound(size.width, minWidth, maxWidth),
        height: bound(size.height, minHeight, maxHeight),
      };
    }
  } catch {
    // An invalid preference should never prevent the panel from opening.
  }
  return null;
}

export function mentorPanelGeometry(
  point: Point,
  viewport: Bounds,
  preference: Dimensions,
) {
  const mobile = viewport.width <= sheetBreakpoint;
  if (mobile) {
    const height = Math.max(
      0,
      Math.min(viewport.height - 8, Math.max(380, viewport.height * 0.83), 680),
    );
    return {
      left: viewport.x,
      top: viewport.y + viewport.height - height,
      width: viewport.width,
      height,
      mobile: true,
      xDirection: 1 as const,
      yDirection: 1 as const,
    };
  }

  const leftEdge = viewport.x + margin;
  const rightEdge = viewport.x + viewport.width - margin;
  // The edge nearest the launcher stays fixed while the opposite corner moves.
  const xDirection: Direction =
    point.x + dotSize / 2 < viewport.x + viewport.width / 2 ? 1 : -1;
  const anchorX = xDirection === 1 ? point.x : point.x + dotSize;
  const maxVisibleWidth = Math.max(
    0,
    xDirection === 1 ? rightEdge - anchorX : anchorX - leftEdge,
  );
  const width = bound(
    preference.width,
    minWidth,
    Math.min(maxWidth, maxVisibleWidth),
  );

  const topEdge = viewport.y + margin;
  const bottomEdge = viewport.y + viewport.height - margin;
  const above = point.y - gap - topEdge;
  const below = bottomEdge - point.y - dotSize - gap;
  const yDirection: Direction = below > above ? 1 : -1;
  const chooseFullHeight = Math.max(above, below) < minHeight;
  const anchorY =
    yDirection === 1
      ? chooseFullHeight
        ? topEdge
        : point.y + dotSize + gap
      : chooseFullHeight
        ? bottomEdge
        : point.y - gap;
  const maxVisibleHeight = Math.max(
    0,
    yDirection === 1 ? bottomEdge - anchorY : anchorY - topEdge,
  );
  const height = bound(
    preference.height,
    minHeight,
    Math.min(maxHeight, maxVisibleHeight),
  );

  return {
    left: xDirection === 1 ? anchorX : anchorX - width,
    top: yDirection === 1 ? anchorY : anchorY - height,
    width,
    height,
    mobile: false,
    xDirection,
    yDirection,
  };
}

function writeMentorSize(size: Dimensions) {
  try {
    localStorage.setItem(mentorSizeKey, JSON.stringify(size));
  } catch {
    // Keep resizing available if storage is disabled.
  }
}

export function useMentorSize(point: Point | null, viewport: Bounds | null) {
  const [preference, setPreference] = useState(defaultMentorSize);
  const drag = useRef<{
    id: number;
    start: Point;
    base: Dimensions;
    latest: Dimensions;
    xDirection: Direction;
    yDirection: Direction;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = readMentorSize(localStorage.getItem(mentorSizeKey));
      if (saved) setPreference(saved);
    } catch {
      // Use the default when storage is unavailable.
    }
  }, []);

  const geometry =
    point && viewport ? mentorPanelGeometry(point, viewport, preference) : null;
  const panelStyle: CSSProperties | undefined = geometry
    ? {
        left: geometry.left,
        top: geometry.top,
        width: geometry.width,
        height: geometry.height,
        ...(geometry.mobile
          ? { borderRadius: "14px 14px 0 0", zIndex: 52 }
          : {}),
      }
    : undefined;
  const result: {
    panelStyle?: CSSProperties;
    handleProps?: ButtonHTMLAttributes<HTMLButtonElement>;
  } = { panelStyle };

  if (!point || !viewport || !geometry || geometry.mobile) return result;

  const { xDirection, yDirection } = geometry;
  function applySize(next: Dimensions) {
    // Commit only the applied dimensions; a lost capture after a click must not
    // overwrite the saved preference just because the viewport is smaller.
    const { width, height } = mentorPanelGeometry(point!, viewport!, next);
    setPreference({ width, height });
    return { width, height };
  }
  function finishResize(event: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== event.pointerId) return;
    const { latest, moved } = drag.current;
    drag.current = null;
    if (moved) writeMentorSize(latest);
  }

  result.handleProps = {
    type: "button",
    className:
      "mentor-resize " +
      (xDirection === 1 ? "mentor-resize-right " : "mentor-resize-left ") +
      (yDirection === 1 ? "mentor-resize-bottom" : "mentor-resize-top"),
    "aria-label": "Resize mentor window. Use arrow keys to resize.",
    title: "Drag or use arrow keys to resize",
    onPointerDown(event) {
      if (!event.isPrimary || event.button !== 0 || drag.current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const base = { width: geometry.width, height: geometry.height };
      drag.current = {
        id: event.pointerId,
        start: { x: event.clientX, y: event.clientY },
        base,
        latest: base,
        xDirection,
        yDirection,
        moved: false,
      };
    },
    onPointerMove(event) {
      const resize = drag.current;
      if (!resize || resize.id !== event.pointerId) return;
      const dx = event.clientX - resize.start.x;
      const dy = event.clientY - resize.start.y;
      if (!resize.moved && Math.hypot(dx, dy) < 2) return;
      resize.moved = true;
      resize.latest = applySize({
        width: resize.base.width + dx * resize.xDirection,
        height: resize.base.height + dy * resize.yDirection,
      });
    },
    onPointerUp: finishResize,
    onPointerCancel: finishResize,
    onLostPointerCapture: finishResize,
    onKeyDown(event) {
      const delta = event.shiftKey ? 8 : 24;
      const directions: Record<string, Point> = {
        ArrowLeft: { x: -delta, y: 0 },
        ArrowRight: { x: delta, y: 0 },
        ArrowUp: { x: 0, y: -delta },
        ArrowDown: { x: 0, y: delta },
      };
      const move = directions[event.key];
      if (!move) return;
      event.preventDefault();
      writeMentorSize(
        applySize({
          width: geometry.width + move.x * xDirection,
          height: geometry.height + move.y * yDirection,
        }),
      );
    },
  };
  return result;
}
