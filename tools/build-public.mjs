import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const output = join(root, 'dist')

// Only publish files on this list. esbuild embeds instrument.glb into echelon.js.
const publicFiles = [
  'index.html',
  'style.css',
  'config.js',
  'echelon.js',
  'assets/stem-echelon-emblem.svg',
  'assets/brands/pw-ioi-light.svg',
  'assets/brands/pw-ioi-dark.svg',
  'assets/laboratory.webp',
  'assets/members/member-01.webp',
  'assets/members/member-02.webp',
  'assets/members/member-03.webp',
  'assets/members/member-04.webp',
  'assets/members/member-05.webp',
  'assets/members/member-06.webp',
  'assets/members/member-07.webp',
  'assets/members/member-08.webp',
  'assets/members/member-09.webp',
  'assets/members/member-10.webp',
  'assets/members/member-11.webp',
  'assets/google-sans-latin-wght-normal.woff2',
  'assets/google-sans-code-latin-wght-normal.woff2',
  'assets/google-sans-symbols-wght-normal.woff2',
  'assets/Apache-2.0.txt',
  'assets/google-sans-LICENSE.txt',
  'assets/google-sans-code-LICENSE.txt',
  'assets/idb-LICENSE.txt',
  'assets/three-LICENSE.txt',
]

// Fail before replacing output when a required asset is missing.
for (const file of publicFiles) {
  if (!existsSync(join(root, file))) throw new Error('Required public file is missing: ' + file)
}

const html = readFileSync(join(root, 'index.html'), 'utf8')
const css = readFileSync(join(root, 'style.css'), 'utf8')
const references = [
  ...html.matchAll(/(?:src|href)\s*=\s*["'](assets\/[^"']+)["']/g),
  ...css.matchAll(/url\(\s*["']?(assets\/[^)'"\s]+)/g),
].map((m) => m[1].split(/[?#]/)[0])
for (const asset of new Set(references)) {
  if (!publicFiles.includes(asset)) throw new Error('Referenced asset missing from public allowlist: ' + asset)
}

rmSync(output, { recursive: true, force: true })
for (const file of publicFiles) {
  const target = join(output, file)
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(join(root, file), target)
}
console.log('Prepared dist/ with ' + publicFiles.length + ' approved public files.')
