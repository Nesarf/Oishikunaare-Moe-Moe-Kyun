#!/usr/bin/env node
/**
 * Build a shipped corpus from a directory of per-chapter text files.
 *
 * One book is one text file plus a manifest of character offsets: a reader slices the text instead of
 * parsing a directory. Each book also carries the measured shape of its prose (formula.json) and a
 * pool of lines that put a concrete thing in front of the reader (exemplars.json) - the two things a
 * habit can actually be trained on.
 *
 * The books are described in BOOKS, not hard-coded, and every Chinese literal lives in an escape
 * because the source tree is ASCII-only (`scripts/check-ascii.mjs`).
 *
 * Usage:
 *   node scripts/gen-corpus.mjs [--book genji|suzumiya] [--from <chapters dir>] [--out <dir>]
 *   node scripts/gen-corpus.mjs --check
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const checkMode = process.argv.includes('--check');

const argv = process.argv.slice(2);
const argOf = (name) => {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
};

/**
 * Where the source books live. The originals are never committed: they are somebody else's text,
 * they are large, and the repository is public. Only the derived files (manifest, quotes,
 * exemplars, formula) ship. Point this elsewhere to build against a library of your own.
 *
 * Order: --from beats MMK_CORPUS_SOURCE beats the historical default.
 */
const SOURCE_ROOT = process.env.MMK_CORPUS_SOURCE || ['D:', 'DaShaoHuo', 'downloads'].join('/');
const sourcePath = (title) => path.join(SOURCE_ROOT, title);

// Escaped once, used by both books: the corpora are Chinese prose by definition.
const ZH = Object.freeze({
  genji: {
    title: '\u6E90\u6C0F\u7269\u8BED',
    author: '\u7D2B\u5F0F\u90E8',
    translator: '\u4E30\u5B50\u607A',
    emptyBlock: '\uFF08\u6B64\u56DE\u4EC5\u5B58\u9898\u540D\uFF0C\u4F20\u672C\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '\u7B2C\u56DB\u5341\u4E00\u56DE \u4E91\u9690',
  },
  suzumiya: {
    title: '\u51C9\u5BAB\u6625\u65E5\u7CFB\u5217',
    author: '\u8C37\u5DDD\u6D41',
    translator: '\u8BB8\u6167\u8D1E',
    emptyBlock: '\uFF08\u6B64\u56DE\u4E3A\u56FE\u7247\u9875\uFF0C\u65E0\u6B63\u6587\u6587\u5B57\u3002\uFF09',
    emptyScroll: '',
  },
  // The two classical books: neither has a translator, and neither is a translated
  // text - the wikitext is the work itself.
  kojiki: {
    title: '\u53E4\u4E8B\u8BB0',
    author: '\u592A\u5B89\u4E07\u4FA3',
    translator: '',
    emptyBlock: '\uFF08\u6B64\u5377\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '',
  },
  manyo: {
    title: '\u4E07\u53F6\u96C6',
    author: '\u4E0D\u8BE6',
    translator: '',
    emptyBlock: '\uFF08\u6B64\u5377\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '',
  },
  // Three Chinese prose books. The first two are traditional characters as Wikisource holds them;
  // they are left that way rather than converted, because a conversion is another chance to change
  // the text. What that costs is stated in each note.
  shishuo: {
    title: '\u4E16\u8BF4\u65B0\u8BED',
    author: '\u5218\u4E49\u5E86',
    translator: '\u5218\u5B5D\u6807\u6CE8',
    emptyBlock: '\uFF08\u6B64\u95E8\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '',
  },
  nahan: {
    title: '\u5450\u558A',
    author: '\u9C81\u8FC5',
    translator: '',
    emptyBlock: '\uFF08\u6B64\u7BC7\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '',
  },
  spice: {
    title: '\u72FC\u4E0E\u9999\u8F9B\u6599',
    author: '\u652F\u4ED3\u51BB\u7802',
    translator: '',
    emptyBlock: '\uFF08\u6B64\u7AE0\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '',
  },
  bread: {
    title: '\u9762\u5305\u4E0E\u81EA\u7531',
    author: '\u514B\u9C81\u6CE1\u7279\u91D1',
    translator: '\u5DF4\u91D1',
    emptyBlock: '\uFF08\u6B64\u7AE0\u65E0\u6B63\u6587\u3002\uFF09',
    emptyScroll: '',
  },
});

