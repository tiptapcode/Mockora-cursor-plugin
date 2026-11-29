#!/usr/bin/env node
// Validates the plugin layout: manifest, mcp.json pin, rule/skill/command front matter,
// the skills lint (name, description, sections, links, tool names vs mcp-tools.json),
// the secret scan, and (MCP spec §9/§10) that the pinned @mockora/mcp range exists on npm.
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
if (plugin.license !== 'MIT' || !existsSync('LICENSE')) fail('plugin.json: license must be MIT with a LICENSE file');
if (plugin.logo && !existsSync(plugin.logo)) fail(`plugin.json: logo ${plugin.logo} not found`);

const server = json('mcp.json').mcpServers?.mockora;
let pin = null;
if (!server) fail('mcp.json: missing mcpServers.mockora');
else {
  if (server.command !== 'npx') fail('mcp.json: command must be npx');
  pin = /^@mockora\/mcp@(\^\d+)$/.exec(server.args?.find((a) => a.startsWith('@mockora/mcp')) ?? '')?.[1];
  if (!pin) fail('mcp.json: args must pin @mockora/mcp@^<major>');
  // QA retest: the shipped default is desktop; an env block of unset ${env:...} placeholders
  // would reach the server as literals. The server variant lives in the README.
  if (server.env !== undefined) fail('mcp.json: the default is desktop and has no env block (server variant: README)');
}

