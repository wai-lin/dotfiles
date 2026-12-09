#!/usr/bin/env bun
// usage: bun lesson.ts add [-g] [-C dir] "<when X, do Y, not Z>" | replace [-g] [-C dir] <n> "<lesson>" | rm [-g] [-C dir] <n...> | set [-g] [-C dir] < lessons.txt | list [-C dir] — save and maintain lessons learned from past mistakes (project scope by default, -g for all projects; at most 25 per scope)
import { LESSON_CAP as CAP, MAX_LESSON_CHARS, lessonFile, normalizeLesson, readLessons, writeLessons } from "./lib/lessons.ts";

const args = process.argv.slice(2);
const cmd = args.shift();
let scope: "global" | "project" = "project";
let cwd = process.cwd();
const rest: string[] = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "-g") scope = "global";
  else if (args[i] === "-C") cwd = args[++i];
  else rest.push(args[i]);
}

const USAGE = 'usage: lesson.ts add [-g] [-C dir] "<lesson>" | replace [-g] [-C dir] <n> "<lesson>" | rm [-g] [-C dir] <n...> | set [-g] [-C dir] < lessons.txt | list [-C dir]';
const die = (msg: string): never => {
  console.error(msg);
  process.exit(1);
};
const numbered = (lessons: string[]) => lessons.map((l, i) => `${i + 1}. ${l}`).join("\n");

function clean(raw: string): string {
  const text = normalizeLesson(raw);
  if (text.length > MAX_LESSON_CHARS) die(`lesson too long (max ${MAX_LESSON_CHARS} chars): ${text.slice(0, 60)}…`);
  return text;
}

function lessonNumber(arg: string | undefined, lessons: string[]): number {
  const n = Number(arg);
  if (!Number.isInteger(n) || n < 1 || n > lessons.length) die(`no ${scope} lesson #${arg} (have ${lessons.length})`);
  return n - 1;
}

const file = lessonFile(scope, cwd);
const lessons = readLessons(file);
const flag = scope === "global" ? " -g" : "";

if (cmd === "add") {
  const text = clean(rest.join(" "));
  if (!text) die(USAGE);
  if (lessons.some((l) => l.toLowerCase() === text.toLowerCase())) {
    console.log(`already saved (${scope}): ${file}`);
  } else if (lessons.length >= CAP) {
    die(
      `not saved: ${scope} lessons are full (${lessons.length}/${CAP}). Make room first, then add again:\n` +
        `- one that covers the same ground: fold the new lesson into it with \`lesson.ts replace${flag} <n> "<merged lesson>"\` (no add needed)\n` +
        `- overlapping ones: merge them into one with replace, then \`lesson.ts rm${flag} <n...>\` the rest\n` +
        `- stale ones (the tool, repo or code now prevents the mistake, or the tool is gone): rm them\n` +
        `If none can go, the new lesson is worth less than every saved one: drop it.\n\n${numbered(lessons)}`,
    );
  } else {
    writeLessons(file, [...lessons, text]);
    console.log(`saved ${scope} lesson #${lessons.length + 1} (${lessons.length + 1}/${CAP}): ${file}`);
  }
} else if (cmd === "replace") {
  const i = lessonNumber(rest.shift(), lessons);
  const text = clean(rest.join(" "));
  if (!text) die(USAGE);
  const old = lessons[i];
  lessons[i] = text;
  writeLessons(file, lessons);
  console.log(`replaced ${scope} lesson #${i + 1}\n- was: ${old}\n- now: ${text}`);
} else if (cmd === "rm") {
  if (!rest.length) die(USAGE);
  // Validate all first, then remove from the highest number down so the others don't shift.
  const idx = [...new Set(rest.map((a) => lessonNumber(a, lessons)))].sort((a, b) => b - a);
  const removed = idx.map((i) => `#${i + 1}: ${lessons.splice(i, 1)[0]}`);
  writeLessons(file, lessons);
  console.log(`removed ${removed.length} ${scope} lesson(s), ${lessons.length}/${CAP} left:\n${removed.reverse().join("\n")}`);
} else if (cmd === "set") {
  // Replace the whole scope with stdin, one lesson per line ("- " optional). For consolidating in one step.
  // Same cleanup and case-insensitive dedupe as add, so set can't keep what add would refuse.
  const seen = new Set<string>();
  const next = (await Bun.stdin.text())
    .split("\n")
    .map(clean)
    .filter((l) => l && !seen.has(l.toLowerCase()) && seen.add(l.toLowerCase()));
  if (!next.length) die("no lessons on stdin: refusing to empty the scope (use rm to remove them one by one)");
  if (next.length > CAP) die(`${next.length} lessons is over the cap of ${CAP}: merge or drop more`);
  writeLessons(file, next);
  console.log(`set ${scope} lessons: ${lessons.length} -> ${next.length}/${CAP} (${file})`);
} else if (cmd === "list") {
  for (const s of ["global", "project"] as const) {
    const scopeFile = lessonFile(s, cwd);
    const scopeLessons = readLessons(scopeFile);
    console.log(`## ${s} (${scopeLessons.length}/${CAP}, ${scopeFile})`);
    console.log(scopeLessons.length ? numbered(scopeLessons) : "(none)");
  }
} else {
  die(USAGE);
}
