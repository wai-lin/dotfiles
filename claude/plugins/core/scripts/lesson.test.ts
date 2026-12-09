import { expect, test, beforeEach } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let dir = "";
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), "lessons-"))));

const run = (args: string[], stdin = "") => {
  const r = Bun.spawnSync(["bun", join(import.meta.dir, "lesson.ts"), ...args], {
    env: { ...process.env, CLAUDE_LESSONS_DIR: dir, CLAUDE_LESSONS_CAP: "3" },
    stdin: new TextEncoder().encode(stdin),
  });
  return { code: r.exitCode, out: r.stdout.toString() + r.stderr.toString() };
};
const global = () => readFileSync(join(dir, "global.md"), "utf8").trim().split("\n");

test("add stops at the cap and explains how to make room", () => {
  for (const l of ["a", "b", "c"]) expect(run(["add", "-g", l]).code).toBe(0);
  const full = run(["add", "-g", "d"]);
  expect(full.code).toBe(1);
  expect(full.out).toContain("full (3/3)");
  expect(full.out).toContain("1. a");
  expect(global()).toEqual(["- a", "- b", "- c"]);
});

test("add skips an exact duplicate even when full", () => {
  for (const l of ["a", "b", "c"]) run(["add", "-g", l]);
  expect(run(["add", "-g", "A"]).out).toContain("already saved");
});

test("set cleans and dedupes like add", () => {
  expect(run(["set", "-g"], "- Use  X\nuse x\n\nb\n").code).toBe(0);
  expect(global()).toEqual(["- Use X", "- b"]);
});

test("replace rewrites one lesson in place", () => {
  for (const l of ["a", "b"]) run(["add", "-g", l]);
  expect(run(["replace", "-g", "2", "b merged with more"]).code).toBe(0);
  expect(global()).toEqual(["- a", "- b merged with more"]);
  expect(run(["replace", "-g", "5", "x"]).code).toBe(1);
});

test("rm takes several numbers, all from the original list", () => {
  for (const l of ["a", "b", "c"]) run(["add", "-g", l]);
  expect(run(["rm", "-g", "1", "3"]).code).toBe(0);
  expect(global()).toEqual(["- b"]);
  expect(run(["rm", "-g", "1", "9"]).code).toBe(1); // invalid number: nothing removed
  expect(global()).toEqual(["- b"]);
});

test("set replaces the scope, dedupes, and enforces the cap", () => {
  run(["add", "-g", "old"]);
  expect(run(["set", "-g"], "- x\ny\n\nx\n").code).toBe(0);
  expect(global()).toEqual(["- x", "- y"]);
  expect(run(["set", "-g"], "1\n2\n3\n4\n").code).toBe(1);
  expect(run(["set", "-g"], "\n").code).toBe(1); // never empties the scope
  expect(global()).toEqual(["- x", "- y"]);
});
