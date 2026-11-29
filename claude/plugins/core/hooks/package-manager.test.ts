import { afterAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, detect, replacement, segments } from "./package-manager.ts";

const root = mkdtempSync(join(tmpdir(), "pm-hook-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

function project(name: string, files: Record<string, string>) {
  const dir = join(root, name);
  mkdirSync(join(dir, ".git"), { recursive: true });
  for (const [f, c] of Object.entries(files)) writeFileSync(join(dir, f), c);
  return dir;
}

const none = project("none", { "package.json": "{}" });
const npmLock = project("npmlock", { "package.json": "{}", "package-lock.json": "{}" });
const bun = project("bun", { "package.json": "{}", "bun.lock": "" });
const field = project("field", { "package.json": '{"packageManager":"npm@10.9.0"}', "pnpm-lock.yaml": "" });

test("detect: field beats lockfile, lockfile beats default", () => {
  expect(detect(none)).toBe("pnpm");
  expect(detect(npmLock)).toBe("npm");
  expect(detect(bun)).toBe("bun");
  expect(detect(field)).toBe("npm");
  mkdirSync(join(bun, "src"), { recursive: true });
  expect(detect(join(bun, "src"))).toBe("bun");
});

test("replacement maps npm commands", () => {
  const r = (c: string, pm: "pnpm" | "bun" | "npm" = "pnpm") => replacement(c.split(" "), pm);
  expect(r("npm i")).toBe("pnpm install");
  expect(r("npm install zod")).toBe("pnpm add zod");
  expect(r("npm i --save-dev vitest")).toBe("pnpm add -D vitest");
  expect(r("npm ci")).toBe("pnpm install --frozen-lockfile");
  expect(r("npm run build -- --watch")).toBe("pnpm run build --watch");
  expect(r("npm test")).toBe("pnpm test");
  expect(r("npx -y tsc --init")).toBe("pnpm dlx tsc --init");
  expect(r("npx tsc", "bun")).toBe("bunx tsc");
  expect(r("npm i -g typescript", "npm")).toBe("mise use -g npm:typescript");
  expect(r("npm view zod version")).toBeNull();
  expect(r("npm --version")).toBeNull();
  expect(r("npm i zod", "npm")).toBeNull();
});

test("segments respect quotes", () => {
  expect(segments(`echo "a; npm i" && npm ci | cat`)).toEqual([`echo "a; npm i"`, "npm ci", "cat"]);
});

test("check: only real npm invocations, cd moves the project", () => {
  expect(check("npm i", none)).toContain("pnpm install");
  expect(check("npm i", npmLock)).toBeNull();
  expect(check(`echo "npm i" && grep npm README.md`, none)).toBeNull();
  expect(check(`cd ${npmLock} && npm i`, none)).toBeNull();
  expect(check(`cd ${bun} && NODE_ENV=dev npm run dev`, npmLock)).toContain("bun run dev");
});