const BOOKS = {
  genji: {
    dir: 'genji',
    from: sourcePath('\u6E90\u6C0F\u7269\u8BED'),
    emptyScroll: 43,
    source: '99csw.com/book/2540 (crawled 2026-11-26)',
    splitVolume: false,
    note: `One text file plus character offsets per chapter. ${ZH.genji.emptyScroll} is the title-only scroll and carries no prose.`,
  },
  suzumiya: {
    dir: 'suzumiya',
    from: sourcePath('\u51C9\u5BAB\u6625\u65E5\u7CFB\u5217'),
    emptyScroll: null,
    source: 'bilinovel.com / linovelib.com (crawled 2026-11-26)',
    splitVolume: true,
    note: 'One text file plus character offsets per chapter. The FANBOOK cast page has no prose; its 68 images are kept beside the source files.',
  },
  // Both classical books are public domain and come from Wikisource, which keeps the text and the
  // collation apart: the variant template names a reading and its alternative witness, and only the
  // first belongs in running prose.
  kojiki: {
    dir: 'kojiki',
    from: sourcePath('\u53E4\u4E8B\u8BB0'),
    emptyScroll: null,
    source: 'zh.wikisource.org/wiki/\u53E4\u4E8B\u8BB0 (public domain, 712)',
    splitVolume: false,
    note: 'One text file plus character offsets per scroll: preface, upper, middle, lower. The text is the classical Han-style original, not a translation, which is why its prose is measured on the same scale as the Chinese books.',
  },
  manyo: {
    dir: 'manyo',
    from: sourcePath('\u4E07\u53F6\u96C6'),
    emptyScroll: null,
    source: 'ja.wikisource.org/wiki/\u4E07\u8449\u96C6 (\u9E7F\u6301\u96C5\u6F84\u8A13\u8A02) (public domain)',
    splitVolume: false,
    lineQuotes: true,
    // The only shipped book that is not Chinese prose. Its numbers stay in its own formula.json, and
    // the brief prints them apart from the Chinese ones rather than beside them.
    locale: 'ja',
    note: 'One text file plus character offsets per volume, twenty in all. This is a kun-yomi edition: the readings ride in parentheses after the characters. It is Japanese, so its numbers are not comparable to the Chinese books - what it contributes is lines, not proportions.',
  },
  // Two republican-era prose books, both held by Wikisource in traditional characters. They are not
  // converted: a conversion is a second hand on the text, and the shape numbers do not need it. What
  // does need saying is that the stock-phrase list is written in simplified, so its count is low
  // here by construction - the note says that instead of letting the number look like a finding.
  shishuo: {
    dir: 'shishuo',
    from: sourcePath('\u4E16\u8BF4\u65B0\u8BED'),
    emptyScroll: null,
    source: 'zh.wikisource.org/wiki/\u4E16\u8BF4\u65B0\u8BED (public domain, Liu Yiqing d. 444)',
    splitVolume: false,
    note: 'Thirty-six gateways plus the preface: short anecdotes, many of them a single exchange. Traditional characters, so stockPhrases reads low against a simplified list; the sentence shape is what this book is here for.',
  },
  nahan: {
    dir: 'nahan',
    from: sourcePath('\u5450\u558A'),
    emptyScroll: null,
    source: 'zh.wikisource.org/wiki/\u5450\u558A (public domain, Lu Xun d. 1936)',
    splitVolume: false,
    note: 'Fifteen pieces including the preface. Traditional characters, same caveat as shishuo. The chapter that opens with the narrator unable to name his own subject is the reason this book is worth measuring at all.',
  },
  // A modern genre novel, and the only book here that is neither public domain nor classical. It is
  // in the set because its prose is the closest thing to what a chat reply has to do: keep a scene
  // moving, put an object in the reader's hand, and let two people talk past each other.
  spice: {
    dir: 'spice',
    from: sourcePath('\u72FC\u4E0E\u9999\u8F9B\u6599'),
    emptyScroll: null,
    source: 'wenku8.net/novel/0/5 (crawled 2026-12-06, 199 chapters)',
    splitVolume: true,
    note: 'Simplified Chinese, one file per chapter named volume__chapter. That naming is not cosmetic: the harvest dropped the volume and ninety-six chapter names collided without it, so scripts/rename-sw.mjs rebuilt them from the crawl report. Main run, short pieces, side colours, Spring Log and the BD extras are all in the set.',
  },
  // The one book here whose translation is still in copyright: Bakin's Chinese rendering of
  // Kropotkin, and Bakin died in 2005, so the translation is protected until 2055. It is a local
  // book, not a shipped one - its whole rule directory is gitignored, and a checkout without the
  // source skips it the same way any missing source is skipped. What the repository keeps from this
  // one is nothing. The reason it is worth the exception is that it is argument, not narrative:
  // a reply that has to hold a position for a paragraph has almost no model to copy from here.
  bread: {
    dir: 'bread',
    from: sourcePath('\u9762\u5305\u4E0E\u81EA\u7531'),
    emptyScroll: null,
    source: 'local PDF, Commercial Press 1982, trans. Ba Jin (in copyright until 2055)',
    splitVolume: false,
    note: 'Seventeen chapters plus the appendix and the front matter. The text was extracted from a Word-to-PDF layout, so it arrived with a running header on every page and a hard wrap at the margin; both were removed and the result is checked chapter by chapter. Footnotes are kept and marked, because this is a translation and the translator is half of what the book is.',
  },
};

