#!/usr/bin/env node
// Validates the plugin layout: manifest, mcp.json pin, rule/skill front matter,
// and (MCP spec §9/§10) that the pinned @mockora/mcp range exists on npm.
// The npm check warns until the package is published; STRICT_NPM=1 makes it fail.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const errors = [];
const fail = (m) => errors.push(m);
const json = (p) => {
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch (e) { fail(`${p}: ${e.message}`); return {}; }
};
const frontMatter = (p) => {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(readFileSync(p, 'utf8'));
  if (!m) { fail(`${p}: missing front matter`); return ''; }
  return m[1];
};

const plugin = json('.cursor-plugin/plugin.json');
for (const k of ['name', 'displayName', 'version', 'description', 'logo']) if (!plugin[k]) fail(`plugin.json: missing ${k}`);
if (plugin.logo && !existsSync(plugin.logo)) fail(`plugin.json: logo ${plugin.logo} not found`);

const server = json('mcp.json').mcpServers?.mockora;
let pin = null;
if (!server) fail('mcp.json: missing mcpServers.mockora');
else {
  if (server.command !== 'npx') fail('mcp.json: command must be npx');
  pin = /^@mockora\/mcp@(\^\d+)$/.exec(server.args?.find((a) => a.startsWith('@mockora/mcp')) ?? '')?.[1];
  if (!pin) fail('mcp.json: args must pin @mockora/mcp@^<major>');
  for (const [k, v] of Object.entries(server.env ?? {})) {
    if (!/^\$\{env:[A-Z_]+\}$/.test(v)) fail(`mcp.json: env ${k} must be an \${env:...} placeholder, never a literal`);
  }
}

for (const f of readdirSync('rules')) {
  const fm = frontMatter(`rules/${f}`);
  if (!/^description: .+/m.test(fm) || !/^alwaysApply: (true|false)$/m.test(fm)) fail(`rules/${f}: needs description and alwaysApply`);
}
for (const d of readdirSync('skills')) {
  const fm = frontMatter(`skills/${d}/SKILL.md`);
  if (!new RegExp(`^name: ${d}$`, 'm').test(fm) || !/^description:/m.test(fm)) fail(`skills/${d}: name must match folder, description required`);
}

if (pin) {
  try {
    const out = execFileSync('npm', ['view', `@mockora/mcp@${pin}`, 'version', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    if (!out) throw new Error('no matching version');
    console.log(`npm: @mockora/mcp@${pin} -> ${out}`);
  } catch {
    const msg = `npm: no published @mockora/mcp matches ${pin}`;
    if (process.env.STRICT_NPM === '1') fail(msg);
    else console.warn(`::warning::${msg} (not published yet; STRICT_NPM=1 makes this fail)`);
  }
}

if (errors.length) { for (const e of errors) console.error(`error: ${e}`); process.exit(1); }
console.log('plugin layout OK');
