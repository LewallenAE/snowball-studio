import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultMentorSize,
  mentorPanelGeometry,
  readMentorSize,
} from "../src/app/use-mentor-size";

test("desktop resize moves the free edges and clamps sizes inside the visual viewport", () => {
  const viewport = { x: 7, y: 15, width: 1280, height: 840 };
  const bottomRight = { x: 1227, y: 795 };
  const before = mentorPanelGeometry(bottomRight, viewport, defaultMentorSize);
  const after = mentorPanelGeometry(bottomRight, viewport, {
    width: 620,
    height: 640,
  });
  assert.equal(before.xDirection, -1);
  assert.equal(before.yDirection, -1);
  assert.equal(before.left + before.width, after.left + after.width);
  assert.equal(before.top + before.height, after.top + after.height);
  assert.equal(after.width - before.width, 180);
  assert.equal(after.height - before.height, 110);
  const maxed = mentorPanelGeometry(bottomRight, viewport, {
    width: 9999,
    height: 9999,
  });
  assert.ok(maxed.left >= viewport.x + 12);
  assert.ok(maxed.top >= viewport.y + 12);
  assert.ok(maxed.left + maxed.width <= viewport.x + viewport.width - 12);
  assert.ok(maxed.top + maxed.height <= viewport.y + viewport.height - 12);

  const topLeft = { x: 19, y: 27 };
  const small = mentorPanelGeometry(topLeft, viewport, { width: 2, height: 2 });
  const large = mentorPanelGeometry(topLeft, viewport, {
    width: 490,
    height: 620,
  });
  assert.equal(large.xDirection, 1);
  assert.equal(large.yDirection, 1);
  assert.equal(small.left, large.left);
  assert.equal(small.top, large.top);
  assert.equal(small.width, 320);
  assert.equal(small.height, 352);
});

test("short desktop viewports fall back to fitting the full viewport", () => {
  const viewport = { x: 5, y: 11, width: 1000, height: 235 };
  const point = { x: 235, y: 83 };
  const geometry = mentorPanelGeometry(point, viewport, defaultMentorSize);
  assert.equal(geometry.top, viewport.y + 12);
  assert.equal(geometry.height, viewport.height - 24);
  assert.equal(geometry.mobile, false);
});

test("mobile uses a viewport-sized sheet independent of desktop size or dot position", () => {
  const viewport = { x: 5, y: 42, width: 390, height: 340 };
  const result = mentorPanelGeometry({ x: 23, y: 75 }, viewport, {
    width: 620,
    height: 440,
  });
  assert.equal(result.mobile, true);
  assert.equal(result.left, viewport.x);
  assert.equal(result.width, viewport.width);
  assert.equal(result.top + result.height, viewport.y + viewport.height);
  assert.ok(result.top > viewport.y);
});

test("reads stored dimensions safely", () => {
  assert.equal(readMentorSize(null), null);
  assert.equal(readMentorSize("{oops"), null);
  assert.equal(readMentorSize('{"width":null,"height":530}'), null);
  assert.deepEqual(readMentorSize('{"width":640,"height":600}'), {
    width: 640,
    height: 600,
  });
  assert.deepEqual(readMentorSize('{"width":9000,"height":2}'), {
    width: 920,
    height: 352,
  });
});
