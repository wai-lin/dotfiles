#!/usr/bin/env bun
// usage: bun new-plugin.ts <name> "<description>" — scaffold ~/dotfiles/claude/plugins/<name> (manifest, skill, scripts/) and list it in the dotfiles marketplace
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [name, description] = process.argv.slice(2);
if (!name || !description || !/^[a-z0-9][a-z0-9-]*$/.test(name)) {
  console.error('usage: bun new-plugin.ts <name> "<description>"   (name: lowercase, digits, dashes)');
  process.exit(1);
}

const claudeDir = join(realpathSync(import.meta.dir), "../../.."); // ~/dotfiles/claude
const dir = join(claudeDir, "plugins", name);
const marketFile = join(claudeDir, ".claude-plugin/marketplace.json");
if (existsSync(dir)) (console.error(`already exists: ${dir}`), process.exit(1));

const write = (rel: string, body: string) => {
  const p = join(dir, rel);
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, body);
};
write(".claude-plugin/plugin.json", JSON.stringify({ name, version: "0.1.0", description, author: { name: "Wai Lin" } }, null, 2) + "\n");
write(
  `skills/${name}/SKILL.md`,
  `---\nname: ${name}\ndescription: ${description} Use when working in a ${name} project.\n---\n\n# ${name}\n\nConventions and commands for ${name} projects.\n`,
);
write("scripts/.gitkeep", "");

const market = JSON.parse(readFileSync(marketFile, "utf8"));
market.plugins = [...market.plugins.filter((p: { name: string }) => p.name !== name), { name, source: `./plugins/${name}`, description }];
market.plugins.sort((a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name));
writeFileSync(marketFile, JSON.stringify(market, null, 2) + "\n");

console.log(`created ${dir}
listed in ${marketFile}
next:
  1. write skills/${name}/SKILL.md (and hooks/hooks.json if needed)
  2. claude plugin marketplace update dotfiles
  3. in a project: claude plugin install ${name}@dotfiles --scope project`);
