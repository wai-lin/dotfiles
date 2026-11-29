#!/usr/bin/env bun
// PreToolUse(Bash): use the project's package manager instead of npm/npx.
// The project decides: package.json "packageManager", else its lockfile, else pnpm.
// Denies with the equivalent command so the agent retries it. Anything it can't parse is allowed.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { homedir } from "node:os";

export type PM = "npm" | "pnpm" | "bun" | "yarn";

const LOCKFILES: [string, PM][] = [
  ["pnpm-lock.yaml", "pnpm"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
  ["npm-shrinkwrap.json", "npm"],
];

// Walk up from dir to the repo root (or /): the nearest packageManager field or lockfile wins.
export function detect(dir: string): PM {
  for (let d = resolve(dir); ; d = dirname(d)) {
    const pkg = join(d, "package.json");
    if (existsSync(pkg)) {
      try {
        const name = String(JSON.parse(readFileSync(pkg, "utf8")).packageManager ?? "").split("@")[0];
        if (["npm", "pnpm", "bun", "yarn"].includes(name)) return name as PM;
      } catch {}
    }
    for (const [file, pm] of LOCKFILES) if (existsSync(join(d, file))) return pm;
    if (existsSync(join(d, ".git")) || dirname(d) === d) return "pnpm";
  }
}

// Split a shell command into simple commands, respecting quotes.
export function segments(cmd: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q: string | null = null;
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) {
      if (c === "\\" && q === '"') { cur += c + (cmd[++i] ?? ""); continue; }
      if (c === q) q = null;
      cur += c;
    } else if (c === "'" || c === '"') { q = c; cur += c; }
    else if (";&|\n()`".includes(c) || (c === "$" && cmd[i + 1] === "(")) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

const words = (seg: string) =>
  seg.split(/\s+/).map((w) => w.replace(/^(['"])(.*)\1$/, "$2")).filter((w, i, a) =>
    // drop leading VAR=value assignments
    !(a.slice(0, i + 1).every((x) => /^\w+=/.test(x))));

const INSTALL = new Set(["install", "i", "in", "isntall", "add"]);
const REMOVE = new Set(["uninstall", "un", "rm", "r", "remove", "unlink"]);
const UPDATE = new Set(["update", "up", "upgrade"]);
const RUN = new Set(["run", "run-script", "rum", "urn"]);
const LIFECYCLE = new Set(["test", "t", "tst", "start", "stop", "restart"]);
const EXEC = new Set(["exec", "x"]);
const GLOBAL = new Set(["-g", "--global", "--location=global"]);

const DLX: Record<PM, string> = { npm: "npx", pnpm: "pnpm dlx", bun: "bunx", yarn: "yarn dlx" };

// The command to use instead of one npm/npx invocation, or null to allow it.
export function replacement(argv: string[], pm: PM): string | null {
  const [bin, ...rest] = argv;
  const tool = bin.split("/").pop();
  if (tool === "npx") return pm === "npm" ? null : [DLX[pm], ...rest.filter((a) => a !== "-y" && a !== "--yes")].join(" ");
  if (tool !== "npm") return null;

  const sub = rest.find((a) => !a.startsWith("-"));
  const args = rest.slice(rest.indexOf(sub!) + 1);
  if ((INSTALL.has(sub!) || REMOVE.has(sub!)) && rest.some((a) => GLOBAL.has(a))) {
    const pkgs = args.filter((a) => !a.startsWith("-"));
    if (REMOVE.has(sub!)) return `mise uninstall ${pkgs.map((p) => `npm:${p}`).join(" ")} (and drop it from mise config)`.trim();
    return `mise use -g ${pkgs.map((p) => `npm:${p}`).join(" ")}`.trim();
  }
  if (pm === "npm" || !sub) return null;

  const tail = args.join(" ");
  const line = (...p: string[]) => p.filter(Boolean).join(" ");
  if (INSTALL.has(sub)) {
    const pkgs = args.filter((a) => !a.startsWith("-"));
    if (!pkgs.length) return line(pm, "install", tail);
    const flags = args.map((a) => (a === "--save-dev" ? "-D" : a)).filter((a) => a !== "--save" && a !== "-S");
    return line(pm, "add", flags.join(" "));
  }
  if (sub === "ci") return line(pm, "install --frozen-lockfile", tail);
  if (REMOVE.has(sub)) return line(pm, "remove", tail);
  if (UPDATE.has(sub)) return line(pm, pm === "bun" ? "update" : "up", tail);
  if (RUN.has(sub)) return line(pm, "run", tail.replace(/^(\S+)\s+--\s+/, "$1 "));
  if (LIFECYCLE.has(sub)) return line(pm, sub === "t" || sub === "tst" ? "test" : sub, tail.replace(/^--\s+/, ""));
  if (EXEC.has(sub)) return line(DLX[pm], tail.replace(/^--\s+/, ""));
  if (sub === "init" || sub === "create") return line(pm, sub, tail);
  return null; // view, info, search, whoami, ls, outdated, config, publish...: leave alone
}

// First problem in a full command, or null. `cd` segments move the directory for later ones.
export function check(cmd: string, cwd: string): string | null {
  let dir = cwd;
  for (const seg of segments(cmd)) {
    const argv = words(seg);
    if (!argv.length) continue;
    if (argv[0] === "cd" && argv[1]) {
      dir = resolve(dir, argv[1].replace(/^~(?=\/|$)/, homedir()));
      continue;
    }
    const tool = argv[0].split("/").pop();
    if (tool !== "npm" && tool !== "npx") continue;
    const pm = detect(dir);
    const alt = replacement(argv, pm);
    if (!alt) continue;
    const why = alt.startsWith("mise")
      ? "Global tools are managed by mise, not npm -g"
      : `This project uses ${pm} (from its packageManager field or lockfile, else the pnpm default)`;
    return `${why}: run \`${alt}\` instead of \`${argv.join(" ")}\`. If the project really uses npm, add "packageManager": "npm@<version>" to package.json.`;
  }
  return null;
}

if (import.meta.main) {
  const input = JSON.parse(await Bun.stdin.text());
  const cmd: string = input?.tool_input?.command ?? "";
  if (!/\bnp[mx]\b/.test(cmd)) process.exit(0);
  const reason = check(cmd, input?.cwd ?? process.cwd());
  if (reason)
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason },
      }),
    );
}
