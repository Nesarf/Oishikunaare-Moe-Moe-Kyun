#!/usr/bin/env node
/**
 * Corpus claims: a figure copied into prose must still equal the measurement it came from.
 *
 * `rules/corpus/<book>/formula.json` is the only truth about what the eight books measure. Every
 * other copy of those figures - the reminder pool, the rule text, the changelog - was written by
 * hand, and until this file existed nothing checked any of them against that truth.
 *
 * A second kind of quoted figure needed a second kind of source. The benches report what this
 * machine's own session store looks like, and both READMEs quote their first results. Those cannot
 * be recomputed: the store is not the same store, and both benches sample "the largest sessions", a
 * set that changes as sessions grow and older ones are retired. `rules/bench-baseline.json` records
 * that one measurement, and the claims at the end of the list hold the prose to the record.
 *
 * The cost of that gap is on the record. The brief computed adversative pairs as
 * `count * 10000 / sentences` and labelled the result "/1k", so every figure it printed was ten
 * times its real value; the hand-written reminders were copied from that output and carried the
 * same error through two releases. A second reminder read Spice and Wolf's total stock-phrase count
 * as a per-thousand rate. Both survived a full `npm run verify`, because every check that ran was
 * asking a different question.
 *
 * So this is narrow on purpose. It does not scan prose for numbers and guess what they mean. It
 * lists the claims that exist, states which measurement each one refers to, and fails when the
 * prose and the measurement disagree. A claim that stops being found in the prose is also a
 * failure, because a claim that quietly disappears takes its coverage with it - and so is a claim
 * whose anchor now matches twice, because only the first match is read and a second copy of the
 * sentence would keep whatever figure it liked.
 *
 * Usage: node test/corpus-claims.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { briefRules } from '../src/index.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CORPUS = path.join(ROOT, 'rules', 'corpus');
const REMINDERS = path.join(ROOT, 'rules', 'reminders', 'zh.json');
const RULES = path.join(ROOT, 'rules', 'zh.json');

/**
 * The Chinese numerals the prose actually uses. Kept as escapes because `check-ascii` owns this
 * file and a literal CJK character here would fail that scan.
 */
const DIGITS = {
  '\u96F6': 0, '\u4E00': 1, '\u4E8C': 2, '\u4E24': 2, '\u4E09': 3, '\u56DB': 4,
  '\u4E94': 5, '\u516D': 6, '\u4E03': 7, '\u516B': 8, '\u4E5D': 9,
};
const UNITS = { '\u5341': 10, '\u767E': 100, '\u5343': 1000 };
const NUMERAL = '[\u96F6\u4E00\u4E8C\u4E24\u4E09\u56DB\u4E94\u516D\u4E03\u516B\u4E5D\u5341\u767E\u5343\u70B9]+';

/**
 * The English words the English README uses for a count. It says "the five largest sessions" and
 * "the floor of three bare commands", so a reader that knew only digits and Han characters would
 * refuse to read the paragraph it was quoting.
 */
const WORD_DIGITS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/**
 * Read one figure, in whichever notation the prose chose: Arabic digits ("41.3"), an English word
 * ("five"), or Chinese numerals. "three point five" -> 3.5, "forty-one" -> 41.
 */
function parseNumeral(text) {
  if (/^[0-9]+(\.[0-9]+)?$/.test(text)) return Number(text);
  const word = text.toLowerCase();
  if (Object.hasOwn(WORD_DIGITS, word)) return WORD_DIGITS[word];
  // The English README groups thousands with commas: 1,469,947.
  if (/^[0-9]{1,3}(,[0-9]{3})+$/.test(text)) return Number(text.replaceAll(',', ''));
  const [head, tail] = text.split('\u70B9');
  let total = 0;
  let current = 0;
  for (const ch of head) {
    if (Object.hasOwn(DIGITS, ch)) {
      current = DIGITS[ch];
      continue;
    }
    if (Object.hasOwn(UNITS, ch)) {
      total += (current === 0 ? 1 : current) * UNITS[ch];
      current = 0;
      continue;
    }
    throw new Error(`unexpected numeral character ${ch} in "${text}"`);
  }
  const whole = total + current;
  if (tail === undefined) return whole;
  const fraction = [...tail].map((ch) => DIGITS[ch]).join('');
  if (fraction.includes('undefined')) throw new Error(`unreadable decimal in "${text}"`);
  return Number(`${whole}.${fraction}`);
}

