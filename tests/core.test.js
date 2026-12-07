import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDomain, isWithinWindow, estimateRecoveredHours } from "../src/core.js";

test("normalizes a pasted website to a domain", () => {
  assert.equal(normalizeDomain("https://www.Example.com/path?q=1"), "example.com");
});

test("handles a schedule that crosses midnight", () => {
  const late = new Date(2026, 11, 7, 23, 15);
  const early = new Date(2026, 11, 8, 5, 30);
  const day = new Date(2026, 11, 8, 12, 0);
  assert.equal(isWithinWindow("22:00", "06:30", late), true);
  assert.equal(isWithinWindow("22:00", "06:30", early), true);
  assert.equal(isWithinWindow("22:00", "06:30", day), false);
});

test("calculates estimated recovered time without inventing measurements", () => {
  assert.equal(estimateRecoveredHours(3, 7), 21);
  assert.equal(estimateRecoveredHours(-1, 7), 0);
});
