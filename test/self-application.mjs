#!/usr/bin/env node
/**
 * Self-application: the package's own prose answers to the package's own judges.
 *
 * This package sells two bans - judgement glyphs and emoji - and until now nothing pointed those
 * judges at the prose shipped beside them. `test/hygiene.mjs` walks what a host injects and refuses
 * builder leftovers; it never reads the READMEs. A README that demonstrates a banned glyph is the
 * same defect one level out: the rule arrives with an example of the thing it forbids, and the
 * example is what a reader copies.
 *
 * The scan reads the files rather than a rendered prompt, because the file is what a reader sees on
 * the repository page and in the npm listing.
 *
 * Two things it deliberately does not do. It does not walk `rules/`: the rule text names code points
 * by design, and `offendingGlyphs` already clears that form - it reads `U+2713` as a mention, not as
 * a glyph - so those files would pass anyway and would only add noise. And it does not walk `lib/`,
 * which is generated from `src/`.
 *
 * The coverage assertion is the same lesson `test/hygiene.mjs` learned: a scan that read one file
 * five times reports five clean files. Every document here must be present, and large enough that a
 * truncated one cannot pass by being empty.
 *
 * Usage: node test/self-application.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const mod = await import(pathToFileURL(path.join(ROOT, 'lib', 'index.js')).href);

let failures = 0;
let passes = 0;

function check(name, fn) {
  try {
    fn();
    passes += 1;
    console.log(`pass  ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL  ${name}\n      ${String(error.message).split('\n')[0]}`);
  }
}

/**
 * Every shipped document a reader can see, with the size below which it is treated as truncated
 * rather than short. NOTICE and LICENSE are legal text and only carry the glyph ban; the two
 * READMEs and the changelog carry the whole thing.
 */
const DOCUMENTS = [
  { file: 'README.md', floor: 20000 },
  { file: 'README.zh-CN.md', floor: 10000 },
  { file: 'CHANGELOG.md', floor: 40000 },
  { file: 'NOTICE', floor: 100 },
  { file: 'LICENSE', floor: 100 },
];

/**
 * A judge reports code points by name (`U+2713`), because naming is what keeps a notice from being
 * a second copy of the breach. A reader hunting the sentence needs the character back.
 */
function glyphOf(name) {
  return String.fromCodePoint(Number.parseInt(name.slice(2), 16));
}

/** The line each hit sits on, so a failure points at a sentence rather than at a file. */
function locate(text, names) {
  const lines = text.split('\n');
  return names.slice(0, 8).map((name) => {
    const index = lines.findIndex((line) => line.includes(glyphOf(name)));
    return index === -1 ? name : `${name} at line ${index + 1}`;
  }).join(', ');
}

const texts = new Map();

for (const { file, floor } of DOCUMENTS) {
  check(`${file} exists and was read`, () => {
    const full = path.join(ROOT, file);
    assert.ok(fs.existsSync(full), `${file} is missing; a scan that cannot read it proves nothing`);
    const text = fs.readFileSync(full, 'utf8');
    assert.ok(text.length >= floor, `${file} is ${text.length} characters, under the ${floor} floor: truncated?`);
    texts.set(file, text);
  });
}

// Coverage, stated out loud: the same text must not stand in for two documents, which is how a
// broken config read one locale three times and reported three clean ones in hygiene.
check('every document is its own text', () => {
  const sizes = DOCUMENTS.map(({ file }) => `${file}=${texts.get(file)?.length ?? 0}`);
  for (const { file } of DOCUMENTS) assert.ok(texts.has(file), `${file} never reached the scan`);
  const distinct = new Set(DOCUMENTS.map(({ file }) => texts.get(file)));
  assert.equal(distinct.size, DOCUMENTS.length, `expected ${DOCUMENTS.length} distinct texts, got ${sizes.join(' ')}`);
});

for (const { file } of DOCUMENTS) {
  check(`${file} carries no banned glyph`, () => {
    const text = texts.get(file);
    assert.ok(text !== undefined, `${file} was never read`);
    const hits = mod.offendingGlyphs(text);
    if (hits.length === 0) return;
    assert.fail(`carries ${hits.length} banned glyph(s): ${locate(text, hits)}`);
  });

  check(`${file} carries no emoji`, () => {
    const text = texts.get(file);
    assert.ok(text !== undefined, `${file} was never read`);
    const hits = mod.offendingEmoji(text);
    if (hits.length === 0) return;
    assert.fail(`carries ${hits.length} emoji: ${locate(text, hits)}`);
  });
}

// The judges have to be pointed at something: a package that shipped no prose would pass every
// assertion above by having nothing to judge.
check('the scan judged a real amount of text', () => {
  const total = [...texts.values()].reduce((sum, text) => sum + text.length, 0);
  assert.ok(total > 150000, `only ${total} characters were judged; the documents look truncated`);
});

console.log(`\n${failures === 0 ? `the package obeys its own rules (${passes})` : `${failures} self-application check(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