/**
 * One measurement, read from the file that owns it.
 *
 * `formula.json` holds what the prose quotes about style. `manifest.json` holds the book's own
 * character count - 764,108 for Genji against the formula's 764,123, because the formula counts only
 * the characters left after whitespace is stripped from the body. Both are true; they answer
 * different questions, and a claim has to name which one it means.
 */
function shapeOf(book, source = 'formula') {
  // The baseline is a different kind of source: not a corpus this package measures, but a record of
  // one measurement of a session store, taken on the date it names. `book` then names which bench
  // rather than which book, and what comes back is that bench's recorded figures.
  if (source === 'baseline') {
    const record = path.join(ROOT, 'rules', 'bench-baseline.json');
    if (!fs.existsSync(record)) return null;
    return JSON.parse(fs.readFileSync(record, 'utf8'))[book] ?? null;
  }
  const file = path.join(CORPUS, book, source === 'manifest' ? 'manifest.json' : 'formula.json');
  if (!fs.existsSync(file)) return null;
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return source === 'manifest' ? { chars: raw.chars } : raw.book;
}

/** A rate per thousand sentences, rounded the way the prose rounds it. */
function rate(count, sentences) {
  return Math.round((count * 1000 * 10) / sentences) / 10;
}

/**
 * Every claim the prose makes about a measurement.
 *
 * Each entry names the files it is expected to appear in, the sentence it appears in, and the
 * measurement it must equal. `where` lists which corpus of prose to search: `reminders` for the
 * hand-written pool, `rules` for the generated rule text.
 */
