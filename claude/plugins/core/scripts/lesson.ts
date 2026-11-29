#!/usr/bin/env bun
// usage: bun lesson.ts add [-g] [-C dir] "<when X, do Y, not Z>" | list [-C dir] | rm [-g] [-C dir] <n> — save, list or remove lessons learned from past mistakes (project scope by default, -g for all projects)
import { lessonFile, readLessons, writeLessons } from "./lib/lessons.ts";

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

const die = (msg: string): never => {
  console.error(msg);
  process.exit(1);
};

if (cmd === "add") {
  const text = rest.join(" ").replace(/\s+/g, " ").trim();
  if (!text) die('usage: lesson.ts add [-g] [-C dir] "<lesson>"');
  if (text.length > 300) die("lesson too long (max 300 chars): keep it to one line");
  const file = lessonFile(scope, cwd);
  const lessons = readLessons(file);
  if (lessons.some((l) => l.toLowerCase() === text.toLowerCase())) {
    console.log(`already saved (${scope}): ${file}`);
  } else {
    writeLessons(file, [...lessons, text]);
    console.log(`saved ${scope} lesson #${lessons.length + 1}: ${file}`);
  }
} else if (cmd === "list") {
  for (const s of ["global", "project"] as const) {
    const file = lessonFile(s, cwd);
    const lessons = readLessons(file);
    console.log(`## ${s} (${file})`);
    console.log(lessons.length ? lessons.map((l, i) => `${i + 1}. ${l}`).join("\n") : "(none)");
  }
} else if (cmd === "rm") {
  const n = Number(rest[0]);
  const file = lessonFile(scope, cwd);
  const lessons = readLessons(file);
  if (!Number.isInteger(n) || n < 1 || n > lessons.length) die(`no ${scope} lesson #${rest[0]} (have ${lessons.length})`);
  const [removed] = lessons.splice(n - 1, 1);
  writeLessons(file, lessons);
  console.log(`removed ${scope} lesson #${n}: ${removed}`);
} else {
  die('usage: lesson.ts add [-g] [-C dir] "<lesson>" | list [-C dir] | rm [-g] [-C dir] <n>');
}
