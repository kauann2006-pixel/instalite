#!/usr/bin/env node
// Monta _site/ para o GitHub Pages:
//   rules.json  - as regras (validadas antes de publicar)
//   source.json - fonte do SideStore apontando para a última Release "ios-*" (se houver)
//   index.html  - uma página simples
// Usado por .github/workflows/pages.yml. Pode rodar localmente (sem source.json).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRules } from './validate-rules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
const rules = JSON.parse(readFileSync(join(root, 'shared', 'rules.json'), 'utf8'));
const problems = validateRules(rules);
if (problems.length) {
  console.error('rules.json inválido, nada publicado:\n - ' + problems.join('\n - '));
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'rules.json'), JSON.stringify(rules, null, 2) + '\n');
writeFileSync(join(out, '.nojekyll'), '');

const repo = process.env.GITHUB_REPOSITORY; // "usuario/instalite"
let sourceNote = 'Fonte do SideStore: ainda não há build do iPhone.';

async function latestIosRelease() {
  if (!repo) return null;
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.Authorization = 'Bearer ' + process.env.GH_TOKEN;
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=20`, { headers });
  if (!res.ok) return null;
  const list = await res.json();
  return list.find((r) => r.tag_name.startsWith('ios-') && !r.draft && r.assets.some((a) => a.name.endsWith('.ipa'))) || null;
}

const release = await latestIosRelease().catch(() => null);
if (release) {
  const ipa = release.assets.find((a) => a.name.endsWith('.ipa'));
  const owner = repo.split('/')[0];
  const pagesBase = `https://${owner.toLowerCase()}.github.io/${repo.split('/')[1]}`;
  const version = (/\b(\d+\.\d+\.\d+)\b/.exec(release.name || '') || [])[1] || '1.0.0';
  const build = release.tag_name.replace('ios-', '');
  // Formato de fonte do SideStore/AltStore.
  const source = {
    name: 'Calmo',
    identifier: `io.github.${owner.toLowerCase()}.calmo.source`,
    sourceURL: `${pagesBase}/source.json`,
    apps: [
      {
        name: 'Calmo',
        bundleIdentifier: 'com.seunome.calmo',
        developerName: owner,
        subtitle: 'Instagram, Facebook e X sem Reels nem feed infinito',
        localizedDescription: 'Instagram, Facebook e X com mensagens, perfis, busca e postagem — sem Reels, Explorar, feed infinito nem pop-ups para abrir o app.',
        iconURL: `https://raw.githubusercontent.com/${repo}/main/ios/App/Assets.xcassets/AppIcon.appiconset/icon-1024.png`,
        tintColor: 'D66034',
        versions: [
          {
            // Têm de bater com o Info.plist do .ipa (CFBundleShortVersionString /
            // CFBundleVersion = número do run, passado no ios.yml), senão o SideStore recusa.
            version,
            buildVersion: build,
            date: release.published_at,
            localizedDescription: release.body || '',
            downloadURL: ipa.browser_download_url,
            size: ipa.size,
            minOSVersion: '17.0',
          },
        ],
        appPermissions: { entitlements: [], privacy: {} },
      },
    ],
    news: [],
  };
  writeFileSync(join(out, 'source.json'), JSON.stringify(source, null, 2) + '\n');
  sourceNote = `Fonte do SideStore: <a href="source.json">source.json</a> (build ${build}).`;
}

writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Calmo</title><body style="font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 16px">
<h1>Calmo</h1><p>Regras publicadas: <a href="rules.json">rules.json</a> (versão ${rules.version}).</p>
<p>${sourceNote}</p></body></html>\n`,
);
console.log(`_site/ pronto (regras v${rules.version}${release ? ', fonte do SideStore incluída' : ''}).`);