for (const f of readdirSync('rules')) {
  const fm = frontMatter(`rules/${f}`);
  if (!/^description: .+/m.test(fm) || !/^alwaysApply: (true|false)$/m.test(fm)) fail(`rules/${f}: needs description and alwaysApply`);
  // QA M5: the safety rule (untrusted content, confirm) must always be in context
  if (f === 'mockora-safety.mdc' && !/^alwaysApply: true$/m.test(fm)) fail('rules/mockora-safety.mdc: must be alwaysApply: true');
}
// Skills lint (Agent Skills spec + this repo's conventions).
const TOOL_LIST = json('mcp-tools.json').tools ?? [];
const TOOLS = new Set(TOOL_LIST.map((t) => t.name));
if (TOOLS.size === 0) fail('mcp-tools.json: no tools listed');
// A snake_case word starting with a verb is treated as a tool reference, backticked or not.
const VERBS = 'get|list|create|update|delete|set|add|start|stop|restart|reset|rename|reorder|rotate|verify|clear|replace|export|import|fetch|read|remove|run|send|copy|move|patch|put|post|show|find|search|check|enable|disable|upload|download|open|close|record|replay|toggle|edit|modify|describe|inspect|query|count|create|make|write|save|load|sync|watch|poll|retry|cancel|revoke|resend|invite|accept';
const TOOL_REF = new RegExp(`(?<![\\w/.-])((?:${VERBS})_[a-z0-9]+(?:_[a-z0-9]+)*)(?![\\w-])`, 'g');
// Error reasons and other identifiers that start with a verb but are not tools.
const NOT_TOOLS = new Set(['import_too_large', 'rotate_in_studio']);
const used = new Set();
const lintToolRefs = (file, text) => {
  for (const m of text.matchAll(TOOL_REF)) {
    if (TOOLS.has(m[1])) used.add(m[1]);
    else if (!NOT_TOOLS.has(m[1])) fail(`${file}: ${m[1]} looks like a tool name but is not a Mockora MCP tool (see mcp-tools.json)`);
  }
};
const MARKER = /^\[redacted\]$/i;
// Example JSON: must parse; tool-argument examples (they carry environmentId) must fit one tool's
// arguments; a redaction marker is only allowed as a header row value ({ key, value }).
const lintJsonBlocks = (file, text) => {
  for (const m of text.matchAll(/```json\n([\s\S]*?)```/g)) {
    const line = text.slice(0, m.index).split('\n').length;
    let doc;
    try { doc = JSON.parse(m[1]); } catch (e) { fail(`${file}:${line}: example JSON does not parse (${e.message})`); continue; }
    const walk = (v, parent) => {
      if (typeof v === 'string' && MARKER.test(v) && !(parent && !Array.isArray(parent) && 'key' in parent)) {
        fail(`${file}:${line}: example uses a redaction marker as a matcher or value; only a header row read back may carry it`);
      } else if (v && typeof v === 'object') for (const c of Object.values(v)) walk(c, v);
    };
    walk(doc, null);
    if (doc && typeof doc === 'object' && !Array.isArray(doc) && 'environmentId' in doc && TOOL_LIST.some((t) => t.args)) {
      const keys = Object.keys(doc);
      const fits = TOOL_LIST.filter((t) => t.args && keys.every((k) => t.args.includes(k)));
      if (!fits.length) fail(`${file}:${line}: example arguments (${keys.join(', ')}) match no Mockora tool`);
    }
  }
};
const slug = (h) => h.trim().toLowerCase().replace(/[`*_~]/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');
const anchors = (path) => new Set([...readFileSync(path, 'utf8').matchAll(/^#{1,6}\s+(.+)$/gm)].map((h) => slug(h[1])));
const field = (fm, key) => {
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(fm);
  if (!m) return null;
  if (!/^[>|]-?\s*$/.test(m[1])) return m[1].trim().replace(/^["']|["']$/g, '');
  // folded / literal block: the indented lines that follow
  const rest = fm.slice(m.index + m[0].length + 1).split('\n');
  const lines = [];
  for (const l of rest) { if (/^\s+\S/.test(l)) lines.push(l.trim()); else if (l.trim()) break; }
  return lines.join(' ');
};
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
// Local links resolve, including #anchors; returns the set of linked skill-relative paths.
const lintLinks = (file, text, root) => {
  const linked = new Set();
  const dir = file.slice(0, file.lastIndexOf('/'));
  for (const m of text.matchAll(/\]\(([^)\s]+)\)|`((?:references|scripts|assets)\/[^`\s]+)`/g)) {
    const target = m[1] ?? m[2];
    if (/^[a-z]+:/.test(target)) continue;
    const [path, anchor] = target.split('#');
    const resolved = path ? `${dir}/${path}` : file;
    if (path) linked.add(`${dir}/${path}`.replace(`${root}/`, ''));
    if (!existsSync(resolved)) { fail(`${file}: links ${target}, which does not exist`); continue; }
    if (anchor && resolved.endsWith('.md') && !anchors(resolved).has(anchor)) fail(`${file}: links ${target}, but that heading does not exist`);
  }
  return linked;
};

for (const d of readdirSync('skills')) {
  const file = `skills/${d}/SKILL.md`;
  if (!existsSync(file)) { fail(`skills/${d}: missing SKILL.md`); continue; }
  const text = readFileSync(file, 'utf8');
  const fm = frontMatter(file);
  const name = field(fm, 'name');
  const desc = field(fm, 'description');
  if (name !== d) fail(`${file}: name must match the folder (${d})`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d) || d.length > 64) fail(`${file}: name must be lowercase-hyphen, at most 64 characters`);
  if (!desc) fail(`${file}: description required`);
  else {
    if (desc.length < 80 || desc.length > 1024) fail(`${file}: description must be 80-1024 characters (is ${desc.length})`);
    if (!/\bUse when\b/.test(desc)) fail(`${file}: description must say when to use it ("Use when ...")`);
  }
  const lines = text.split('\n').length;
  if (lines > 500) fail(`${file}: ${lines} lines; keep SKILL.md under 500 and move detail to references/`);
  // Section headings must be real level-2 headings (not ### and not a mention in prose).
  if (!/^## Workflow(:.*)?$/m.test(text)) fail(`${file}: missing a "## Workflow" heading`);
  if (!/^## Gotchas$/m.test(text)) fail(`${file}: missing a "## Gotchas" heading`);
  if (!/^## Verify$/m.test(text)) fail(`${file}: missing a "## Verify" heading`);
  // Every linked or mentioned local file exists; every reference file is linked from SKILL.md.
  const linked = lintLinks(file, text, `skills/${d}`);
  for (const sub of ['references', 'scripts', 'assets']) {
    if (!existsSync(`skills/${d}/${sub}`)) continue;
    for (const f of walk(`skills/${d}/${sub}`)) {
      const rel = f.slice(`skills/${d}/`.length);
      if (!linked.has(rel)) fail(`${file}: ${rel} is never linked from SKILL.md`);
      if (f.endsWith('.md') && f !== file) lintLinks(f, readFileSync(f, 'utf8'), `skills/${d}`);
    }
  }
  for (const f of [file, ...(existsSync(`skills/${d}/references`) ? walk(`skills/${d}/references`) : [])]) {
    const body = readFileSync(f, 'utf8');
    lintToolRefs(f, body);
    lintJsonBlocks(f, body);
  }
}
// Commands and agents: name + description front matter (Cursor plugin quality gates).
for (const dir of ['commands', 'agents']) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) {
    const fm = frontMatter(`${dir}/${f}`);
    if (field(fm, 'name') !== f.replace(/\.md$/, '') || !field(fm, 'description')) fail(`${dir}/${f}: needs name (matching the file) and description`);
    const body = readFileSync(`${dir}/${f}`, 'utf8');
    lintToolRefs(`${dir}/${f}`, body);
    lintJsonBlocks(`${dir}/${f}`, body);
  }
}
for (const f of readdirSync('rules')) lintToolRefs(`rules/${f}`, readFileSync(`rules/${f}`, 'utf8'));
// Coverage: every MCP tool appears in at least one skill, command or rule.
for (const t of TOOLS) if (!used.has(t)) fail(`no skill, command or rule mentions the ${t} tool`);

// No secrets in git (t141u): flag credential-looking strings in every tracked file.
const SECRET = /(Bearer [A-Za-z0-9._~+/-]{8,}|sk_(live|test)_[A-Za-z0-9]+|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_|AKIA[0-9A-Z]{16}|xox[abpr]-|-----BEGIN [A-Z ]*PRIVATE KEY|mk[a-z]?_[A-Za-z0-9]{8,}|:\/\/[^/:@\s${}]+:[^/@\s${}]+@|(password|passwd|secret|token|api[_-]?key|client_secret)["']?\s*[:=]\s*["'][^"'$\s{<[]{4,}["'])/i;
const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
for (const f of tracked) {
  if (/(^|\/)\.env(\.|$)/.test(f) && !f.endsWith('.env.example')) fail(`${f}: .env files must not be committed`);
  if (f === 'scripts/validate.mjs') continue;
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (SECRET.test(line)) fail(`${f}:${i + 1}: secret-like string (use an env var or a runtime value)`);
  });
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
