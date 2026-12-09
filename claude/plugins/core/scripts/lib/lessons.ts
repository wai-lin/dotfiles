// Shared helpers for the lessons store (lesson.ts and the core hooks).
// Lessons are local only, never in git: <base>/.claude/lessons/{global.md,projects/<key>.md}
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { basename, dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

// The Mac's home is mounted at the same path inside OrbStack, so /Users/<user>
// gives the Mac and dev one shared store. Override with CLAUDE_LESSONS_DIR.
export function lessonsDir(): string {
  if (process.env.CLAUDE_LESSONS_DIR) return process.env.CLAUDE_LESSONS_DIR;
  const mac = join("/Users", userInfo().username);
  return join(existsSync(mac) ? mac : homedir(), ".claude", "lessons");
}

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "";
}

// Same key on every machine: from the origin remote when there is one, else the repo/dir name.
export function projectKey(cwd: string): string {
  const remote = git(cwd, "config", "--get", "remote.origin.url");
  const name = remote
    ? remote.replace(/\.git$/, "").replace(/^.*[:/]([^/:]+\/[^/:]+)$/, "$1")
    : basename(git(cwd, "rev-parse", "--show-toplevel") || cwd);
  return name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "root";
}

export function lessonFile(scope: "global" | "project", cwd: string): string {
  const dir = lessonsDir();
  return scope === "global" ? join(dir, "global.md") : join(dir, "projects", `${projectKey(cwd)}.md`);
}

// Per scope, so every lesson stays in context and earns its place. The env override is for tests.
export const LESSON_CAP = Number(process.env.CLAUDE_LESSONS_CAP) || 25;
export const MAX_LESSON_CHARS = 300;

// One form for every way a lesson comes in: no list marker, single spaces, trimmed.
export const normalizeLesson = (raw: string) => raw.replace(/^\s*-\s+/, "").replace(/\s+/g, " ").trim();

export function readLessons(file: string): string[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => l.slice(2).trim());
}

// Everything under the store is private: dirs 0700, files 0600.
export function ensureDir(dir: string): string {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

export function writePrivate(file: string, text: string): void {
  ensureDir(dirname(file));
  writeFileSync(file, text, { mode: 0o600 });
}

export function writeLessons(file: string, lessons: string[]): void {
  writePrivate(file, lessons.map((l) => `- ${l}`).join("\n") + (lessons.length ? "\n" : ""));
}

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

export const pendingDir = () => join(lessonsDir(), ".pending"); // <session>.jsonl: failures not yet reviewed
export const stateDir = () => join(lessonsDir(), ".state"); // <session>.json: current turn's loop-guard counts
export const historyFile = (cwd: string) => join(lessonsDir(), ".history", `${projectKey(cwd)}.json`); // signature -> sessions

// Mask what changes between runs (quoted text, paths, numbers) so the same mistake gets the same key.
const mask = (s: string) =>
  s
    .replace(/(["'`])[^"'`]*\1/g, "<s>")
    .replace(/(?:~|\.{1,2})?\/[^\s:'",)]+/g, "<path>")
    .replace(/\b0x[0-9a-f]+\b|\d+/gi, "<n>")
    .replace(/\s+/g, " ")
    .trim();

// The command's first two words, after any leading `cd dir &&`.
export function commandHead(call: string): string {
  return call.replace(/^(\s*cd\s+\S+\s*(&&|;)\s*)+/, "").trim().split(/\s+/).slice(0, 2).join(" ");
}

// Commands whose failures are often just answers (no match, files differ), not mistakes.
const QUERY = /^(grep|rg|egrep|fgrep|test|\[|diff|cmp|which|command|type|pgrep|ls)$/;
export const isQuery = (tool: string, call: string) => tool === "Bash" && QUERY.test(commandHead(call).split(" ")[0] ?? "");

export function signature(tool: string, call: string, error: string): string {
  const lines = error.split("\n").map((l) => l.trim()).filter(Boolean);
  const line =
    lines.find((l) => /error|not found|no such|denied|failed|cannot|can't|invalid|unknown|missing|refused/i.test(l) && !/^exit code/i.test(l)) ??
    lines.find((l) => !/^exit code/i.test(l)) ??
    lines[0] ??
    "";
  const what = tool === "Bash" ? commandHead(call) : tool;
  return `${tool}|${mask(what)}|${mask(line).slice(0, 120)}`;
}
