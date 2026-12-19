#!/usr/bin/env bun
// usage: bun rotation.ts next [--free] [--avoid a,b] | quota <model> | show
//
// Round robin over the OpenCode Go worker models in ../rotation.json (bench.ts writes it), so the
// work spreads over several rate limits instead of draining one.
//   next   print the next model and advance; --free picks only $0 models; --avoid skips models
//          (e.g. the ones a task already tried) unless nothing else is left
//   quota  record that <model> hit a limit: a paid model blocks every paid model (they share the
//          Go quota) for 5 hours, a free one blocks only itself for 15 minutes
//   show   the list, what is blocked, and what comes next
// Exit 10 from next: every model is blocked.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { homedir } from "node:os";

const LIST = join(import.meta.dir, "../rotation.json");
const STATE = join(homedir(), ".cache/conductor/rotation-state.json");
const PAID_BLOCK_MS = 5 * 3600_000;
const FREE_BLOCK_MS = 15 * 60_000;

type Entry = { model: string; free: boolean };
type State = { next: number; blocked: Record<string, number>; paidBlocked?: number };

export const models = (): Entry[] => (existsSync(LIST) ? JSON.parse(readFileSync(LIST, "utf8")).models : []);
const load = (): State => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { next: 0, blocked: {} });
const save = (s: State) => (mkdirSync(dirname(STATE), { recursive: true }), writeFileSync(STATE, JSON.stringify(s, null, 2) + "\n"));

const isBlocked = (e: Entry, s: State, now = Date.now()) =>
  (s.blocked[e.model] ?? 0) > now || (!e.free && (s.paidBlocked ?? 0) > now);

export function next(opts: { free?: boolean; avoid?: string[] } = {}): string | null {
  const list = models();
  const s = load();
  const usable = list.map((e, i) => ({ e, i })).filter(({ e }) => !isBlocked(e, s) && (!opts.free || e.free));
  if (!usable.length) return null;
  const fresh = usable.filter(({ e }) => !opts.avoid?.includes(e.model));
  const pool = fresh.length ? fresh : usable;
  // the first usable entry at or after the cursor, wrapping around
  const pick = pool.find(({ i }) => i >= s.next % list.length) ?? pool[0];
  s.next = pick.i + 1;
  save(s);
  return pick.e.model;
}

export function quota(model: string) {
  const s = load();
  const free = models().find((e) => e.model === model)?.free ?? /free|contributor/.test(model);
  if (free) s.blocked[model] = Date.now() + FREE_BLOCK_MS;
  else s.paidBlocked = Date.now() + PAID_BLOCK_MS;
  save(s);
}

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  const opt = (n: string) => (rest.includes(n) ? rest[rest.indexOf(n) + 1] : undefined);
  if (cmd === "next") {
    const m = next({ free: rest.includes("--free"), avoid: opt("--avoid")?.split(",") });
    if (!m) (console.error("every rotation model is blocked (quota); see: bun rotation.ts show"), process.exit(10));
    console.log(m);
  } else if (cmd === "quota" && rest[0]) {
    quota(rest[0]);
  } else if (cmd === "show") {
    const s = load();
    const now = Date.now();
    if (!models().length) console.log(`no ${LIST}: run bench.ts --write`);
    models().forEach((e, i) => {
      const until = Math.max(s.blocked[e.model] ?? 0, e.free ? 0 : s.paidBlocked ?? 0);
      const note = until > now ? `blocked until ${new Date(until).toLocaleTimeString()}` : "";
      console.log(`${i === s.next % models().length ? ">" : " "} ${e.model.padEnd(36)} ${e.free ? "free" : "paid"}  ${note}`);
    });
  } else {
    console.error("usage: bun rotation.ts next [--free] [--avoid a,b] | quota <model> | show");
    process.exit(1);
  }
}
