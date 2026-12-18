// Purple guard (audit item 22): RentalHub palette is navy/blue/gold.
// Fails if a purple/violet/indigo colour creeps back into the app source.
// Run from repo root: node scripts/verify-no-purple.cjs
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const scanRoots = ['src', 'App.js', 'app.config.js', 'app.json'];
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.cjs', '.json']);

// Tailwind purple/violet/indigo/fuchsia shades previously found in the app,
// plus the named colour and the old theme token.
const forbidden = [
  /#8b5cf6\b/i, /#7c3aed\b/i, /#ede9fe\b/i, /#f3eeff\b/i,
  /#6366f1\b/i, /#4f46e5\b/i, /#4338ca\b/i, /#eef2ff\b/i,
  /#9333ea\b/i, /#a855f7\b/i, /#c084fc\b/i, /#6d28d9\b/i,
  /#5b21b6\b/i, /#d8b4fe\b/i, /#e9d5ff\b/i, /#f3e8ff\b/i,
  /#ddd6fe\b/i, /#c4b5fd\b/i, /#a78bfa\b/i, /#818cf8\b/i,
  /rgba?\(\s*139\s*,\s*92\s*,\s*246/i,
  /rgba?\(\s*124\s*,\s*58\s*,\s*237/i,
  /colors\.purple\b/,
  /['"]purple['"]/i,
  /\bpurple\s*:/i,
  /['"]violet['"]/i,
];

const files = [];
const walk = (entry) => {
  const full = path.join(root, entry);
  if (!fs.existsSync(full)) return;
  const stat = fs.statSync(full);
  if (stat.isDirectory()) {
    for (const child of fs.readdirSync(full)) walk(path.join(entry, child));
  } else if (extensions.has(path.extname(entry))) {
    files.push(full);
  }
};
scanRoots.forEach(walk);

const hits = [];
for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    if (forbidden.some((pattern) => pattern.test(line))) {
      hits.push(`${path.relative(root, file)}:${index + 1}: ${line.trim()}`);
    }
  });
}

if (hits.length) {
  console.error('Purple is not in the RentalHub palette (navy/blue/gold). Found:');
  hits.forEach((hit) => console.error('  ' + hit));
  process.exitCode = 1;
} else {
  console.log(`No purple/violet/indigo colours in ${files.length} app source files.`);
}