const bookName = argOf('--book') ?? 'genji';
const book = BOOKS[bookName];
if (!book) {
  console.error(`gen-corpus: unknown book "${bookName}" (${Object.keys(BOOKS).join(', ')})`);
  process.exit(1);
}
const zh = ZH[bookName];
const from = argOf('--from') ?? book.from;
const out = argOf('--out') ?? path.join(ROOT, 'rules', 'corpus', book.dir);

const SENTENCE_END = /[\u3002\uFF01\uFF1F\u2026]$/;

function sentences(text) {
  const parts = [];
  let buffer = '';
  for (const ch of text) {
    buffer += ch;
    if (SENTENCE_END.test(buffer)) {
      const t = buffer.trim();
      if (t.length > 0) parts.push(t);
      buffer = '';
    }
  }
  if (buffer.trim().length > 0) parts.push(buffer.trim());
  return parts;
}

// Chapters that talk about the book rather than belong to it: prefaces, afterwords, editorial notes and
// image pages. A line from one of those describes the work, so quoting it as an example of how the
// prose moves teaches the wrong thing - it was measurable in the first run of the brief.
const META_EXACT = ['\u524D\u8A00', '\u8BD1\u5E8F', '\u63D2\u56FE', '\u9644\u5F55', '\u7D22\u5F15'];
const META_PARTS = ['\u540E\u8BB0', '\u89E3\u8BF4', '\u8BD1\u540E'];

function isMeta(name) {
  if (META_EXACT.includes(name)) return true;
  return META_PARTS.some((part) => name.includes(part));
}

function pickQuotes(name, body) {
  // Footnote and translator's note lines start with a bracketed marker; they explain the text rather
  // than belonging to it, so they are not an example of how it moves.
  // A book of waka has no full stop anywhere: the whole volume is one "sentence" to the splitter, and
  // the first / longest / last rule then picks the volume header instead of a poem. Such a book asks
  // for line splitting, which puts the quote back at the size of a verse.
  const source = book.lineQuotes === true
    ? body.split(/\n+/).map((line) => line.trim())
    : sentences(body);
  const list = source.filter((s) => {
    if (s.length < 12 || s.length > 80) return false;
    if (s.startsWith('\uFF08\u6CE8') || s.startsWith('(\u6CE8')) return false;
    if (book.lineQuotes === true) {
      // A volume title is a heading, and a line that opens a bracket without closing it is a
      // truncated header ("\u65CB\u982D\u6B4C\u3014\u5341\u4E03\u9996\u3002"), not a verse.
      if (/^\u5DFB\u7B2C/.test(s)) return false;
      if (s.includes('\u3014') && !s.includes('\u3015')) return false;
    }
    return true;
  });
  if (list.length === 0) return [];
  const opening = list[0];
  const closing = list[list.length - 1];
  const half = list.slice(Math.floor(list.length / 2));
  const middle = half.reduce((best, s) => (s.length > best.length ? s : best), half[0] ?? opening);
  const picked = [opening, middle, closing].filter((s, i, arr) => arr.indexOf(s) === i && s !== undefined);
  return picked.map((text) => ({ chapter: name, text }));
}

// --- exemplars and the formulaic baseline -----------------------------------------------------
const CONCRETE = [
  '\u706F', '\u6708', '\u82B1', '\u96E8', '\u96EA', '\u98CE', '\u8863', '\u9999', '\u6247', '\u7434',
  '\u7B1B', '\u7B19', '\u7EB8', '\u7B14', '\u5E18', '\u5C4F', '\u7A97', '\u5E2D', '\u6C34', '\u5C71',
  '\u5EAD', '\u6C60', '\u9E1F', '\u8776', '\u67F3', '\u6885', '\u67AB', '\u9732', '\u9713', '\u9EC4\u660F',
];

