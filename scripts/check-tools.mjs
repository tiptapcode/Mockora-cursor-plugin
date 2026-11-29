#!/usr/bin/env node
// Compares mcp-tools.json with the tools a Mockora checkout registers
// (packages/mcp/src/tools/*.ts). Run after a Mockora MCP change:
//   node scripts/check-tools.mjs ../Mockora          # report differences
//   node scripts/check-tools.mjs ../Mockora --write  # rewrite mcp-tools.json
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const repo = process.argv[2];
if (!repo) { console.error('usage: node scripts/check-tools.mjs <path-to-Mockora> [--write]'); process.exit(2); }
const dir = join(repo, 'packages/mcp/src/tools');
if (!existsSync(dir)) { console.error(`${dir} not found`); process.exit(2); }

const found = [];
for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts') && !n.endsWith('.test.ts')).sort()) {
  const src = readFileSync(join(dir, f), 'utf8');
  const re = /defineTool\(\s*server,\s*client,\s*'([a-z_]+)',\s*\{([\s\S]*?)scope:\s*'(read|write|traffic|destructive)'/g;
  for (const m of src.matchAll(re)) found.push({ name: m[1], scope: m[3] });
}
const order = ['read', 'write', 'traffic', 'destructive'];
found.sort((a, b) => order.indexOf(a.scope) - order.indexOf(b.scope));

const current = JSON.parse(readFileSync('mcp-tools.json', 'utf8'));
const key = (t) => `${t.name}:${t.scope}`;
const have = new Set(current.tools.map(key));
const want = new Set(found.map(key));
const added = found.filter((t) => !have.has(key(t))).map(key);
const removed = current.tools.filter((t) => !want.has(key(t))).map(key);

if (process.argv.includes('--write')) {
  writeFileSync('mcp-tools.json', JSON.stringify({ ...current, tools: found }, null, 2) + '\n');
  console.log(`mcp-tools.json: ${found.length} tools written`);
} else if (added.length || removed.length) {
  console.error(`mcp-tools.json is out of date (Mockora registers ${found.length} tools)`);
  for (const a of added) console.error(`  + ${a}`);
  for (const r of removed) console.error(`  - ${r}`);
  process.exit(1);
} else console.log(`mcp-tools.json matches Mockora (${found.length} tools)`);
