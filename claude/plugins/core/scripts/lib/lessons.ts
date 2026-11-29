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

export function readLessons(file: string): string[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => l.slice(2).trim());
}

export function writeLessons(file: string, lessons: string[]): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, lessons.map((l) => `- ${l}`).join("\n") + (lessons.length ? "\n" : ""));
}

export const pendingDir = () => join(lessonsDir(), ".pending");