const STOCK = [
  '\u4E0D\u7981', '\u4E0D\u7531\u5F97', '\u4EFF\u4F5B', '\u5B9B\u5982', '\u4F3C\u4E4E', '\u4EE4\u4EBA',
  '\u8BA9\u4EBA', '\u65E0\u6CD5\u8A00\u8BF4', '\u6CB9\u7136\u800C\u751F', '\u6D8C\u4E0A\u5FC3\u5934',
  '\u65E0\u4E0E\u4F26\u6BD4', '\u96BE\u4EE5\u5FD8\u6000', '\u60C5\u4E0D\u81EA\u7981',
];

const hasAny = (text, list) => list.some((piece) => text.includes(piece));

function pickExemplars(name, body) {
  const list = sentences(body).filter((s) => s.length >= 15 && s.length <= 46);
  const good = list.filter((s) => hasAny(s, CONCRETE) && !hasAny(s, STOCK));
  const chosen = [];
  const stride = Math.max(1, Math.floor(good.length / 4));
  for (let i = 0; i < good.length && chosen.length < 4; i += stride) {
    if (!chosen.includes(good[i])) chosen.push(good[i]);
  }
  return chosen.map((text) => ({ chapter: name, text }));
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length * p) / 100))];
}

function proportions(text) {
  const paras = text.split(/\n+/).map((p) => p.trim()).filter((p) => p !== '');
  const list = sentences(text);
  const chars = text.replace(/\s/g, '').length;
  const sentenceLens = list.map((s) => s.length);
  const per1000 = (n) => (chars === 0 ? 0 : Math.round((n * 10000) / chars) / 10);
  const count = (ch) => (text.match(new RegExp(ch, 'g')) ?? []).length;
  const commaStacked = list.filter((s) => (s.match(/\uFF0C/g) ?? []).length >= 4).length;
  const QUOTES = ['\u201C', '\u201D', '\u300C', '\u300D'];
  const dialogue = list.filter((s) => QUOTES.some((q) => s.includes(q))).length;
  return {
    chars,
    sentences: list.length,
    sentenceMedian: median(sentenceLens),
    sentenceP90: percentile(sentenceLens, 90),
    // Math.max(...arr) spreads the array into the argument list, and a three-million-character book
    // has enough sentences to blow the stack doing it. A reduce has no such ceiling.
    sentenceMax: sentenceLens.reduce((best, n) => (n > best ? n : best), 0),
    paragraphs: paras.length,
    paragraphMedian: median(paras.map((p) => p.length)),
    dialogueShare: list.length === 0 ? 0 : Math.round((dialogue / list.length) * 1000) / 10,
    commaStackedShare: list.length === 0 ? 0 : Math.round((commaStacked / list.length) * 1000) / 10,
    dePer1000: per1000(count('\u7684')),
    exclaimPer1000: per1000(count('\uFF01')),
    adversativePairs: (text.match(/\u4E0D\u662F[^\u3002]{0,40}\u800C\u662F/g) ?? []).length,
    stockPhrases: STOCK.reduce((sum, piece) => sum + (text.split(piece).length - 1), 0),
  };
}

const files = fs.existsSync(from)
  ? fs.readdirSync(from).filter((f) => /^\d{3}_.*\.txt$/.test(f)).sort()
  : [];

if (files.length === 0) {
  if (checkMode) {
    // A machine without the source text cannot rebuild the corpus; that is not drift, and failing
    // here would make `npm run verify` depend on a download that only one machine has.
    console.log(`gen-corpus: source ${from} is absent, nothing to compare`);
    process.exit(0);
  }
  console.error(`gen-corpus: no chapter files under ${from}`);
  process.exit(1);
}

const chapters = [];
const quotes = [];
const exemplars = [];
const perChapter = [];
let full = '';

