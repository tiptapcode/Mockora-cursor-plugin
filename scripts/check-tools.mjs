#!/usr/bin/env node
// Compares mcp-tools.json (name, scope, argument names, required arguments, confirm flag) with
// what the Mockora MCP server really exposes.
//
//   node scripts/check-tools.mjs <Mockora checkout>          # report differences (exit 1 on drift)
//   node scripts/check-tools.mjs <Mockora checkout> --write  # rewrite mcp-tools.json
//   node scripts/check-tools.mjs --list tools-list.json      # use a saved MCP tools/list result
//
// With a checkout, the built server (packages/mcp/dist/index.js) is started over stdio and asked
// for tools/list; nothing in the checkout is written. Build it first (npm run build:packages).
// Without a build it falls back to parsing the source, which only gives names and scopes.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const argv = process.argv.slice(2);
const write = argv.includes('--write');
const listIdx = argv.indexOf('--list');
const repo = argv.find((a, i) => !a.startsWith('--') && !(listIdx >= 0 && i === listIdx + 1));
if (!repo && listIdx < 0) {
  console.error('usage: node scripts/check-tools.mjs <path-to-Mockora> [--write] | --list <tools-list.json>');
  process.exit(2);
}

const SCOPE = /Needs the `(read|write|traffic|destructive)` token scope/;
const fromToolsList = (tools) =>
  tools.map((t) => {
    const props = Object.keys(t.inputSchema?.properties ?? {}).sort();
    return {
      name: t.name,
      // a tool answered by the MCP server itself (no API call) is listed as read
      scope: SCOPE.exec(t.description ?? '')?.[1] ?? (/needs no token scope/i.test(t.description ?? '') ? 'read' : 'unknown'),
      confirm: props.includes('confirm'),
      args: props,
      required: [...(t.inputSchema?.required ?? [])].sort()
    };
  });

function listFromServer(entry) {
  return new Promise((resolve, reject) => {
    // An unreachable loopback URL and no token: tools/list needs neither.
    const child = spawn(process.execPath, [entry], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, HOME: process.env.HOME, MOCKORA_API_URL: 'http://127.0.0.1:9', MOCKORA_TOKEN_FILE: '/nonexistent/mcp-token.json' }
    });
    let buf = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('MCP server did not answer tools/list within 15 s')); }, 15000);
    const send = (msg) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        const msg = JSON.parse(line);
        if (msg.id === 1) {
          send({ method: 'notifications/initialized' });
          send({ id: 2, method: 'tools/list', params: {} });
        } else if (msg.id === 2) {
          clearTimeout(timer);
          child.kill();
          resolve(msg.result.tools);
        }
      }
    });
    child.on('error', reject);
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check-tools', version: '1' } } });
  });
}

function listFromSource(dir) {
  const found = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts')).sort()) {
    const src = readFileSync(join(dir, f), 'utf8');
    const re = /defineTool\(\s*server,\s*client,\s*['"]([a-z_]+)['"],\s*\{([\s\S]*?)scope:\s*['"](read|write|traffic|destructive)['"]/g;
    for (const m of src.matchAll(re)) found.push({ name: m[1], scope: m[3] });
  }
  return found;
}

let found;
let full = true;
if (listIdx >= 0) {
  const raw = JSON.parse(readFileSync(argv[listIdx + 1], 'utf8'));
  found = fromToolsList(raw.tools ?? raw.result?.tools ?? raw);
} else {
  const dist = join(repo, 'packages/mcp/dist/index.js');
  const src = join(repo, 'packages/mcp/src');
  if (existsSync(dist)) {
    const built = statSync(dist).mtimeMs;
    const newer = existsSync(src) ? readdirSync(src, { recursive: true }).filter((f) => String(f).endsWith('.ts') && statSync(join(src, String(f))).mtimeMs > built) : [];
    if (newer.length) console.warn(`::warning::${dist} is older than ${newer.length} source file(s); rebuild for an exact check`);
    found = fromToolsList(await listFromServer(dist));
  } else if (existsSync(join(src, 'tools'))) {
    console.warn('::warning::no packages/mcp/dist build: comparing names and scopes only (build it to compare arguments)');
    found = listFromSource(join(src, 'tools'));
    full = false;
  } else {
    console.error(`${repo}: not a Mockora checkout (no packages/mcp)`);
    process.exit(2);
  }
}
const order = ['read', 'write', 'traffic', 'destructive'];
found.sort((a, b) => order.indexOf(a.scope) - order.indexOf(b.scope) || 0);

const current = JSON.parse(readFileSync('mcp-tools.json', 'utf8'));
if (write) {
  if (!full) { console.error('refusing to --write from source parsing (no argument data); build the MCP first'); process.exit(2); }
  writeFileSync('mcp-tools.json', JSON.stringify({ ...current, tools: found }, null, 2) + '\n');
  console.log(`mcp-tools.json: ${found.length} tools written`);
  process.exit(0);
}

const problems = [];
const byName = new Map(current.tools.map((t) => [t.name, t]));
const seen = new Set();
const same = (a = [], b = []) => a.length === b.length && a.every((x, i) => x === b[i]);
for (const t of found) {
  seen.add(t.name);
  const c = byName.get(t.name);
  if (!c) { problems.push(`+ ${t.name} (${t.scope}) is new in Mockora`); continue; }
  if (c.scope !== t.scope) problems.push(`~ ${t.name}: scope ${c.scope} -> ${t.scope}`);
  if (!full) continue;
  if (Boolean(c.confirm) !== t.confirm) problems.push(`~ ${t.name}: confirm ${Boolean(c.confirm)} -> ${t.confirm}`);
  if (!same(c.args, t.args)) problems.push(`~ ${t.name}: arguments [${(c.args ?? []).join(', ')}] -> [${t.args.join(', ')}]`);
  if (!same(c.required, t.required)) problems.push(`~ ${t.name}: required [${(c.required ?? []).join(', ')}] -> [${t.required.join(', ')}]`);
}
for (const t of current.tools) if (!seen.has(t.name)) problems.push(`- ${t.name} (${t.scope}) is gone from Mockora`);

if (problems.length) {
  console.error(`mcp-tools.json is out of date (Mockora exposes ${found.length} tools):`);
  for (const p of problems) console.error(`  ${p}`);
  console.error('Update the skills, then run with --write.');
  process.exit(1);
}
console.log(`mcp-tools.json matches Mockora (${found.length} tools${full ? ', with arguments, required and confirm' : ', names and scopes only'})`);