const CLAIMS = [
  {
    id: 'bread adversative pair rate',
    where: ['reminders', 'rules', 'brief'],
    re: new RegExp(`\u9762\u5305\u4E0E\u81EA\u7531(?:\u662F)?\u6BCF\u5343\u53E5(${NUMERAL})\u6B21`),
    book: 'bread',
    expect: (s) => rate(s.adversativePairs, s.sentences),
    unit: 'per thousand sentences',
    precision: 1,
  },
  {
    id: 'spice stock phrase rate',
    where: ['reminders'],
    re: new RegExp(`\u72FC\u4E0E\u9999\u8F9B\u6599\u6BCF\u5343\u53E5\u6709(${NUMERAL})\u53E5\u5957\u8BED`),
    book: 'spice',
    expect: (s) => rate(s.stockPhrases, s.sentences),
    unit: 'per thousand sentences',
    // The prose rounds this one to a whole number ("forty-one"), which is a reading choice rather
    // than an error: 41.3 is 41 to the nearest sentence. What must not survive is a rate off by a
    // factor of ten, which no rounding can produce.
    precision: 0,
  },
  {
    id: 'bread stock phrase total',
    where: ['reminders'],
    re: new RegExp(`\u5168\u4E66(${NUMERAL})\u53E5\u5957\u8BED`),
    book: 'bread',
    expect: (s) => s.stockPhrases,
    unit: 'whole book',
  },
  {
    id: 'spice stock phrase total',
    where: ['reminders'],
    re: new RegExp(`\u72FC\u4E0E\u9999\u8F9B\u6599(${NUMERAL})\u53E5\u3002`),
    book: 'spice',
    expect: (s) => s.stockPhrases,
    unit: 'whole book',
  },
  // The changelog records history, so most of its figures are deliberately not checked: an entry
  // that says the brief once printed 35.0 is recording a past error, and 35.0 is what it should
  // say. Only sentences that state what a measurement IS get checked here, and they are found by
  // the verb rather than by being the newest entry - "runs to" and "a measurement of" are how this
  // changelog says "this is the current value", while "said 35.0" and "35.0 in Kropotkin" are how
  // it says "that was the old value".
  // The figure must be a decimal, not merely a run of the characters a decimal is made of. The
  // first version accepted `[0-9.]+`, and the changelog entry that documents this very rule then
  // quoted the phrase as "runs to ... per thousand" - the ellipsis matched, and the claim failed
  // trying to read a numeral made of dots. A rule quoted in prose is still prose the rule reads.
  {
    id: 'bread rate, stated as current in the changelog',
    where: ['changelog'],
    re: /runs to ([0-9]+\.[0-9]+) per thousand/,
    book: 'bread',
    expect: (s) => rate(s.adversativePairs, s.sentences),
    unit: 'per thousand sentences',
    precision: 1,
  },
  {
    id: 'spice rate, stated as current in the changelog',
    where: ['changelog'],
    re: /a measurement of ([0-9]+\.[0-9]+) passes/,
    book: 'spice',
    expect: (s) => rate(s.stockPhrases, s.sentences),
    unit: 'per thousand sentences',
    precision: 1,
  },
  // The README states six figures about the two shipped books in one sentence, and each one has a
  // phrase of its own around it, so no two claims compete for the same match.
  {
    id: 'genji character count in the readme',
    where: ['readme'],
    re: new RegExp(`\u6E90\u6C0F\u7269\u8BED\u5728 (\\d+) \u5B57\u91CC`),
    book: 'genji',
    source: 'manifest',
    expect: (s) => s.chars,
    unit: 'characters',
  },
  {
    id: 'genji adversative pair count in the readme',
    where: ['readme'],
    re: new RegExp(`\u300D(\\d+) \u6B21\u3001\u5957\u8BED`),
    book: 'genji',
    expect: (s) => s.adversativePairs,
    unit: 'whole book',
  },
  {
    id: 'genji stock phrase count in the readme',
    where: ['readme'],
    re: new RegExp(`\u5957\u8BED (\\d+) \u6B21\uFF0C\u51C9\u5BAB`),
    book: 'genji',
    expect: (s) => s.stockPhrases,
    unit: 'whole book',
  },
  {
    id: 'suzumiya character count in the readme',
    where: ['readme'],
    re: new RegExp(`\u51C9\u5BAB\u5728 (\\d+) \u5B57\u91CC\u662F`),
    book: 'suzumiya',
    source: 'manifest',
    expect: (s) => s.chars,
    unit: 'characters',
  },
  {
    id: 'suzumiya adversative pair count in the readme',
    where: ['readme'],
    re: new RegExp(`\u51C9\u5BAB\u5728 \\d+ \u5B57\u91CC\u662F (\\d+) \u6B21\u4E0E`),
    book: 'suzumiya',
    expect: (s) => s.adversativePairs,
    unit: 'whole book',
  },
  {
    id: 'suzumiya stock phrase count in the readme',
    where: ['readme'],
    re: new RegExp(`\u6B21\u4E0E (\\d+) \u6B21\uFF1B`),
    book: 'suzumiya',
    expect: (s) => s.stockPhrases,
    unit: 'whole book',
  },
  // The English README carries the same five figures in one sentence, with thousands grouped by
  // commas. Each claim uses enough of the sentence around its number to be the only match.
  {
    id: 'genji adversative pair count in the English readme',
    where: ['readmeEn'],
    re: /construction ([0-9,]+) times and stock/,
    book: 'genji',
    expect: (s) => s.adversativePairs,
    unit: 'whole book',
  },
  {
    id: 'genji stock phrase count in the English readme',
    where: ['readmeEn'],
    // The README wraps between "stock openers" and the figure, so whitespace here is not a space.
    re: /stock openers\s+([0-9,]+)\s+times\s+in/,
    book: 'genji',
    expect: (s) => s.stockPhrases,
    unit: 'whole book',
  },
  {
    id: 'genji character count in the English readme',
    where: ['readmeEn'],
    re: /stock openers\s+[0-9,]+\s+times\s+in\s+([0-9,]+)\s+characters/,
    book: 'genji',
    source: 'manifest',
    expect: (s) => s.chars,
    unit: 'characters',
  },
  {
    id: 'suzumiya adversative pair count in the English readme',
    where: ['readmeEn'],
    re: /series reaches ([0-9,]+) and/,
    book: 'suzumiya',
    expect: (s) => s.adversativePairs,
    unit: 'whole book',
  },
  {
    id: 'suzumiya stock phrase count in the English readme',
    where: ['readmeEn'],
    re: /series reaches [0-9,]+ and ([0-9,]+) in/,
    book: 'suzumiya',
    expect: (s) => s.stockPhrases,
    unit: 'whole book',
  },
  {
    id: 'suzumiya character count in the English readme',
    where: ['readmeEn'],
    re: /and [0-9,]+ in ([0-9,]+) - one habit/,
    book: 'suzumiya',
    source: 'manifest',
    expect: (s) => s.chars,
    unit: 'characters',
  },
  // The benches, whose figures record one measurement rather than a live truth. Same discipline, a
  // different kind of source: the eight books ship with the package, so their numbers are recomputed
  // on every run, while a session store does not ship and both benches sample "the largest sessions",
  // a set that changes as sessions grow and older ones are retired. `rules/bench-baseline.json`
  // records the measurement that was taken once, on the dates it names, and these claims hold the
  // prose to that record. Change a figure in a README and one of them fails; re-measure the machine
  // and they still pass, because the record is right to keep its own numbers. Whether the record can
  // still be reproduced is a separate question, and the record answers it itself.
  {
    id: 'session count in the thinking baseline, Chinese readme',
    where: ['readme'],
    re: /(\d+) \u6761\u4F1A\u8BDD/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.sessions,
    unit: 'sessions',
    precision: 0,
  },
  {
    id: 'reasoning message count in the thinking baseline, Chinese readme',
    where: ['readme'],
    re: /(\d+) \u6761\u5E26 reasoning/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.withReasoning,
    unit: 'messages',
    precision: 0,
  },
  {
    id: 'CJK share in the thinking baseline, Chinese readme',
    where: ['readme'],
    re: /CJK ([0-9]+\.[0-9]+)%/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.cjkPercent,
    unit: 'per cent of letters',
    precision: 1,
  },
  {
    id: 'Latin share in the thinking baseline, Chinese readme',
    where: ['readme'],
    re: /\u62C9\u4E01 ([0-9]+\.[0-9]+)%/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.latinPercent,
    unit: 'per cent of letters',
    precision: 1,
  },
  {
    id: 'how many sessions the rules baseline sampled, Chinese readme',
    where: ['readme'],
    re: new RegExp(`\uFF08(${NUMERAL})\u4E2A\u6700\u5927\u7684\u4F1A\u8BDD`),
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.limit,
    unit: 'sessions sampled',
    precision: 0,
  },
  {
    id: 'block count in the rules baseline, Chinese readme',
    where: ['readme'],
    re: /\uFF0C(\d+) \u5757\uFF09/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.blocks,
    unit: 'blocks',
    precision: 0,
  },
  {
    id: 'share carrying a banned glyph in the rules baseline, Chinese readme',
    where: ['readme'],
    re: /([0-9]+\.[0-9]+)% \u7684\u5757\u5E26\u8FC7/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.symbolBlocksPercent,
    unit: 'per cent of blocks',
    precision: 1,
  },
  {
    id: 'glyph density in the rules baseline, Chinese readme',
    where: ['readme'],
    re: /\u6BCF\u5343\u5B57 ([0-9]+\.[0-9]+) \u4E2A/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.glyphsPerThousandChars,
    unit: 'per thousand characters',
    precision: 2,
  },
  {
    id: 'share at the bare-command floor in the rules baseline, Chinese readme',
    where: ['readme'],
    re: /([0-9]+\.[0-9]+)% \u7684\u5757\u8FBE\u5230/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.tickBlocksPercent,
    unit: 'per cent of blocks',
    precision: 1,
  },
  {
    id: 'the bare-command floor itself, Chinese readme',
    where: ['readme'],
    re: new RegExp(`(${NUMERAL})\u6B21\u5355\u5B57\u547D\u4EE4`),
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.tickFloor,
    unit: 'bare commands',
    precision: 0,
  },
  {
    id: 'session count in the thinking baseline, English readme',
    where: ['readmeEn'],
    re: /over (\d+) sessions and/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.sessions,
    unit: 'sessions',
    precision: 0,
  },
  {
    id: 'reasoning message count in the thinking baseline, English readme',
    where: ['readmeEn'],
    // The README wraps between the figure and "reasoning messages", so whitespace here is not a space.
    re: /sessions\s+and\s+([0-9,]+)\s+reasoning messages/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.withReasoning,
    unit: 'messages',
    precision: 0,
  },
  {
    id: 'CJK share in the thinking baseline, English readme',
    where: ['readmeEn'],
    re: /([0-9]+\.[0-9]+)% CJK against/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.cjkPercent,
    unit: 'per cent of letters',
    precision: 1,
  },
  {
    id: 'Latin share in the thinking baseline, English readme',
    where: ['readmeEn'],
    re: /against ([0-9]+\.[0-9]+)% Latin/,
    book: 'thinking',
    source: 'baseline',
    expect: (s) => s.latinPercent,
    unit: 'per cent of letters',
    precision: 1,
  },
  {
    id: 'how many sessions the rules baseline sampled, English readme',
    where: ['readmeEn'],
    // Spelled out in English here, which is why the numeral reader knows the words.
    re: /the (\w+) largest sessions/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.limit,
    unit: 'sessions sampled',
    precision: 0,
  },
  {
    id: 'block count in the rules baseline, English readme',
    where: ['readmeEn'],
    re: /sessions, ([0-9,]+) blocks/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.blocks,
    unit: 'blocks',
    precision: 0,
  },
  {
    id: 'share carrying a banned glyph in the rules baseline, English readme',
    where: ['readmeEn'],
    re: /([0-9]+\.[0-9]+)% of blocks/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.symbolBlocksPercent,
    unit: 'per cent of blocks',
    precision: 1,
  },
  {
    id: 'glyph density in the rules baseline, English readme',
    where: ['readmeEn'],
    re: /at ([0-9]+\.[0-9]+) per thousand characters/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.glyphsPerThousandChars,
    unit: 'per thousand characters',
    precision: 2,
  },
  {
    id: 'share at the bare-command floor in the rules baseline, English readme',
    where: ['readmeEn'],
    re: /([0-9]+\.[0-9]+)% reached the floor/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.tickBlocksPercent,
    unit: 'per cent of blocks',
    precision: 1,
  },
  {
    id: 'the bare-command floor itself, English readme',
    where: ['readmeEn'],
    // The README wraps between "three" and "bare commands", so this is the same lesson as the
    // stock-opener claim above: whitespace in prose is not a space.
    re: /reached the floor of (\w+)\s+bare/,
    book: 'rules',
    source: 'baseline',
    expect: (s) => s.tickFloor,
    unit: 'bare commands',
    precision: 0,
  },
];

