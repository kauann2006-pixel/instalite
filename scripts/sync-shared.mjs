#!/usr/bin/env node
// Copia /shared para dentro da extensão do Chrome (extensões não leem fora da própria pasta)
// e gera chrome-extension/shared/rules.js (as regras embutidas como fallback).
// O app de iPhone lê /shared direto (veja ios/project.yml), então não precisa de cópia.
//
//   node scripts/sync-shared.mjs          -> copia
//   node scripts/sync-shared.mjs --check  -> só confere (falha se estiver desatualizado)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRules } from './validate-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'shared');
const dest = join(root, 'chrome-extension', 'shared');
const check = process.argv.includes('--check');

const rulesText = readFileSync(join(src, 'rules.json'), 'utf8');
const rules = JSON.parse(rulesText);
const problems = validateRules(rules);
if (problems.length) {
  console.error('shared/rules.json tem problemas:\n - ' + problems.join('\n - '));
  process.exit(1);
}

const outputs = {
  'rules.json': rulesText,
  'early.js': readFileSync(join(src, 'early.js'), 'utf8'),
  'blocker.js': readFileSync(join(src, 'blocker.js'), 'utf8'),
  'rules.js':
    '// GERADO por scripts/sync-shared.mjs a partir de shared/rules.json. Não edite.\n' +
    'globalThis.__instaliteDefaultRules = ' + JSON.stringify(rules, null, 2) + ';\n',
};

let stale = [];
mkdirSync(dest, { recursive: true });
for (const [name, text] of Object.entries(outputs)) {
  const file = join(dest, name);
  const current = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (current === text) continue;
  if (check) stale.push('chrome-extension/shared/' + name);
  else writeFileSync(file, text);
}

if (check && stale.length) {
  console.error('Cópias desatualizadas (rode "npm run sync"):\n - ' + stale.join('\n - '));
  process.exit(1);
}
console.log(check ? 'shared/ e chrome-extension/shared/ estão em sincronia.' : 'Copiado para chrome-extension/shared/ (regras v' + rules.version + ').');