for (const file of files) {
  const n = Number(file.slice(0, 3));
  const raw = fs.readFileSync(path.join(from, file), 'utf8').trim();
  const label = file.replace(/^\d{3}_/, '').replace(/\.txt$/, '');
  // A book that groups chapters by volume names them `<volume>__<chapter>`.
  let volume = '';
  let name = label;
  if (book.splitVolume && label.includes('__')) {
    const cut = label.indexOf('__');
    volume = label.slice(0, cut);
    name = label.slice(cut + 2);
  }
  const body = raw.replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\n\\n`), '').trim();
  const text = n === book.emptyScroll || body === '' ? '' : body;
  const block = `=== ${volume ? `${volume} / ` : ''}${name} ===\n\n${text || zh.emptyBlock}\n\n`;
  chapters.push({
    n,
    volume,
    name,
    chars: text.replace(/\s/g, '').length,
    offset: full.length,
    length: block.length,
    head: text.slice(0, 40),
    tail: text.slice(-40),
  });
  full += block;
  for (const q of (isMeta(name) ? [] : pickQuotes(name, text))) quotes.push(q);
  for (const e of pickExemplars(name, text)) exemplars.push(e);
  if (text !== '') perChapter.push({ n, volume, name, ...proportions(text) });
}

const digest = crypto.createHash('sha256').update(full, 'utf8').digest('hex');
const relFile = `rules/corpus/${book.dir}/full.txt`;

const manifest = {
  locale: book.locale ?? 'zh',
  title: zh.title,
  author: zh.author,
  translator: zh.translator,
  source: book.source,
  note: book.note,
  file: relFile,
  chapters: chapters.length,
  chars: chapters.reduce((s, c) => s + c.chars, 0),
  sha256: digest,
  table: chapters,
};

const quoteDoc = {
  locale: 'zh',
  note: 'Three lines per chapter: the opening, a middle set piece, and the closing line. Chosen by a fixed rule so the file only changes when the text does.',
  count: quotes.length,
  quotes,
};

const exemplarDoc = {
  locale: 'zh',
  note: 'The pool a habit is trained on: medium-length lines that put a concrete prop in front of the reader and carry no stock opener. A stock phrase count near zero is the point - these lines show what writing without one looks like.',
  rule: 'length 15..46, at least one concrete prop, none of the stock openers listed in scripts/gen-corpus.mjs',
  count: exemplars.length,
  exemplars,
};

const formulaDoc = {
  locale: 'zh',
  note: 'Measured proportions, not opinions: every field is a count over full.txt, so it can be recomputed and argued with. What the corpus does not do is as usable as what it does - a near-zero stockPhrases count and a low exclaimPer1000 are the shape a formulaic voice is missing.',
  fields: {
    sentenceMedian: 'median characters per sentence (split on the four sentence enders)',
    sentenceP90: 'ninety-first percentile sentence length',
    sentenceMax: 'the longest sentence in the book',
    paragraphMedian: 'median characters per paragraph',
    dialogueShare: 'percentage of sentences carrying quotation marks',
    commaStackedShare: 'percentage of sentences with four or more commas in a row of clauses',
    dePer1000: 'occurrences of the possessive particle per thousand characters',
    exclaimPer1000: 'exclamation marks per thousand characters',
    adversativePairs: 'the "not X but Y" construction, counted as pairs',
    stockPhrases: 'openers and connectives that let a sentence avoid looking at anything',
  },
  book: proportions(full.replace(/^=== [^\n]*===\n+/gm, '')),
  chapters: perChapter,
};

const outputs = [
  { file: path.join(out, 'full.txt'), body: full },
  { file: path.join(out, 'manifest.json'), body: JSON.stringify(manifest, null, 2) + '\n' },
  { file: path.join(out, 'quotes.json'), body: JSON.stringify(quoteDoc, null, 2) + '\n' },
  { file: path.join(out, 'exemplars.json'), body: JSON.stringify(exemplarDoc, null, 2) + '\n' },
  { file: path.join(out, 'formula.json'), body: JSON.stringify(formulaDoc, null, 2) + '\n' },
];

if (checkMode) {
  const drift = outputs.filter((o) => !fs.existsSync(o.file) || fs.readFileSync(o.file, 'utf8') !== o.body);
  if (drift.length > 0) {
    for (const d of drift) console.error(`gen-corpus: ${path.relative(ROOT, d.file)} is out of date`);
    process.exit(1);
  }
  console.log(`gen-corpus: ${bookName} in sync (${chapters.length} chapters, ${manifest.chars} characters, sha256 ${digest.slice(0, 12)})`);
  process.exit(0);
}

fs.mkdirSync(out, { recursive: true });
for (const o of outputs) fs.writeFileSync(o.file, o.body, 'utf8');
console.log(`gen-corpus: wrote ${bookName} - ${chapters.length} chapters, ${manifest.chars} characters, ${quotes.length} quotes, sha256 ${digest.slice(0, 12)}`);