/** Load every body of prose, each as one searchable string. */
function loadProse() {
  const reminders = JSON.parse(fs.readFileSync(REMINDERS, 'utf8'));
  const rules = JSON.parse(fs.readFileSync(RULES, 'utf8'));
  return {
    reminders: reminders.lines.join('\n'),
    rules: rules.bannedSymbols,
    // The brief is re-injected every step and the full rules arrive once at the session opening.
    // They are two hand-written texts that talk about the same things, which is exactly how a
    // figure got corrected in one and left standing in the other. Both are prose to this test.
    brief: briefRules('zh'),
    // The changelog is prose too, but most of its figures are history rather than claims about the
    // present: an entry that says the brief once printed 35.0 is recording a past error. Only the
    // sentences whose verb states a current measurement are checked, and each claim above names
    // its own phrase.
    changelog: fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'),
    // The README states the two shipped books' sizes and counts, which is the reader's first and
    // sometimes only view of what the corpus measured.
    readme: fs.readFileSync(path.join(ROOT, 'README.zh-CN.md'), 'utf8'),
    readmeEn: fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'),
  };
}

/**
 * The same pattern in global form. `matchAll` refuses a non-global regexp, and the fresh copy keeps
 * `exec`'s lastIndex state out of the pattern every claim shares.
 */
