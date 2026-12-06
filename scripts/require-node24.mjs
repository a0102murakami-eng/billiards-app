export function requireNode24(version = process.versions.node) {
  if (version.split('.')[0] !== '24') throw new Error('Node.js 24 is required. Run node scripts/setup-node24.mjs and open a new VS Code terminal.');
}
requireNode24();