function asGlobal(re) {
  return re.global ? re : new RegExp(re.source, `${re.flags}g`);
}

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

const prose = loadProse();
const shapes = new Map();

for (const claim of CLAIMS) {
  check(`${claim.id} matches "${claim.book}"`, () => {
    const key = `${claim.book}:${claim.source ?? 'formula'}`;
    if (!shapes.has(key)) shapes.set(key, shapeOf(claim.book, claim.source));
    const shape = shapes.get(key);
    if (shape === null) {
      // A book that is not on disk cannot be claimed about. The reminder must then be absent too,
      // rather than silently matched against nothing.
      const found = claim.where.filter((where) => claim.re.test(prose[where]));
      if (found.length > 0) {
        const owner = claim.source === 'baseline' ? 'the baseline record' : `the "${claim.book}" corpus`;
        throw new Error(`claims about ${owner} in ${found.join(', ')} but it is not on disk`);
      }
      return;
    }

    const expected = claim.expect(shape);
    for (const where of claim.where) {
      // One pattern can match in more than one place, and a single `exec` reads only the first: a
      // second copy of the sentence would then keep its own figure while this claim reported
      // success, and a figure nothing reads is the drift this file exists to catch. So a claim
      // anchors on exactly one place in each body of prose.
      const matches = [...prose[where].matchAll(asGlobal(claim.re))];
      if (matches.length === 0) {
        throw new Error(`no claim found in ${where}; the number may have been dropped or reworded`);
      }
      if (matches.length > 1) {
        const copies = matches.map((entry) => `"${entry[0].slice(0, 60)}"`).join(', ');
        throw new Error(
          `the anchor matches ${matches.length} places in ${where} and only the first is read, `
            + `so the rest go unchecked: ${copies}`,
        );
      }
      const [match] = matches;
      const stated = parseNumeral(match[1]);
      // The prose is allowed to round; it is not allowed to be off by a factor. A whole number
      // means the nearest unit, one decimal the nearest tenth, two the nearest hundredth, and a
      // claim that names no precision is read to a tenth.
      const tolerance = { 0: 0.5, 1: 0.05, 2: 0.005 }[claim.precision ?? 1];
      const close = Math.abs(stated - expected) < tolerance;
      if (!close) {
        throw new Error(
          `${where} says ${stated} but ${claim.book} measures ${expected} (${claim.unit}); `
            + `quoted as "${match[0]}"`,
        );
      }
    }
  });
}

// Coverage, stated out loud: a claim list that matches nothing still reports success per claim only
// if each claim is checked, so this asserts that the two prose files were both read and non-empty.
check('the prose was actually read', () => {
  const sizes = Object.entries(prose).map(([name, text]) => `${name}=${text.length}`);
  for (const [name, text] of Object.entries(prose)) {
    if (text.length === 0) throw new Error(`${name} is empty; nothing could have been checked`);
  }
  console.log(`      read ${sizes.join(' ')}`);
});

console.log(`\n${failures === 0 ? `all corpus claims hold (${passes})` : `${failures} corpus claim(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
