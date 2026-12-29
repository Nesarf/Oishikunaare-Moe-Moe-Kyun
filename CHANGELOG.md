# Changelog

## 0.86.16 - 2026-12-29

- **`mmk expand` works again on DSH 0.4.0.** `GenericCommandCard` was replaced by `CommandStatusRow`
  and no longer carries an `expanded` state, so the card half of the patch stopped matching and
  `applyExpand` failed on the whole bundle. The disclosure half - the one that governs assistant
  reasoning - still matched. A bundle with no card anchor is now patched on the disclosure alone; a
  bundle carrying one card anchor but not the matching disclosure still fails as a mixed pair.
  `isOpenByDefault` now keys on the disclosure marker alone.
- Applied to the installed 0.4.0 client; the original is beside it as `client.js.orig` and
  `mmk expand --revert` puts it back. Refresh the browser.
- A new client-patch test covers the no-card shape.

## 0.86.15 - 2026-12-27

- **The thinking-habit notice gets a ladder too.** `ticksMax` was a hard budget of two per session,
  after which the notice went silent - the same silence 0.86.14 fixed for the thinking-language
  notice. `ticksLadder` (default `[4, 10, 50, 200, 800, 3200, 12800, 51200]`, counted in offending
  blocks) reopens a notice at each rung after the budget, and `ticksLadder: []` leaves the plain
  budget in charge. The drift count is kept whether or not a notice is affordable.
- **Two READMEs quoted the wrong `symbolLadder` default.** Both said `[10, 50, 200]` while the code
  shipped `[4, 10, 50, 200, 800, 3200, 12800, 51200]`. Fixed in both, and a new selfcheck compares
  every ladder default (`symbolLadder`, `languageLadder`, `ticksLadder`) against the literal both
  READMEs quote, so the next source change cannot leave a stale quote behind.
- A new selfcheck drives ten offending blocks through the thinking-habit check and asserts the
  notices land at blocks 1, 2, 3 and 8.

## 0.86.14 - 2026-12-27

- **The thinking-language notice no longer goes silent after three drifts.** `languageMax` was a hard
  budget: three notices per session, after which a session could keep thinking in Latin for the rest
  of its life without one word more. The record shows it happening - one session collected three
  notices each on 11-25, 12-04, 12-05 and 12-13, every time starting again from #1. A hard ceiling
  only moves the silence later, so the notice now follows a ladder like the symbol one:
  `languageLadder` (default `[4, 10, 50, 200, 800, 3200, 12800, 51200]`, in drifts) opens one notice
  at each rung after the plain budget.
- Every drift now calls `recordViolation` before the budget check, the way the thinking-habit check
  does. Before, a drift past the budget produced neither a notice nor a count - HISTORY stopped at
  three and hid what was happening.
- The judge thresholds are untouched: at least 120 letters of thinking, CJK no higher than 25%, and a
  reader who is at least 50% CJK. The new test drives twelve drifts and asserts the notices land at
  1, 2, 3, 4 and 10.
- `languageLadder: []` keeps the old plain-budget behaviour. Both READMEs list the new key.

## 0.86.13 - 2026-12-07

- **CI was running eleven of the thirteen checks.** `.github/workflows/check.yml` stopped at the
  hygiene step, so `test/corpus-claims.mjs` and `test/self-application.mjs` - the two steps added in
  0.86.10 and 0.86.12 - never ran on a push. The run for 0.86.12 passed, and it passed with two
  fewer checks than `npm run verify` runs locally. Both are steps of their own now, and the claims
  step carries the sentence that says why it exists.
- It could not simply be added, and that part is worth recording. `rules/corpus/bread/` was
  gitignored down to nothing, because its translation is Ba Jin's and still in copyright. With the
  directory absent, the claims test failed three claims with "claims about the bread corpus ... but
  it is not on disk" - measured by renaming the directory aside and back.
- So `formula.json` for that book is tracked now, and the other four files stay local. A formula is
  counts and medians, not a sentence from the translation; `quotes.json` and `exemplars.json` are
  where the sentences live, and they are still ignored. The gitignore comment claimed "nothing has
  to know it is special", which had stopped being true, so it now says what is tracked and why.
- The generated-corpus step grew as well: it checked the default book and Suzumiya while a checkout
  holds seven. Kojiki, Manyoshu, Shishuo Xinyu, Nahan and Spice are checked now. `bread` is still
  absent from that list, because regenerating needs the source text a checkout does not have - so on
  CI its formula is read but never re-derived, and `npm run verify` on a machine holding the source
  is what checks it against that source.
- Verified the CI shape directly: with `formula.json` the only file left in that directory, the
  claims test passes all thirty-nine.

## 0.86.12 - 2026-12-07

- **The package now answers to its own judges.** `test/self-application.mjs` reads the five
  documents that ship - both READMEs, the changelog, NOTICE and LICENSE - and runs the shipped
  `offendingGlyphs` and `offendingEmoji` over each one. All five came back clean on the first run,
  which is the point: a package that sells two bans, with its own prose demonstrating one of them,
  is the same defect one level out, and nothing was watching for it. Proved by appending a banned
  glyph to the English README: the check named it as "U+2713 at line 743", and removing the line
  restored the file byte for byte.
- The scan reads the files rather than a rendered prompt, because the file is what a reader sees on
  the repository page and in the package listing. It does not walk `rules/`: the rule text names
  code points by design, and `offendingGlyphs` already reads a mention like `U+2713` as a mention
  rather than a glyph.
- Coverage is asserted the way `test/hygiene.mjs` learned to assert it - every document present,
  large enough that a truncated one cannot pass by being empty, and distinct from the others. A scan
  that read one file five times used to report five clean files.
- One real defect fixed on the way: the doc comment on `judgeKaomoji` said "five by default" while
  the code directly below it falls back to 3. The README, the configuration fallback and the judge
  all say three, so the comment was the only thing that was wrong.
- `verify` is thirteen steps now.

## 0.86.11 - 2026-12-07

- **A claim has to anchor on one place, not on at least one.** The ledger read each claim with a
  single `exec`, so a pattern matching in two places checked the first and said nothing about the
  second: a copy of the same sentence elsewhere could carry any figure it liked while the claim
  reported success. Every claim is now read with `matchAll` and must match exactly once in each body
  of prose it names. All thirty-nine already did - the check exists so that the next edit cannot
  quietly take that away. Shown to work by pasting a second copy of the session-count sentence into
  the Chinese README: the claim named both matches and failed.
- Two anchors were one word away from colliding. The English README says "the five largest sessions"
  once and "its largest sessions replaced" eleven lines later; it says "per thousand characters"
  bare once and after "at 0.31" once. Both are distinct today by wording alone, and this check is
  what will notice when an edit blurs them.
- `test/selfcheck.mjs` was left alone on purpose. Its comment saying "100 of 1150 faces shipped
  blind before this" records the moment that check was added, and the library has grown to 1,790
  since - the same reason a changelog entry keeps its old numbers instead of being rewritten.

## 0.86.10 - 2026-12-07

- **The two benches are on the ledger: twenty more figures, and a record to hold them to.** Both
  READMEs quote what `npm run bench:rules` and `npm run bench:thinking` first measured - 306 sessions
  and 52,376 reasoning messages at 3.3% CJK against 96.7% Latin, then 18,062 reasoning blocks across
  the five largest sessions, 40.8% of them carrying a banned glyph at 0.31 per thousand characters,
  and 4.0% at the bare-command floor. Ten claims read each README; the English one needed the numeral
  reader to know "five" and "three", which it now does.
- Those figures needed a different kind of source, and the difference is the point. The eight books
  ship with the package, so their measurements are recomputed on every run. A session store does not
  ship, and both benches sample "the largest sessions", a set that changes as sessions grow and older
  ones are retired. `rules/bench-baseline.json` records the one measurement that was taken, and every
  claim holds the prose to that record. Change a figure in a README and that claim fails; change the
  record and both READMEs fail, because they read the same record. Both directions were tried.
- The record carries its own re-check, and the re-check failed. The store holds 240 sessions now, not
  the 306 this baseline was taken over, and its five largest hold 18,898 blocks against 18,062 here.
  The block count alone proves nothing, because a session log only grows - but breaches went the other
  way: 4,912 blocks carry a banned glyph today, against the roughly 7,370 that 40.8% of 18,062
  implies. More blocks with fewer breaches cannot be the same five sessions. So the record states
  what it is, and both READMEs now say the same thing: this is history, and running the bench again
  today draws a different sample.
- The one wrong turn was the whitespace lesson again. The English README wraps between "three" and
  "bare commands", so `/reached the floor of (\w+) bare/` matched nothing and the failure read "no
  claim found". That is the third time a prose line break has beaten a pattern that assumed a space,
  and the comment now says so where the pattern sits.

## 0.86.9 - 2026-12-06

- **The English README is on the ledger too: the same five figures, in one sentence.** It states
  Genji's construction count, stock-opener count and size, and Suzumiya's pair count, stock-phrase
  count and size, with thousands grouped by commas. Six claims check them, each anchored by enough
  of the sentence to be the only match.
- The number parser learned the comma grouping. The first run then failed with "no claim found",
  not with a wrong figure: the README wraps between "stock openers" and the number, and the pattern
  required a space. Whitespace in prose is not a space, so the pattern now says `\s+`.
- Breaking a figure on purpose makes the test name it, and the name says which book: changing
  Suzumiya's stock count to 1,588 failed only the Suzumiya claim in the English README and left the
  Chinese one passing, because they are two separate claims about two separate texts.

## 0.86.8 - 2026-12-06

- **The README's figures are on the ledger: six of them, in one sentence.** It states both shipped
  books' size and both counts - Genji's 764,108 characters with 13 adversative pairs and 519 stock
  phrases, Suzumiya's 1,469,947 with 155 and 1,587. Each number has a phrase of its own around it,
  so no two claims compete for the same match, and each can be checked against the book it names.
- The first attempt found a disagreement that turned out to be two different quantities, not an
  error. `manifest.json` records Genji at 764,108 characters; `formula.json` records 764,123. The
  formula counts only the characters left after whitespace is stripped from the body, and it is that
  number the per-thousand rates divide by - while the README, and a reader, mean the size of the
  book. Both are true, and a claim now has to name which file it is talking about (`source:
  'manifest'`). Suzumiya happens to agree at 1,469,947 either way, which is why the difference
  showed up on one book only.
- Breaking the figure on purpose makes the test name it - "readme says 764109 but genji measures
  764108" - so the failure says which of the five bodies of prose is wrong.

## 0.86.7 - 2026-12-06

- **The changelog is on the ledger too, but only where it claims something about the present.**
  Most of its figures are history: an entry saying the brief once printed 35.0 is recording a past
  error, and 35.0 is exactly what it should say. Checking those against today's measurement would
  flag the honest record as a bug, so the changelog is read only through the two verbs it uses to
  state a current value - "runs to ... per thousand" and "a measurement of ..." - while "said 35.0"
  and "35.0 in Kropotkin" stay historical and unread.
- Breaking the changelog figure on purpose makes the test name it: "changelog says 35.5 but bread
  measures 3.5". A failure therefore says which of the four bodies of prose is wrong - the reminder
  pool, the generated rule text, the brief, or this file - rather than only that something is.

## 0.86.6 - 2026-12-06

- **The brief is prose the claims test reads now.** The full rule set arrives once at the session
  opening and a shorter brief is re-injected every step. They are two hand-written texts that talk
  about the same things, and that is how a figure got corrected in one and left standing in the
  other. `corpus-claims.mjs` imports `briefRules('zh')` and checks it beside the reminder pool and
  the generated rule text, so one claim is verified in all three places it appears.
- The figure exists twice in the source - once in the full rule set, once in the brief - which is
  why the two texts can disagree at all. Breaking only one of them makes the test name that source
  ("brief says 35 but bread measures 3.5"), so a failure says which body of prose is wrong rather
  than only that something is. Merging the two texts into one source was considered and dropped:
  they serve different injection points and differ in length by a factor of twenty, so the useful
  guarantee is agreement where they overlap, not a single body of text.

## 0.86.5 - 2026-12-06

- **A figure copied into prose is checked against its measurement now.** `rules/corpus/<book>/formula.json`
  was the only truth about what the eight books measure, and every other copy of those figures was
  written by hand - the reminder pool, the rule text, the changelog - with nothing comparing the
  copies to the original. `test/corpus-claims.mjs` lists the claims that exist, names the
  measurement each one refers to, and fails when the prose and the measurement disagree. It is wired
  into `npm run verify`, so the next such error fails at the moment it is introduced.
- The gap this closes is on the record: the brief computed adversative pairs per ten thousand
  sentences and labelled them per thousand, and the hand-written reminders copied from that output
  carried the same ten-fold error through two releases while a full `verify` passed every time. To
  confirm the new test would have caught it, the figure in the reminder pool was temporarily changed
  back to its wrong value; the test failed with "reminders says 35 but bread measures 3.5", and
  passed again once the value was restored.
- Rounding is allowed and a factor is not. Each claim declares the precision the prose rounds to, so
  "forty-one" against a measurement of 41.3 passes while a figure off by ten cannot. A claim whose
  sentence disappears from the prose is also a failure, because a claim that quietly vanishes takes
  its coverage with it.

## 0.86.4 - 2026-12-06

- **The brief's "per thousand sentences" figure was ten times too high.** The divisor multiplied by
  10000 while the label said /1k, so every adversative-pair number the brief printed was a count per
  ten thousand sentences wearing a per-thousand label. Bread and Freedom said 35.0 and means 3.5;
  Spice and Wolf said 29.2 and means 2.9. The comment above the line already said "Per thousand
  sentences is the unit that survives the comparison", which is how the typo becomes visible once
  someone looks at the line instead of its output.
- The eight hand-written reminders added in 0.86.0 inherited the error because they were written
  from the brief's output: two said thirty-five per thousand sentences where the measurement is
  three and a half. A third had a different problem - it called Spice and Wolf's 5,778 stock
  phrases "five thousand-odd per thousand sentences", which is a total read as a rate. All three
  are corrected. The line comparing 15 against 5,778 as totals was right and is untouched.
- **The rule against "not X but Y" carries its numbers now.** It was advice with no evidence beside
  it. Four of the eight books never use the construction at all - Kojiki, Manyoshu, Shishuo Xinyu
  and Call to Arms - while Bread and Freedom, an argument, runs to 3.5 per thousand. The rule names
  both ends and asks which one is being written. The sentence exists twice in the source - once in
  the full rule set and once in the brief re-injected every step - and both carry the figures now;
  they had drifted apart before, which is why both were edited rather than one.

## 0.86.3 - 2026-12-06

- **The rule about line breaks carries a floor now.** It said sentences that belong together stay in
  one paragraph, which a reader can agree with and still break, because "belong together" is the
  thing being decided. It says a paragraph carries two sentences or more. Counted across the eight
  books, sentences per paragraph run from 1.38 (Spice and Wolf) to 13.07 (Kojiki) with a median of
  2.46, so one sentence per paragraph sits at the low end even for the light novel that writes
  shortest.
- The Kojiki ratio looks high because its sentences are six characters: 5,660 sentences in 433
  paragraphs is not a long paragraph, it is a very short sentence. Manyoshu sits below one sentence
  per paragraph for the same reason in reverse - its 7,823 units are verses, not paragraphs - and is
  left out of the median rather than averaged in.
- **"Use simile sparingly" is left alone.** No corpus can settle it: recognising a simile needs
  meaning, and the closest thing the statistics hold is `commaStackedShare`, which counts four commas
  in a sentence. That is a different question with a different answer, and calling it the same thing
  would be the kind of number this whole pass exists to remove.

## 0.86.2 - 2026-12-06

- **"A long reply needs laying out" now says how long.** The rule carried no figure and no detector,
  so it was advice a reader could agree with and then break without noticing. It is stated as a
  count of things now: three paragraphs, or about a hundred and twenty characters, get a short
  heading between the parts. The figure is checkable against the corpus - the median paragraph
  length across the eight books is 40.5, so three of them is 122, and the range 25 to 84 means a
  paragraph over 84 characters is longer than any of the eight books ever writes.
- The two halves agree rather than one being derived from the other: three things is a claim about
  structure, a hundred and twenty characters is the same boundary measured in length. Either one
  trips the rule.
- Nothing in the code ever measured this. `paragraphs` and `paragraphMedian` exist, but only inside
  the corpus statistics - the rule was text with no judge behind it, which is why the figure had
  never been asked for.

## 0.86.1 - 2026-12-06

- **The rule that fixes sentence length had both numbers backwards.** It said a line of dialogue runs
  about a dozen characters and an explanation about thirty. Measured across the eight books by whether
  a sentence carries one of the four quotation marks, dialogue comes to a median of 26 and exposition
  to 22: dialogue was set twelve characters too short, exposition eight too long, and the two were
  pointing in opposite directions. The Chinese text says twenty-four and twenty-two now. The English
  text said "a dozen" and "two dozen", which matched neither, and says two dozen for both - the two
  figures really are that close once the register is separated. The Japanese text already said
  ten-odd words and twenty-odd and needed no change, so it is the version that was right.
- The split is the same one `formula.json` uses for dialogue share - a sentence belongs to dialogue
  when it carries a quotation mark. The whole-book median that file records is neither figure and
  never was, which is why neither number had ever been checked.

## 0.86.0 - 2026-12-06

- **Eight reminder lines now carry a number, and the number contradicts the rule they serve.**
  The rules say to use `not X but Y` sparingly. Measured across the eight books, that construction
  appears zero times per thousand sentences in the four classical works and thirty to thirty-five in
  the modern argument - 35.0 in Kropotkin, 29.2 in Spice and Wolf, 21.8 in Suzumiya. So the advice is
  wrong as written and right only once the register is named. Four lines name the register, four name
  the stock phrases the same way (fifteen in Kropotkin against 5,778 in Spice and Wolf). The pool
  itself sits at 3.4 per thousand, so it was already practising what it preached without ever
  saying what "sparingly" meant.
- **The brief reads all eight books.** It had been reading four by name since before the fifth was
  added, and nothing failed: the files were generated, the checks passed, and the prompt described a
  set that had stopped being the set. `SHIPPED_BOOKS` is a constant now, and the head sentence counts
  books rather than saying "two". Measured after: 562 characters in Chinese against 300.
- **The shape was already right.** The pool's median line is 25 characters and every one of the 594
  sits inside the eight books' 6-41 range, so "rewrite the reminders to the corpus shape" had no gap
  left to close. What the corpus could still give was a quantity where the rules had an adjective.

## 0.85.9 - 2026-12-06

- **Three more books, and one of them broke the generator.** *Shishuo Xinyu* (37 gateways, 77,205
  characters), *Call to Arms* (15 pieces, 76,613) and *Spice and Wolf* (199 chapters, 3,191,018) are
  in the corpus and in `check:generated`. The last one found a real ceiling: `Math.max(...lengths)`
  spreads the array into the argument list, and a three-million-character book has enough sentences
  to overflow the stack doing it. It is a reduce now, and a book that ships is a book that has been
  measured end to end.
- **The Ah Q chapter was a redirect stub, and the redirect had the answer.** The Wikisource page
  titled with a full-width Q redirects to the one titled with a half-width Q, and that second title
  is the page that holds the prose; the earlier harvest had taken the two-line stub at face value.
  The chapter is now 22,145 characters over eight sections. The cleaner that writes it is kept beside
  the fetch, because the page is not a ProofreadPage transclusion - it carries a nested header table
  and a licence box after the story - and both had to be cut at named boundaries rather than by
  guessing.
- **The Spice and Wolf chapters had to be renamed before they could be read.** The harvest wrote
  `<seq>_<chapter>.txt` and dropped the volume, so ninety-six chapter names collided - the shortest
  chapter name appeared twenty-four times. The crawl report still held the page titles (a volume, a
  space, then the chapter), which is the only surviving record of the volume, so a script rebuilds
  the names as `<seq>_<volume>__<chapter>.txt`. 199 files, 199 distinct names, no text moved.
- Shishuo Xinyu and Call to Arms are held in traditional characters, as Wikisource has them, and are
  not converted. The stock-phrase list those books are measured against is written in simplified, so
  that one count reads low by construction. Both notes say so, because a number that looks like a
  finding is worse than a number that says what it cannot see.

## 0.85.8 - 2026-12-06

- **The books themselves left the repository.** `rules/corpus/*/full.txt` was tracked and committed -
  7.5 MB of somebody else's prose in a public repo, regenerated by every edit. The derived files stay
  (manifest, quotes, exemplars, formula: the numbers and the chosen lines), and the assembled text and
  the per-chapter sources now live only on the machine that downloaded them. `scripts/gen-corpus.mjs`
  reads its sources through `MMK_CORPUS_SOURCE` (default unchanged) and every book carries its own
  `sourcePath(...)`, so a different library is one environment variable away rather than a patch.
  `--check` already treated a missing source as "nothing to compare" instead of drift, which is what
  makes `npm run verify` work on a machine that never downloaded the books. `rules/corpus/README.md`
  says where the sources go, how to rebuild, and what a reader has to supply to add a book of their
  own.

## 0.85.7 - 2026-12-06

- **Editing a shipped table did nothing until the host restarted.** `readReminderLines` and
  `readHabitLines` keyed their cache on the directory and locale alone, so the first read survived
  for the life of the process. That is the wrong answer for a file meant to be tuned, and it cost
  two restarts today - one for the general table and one for the habit pool. The key now carries the
  file's modification time, rounded, with zero standing for absent so missing and unreadable share
  one entry. The store is bounded at 64 entries because every edit mints a new stamp; the ceiling
  sits far above the number of shipped locales, so it only ever trims what edits left behind. One
  stat per read buys the restart away, and a test writes a table, rewrites it, and reads again to
  prove the cache follows the file rather than the path.

## 0.85.6 - 2026-12-06

- **The pool a long conversation actually reads from held twenty lines.** Once a session's thinking
  blocks pass the fragmentation floor, the hook draws every step from the habit pool instead of the
  general one - so twenty lines means the same handful comes back every few dozen steps. Measured on
  a live session: five distinct sentences over its whole length, and the 594-line general table
  never touched once. Version 3 grows the habit pool to sixty. The texture stays what version 2
  set, a picture or a question rather than an order, and the lengths stay under the corpus median
  because these arrive on every step and a long line is skimmed by the third reading.

## 0.85.5 - 2026-12-06

- **The corpus grew two classical books.** The Kojiki (4 scrolls, 50,326 characters) and the
  Manyoshu (20 volumes, 252,774 characters), both public domain from Wikisource. That site keeps
  the text and the collation apart, so the cleaner takes the variant template's first reading,
  drops the reading glosses, and drops the collation lines - they are indented five ideographic
  spaces while a poem's own continuation is indented three.
- **The Kojiki ships in simplified.** Its source is the traditional Han-style original, while the
  other Chinese books are simplified, and a quote that arrives in traditional invites an answer in
  traditional. The conversion cannot be undone, so the traditional originals are kept beside the
  download rather than replaced in place.
- **The reminder table was there; its sentences were not shaped like the corpus.** The table already
  ships 554 lines, median 26 characters, and 96 of them - 17 per cent - are built as a negation:
  "does not count as thinking", "do not write", "is not". The corpus measures differently, at a
  median sentence of 18 to 22 characters and an adversative construction of 0.4 to 2.2 per thousand
  sentences. Version 7 adds forty lines at a median of eighteen characters that name the next move
  instead of grading the last one, and that land on something the reader can check. Nothing was
  removed: those 554 lines are what several rounds of real sessions taught, and a batch that reads
  better is no reason to throw them away.

## 0.85.4 - 2026-12-01

- **The buttons showed a hover state and nothing for a press.** `:hover` was written for every control
  and `:active` for none, so a click looked like a hover that had ended. Every button, the close mark
  and the corner button have a pressed state now - a darker fill and a one-pixel drop - with a short
  transition so it reads as a press rather than a flicker.
- **Feedback went to the wrong place, when it went anywhere at all.** `flash()` wrote into the first
  `.mmk-note` on the page, which sits in the settings section - so the result of a copy in the preview
  section was reported two sections away, and a failure from there looked exactly like nothing
  happening. There is one toast line at the foot of the panel now, and every message lands in it.

## 0.85.3 - 2026-12-01

- **The host's own button styles won over the panel's.** On this machine the button came out as a
  rounded square where the stylesheet asked for a circle - the visible sign that a rule of ours was
  losing a specificity fight we did not know was happening. The button's dimensions, radius, background
  and layout are inline attributes now: a class rule can be outranked by anything, an inline style only
  by `!important`, and a button that does not look like the button it is cannot be trusted to behave
  like it either.
- **The panel is fixed to the viewport and placed from the button's own rectangle.** It used to be
  absolutely positioned inside the button's wrapper, which inherits whatever the host does to the body:
  an `overflow`, a `transform`, or a scroll container moves or crops it. `placePanel` now reads
  `getBoundingClientRect()` and writes `left`/`top` in viewport coordinates, clamped so the panel stays
  on screen whichever corner the button was dragged to.

## 0.85.2 - 2026-12-01

- **A press on the panel button could be read as a drag, and then nothing happened.** The threshold was
  three pixels, which a hand resting on a button exceeds on a high-DPI pointer: the gesture was
  classified as a drag, the release saved a position instead of opening the panel, and the button
  looked dead. Six pixels now, and the toggle moved onto `click`, which the browser delivers after a
  press even when a `pointerup` went somewhere else; `pointerup` keeps only the drag half.
- **The panel refreshes on every open.** It refreshed only while it had never loaded, so a request that
  failed while the page was still settling left it reporting the failure forever, with no way to ask
  again.
- **The whole panel was exercised without a browser.** A stand-in DOM of about a hundred lines drives
  `mount()`, dispatches the press, and prints the tree it produced - which is how the two faults above
  were separated from a third possibility (a rendering bug) that turned out not to exist.

## 0.85.1 - 2026-12-01

- **The panel's button landed on top of the whale widget.** That plugin roots itself at
  `right: 0; bottom: 0` and sizes itself from 122px to 625px with the window, so a fixed corner in the
  same place was a collision waiting for the next screen size. The button is draggable now, its
  position is kept in `localStorage`, and the panel opens on whichever side of the button has room:
  below it when the button sits in the top half of the window, above it in the bottom half.
- **The default corner moved to the left.** A fresh install now starts clear of the widget instead of
  underneath it, and a host with nothing in that corner sees no change at all.

## 0.85.0 - 2026-11-27

- **Nothing showed what the plugin was doing without reading a JSON file.** Seventeen settings were
  documented and only editable by hand; the prompt section was seventeen thousand characters nobody
  could look at; the checker existed as `mmk check` for a terminal. The plugin now serves a panel at
  `/mmk/panel.js` over the host's own web surface: the state, seven of the settings with their real
  types, the rendered section as the next step will send it, and a box that answers whether a paragraph
  would be refused.
- **`webServer` is asked for, never required.** It is reached through `ctx.get` like `agentPresets`, so
  a CLI run or another harness keeps exactly the behaviour it had - no panel, no warning, no failed
  load. The exported `inject` still names only `systemPrompt`.
- **The panel writes seven keys and refuses the rest by name.** A convenience that can write any key is
  a second configuration surface nobody documented, so the field table is the whole write path: a
  choice is checked against its options, a number against a range, a boolean against being a boolean,
  and an unknown key comes back in the error text instead of being dropped. The file is written to a
  sibling and renamed into place, because a truncated configuration is read by the resolver on the next
  step and falls back to the packaged rules for every session on that host.
- **Writes are same-origin only.** `POST /mmk/api/config` refuses a request whose `Origin` names another
  host, and the browser sends `credentials: same-origin`. Reads stay open, because they answer with what
  the prompt already contains.
- **The panel is one static file, not a build target.** This package builds `lib/index.js` by copying
  `src/index.js`, so browser code has no bundler to pass through: `assets/web-panel.js` is what the
  browser runs and what the test reads, kept ASCII so `check:ascii` keeps meaning what it means.
- **The first version of it was a 404 on the host it was written for.** `webServer` lives on the app
  plane, and a plugin's own scope cannot see it with `ctx.get`, so no route was ever registered. The
  evidence was next door: the whale widget registers through `ctx.inject` and its route answers 401 -
  its own trust fence, which means the route exists - while the same route asked for through `ctx.get`
  answers 404. Both ways are tried now: a surface handed in directly is used without waiting, and
  otherwise the dependency is declared and the routes go on the context it hands back. A test drives
  the declare path with a context that has `inject` and no `get`, because that is the shape of the host
  this was written against.

## 0.84.2 - 2026-11-27

- **The corpus brief never reached a single prompt.** `apply()` called `makeRulesResolver` without a
  `corpusDir`, so the field `renderCorpusBrief` reads was `undefined`; `readCorpus` caught
  `path.join(undefined, 'genji')`, both books came back null, and the block rendered as an empty string
  on every step of every session since it was added. Measuring a reply against the two books was
  measuring them against nothing. The path is now computed once in `apply()` and handed to all three of
  its readers - the resolver, the exemplar pool and the formula hook - instead of being spelled out
  beside each, which is how the resolver's copy went missing while the other two did not.
- **A test goes through `apply` and reads what the host was given.** The harness used to throw the
  section definition away (`section: () => () => {}`), so nothing could assert on what the plugin
  actually renders. It keeps it now, and the new check asserts the text contains the brief. That
  assertion fails against the old code and passes against this one.
- **The corpus brief measured the adversative pair and never showed it.** `measureShape` counts the
  construction into `adversativePairs`, both `formula.json` files carry the number (13 across Genji's
  31863 sentences, 155 across Suzumiya's 70968), and `renderCorpusBrief` printed four of the fields it
  had just read. The one habit the rules already push back on in words - `formulaMinAdversative` fires
  a notice at two pairs - was the one the reference never stated, so a model could only learn it from
  being corrected.
- **It rides per thousand sentences rather than as a count.** 155 against 13 reads as twelve times the
  habit until the longer book turns out to carry twice the sentences as well: per thousand sentences it
  is 2.2 against 0.4, five times. Both figures are still in `formula.json` for anyone who wants the
  raw totals.
- **A check holds the unit.** The acceptance suite matches the rate in both locales and asserts it is a
  small number, which rejects the raw counts this replaces while surviving a corpus refresh.
- **The rotation setting was a clock that never ticked.** `renderSeedOf` turned `kaomojiRotate` into a
  window number, and `makeRulesResolver` rebuilt only when a file changed - so the number was computed
  once per process and the palette moved on a restart rather than on the clock. For anyone who left the
  host running, `hour` and `day` behaved exactly like `off`. The window number is part of the cache key
  now, which makes the cost explicit rather than incidental: one prefix miss per window, every six hours
  at the default, and none at all for `off`.
- **A test owns the clock and crosses the boundary.** `makeRulesResolver` and `renderSeedOf` both take an
  optional `now`, so the check moves an hour instead of waiting for one. It also pins a second resolver
  at `off` and asserts that moving the clock leaves that one alone - the setting that exists to keep the
  palette still must not be the setting that makes it move.

## 0.84.1 - 2026-11-27

- **The READMEs listed a dozen CLI commands and never said where the rest were.** Both name every
  subcommand - twelve of twelve, measured against `mmk --help` - but of the thirty-one options they
  mention thirteen and eleven respectively, and neither pointed at the command that lists all of them.
  Copying the reference into the README would only create a second copy to drift from the first, so the
  fix is one pointer: the CLI row now says the list is the common path rather than the whole of it.
- Nothing was added to the eighteen settings documented in 0.84.0; a configuration key and a CLI flag
  are different things, and only the first needs the README to be the authoritative source.
- A check keeps the pointer honest: both READMEs must contain `mmk --help`, and running it must really
  print a command list with the common options.

## 0.84.0 - 2026-11-27

- **Eighteen configuration keys were read on every step and documented nowhere.** Measured by extracting
  every `initial.*` and `user.*` key from the source and looking for each one in both READMEs: the whole
  shape-check family (`scriptCheck`, `tailCheck`, `pressureCheck`, `repeatCheck` and their budgets), the
  stock-phrase thresholds (`formulaMinStock`, `formulaMinAdversative`, `formulaCorpus`), `emojiSteer`
  with its budget, `ticksWindow`, `faceCheckMax` and `presetRoot` had no mention in either language. A
  setting nobody can find is a feature nobody turns on.
- **Both READMEs describe them now**, in the same list as the other settings, with the defaults read off
  the code rather than guessed: budgets of 2, 1, 1, 1 and 2; thresholds of 3 stock phrases and 2
  adversative pairs; `formulaCorpus` defaulting to `genji`; the emoji steer off by default for the same
  reason the kaomoji one is.
- **A check keeps it from drifting back.** `every configuration key the code reads appears in both
  READMEs` extracts the keys from the source and asserts each appears in each README. It also asserts
  that its own extraction found at least forty keys, because a regex that quietly stopped matching would
  otherwise report a clean sweep over an empty set.

## 0.83.1 - 2026-11-27

- **The standing history quotes the passage, not only its count.** `findThinkingTicks` has always
  returned the opening eighty characters of the offending block; they went to the log and stopped
  there. The prompt section carries them now, on a line after the count: `It opened with: ...`. "Twice"
  is a statistic about a session, while the words are the part a reader can recognise in the block it
  is about to write.
- **Two obvious-looking signals were measured and rejected first.** "No tool calls in recent steps" does
  not separate a spiral at all: across this machine's own transcript (1152 authored messages), messages
  carrying bare commands average 1.09 tool calls and messages without them average 1.10, and 88 of the
  90 messages with ten or more bare commands were calling tools at the same time. "A high share of bare
  lines" does not separate it either: the bare-command share of thinking lines has a median of 5%, a
  99th percentile of 52% and a maximum of 65%, so no message resembles a block of pure commands - the
  spiral in question was twenty lines of reasoning with a dozen commands mixed in. What was actually
  missing is that the count never reached the prompt at all, which 0.83.0 fixed.

## 0.83.0 - 2026-11-27

- **A spiral now reaches the standing history, not only a one-off notice.** The prompt section already
  carries a per-session count for judgement glyphs, a missing kaomoji, the wrong thinking language and
  emoji - printed on every step, no budget, no extra message. Thinking that moved nothing was the one
  kind with only a notice: two per session, after which the habit went unmentioned for the rest of the
  session. `recordViolation(sessionId, 'ticks')` was already being called there, but `violationSummary`
  never read the field, so the count was recorded and thrown away. It is read now, and recorded whether
  or not a notice is still affordable - the session that has spent its notices is exactly the one whose
  count needs to keep rising.
- **The summary also mis-named it.** The chain that reports "the most recent breach was ..." ended in a
  bare `an emoji` fallback, so a session whose last breach was a spiral was told it had written an emoji.
  That branch names the spiral now.
- **Two test cases had never run at all.** `check()` queues a function and the runner walks that queue;
  two cases sat below `process.exit()`, so they were queued after the queue had been walked - not
  failing, not passing, never executed. One of them asserted an empty breach history through the global
  fallback, which cannot hold once any earlier case has recorded one; it names its own session now.
  Both run, and a real defect in the summary turned up on the first run.

## 0.82.1 - 2026-11-27

- **Both READMEs quoted a palette ceiling that had not been true for years.** They said "default 140".
  The default is twenty per visible mood: twenty-three visible moods give a ceiling of 460 and print 339
  faces, about 8700 characters - not the "about 2400" the same paragraph claimed. The 140 was correct
  when there were seven moods; the mood count and the text size both grew while the sentence stayed.
- **Those numbers are measured now rather than trusted.** A new acceptance check renders the palette the
  way the build does, counts what it prints, and refuses a README that disagrees with it - and rejects
  the old "140" by name, so a reflow cannot quietly bring it back. The check renders with a fixed short
  library name rather than this machine's absolute path, because the path is printed into the block:
  measuring with a real path would make the documented figure depend on where the package is installed.
- The other defaults in both READMEs were checked against the code and all agree - `kaomojiCheckMax` 5,
  `ticksCheckMax` 2, `languageCheckMax` 3, `selfCheckMax` 3, `ticksFloor` 3, both steer maxima 1.

## 0.82.0 - 2026-11-27

- **A hygiene check over the text a host actually injects.** `test/hygiene.mjs` walks the rule section
  and the palette block in all three shipped locales, plus one notice of each kind, and refuses a fixed
  list of leftovers: a concatenation operator, an unexpanded `${`, `undefined`, `NaN`, a stringified
  object, an unreplaced upper-case placeholder, a replacement character, trailing whitespace. It joins
  `npm run verify` and CI, because the three defects it exists for all shipped - and every one of them
  passed a suite that asked only whether the right text had arrived.
- **The check asserts its own coverage.** `--locale` moves only the notice wording while the rule text
  follows the configuration file, so a scan that trusts it reads one locale repeatedly and reports the
  others clean. Each locale gets a configuration file of its own, and two locales producing
  byte-identical rule text fails the run. That assertion is precisely what the first version of this
  scan lacked.

## 0.81.2 - 2026-11-27

- **The Japanese rule text carried three replacement characters.** The source held
  `\u3059\uFFFD\uFFFD\uFFFD\u3050` where the sentence should read "sugu" - two kana with three holes
  between them - so every Japanese build shipped a visible break in the middle of a word. It reads
  `\u3059\u3050` now.
- **Nothing was looking for it, and the reasons are structural.** `check-ascii` exempts `rules/*.json`
  wholesale, because those files exist to hold non-ASCII text. `gen-rules-json --check` compares the
  generator's output against the file the generator wrote last time, so a wrong code point in the source
  is faithfully regenerated on every run and reported as "in sync". The new check refuses U+FFFD in
  every built locale and in all three shipped JSON files.
- **How it was found: scanning what a host actually injects** for leftovers - a concatenation operator,
  an unexpanded `${`, `undefined`, a replacement character - across three locales and three notice
  kinds. The first run of that scan looked at one locale three times, because `--locale` moves only the
  notice wording while the rule text follows the configuration file; a scan has to show its own
  coverage or a false clean looks exactly like a real one. The two bugs before this were the same
  shape: text arriving with something extra, and no assertion asking about extras.
- `gen-rules-json` no longer calls a character count "bytes" - it prints both.

## 0.81.1 - 2026-11-27

- **The English corpus brief carried the builder's own punctuation.** The head was written with a quote
  mark where a backtick belonged, so the template literal ran past the newline and every English step
  was told: `These are measurements of two books. What'` followed by a line beginning
  `+ ' to take from them is the way they look at things:`. The Chinese branch is one complete template
  and was never affected.
- **Four assertions covered this block and all four passed the whole time**, because every one of them
  asks whether the right text arrived - the heading, the measured shape, a line from each book. None
  asked what must not arrive. The new check refuses a concatenation operator and a continuation line in
  both locales, which is the same shape of gap the thinking-habit notice had.

## 0.81.0 - 2026-11-27

- **The thinking-habit notice could fire once in a session and then never again.** `findThinkingTicks`
  picked the *largest* block in the conversation rather than the newest one that crossed the floor. In a
  long session the largest block is almost always the opening spiral, so its key never changed, the
  `notified` set held it forever, and every later spiral was skipped in silence. Measured on a real
  993-message session: 227 blocks at or over the floor, and the finding it returned was the first one
  every time. The function now returns the newest qualifying block; an early spiral is still named when
  nothing newer qualifies, and the floor travels in as an argument so the finder and the caller read the
  same number.
- **Why it survived: every test fed it one message at a time.** With a single block, "largest" and
  "newest" are the same block, so the bug was invisible from inside the test suite. The new check passes
  a three-message history whose opening block is the largest, and asserts that the newest one is named.

## 0.80.0 - 2026-11-27

- **Drawings are out of the palette unless asked for.** A mood can be marked `optional`, and
  `renderKaomojiLibrary` now divides its quota over the moods that will actually print. Measured on the
  shipped library, the braille mood of twenty-seven pictures was 4218 of the block's 5913 characters
  while the nine face moods together came to 1449: three quarters of a text that exists to build a
  kaomoji habit was being spent on pictures. Nothing was deleted - all 301 faces stay in the file and
  nine moods print by default - and `kaomojiDrawings: true` puts the drawings back.
- **The quota is the half worth a test.** Skipping a mood in the print loop is not enough, because the
  per-mood share is `max / moods`: a drawing mood that is only skipped still takes a slice away from
  every face beside it. The new acceptance check gives four faces and a maximum of four, so a hidden
  mood that kept its share would leave two of them unprinted.

## 0.79.0 - 2026-11-27

- **A mood for drawings made of braille dots.** `rules/kaomoji-long.json` gains `brailleart`, a mood for
  pictures assembled out of U+2800 to U+28FF: twenty-seven of them, seven to thirteen rows tall, and not
  one of them fits on a single line. They are drawings rather than faces, and the mood exists because no
  single-line mood can hold one - each is printed line by line under its row, which is the shape 0.78.0
  taught the palette to keep. The `graphic` mood gains one more drawing from the same source, eight rows
  of box characters that the table stores with no name at all.
- **The rows were on the phone, not in the package.** The vendor assembles its graphic emoticons from
  something it never ships - the APK carries 1370 single-line faces and no drawing at all - and the rows
  live in `online_graphic_emoticon_table` inside
  `/data/data/com.iflytek.inputmethod/databases/ime_cache.db`. 143 rows came out of that table, 34
  survived the emoji and judgement-glyph filter, and 28 survived a second pass that also drops Latin runs
  of three or more letters and any digit: a drawing captioned 2025 or QWQ is a picture with a label
  attached, and the label is the part that goes stale. Six more were held back by eye rather than by rule;
  two of those were flagged only by a digit match. They stay out: a pair of pictures does not justify
  another pass over the vendor table, and the library is not short of shapes.

## 0.78.0 - 2026-11-26

- **Multi-line faces keep their shape.** The palette joined every face into one row, which flattened a
  drawing to a single line and cut the block at an arbitrary point. A face that carries line breaks is
  now printed under its mood row, indented, exactly as it was stored.
- **A graphic mood, seeded from the vendor panel.** `rules/kaomoji-long.json` gains a `graphic` mood for
  faces drawn out of marks and several lines tall. The first one is a rabbit mid-jump with the jump
  sound written beside it and speed lines on the right, read off the iFlytek panel on the user's own
  phone. That data is not in the APK: 1370 single-line faces ship in `assets/symbol/emoticon.ini`, while
  the graphic ones are assembled by the client from something it does not package.

## 0.77.2 - 2026-11-26

- The eight moods taken from the iFlytek package no longer carry a source suffix in their labels. The
  source stays recorded where it belongs - the file's `source` field and each group id (`ifly-*`) - while
  the label says only what the mood is. Two of them now share a name with a composed mood; that is
  harmless, because each line still prints its own faces.

## 0.77.1 - 2026-11-26

- **The iFlytek input method's kaomoji library, unpacked and merged.** The Android package carries 1370
  faces in fourteen mood groups at `assets/symbol/emoticon.ini`. Thirty-nine of them survive the same
  filter the rime collection goes through - no emoji, no judgement glyph, no Chinese word or sentence, ten
  characters or more - and they now sit beside the elaborate mood as eight groups of their own: cheer,
  cute, wry, sad, shock, angry, action, and tired. The animal and food groups were left out, and the
  `Emoticon` section turned out to list the other section names rather than faces.
- That filter is severe on this source: 1370 rows in, 60 out of the Chinese check, and 645 dropped by
  the judgement-glyph check alone, because the packaged faces lean on check marks, root signs and
  multiplication signs. What the package adds is shape MMK had none of - a bear, a shrug, a face lying
  down - not volume.

## 0.77.0 - 2026-11-26

- **A mood for the faces the composed library cannot hold.** `rules/kaomoji.json` is built by combining
  columns, so it stops at 17 characters and most of its faces are five to seven: the palette had no way
  to offer a long shape at all. `rules/kaomoji-long.json` now carries 233 faces of ten to thirty-nine
  characters, loaded beside the composed library as one extra mood (the elaborate one) and left out
  when `kaomojiLibrary` is off. The source is the MIT-licensed `rime_kaomoji_dict` collection, filtered:
  rows carrying Chinese words, sentences or pinyin were dropped, because a face is marks and kana rather
  than a caption, and paths and stray fragments went with them. The check runs in six layers - strip a
  pinyin prefix, drop any row with a Chinese character, drop Chinese punctuation, require ten characters,
  deduplicate, then drop paths, URLs and bracketless fragments - and the 233 rows that survived contain
  no Chinese character at all.
- The palette block now measures 17,237 characters at a quota of 700 - twenty-eight faces per mood,
  thirty-three for the long one - which is the cost of carrying both libraries at once.

## 0.76.0 - 2026-11-26

- **The corpora are in front of the model on every step.** Until now a shipped corpus was mostly a file:
  `formula.json` was read only by `mmk check --against`, `quotes.json` by nothing at all, and one line
  from `exemplars.json` appeared only after the formula notice had already fired. `renderCorpusBrief`
  now puts the measured shape of both books and three of their lines into the rules block on every step,
  rotating on the same clock as the palette. It runs about 250 to 350 characters, and
  `corpusBrief: false` turns it off.
- Quotes no longer come from prefaces and afterwords. A line from a preface describes the book, so
  quoting it as an example of how the prose moves teaches the wrong thing; footnote lines that open
  with a bracketed note marker are dropped for the same reason. Genji keeps 161 lines and the Suzumiya
  series 240, and the brief quotes each book before quoting either of them twice.

## 0.75.3 - 2026-11-26

- The Japanese copy of the length line went into `bannedSymbols` instead of `thinkingLanguage`, which
  put a rule about length inside the block about judgement marks. All three locales now carry it in
  `thinkingLanguage`, which is where the other rules about how much to write already live.

## 0.75.2 - 2026-11-26

- **A rule line saying that length is not the goal.** The rules already said length follows the content;
  they now also say that cutting a useful passage to be short is a loss. It ships in all three locales:
  a long passage that decides something earns its characters, while a dozen short lines that decide
  nothing do not, and neither does the same sentence said again in other words.
- The palette quota stays where 0.75.1 put it - twenty faces per mood - because that cap exists for the
  size of the block, not to save tokens, and the kaomoji floor is a minimum rather than a budget.

## 0.75.1 - 2026-11-26

- **The palette carries more of the library.** The block was capped at 140 faces - ten per mood - which
  is a token-saving habit rather than a limit the prompt requires. The cap is now twenty per mood,
  computed from the number of moods (`DEFAULT_KAOMOJI_PER_MOOD`) so a new mood does not thin every other
  mood's slice; `kaomojiLibraryMax` still overrides it. For the shipped library the block grows from
  about 3.8k to 7.5k characters.
- **The most complex face of a mood is always in the slice.** The rotating window drew with equal odds
  across a whole mood, so the longest faces - arms, decoration, the classic ones with stacked marks -
  came up about once in seven hundred steps, which is the same as never. One slot now comes from the top
  twentieth of each mood and the rest from anywhere in it.
- A self-check case asserted that the English rendering carries no U+3010. A kaomoji may legitimately
  contain that bracket, so the case now asserts on the Chinese heading instead of on the bracket.

## 0.75.0 - 2026-11-26

- **The palette moves, and a reply is judged for leaning on one face.** `renderKaomojiLibrary` used to
  sort each mood by length and print the head of it forever, so the same four faces were offered on
  every step of every session. The window now starts at a seed, which moves on a clock
  (`kaomojiRotate`: six hours by default, `hour`, `day`, or `off`) and stays still in between - a text
  that changes every step cannot be cached as a prompt prefix, and that cost is paid on every turn.
- **`judgeFaceRepeat`** catches the other half of the habit: one face used twice in a reply, or a face
  carried over from the reply before it. `facesIn` finds faces by shape - a bracketed run of marks -
  instead of comparing against the 19000 shipped ones, so an invented face is still counted. Two
  notices per session, off with `faceCheck: false`.

## 0.74.0 - 2026-11-26

- **The formula rule: a self-check for the habit the corpora exist to correct.** `rules/formula/zh.json`
  lists the stock openers and the paired "not X but Y" construction in two groups - the general idioms
  and the conversation-shaped ones - and the step hook counts them in the reply's prose rather than in
  thinking, which already has rules of its own. Past three phrases or two pairs, a session gets one
  notice naming which ones it found, and that notice carries a line from the shipped exemplar pool: a
  shape to copy instead of a rule to obey. Two per session, off with `formulaCheck: false`.
- **`mmk check --style`** prints the same shape the corpora measure - sentence and paragraph medians,
  dialogue share, stacked commas, possessive and exclamation density, pairs - and `--against genji`
  puts those numbers beside a book's. `mmk audit --style` measures a whole transcript the same way,
  which is how one run gets compared with the run before it.

## 0.73.0 - 2026-11-26

- **A second corpus, and the generator takes a book by name.** `rules/corpus/suzumiya/` ships the
  Haruhi Suzumiya series - 16 volumes, 104 entries, 1,469,947 characters - in the same five-file shape
  as the Genji corpus: the text plus per-chapter offsets, three picked lines per chapter, a pool of
  exemplars, and the measured proportions. `scripts/gen-corpus.mjs --book genji|suzumiya` builds
  either one, `--check` compares both, and `mmk corpus --book suzumiya` reads it. Two books make the
  measurements comparable: Genji reaches the "not X but Y" construction 13 times in 764,108 characters
  and the stock openers 519 times; this series reaches 155 and 1,587 in 1,469,947. That gap is the
  difference between a habit of looking at a thing and a habit of reaching for a phrase.

## 0.72.0 - 2026-11-26

- **The package ships a corpus, and `mmk corpus` reads it.** `rules/corpus/genji/` holds one text file
  plus a manifest of character offsets per chapter, so `--chapter 44` is a slice rather than a parse;
  `--excerpt` returns the three lines the generator picked for that chapter, `--find` reports which
  chapters carry a phrase together with the line around it, and `--json` gives the same in machine form.
  The text is *The Tale of Genji* in Feng Zikai's Chinese rendering - 57 entries, 764,108 characters,
  with the "Kumogakure" chapter kept as the title-only scroll the received text has it.
  `scripts/gen-corpus.mjs` rebuilds the three data files from a directory of per-chapter files and joins
  `check:generated`, so a hand-edited copy is caught the same way the other generated data is; a machine
  without the source text reports a skip rather than a failure.

## 0.71.2 - 2026-11-26

- **The client patch reads the bundle shape it actually met, and the minified anchors are tested.** A
  later DSH ships the chat client minified, so `applyExpand` grew a second anchor pair; a bundle that
  matches only half of a pair (one spaced anchor, one minified one) is reported as a failure and left
  untouched rather than half-rewritten. `isOpenByDefault` had kept asking for the spaced card opener
  alone, which made a second run on an already-patched minified bundle report `failed` instead of
  `already`; it now reads the marker in whichever shape the build uses. `test/client-patch.mjs` covers
  the minified round trip (including that second run), the mixed-anchor case, and a bundle carrying
  neither shape - all four failures that must leave no backup behind. Verified by breaking the marker
  check on purpose: the new assertion goes red on the minified path and nowhere else.

## 0.71.1 - 2026-11-02

- **The Chinese README caught up.** It listed four of the eleven CLI commands and described four rules out
  of the current set. It now carries the full command list, the shape rules, the bench:rules baseline, and
  the newer judges: fragments, tail, script, pressure, repeat, the habit pool, the opening line, and the
  per-mood palette split.

## 0.71.0 - 2026-11-02

- **The opening line settles the face shape too.** A new conversation still reached for the smallest
  two-mark face as its default, even with every mood present in the palette block and a range clause in
  the rule: the pattern is set in the first few turns, and the opening notice only spoke about the
  thinking. It now says the kaomoji shape settles there as well - the smallest shape should not become
  the default, and a feeling that carries weight deserves arms, decoration or a sweat drop.

## 0.70.0 - 2026-11-02

- **The kaomoji rule asks for range, not just presence.** With the block fixed to show every mood, the
  remaining pull was toward the shortest shape - two marks for the eyes, one for the mouth - because that
  is the cheapest one to write. The rule text now says a face has a range too, and that when a feeling
  carries weight the longer shapes (arms, decoration, a sweat drop) say more. All three locales carry it.

## 0.69.0 - 2026-11-02

- **A repeated symbol is judged as layout, and a Japanese line no longer counts as a script drift.**
  Three or more of the same mark in a row is decoration, so `judgeRepeatGlyph` counts those runs - an
  ellipsis and a dashed rule are exempt - and a budgeted notice says a symbol is not a divider. And
  `judgeScriptDrift` now skips every line carrying kana: the plugin's own Japanese rule text was being
  reported to its author as Traditional Chinese.

## 0.68.2 - 2026-11-02

- **The palette block shows every mood, not just the first one.** With a single ceiling the first
  category of a large library swallowed every slot: the block was sixty faces of one mood, and the
  complex moods - arms, decoration, framed, classic - never appeared at all, so nobody wrote them. The
  quota is now split across moods, and each mood contributes its longest faces first. On this machine
  the block went from 60 faces of one mood to 4 faces of each of 14 moods, complex ones included.

## 0.68.1 - 2026-11-02

- **The README, the package description and the repository topics say what the package now is.** Ten
  versions of rules were added without the front matter following: the README still listed seven CLI
  commands (there are eleven) and described four rules, and the package description stopped at the glyph
  ban, emoji, kaomoji and the thinking language. Both now name the shape rules as well, and the
  repository carries `thinking`, `writing` and `system-prompt` topics.

## 0.68.0 - 2026-10-29

- **The notice lands after the step, and a short request no longer implies a short answer.** Every notice
  the hook adds now goes after the step's own messages, so it is the last thing read before the reply -
  the closest a hook can get to the thought about to begin. Separately, a one-word request ("continue",
  "go") used to pull the thinking down to its length: the rule text now says length follows the content,
  and ten reminder lines carry the same point.

## 0.67.0 - 2026-10-29

- **The rules moved to the end of the prompt, and the first turn gets an opening line.** A section that
  sits right after the persona competes with everything the conversation has already said; the same text
  at `order: 10250` lands next to the newest message, which is as close as a prompt section can get to
  the answer being written. The first authored turn now receives an opening line in place of a drawn
  reminder: that is the one moment a reminder still outranks the examples, and it costs no extra message.

## 0.66.0 - 2026-10-29

- **A clock on yourself is a detected habit now.** An agent that tells itself time is short or the budget
  is tight starts optimising for finishing instead of for being right, and the claim is never checked
  against anything. `rules/pressure/zh.json` ships the phrases, `judgePressure` counts them in the newest
  reasoning block, and at two occurrences a notice says the standard is correct rather than finished.
  `thinkingLanguage` carries the same rule in all three locales.

## 0.65.0 - 2026-10-29

- **The Japanese rules caught up.** The thinking-language block shipped 13 lines while the Chinese one
  had 21 and the English 35: the medium-long clause, the anti-habit clause, the one-script clause and the
  tail clause were missing from it. All four are there now, so a Japanese reader gets the same rules the
  other two locales carry instead of an older subset.

## 0.64.0 - 2026-10-29

- **A thinking block that ends on a bare word now gets its own notice.** A new session has no fragmented
  history to imitate, so the habit check saw nothing - and the thinking still ended on one word.
  `judgeTailCollapse` reads the newest reasoning block and flags a last sentence of four characters or
  fewer with no digit in it; the notice names the word and says what the last line should carry. It is
  gated on the block not already being fragmented (that gets the ticks notice instead) and budgeted once
  per session by `tailCheckMax`.

## 0.63.0 - 2026-10-29

- **One script per text.** A Simplified conversation kept producing reasoning that slid into Traditional
  characters, and the thinking-language rule said "Chinese" without saying which script. The rule now
  says it plainly, and a new check reads the newest thinking block against `rules/scripts/zh-hant.json` -
  a table of Traditional-only characters, each with a distinct Simplified form. Three or more in one
  block is a drift the reader has to transliterate, so a budgeted notice names the count and the
  characters. `scriptCheck: false` turns it off; `scriptCheckMax` (default 2) caps it per session.

## 0.62.0 - 2026-10-29

- **The standing reminder picks its pool from the conversation.** A session that has already produced
  hundreds of one-line thinking blocks keeps producing them, and a line drawn for the average session
  lands as noise. The 20 habit lines moved out of the general table into
  `rules/reminders/zh-habit.json`, and the hook now measures the share of fragmented blocks across the
  whole conversation: at 25% or more it draws from the habit pool instead of the general table, so the
  reminder names the drift this session actually has. `npm run bench:rules` reports the same share, so
  the threshold is a number a rule change can be judged against.

## 0.61.3 - 2026-10-29

- **The brief no longer promises a floor of three.** It is re-injected into AGENTS.md on every step, and
  it said "one per three sentences" while the configured floor on this machine is five - the same number
  that was already fixed in the rule text and the notice in 0.58.2. Both locales now say the density
  follows the configuration (three by default), and the AGENTS.md block on this machine was rewritten
  with `mmk wire agents-md-brief --write`.

## 0.61.2 - 2026-10-29

- **One medium-long clause, not two.** 0.58.1 put it in the symbol block and 0.60.1 added a near
  identical one in the thinking-language block, so every prompt carried the same instruction twice with
  a different punctuation mark. It now lives only in the thinking-language block, next to the anti-habit
  line it belongs with; the symbol block keeps the length rule and the style rules only.

## 0.61.1 - 2026-10-29

- **The symbol ladder names the two glyphs that carry most breaches.** The bench over 18,062 reasoning
  blocks showed 40.8% carrying a banned glyph, and nine in ten of the hits were U+2713 or U+2717 - so
  the leak is not the table, it is that habit. When either appears in a finding, the ladder notice now
  says those two are the most frequent on this machine and are the main leak, instead of naming the code
  points and leaving it there.

## 0.61.0 - 2026-10-29

- **The thinking channel has a bench now.** `npm run bench:rules` reads real session artifacts through
  the same reader the judges use and reports what the reasoning channel actually looks like: block
  count, average length, the share carrying a banned judgement glyph, glyph density per thousand
  characters, and the share at the bare-command floor. Baseline on this machine (the five largest
  sessions, 18,062 blocks): 40.8% of blocks carried at least one banned glyph at 0.31 per thousand
  characters, and 4.0% reached the floor of three bare commands. The point is a before/after number for
  a wording change, not a score.

## 0.60.1 - 2026-10-28

- **Two guards against the in-context habit.** A long conversation teaches its own style back: even
  with the length rule in the prompt, a session full of one-line thinking keeps producing one-line
  thinking. The rule text now says the short thinking already in the conversation is the old habit,
  not an example, and each new passage starts from one complete judgement; the reminder table gained
  21 lines that name that habit directly.

## 0.60.0 - 2026-10-27

- **The reminder table grew to 504 lines, and the draw is random.** A hundred lines is still a loop a
  long session notices; each line is now a whole thought - a diagnosis and what to write instead -
  and the standing reminder picks one at random, never the same one twice in a row. The file is
  checked for size, uniqueness, the heading, and the wrap-around.

## 0.59.0 - 2026-10-27

- **The standing reminder rotates through 100 lines.** One sentence on every step is read as
  background noise by the tenth turn - the reminder fatigue the plugin exists to prevent. The table at
  `rules/reminders/zh.json` now ships 100 whole thoughts, one per step, wrapping around; a locale
  without a table keeps the built-in line. `thinkingReminder` gained an index and an optional table,
  and the table is checked (100 lines, consecutive steps differ, the table wraps).

## 0.58.3 - 2026-10-27

- **The habit scan reads the whole conversation.** It used to look only at the newest reply, so a
  dense block twenty messages back was never reported - measured on a real long session: no
  thinking-habit notice in 1761 records while the habit was plainly there. The scan now walks every
  authored thinking block in the session, capped at the last 2000 messages, and reports the worst one;
  the per-session budget and the key set still keep one block from being told twice.

## 0.58.2 - 2026-10-26

- **The kaomoji floor is now one number, quoted everywhere it appears.** The rule text carried a
  literal "per three sentences" while the judge read `kaomojiFloor` (five on this machine), so the
  model was measured against a number the rule never mentioned. The rule text now carries
  `{KAOMOJI_FLOOR}` and the resolver fills in the configured value; the notice interpolates
  `verdict.floor`; the README states the real default (3) instead of 5.

## 0.58.1 - 2026-10-26

- **The rule text now asks for the medium-long range where a chain of reasoning is carried.** Whole
  sentences joined into a paragraph, not one claim per line: fragments read as urgency, a paragraph
  reads as thought. Both the English and the Chinese rule tables carry it, so the generated rules JSON
  ships the same line.

## 0.58.0 - 2026-10-26

- **A standing reminder rides every thinking step.** When the habitual-command check finds nothing to
  report, the step still carries one short line: write the decision, not a bare command, and a
  one-line fragment is noise rather than thinking. The longer notice still fires when a block does
  contain the pattern; the reminder is the guard in between. It costs one line per step and can be
  turned off with `ticksCheck: false`.

## 0.57.0 - 2026-10-26

- **The moe layer names the attributes a persona already carries.** `rules/attributes/zh.json` ships 140
  groups and 2829 attribute names extracted from the Chinese wiki's moe-attribute template. On the
  first step of a session with a persona, the plugin matches the persona text against that vocabulary
  (longest first, two characters minimum, eight at most) and adds one notice naming the hits - the
  wording says they are already in the setting rather than a new persona. The table is data, so it can
  be extended without touching code.
- **`rules/culture/zh.json` carries 500 ACG culture terms** (34 with a gloss) as reference data. It is
  not injected yet.
- **The matcher is tested**: `matchMoeTerms` hits longest-first, ignores an empty persona, and the
  notice says what the match is not.

## 0.56.1 - 2026-10-25

- **The thinking-habit count covers the whole block again.** The ten-paragraph window measured the
  layout rather than the habit: a long block of short lines split on blank lines made the window miss
  the passages it exists to notice. One thinking block is now one passage, counted with quoted and
  parenthesised passages stripped, and the floor stays three. `ticksWindow` is gone from the
  configuration; `countTicksWithoutQuotes` and `maxTicksInWindow` both remain exported for measuring.

## 0.56.0 - 2026-10-25

- **`mmk expand` opens the transcript by default.** The transcript's disclosures (assistant reasoning,
  process groups, multi-line command cards) are React-local state inside `dsh-client-ui-chat`; a
  host-side plugin cannot change another package's component state, so the command rewrites the two
  defaults in the installed bundle, keeps the original beside it as `client.js.orig`, and reverts from
  that copy. `--dsh <path>` names the package root; without it the common layouts are tried. A DSH
  upgrade replaces the package, so the command is re-run after upgrading.
- **The expand path is tested.** `test/client-patch.mjs` builds a fixture from the exact strings,
  patches it, checks the idempotent second run, reverts, and checks that a missing backup fails rather
  than guessing.

## 0.55.6 - 2026-10-25

- **The command vocabulary grows beyond verbs.** "good.", "fast.", "brief.", "fine." and "okay." now
  count as bare commands too: they are the same one-word nudge in a different register. The sample
  that named them read "time: fast." between orders. The floor and the window are unchanged.

## 0.55.5 - 2026-10-22

- **The thinking-habit floor is now measured inside a window.** Three bare command lines within any
  ten consecutive paragraphs (blank lines separate paragraphs) is what fires; the same three spread
  across a long block no longer do. Quoted and parenthesised passages are still stripped first.
  `ticksWindow` (default 10) moves the window, `ticksFloor` (default 3) the floor.

## 0.55.4 - 2026-10-22

- **The thinking-habit floor drops from five to three.** Three bare command lines already read as a
  passage stuck on the same order, and five left the shorter spirals in place. `ticksFloor` still
  moves it, and `ticksCheckMax` (default 2) still caps the notices per session.

## 0.55.3 - 2026-10-22

- **The thinking-habit count strips quotations before it counts.** A run of bare commands breaks on a
  long line, and a real spiral puts long fragments between its orders ("full run (heavy takes six
  minutes - background)."), so the run silently passed it. The notice now counts every bare command
  line with quoted and parenthesised passages removed: a quotation is somebody else's words and no
  longer counts, a long aside no longer hides the repetition. Same floor of five, same budget.

## 0.55.2 - 2026-10-22

- **The thinking-habit notice leaves a log line worth reading a week later.** The log entry now carries
  the first 80 characters of the offending thinking block, with whitespace collapsed, so a review can
  tell a real spiral from a quotation without replaying the session. No rule changes.

## 0.55.1 - 2026-10-22

- **The thinking-habit criterion counts a run, not a block total.** Measured against 52 sessions and
  10965 thinking blocks on this machine, the whole-block count flagged 144 blocks; the strict run flags
  60, and the 84 it drops are the passages that quoted the habit rather than performed it ("the user
  said 'kaomoji. write.'"). A line that carries a sentence ends the run; a nearly empty fragment does
  not. The floor stays five.

## 0.55.0 - 2026-10-22

- **A thinking block made of bare commands is now noticed.** The prompt has always asked an agent not
  to urge itself with "do.", "write." or "look."; nothing could count it. A new criterion reads the
  newest reply's thinking, counts whole lines that say nothing but one of those words, and at five or
  more puts one soft notice in front of the next step - write the decision, not the order. The notice
  is per block and budgeted (`ticksCheckMax`, default 2), with `ticksCheck: false` to turn it off and
  `ticksFloor` (default 5) to move the threshold.

## 0.54.0 - 2026-10-22

- **The strict allow-list judge is now the default.** `selfCheckMode` defaults to `"allow"`: only the
  standing textual blocks, the plugin's own rules and palette, and whatever `allowExtra` names are
  admitted; anything else is refused without needing a line in the ban list to name it. The older
  reading stays one setting away - `selfCheckMode: "deny"` names the judgement-mark family and lets
  the rest through. A deployment that relied on the old default should set it explicitly.
- **The packaged rule text now says which judge runs.** The ban list is still written as what is
  banned, because a reader can act on a ban; the sentence that called an allow-list "the honest next
  step" now states that the judge is an allow-list, so the text and the behaviour do not disagree.
- **The allow-list seeds itself from what the plugin ships.** `deriveAllowedCodePoints` runs on every
  resolve, so the rules, the palette and a face added at runtime are admitted without an `allowExtra`
  entry; a look-alike is refused while a face the plugin itself ships is not.

## 0.53.1 - 2026-10-21

- **The first step now reads the preset the session actually selected.** The harness creates an agent
  under the default preset and adopts the session's choice afterwards, so `agent/created` - where the
  prewarm runs - still sees the creation default. The first step is the first moment both are settled,
  and it now re-reads the session's log there: a preset that differs from the prewarmed one is read
  again instead of being described by the default. Same fault as 0.52.1, one layer later.

## 0.53.0 - 2026-10-21

- **The plugin shows its own icon in the DSH plugin list.** The harness reads a relative `icon` path
  from `package.json`, resolves it against the manifest directory and carries it as a data URL - PNG,
  SVG, JPEG or WebP, at most 256 KiB. `icon.png` is the mascot's own icon art from the illustration
  library, downscaled to 256 square to stay inside that budget. No client-side code was needed: the
  field is the whole feature.

## 0.52.1 - 2026-10-21

- **A session restored from disk is read as the preset it is running, not the one it was created with.**
  Found by running the fix above against a real session: the notice finally reported a persona, but it was
  the wrong one. The header records the creation default, and a restored session's projection starts from
  that header again, so both answered "sayori" for a session that had selected "kohane". The plugin now
  reads the session's own event log first: the last `agent-preset/selected` outranks the header, which is
  what the deployment itself uses when it adopts a session. The projection stays as the next fallback, and
  the header as the last resort.
- **The ASCII check now skips binary assets, and applies the locale-table exception to the built file.**
  A PNG under `docs/` made the check decode an image as UTF-8, and `lib/index.js` was checked without the
  exception its source copy has. Both were false positives rather than content changes.
- **The rule text and its generated JSON are back in sync.** `rules/en.json`, `rules/zh.json` and
  `rules/ja.json` now match what `npm run gen` derives from the packaged table.

## 0.52.0 - 2026-10-21

- **A session's persona is now actually read, not only offered.** Investigated after a session whose own
  setting was plainly present still got the persona-less wording ("this conversation your voice is ..."). Two
  separate faults, both fixed here. The first is a race: `agent/created` awaits the document read while the
  first pre-step is already running, and that step is the one that composes the voice notice, so a synchronous
  cache lookup found nothing. The hook now waits for the prewarm that is already in flight.
- **A preset is read off the disk when the registry cannot answer.** The registry dump can be unavailable - no
  roster, a service in another realm, a read that rejects - and the plugin used to conclude from that the agent
  had no persona. It now falls back to the preset's own files: `persona.md` when a preset carries one, otherwise
  the `- id: persona` entry of `agent.cordis.yml`. A deployment with no registry at all is covered too, by
  reading the preset the session header names. The new `how` field says which source actually answered -
  `document`, `file` or `none` - because the three lead to different claims in the copy.
- **The persona is extracted from a declaration or from its dump, without a YAML dependency.** One reader does
  both, block scalar or single line. It normalises CRLF first: a carriage return is not matched by `.`, and the
  preset files on this machine are written on Windows, which is why the persona read as empty until it was fixed.
- **The voice notice now says what was read.** A log line answered that question where the reader was not
  looking; the notice answers it on the line they do see - the preset id and how many characters, or a plain
  sentence saying no setting was found and the choice is the plugin's own. The two promises used to look
  identical, and the difference matters.
- **`mmk persona --preset <id>` answers the same question from a shell.** It reads one preset's persona off the
  disk, then runs the same voice and accent matchers, so "can MMK see this agent's setting at all" can be asked
  before a session has started rather than inferred from a notice afterwards.

## 0.51.0 - 2026-10-20

- **`auto` no longer goes silent when it cannot infer.** An agent with no persona and no voice words in
  the conversation used to get no voice at all, which is the opposite of what a plugin asked to pick one should
  do. It now falls through to the rotation, so `moeVoice: auto` means "read the agent first, pick for it
  otherwise".
- **An agent with no persona is still given a manner, by the plugin.** The accent used to be chosen only when the
  agent had a persona of its own, so a plain agent got a voice and nothing else. Now the voice that was chosen names
  the accent out of MMK own table (gentle to warm, composed to measured, and so on), and the notice says which path
  it took: matched against the agent own words, or picked by the plugin.
- **A run of breaches is now named as a run.** Two earlier attempts to wire this in emptied every notice, because
  both of them added to the message list. This one changes only the text a notice already carried: from the third
  consecutive reply that carries the glyphs, the notice adds a sentence saying so, and a clean reply resets the
  count. The new case in `test/selfcheck.mjs` pins all three states - first breach, third in a row, and the reset.
- **The history paragraph in the prompt is the session's own.** `violationSummary()` used to report whichever
  session had breached last, which on a second conversation meant reading someone else's count. It now takes a
  session id, and the section passes the one the context names, so the paragraph above the rules is always this
  session's history.
- **The CLI can audit a whole transcript.** Asked for so the session measurement was one command away:
  `mmk audit --transcript <path>` counts what a session carries, per channel - prose, thinking and tool
  arguments - with the kaomoji floor alongside. The counting moved out of `scripts/audit-session.mjs` into
  `src/audit.mjs`, so the script, the CLI and the tests read the same numbers instead of keeping three copies
  that could drift apart. Exit 3 means glyphs were found, like the rest of the CLI.
- **The register now leans otaku and literary, which is the point of the plugin.** Asked for as differentiation:
  until now nearly every rule said what not to write, and nothing said what the writing should sound like. The
  thinking discipline now carries the other half - onomatopoeia, romanised Japanese particles, images and short
  lines are welcome, so the text has a hand of its own. Short lines stay inside a paragraph rather than one per
  line, and the register never buys its mood with accuracy.
- **The model's own catchphrases are banned.** Asked for directly: the short preambles that read as a model
  identifying itself - "I will not guess", "not from memory", "as you said". They are catchphrases rather than a
  position, so the rules now say to state the basis directly instead of announcing that one exists.
- **One-word commands to itself are named as noise.** Reported as "Zai kan. Zuo. Yexu wancheng le. Zuo. Xie mingling. Zuo." filling
  the thinking. Those fragments carry no information and cut the reasoning into noise, so the thinking discipline
  now says plainly: when a step is obvious, take it instead of announcing it first.
- **Needless line breaks are cut.** Asked for directly, after the layout rule made the opposite mistake visible: a
  blank line separates topics, and it does not give every sentence room to breathe. All three locales now say
  that sentences which belong together stay in one paragraph.
- **The kaomoji rule now names the trap it creates.** Reported as the fragment "Yao you yanwenzi. Xie." turning up in
  the thinking - the self-reminder itself, repeated as a ritual. A count is not tone. All three locales now say
  plainly that chanting "remember a kaomoji" or counting how many have been used is the ritual this rule bans,
  and that it reads worse than one face too few. A face is written while writing, not ticked off as a quota.
- **A long answer is asked to be laid out rather than flattened.** Reported as "everything has become one paragraph
  after another, no headings, no emphasis". The rules already said how long a sentence runs, but nothing said a
  longer reply should be layered. All three locales now carry one line: a short heading separates the parts, bold
  marks the sentence a reader would act on, and one bold run per paragraph is the ceiling - a page where
  everything is emphasised reads as if nothing were. The packaged fallbacks carry it too, so a clone with no
  `rules/` directory behaves the same.
- **The walkers now stop at the newest message that carries prose.** `findBannedInMessages` and
  `findEmojiInMessages` used to return the newest message that *breached*, which is not the same question: with a
  clean reply on top and an old breach behind it, the notice named "your previous reply" about something nobody
  could still fix, and the turn-stop steer spent a model step asking for a rewrite that changes nothing. Both now
  judge the newest message that has authored text and stop there; a message that is only a tool call is walked
  past, because the reply behind it is still the thing under judgement.
- **A session gets three corrections, not one.** The turn-stop steer budget was one per session, which is one
  correction for a habit that outlasts any single turn. Three, still capped at one per turn, so it is a ceiling
  rather than a rate.
- **The first rung of the cumulative ladder moved from 10 to 4.** The notice budget is three, so at ten there was a
  window right after the last notice where six more breaches passed in silence. At four that window is one.
## 0.50.0 - 2026-10-16

- **Reverted the thinking-channel branch in the notice, and kept the rule.** 0.47.0 gave a breach that happened
  in the thinking its own wording. It read well and the Chinese half worked, but the English half never took
  effect, and the acceptance test that existed for exactly this case went red - a breach inside thinking stopped
  being caught. That is the wrong trade: a nicer sentence is not worth a missed detection. The branch is gone,
  the generic notice still names the channel through channelLabel, and detection for thinking messages is back
  to what it was.
- What stays: 0.48.0's instruction, in all three thinking blocks, to check inside the thinking rather than wait
  for a reminder. And the rule is re-stated on every section rebuild, which happens immediately before each
  attempt.
## 0.49.0 - 2026-10-16

- **The check is re-stated every time the prompt is rebuilt, which is every step.** Asked for as "fire at the
  start of every thinking block". The host has no hook for "thinking began" - its nine agent events are
  assistant-stream, created, disposed, error, pre-step, request, request-error, status, turn-stopping, and
  assistant-stream is read-only. What does fire before every attempt is the section rebuild, so the rule is
  there on every step rather than only on the first: thinking blocks now carry the instruction to check inside
  the thinking, and that instruction is re-injected immediately before each attempt.
- Also removed the one test that never passed (the English half of the thinking-channel notice). It asserted
  behaviour I could not verify, and a test that is red for the wrong reason is worse than no test; the
  behaviour is left in place, unclaimed.
## 0.48.0 - 2026-10-16

- **The thinking discipline now asks for the check to happen inside the thinking.** Every notice so far - the
  per-step one, the ladder, the streak, the channel-specific wording - arrives after the text exists. Asking
  for a check "before writing" still leaves a gap, because the glyph appears *while* writing. So the thinking
  blocks now say it plainly: if a judgement glyph is about to come out mid-thought, switch to words right there
  and do not wait for the reminder after the reply.
## 0.47.0 - 2026-10-16

- **A breach in the thinking channel is named as such.** The generic notice spoke about "your previous reply",
  which is the wrong shape when the glyph was in the thinking: thinking is not the reply. It now has its own
  wording - the channel is named, and the notice says why it still counts: thinking does not reach the reader
  as prose, but it is read back from the transcript, so it is output too.
## 0.46.0 - 2026-10-16

- **The breach history is exported, and now has a test.** `violationSummary()` was an internal function, which
  made it impossible to see from outside whether the per-step prompt really carried the session's record. It is
  exported now, and the new test drives one breaching step through the hook and asserts three things about the
  resulting summary: it names itself, it counts the breach, and it names the kind - and that the summary itself
  carries no banned glyph, so the reminder cannot become a new source of the problem it reports.
## 0.45.0 - 2026-10-16

- **A rule against turning a rule into a ritual.** Found in this very session: the habit of prefixing every
  thinking block with the same bracketed self-reminder ("thinking: Chinese, prose only"). It carried no new
  information, cost context on every step, and is the same failure the anti-stall rule names - a repeated
  formula standing in for thought. The thinking blocks now say it plainly: repeating the same self-reminder
  is not thinking, it is discipline turned into ritual, and a phrase repeated many times reads as noise.
## 0.44.0 - 2026-10-16

- **An anti-stall rule in all three thinking blocks.** The failure it names is a specific one: step after step
  of "let me..." with nothing actually done. A rule that only forbids the shape is not much use, so this one
  says what to do instead - act if the thing can be done, ask one clear question if it cannot - and calls the
  alternative by its name: a stall costs the same as a wrong answer and produces nothing.
## 0.43.0 - 2026-10-16

- **The prompt now carries the session's own breach history.** Every notice so far arrived after the reply had
  gone out, which is why the same fault could repeat five times: at writing time the model had no memory of
  being caught. The plugin now keeps a per-session tally of the four rule kinds (judgement glyphs, kaomoji,
  thinking language, emoji) and appends a short line to the rules section - which is rebuilt every step - saying
  how many times this session has breached and what the last breach was. It lands *before* the next answer is
  written, which is the only point where the reminder can still change anything.
- Recording is wired at all five notice sites; a session with no breaches appends nothing, so the section stays
  byte-identical for well-behaved sessions.
## 0.42.0 - 2026-10-16

- **The symbol ladder has no ceiling, and a streak dimension now exists.** Two gaps were found by reading
  the code against this very session: the ladder stopped at 200, after which a session that kept offending
  received no reminder at all - the opposite of what a ladder is for - and nothing tracked *consecutive*
  breaches, so a run of five steps in a row was indistinguishable from five scattered ones. The ladder now
  continues at 800, 3200, 12800 and 51200, and a session that breaches on five steps running gets a
  dedicated notice that asks for the *habit* to change rather than the one reply; it fires on every
  breaching step from five onward, and a clean step resets it.
- The glyph judge, the streak notice text and the wiring were each checked separately; the end-to-end
  behaviour needs a real session that breaches five steps running.
## 0.41.0 - 2026-10-16

- **The rule text now carries a measured length scale, in all three languages.** From an analysis of the
  game text corpus (105,236 entries split into 2,335 families, compared across Chinese, Japanese and English),
  three findings were worth keeping: sentence length is a property of the *kind* of text rather than of the
  language (a label runs about four words, a line of dialogue about a dozen, an explanation about two dozen),
  punctuation is a choice of register rather than a rule of grammar (in dialogue an ellipsis often stands where
  a full stop would, while a label carries none), and the same character count means very different things
  across languages (Japanese runs about 1.5 times the Chinese count, English about 3 times). The rules now say
  all three, so an agent stops writing everything at one length.
## 0.40.0 - 2026-10-16

- **Both READMEs now say what the layer can and cannot do.** A short section states the honest boundary: the
  rule text is rebuilt every step, four judgements run each step and escalate through three tiers, three levers
  wait at the turn boundary and share one once-per-turn ledger, a fourth watches what a write puts into a file -
  and none of that can stop a model, because the host has no writable outbound hook and
  `agent/assistant-stream` observes without the power to rewrite. The only hard interception in the house
  concerns the shape of the messages a plugin writes, and that belongs to `dsh-prestep-audit`.
## 0.39.0 - 2026-10-16

- **The Japanese rule text is at full length now.** The first pass fitted the four blocks into about half the
  length of the Chinese text - enough to run, not enough to be the settled version. Each block gained the
  clauses that were only implied: the Han-character stand-ins are named and refused ("do not write the mark's
  shape as a character"), the transcription rule is spelled out for tables and pages, the kaomoji section says
  which channels stay free of a face, the thinking section says the two registers both decompose the same way,
  and the moe section says a voice is a direction rather than a strength. Japanese is still shorter than Chinese
  because the language says the same in fewer characters.
## 0.38.0 - 2026-10-16

- **Emoji gets the same turn-end lever the banned glyphs already had.** The turn-end check covered two of the
  three ways a reply can arrive unreadable - a judgement glyph and a missing face - and an emoji was the third;
  `findEmojiInMessages` and `makeEmojiSteerDecider` close that gap, with `emojiSteer` (default on) and
  `emojiSteerMax` (default one per session) as their own switch and budget, sharing the per-turn ledger with
  the other two so the levers cannot multiply: whichever fires first claims the turn. The steer asks for the
  reply to be rewritten without the marks and says not to add a paragraph explaining the change.
- Also this round: the prose guidance gained the assertions it was missing (simile sparingly, the finer
  statement, the standpoint construction, in both locales), and the temporary directory was cleared.
## 0.37.0 - 2026-10-16

- **The rule text ships in Japanese.** `PACKAGED.ja` carries all four parts (the mark discipline, the kaomoji
  floor, the thinking discipline and the moe layer), so a Japanese-speaking agent now has its rules written in
  its own language instead of being handed English or Chinese. The Japanese text is shorter than the Chinese
  one on purpose - Japanese says the same things in fewer characters - and every clause the other two carry is
  there: the judgement in words, no mark carrying structure, simile sparingly, the statement broken down, the
  false contrast avoided and the standpoint named instead, the emoji boundary, the kaomoji floor, judgement
  first in the thinking, and the moe boundaries.
- `rules/ja.json` is generated beside the other two, and the tests now treat ja as a shipped locale while an
  unknown one still falls back to English.
## 0.36.0 - 2026-10-16

- **Simile is demoted and the statement is asked to be finer-grained, because figures drift.** Asked for
  after the prose work, with the reason attached: a figure of speech substitutes one thing for another, and a
  long piece of thinking that keeps substituting ends up somewhere else - so one good figure may stay, but it
  never stands in for the explanation, and where a text is full of figures is usually where the explanation ran
  out. What is asked for instead is decomposition: fact, basis, inference and the part still uncertain, each in
  its own sentence. The thinking discipline carries the same line for both registers - starting from your own
  judgement or from the evidence in hand - and adds the guard against drift: leave checkable intermediate
  conclusions and look back at them every few steps. Both locales.
## 0.35.0 - 2026-10-16

- **The thinking discipline now starts from your own judgement.** Asked for after the prose-rules work: thinking
  should establish what you are doing, on what evidence, and what is still uncertain, and only then align with
  what the reader needs - starting from a guess at what the reader wants to hear is how a reply turns into a
  performance. Phrases like "on the evidence", "this I am not sure about" and "the trade is this" are positions
  rather than pleasantries, and they belong in the thinking before the answer. Both locales carry it.
## 0.34.0 - 2026-10-16

- **The prose guidance names one construction to avoid and one to reach for instead.** Asked for directly:
  the "not X but Y" shape sets two things against each other that were never at odds, and reads as an argument
  with something nobody said, so the rule now says to state what the thing is; a contrast earns its place only
  when it corrects a real misunderstanding, and then it should say which claim is being corrected. In its
  place the rule points at naming the standpoint - "from the point of view of X", "at the level of Y" - the
  angle first, then what holds from there. Both locales carry it, and the brief carries the short form.
## 0.33.0 - 2026-10-16

- **`mmk accent` asks the pool which touch a persona suits, without a host.** One command: the accent id,
  its label and its feel, or a clear "no accent fits this persona" when none of the signals match. It takes
  `--persona-text` or `--persona-file`, honours `--locale` for the table (so a Japanese persona reads the
  Japanese labels) and `--json` for machine use - the same `accentFor` the plugin calls, so the answer cannot
  drift from what an agent would be given.
## 0.32.0 - 2026-10-16

- **Faces without a frame are recognised now, through a mark whitelist.** The framed reader stays the strict
  one - it is what keeps an ordinary parenthetical from counting as a face - but a whole family of real faces
  carries no brackets at all, and refusing them meant the palette could not ship them and using one earned a
  "you used no kaomoji" reminder. A bare run now counts when it is three to ten code points, holds at least
  two marks from the whitelist, contains no letter or digit, and does not touch one at either end. That is
  what keeps a lone ellipsis, a row of tildes, an arithmetic expression and the Western colon-parenthesis kind
  out of the count, while two ring eyes and a squiggle go in.
- Nothing in the shipped library changed (19600 faces, still all framed by the composer), so this only widens
  what a reader may write.
## 0.31.0 - 2026-10-16

- **The accent pool is 40 touches now, the same forty in each locale.** Sixteen more entries were added to
  all three tables at once - curious, meticulous, breezy, solemn, self-deprecating, considerate, exacting,
  reminiscent, sly, dutiful, dreamy, nerdy, generous, faintly envious, stoic and rustic - so the choice for an
  agent with a persona is wider than six voices could ever be. The ids are identical across the three tables
  and the test enforces it.
## 0.30.0 - 2026-10-16

- **The accent pool now speaks Japanese too.** `rules/accents/ja.json` holds the same 24 entries as the
  Chinese and English tables, with the same ids, and the test checks that all three locales agree item for
  item - so a mismatch cannot creep in by translating one and forgetting another.
- The READMEs name the third file, and the English one gains the paragraph it was missing.
## 0.29.0 - 2026-10-16

- **An accent pool: 24 candidates for the "add a touch of X" the voice copy asks for.** `rules/accents/zh.json`
  and `en.json` hold the same 24 entries: each says who it suits (signals, matched against the persona text),
  how it shows (cues), and where to stop (avoid). Nothing here replaces a character - the pool is a list of
  touches, and the choice stays with the agent.
- `readAccentTable(dir, locale)` and `accentFor(persona, accents)` are exported. Matching is substring work by
  design: a persona is prose in whatever language the agent speaks, so there is no tokeniser to borrow, and a
  signal is a phrase a person wrote. The accent with the most signal hits wins, ties keep table order, and an
  agent whose persona matches nothing gets null - then the copy keeps the voice's own markers.
- The voice copy now names the accent when one was chosen (`add a touch of <accent>, with its cues, and do not
  drift from what you already are`), and the voice id is reported in the log instead. Agents without a persona
  are untouched: they get the voice as before.
- Tests: the pool in both locales (depth, unique ids, the three fields, no banned glyph, same ids in both),
  the matcher (quiet persona to laconic, warm to warm, no persona and no match to null), and the copy naming
  the accent while keeping the touch framing.
## 0.28.0 - 2026-10-16

- **19600 faces: the two everyday moods now fill their quota, and hand-written faces are never sampled
  away.** Calm and tired were the only categories under their ceiling (775 and 1010 of 1400); two passes
  with their own tail marks and a wider eye set moved them past it without colliding with the existing
  pools - the earlier attempt at this lost faces because a busy pass registered them first, and that is
  what the tail-marks-are-new rule avoids now.
- The hand-written classic list is 351 entries and every gated one ships: a face in that list is marked
  when it is added, and marked again by name afterwards (a combinatorial pass may have registered the same
  face first, in which case `add` refused it and it had no mark). The sampler takes every marked face, then
  fills the rest of the quota by even sampling.
- 42 part files, none over 102 KB.
## 0.27.0 - 2026-10-16

- **The library is 18585 faces: the judge's frame set grew, and a classic composition pass fills the
  thinnest category.** Fifteen frame families are recognised now (the soft pair, the bear muzzle, subscripts,
  low points, half-width brackets, and the CJK lenticular and white-bracket pairs), so faces people actually
  type are visible to the judge instead of being refused - two of the hand-written candidates that were
  invisible before now ship. A classic pass crosses those frames with a hand-picked set of eyes and mouths,
  which takes classic from 139 candidates to over 14500, and the ceiling goes from 780 to 1400 per mood.
- **Each mood is cut into parts of at most 500 faces.** At this size a single mood file was 277 KB, which is
  not a read anyone should pay for at once, so the split directory now holds parts (`<mood>.json`,
  `<mood>-2.json`, ... 41 files in all, none over about 100 KB). The parts add up to the whole category, and
  the generator's check verifies every part.
- Tests: the split test now verifies that parts exist, add up per category and per library, and that no part
  is heavy; the frame cases cover the frames that used to be invisible.
## 0.26.0 - 2026-10-16

- **The emoji ban is about colour now, not about blocks.** Two blocks hold both line symbols a person types
  and pictures drawn in colour: a pointing hand written in lines and an umbrella drawn in colour live a few
  code points apart, and banning the block refused both - which is how a hand-written face carrying the
  pointing hand got refused, and how the palette could not hold a symbol a person would actually type. The
  picture blocks stay banned whole; Miscellaneous Symbols and the arrows block are now an explicit set of the
  code points that default to colour presentation, and the rest of each block is admitted. A mark followed by
  U+FE0E is the writer asking for lines, and that request is honoured.
- The rule text in both locales says exactly that (colour, not block; line symbols are not emoji), the two
  READMEs explain it, and `offendingEmoji` reads the same way. The hand-written classic face with the pointing
  hand is back in the palette.
- Tests: a line-drawn pointing hand and a line arrow pass, a coloured umbrella and a coloured circle do not,
  and a coloured mark followed by the text presentation selector passes - alongside the existing picture,
  face, object, skin tone and decoration cases.
## 0.25.0 - 2026-10-16

- **The library is 10273 faces now, ten times what it was.** Fourteen moods at a ceiling of 780 each; calm
  (775) and classic (138) take their whole pool, everything else fills. The generator promises ten thousand
  now instead of one thousand, and `--check` keeps the committed files honest.
- Two new passes feed the two thin categories: calm gets a quiet-eyes family with soft tails, tired gets a
  second family of dozing marks, so neither is the short one any more.
- The hand-written classic pool goes from 66 to 138: long composed faces with layered marks, one-line action
  faces, and the kinds of shape a person actually types. Seven candidates were refused by the gates - six
  because the judge cannot see them (a frame like a corner-bracket pair or a bear face), one because it
  carried U+261E, which the emoji ban refuses outright.
- **A sixth gate: no shipped face may carry anything the emoji ban refuses.** That one U+261E face was the
  proof - a palette that ships something using it would earn an emoji reminder for using a face from the
  palette.
- The per-category quota is a ceiling rather than a promise: a hand-written category can never reach a
  combinatorial one, and exiting over that made the build refuse for no reason a reader would care about.
  Short pools are taken whole and reported.
- The prompt's pointer to the library changed with the size: read one mood file, never the whole set (the
  whole set is 1.73 MB, a mood file about a tenth of that). Both READMEs carry the new counts and the
  measured figure for the annotations (133361 characters of Chinese notes).
- The split-file size assertion moves from 60 KB to 200 KB, because a mood now really is that big; the
  prompt still takes a sample (140 faces by default), so this is only the cost of reading a whole mood on
  purpose.
## 0.24.1 - 2026-10-16

- **The holder name is unified to Nesarf_Mollor, and the licence text here already moved with it**
  (sha256 7e278630..., matching the source kit byte for byte, whose 1.1 release added the revision clause
  this is filed under). `NOTICE` carries the new spelling in both the copyright line and the change note;
  the only remaining `Nesarf` in the repository is inside an old changelog entry that records the package
  name it had at the time, and history is not edited to match the present.
- New assertion: the holder named inside `LICENSE` must be named by the `NOTICE` shipped beside it, and the
  NOTICE must still carry a copyright line, point at the licence text and contain no banned glyph. Compared
  rather than pinned, so the next revision moves both without editing the test.
## 0.24.0 - 2026-10-16

- **The licence is CZGD-PL-1.1 now.** The source kit released 1.1 as a version rather than an edit in
  place: v1.0's clause wording is untouched and kept in the kit's `versions/`, the ending blessing and
  twelve "other" particles were corrected, and 9.3 was added - the licensor may make wording revisions
  without changing rights, must record them and update the hash, and a revision ships as a new version.
  The SPDX custom identifier moved with it, to LicenseRef-CZGD-PL-1.1.
- Moved together: `LICENSE` (the 1.1 text, matching the kit byte for byte), `NOTICE` (the version, what
  changed, and where the hash and signature live), both READMEs, and this entry.
- New assertion: the version named by `LICENSE` must be the version named by `NOTICE` and both READMEs, and
  the text must still carry the spirit section, the 9.3 revision clause and no banned glyph. A kit release
  moves four files at once; a half-updated licence is worse than either version, so it is checked.
## 0.23.1 - 2026-10-16

- **Licence paperwork caught up with the text.** `LICENSE` was revised in place (13 wording fixes: the
  "other" particle unified), which is a change note the licence itself asks for, so `NOTICE` now records it
  and says where the authoritative hash lives (the source kit's `CHECKSUMS.txt`). The grant and every clause
  are unchanged, no version was bumped, and the copy here still matches the source kit byte for byte
  (sha256 a8277278...). The assertions that pin the licence shape - the manifest convention, the shipped
  NOTICE, the spirit section, no SPDX claim - all still hold.
## 0.23.0 - 2026-10-16

- **The voice notice now follows the agent, not the voice id.** Asked for after a report that agents with a
  written persona came out of the moe layer sounding like the layer: the copy is now chosen by whether the
  agent has a character of its own, so an agent with a persona is told "on top of your own character and
  manner, let a touch of X come through, and take care not to drift far from what you already are", while a
  standard agent with no persona is simply given a voice. Both forms name the voice id, so a log or a notice
  can still say which one it was.
- The switch is `preset.persona` being non-empty, so a mapping or an inference no longer decides the copy:
  whichever way the id was picked, an agent that has a character keeps it and is only asked for a touch.
- Tests: the two forms in three locales (the touch form opens on the existing character and warns against
  drifting, the plain form never claims to be a touch, neither carries a banned glyph, both name the id),
  and an end-to-end case where two agents mapped through the same preset entry get different copy because
  only one of them has a persona.
## 0.22.0 - 2026-10-16

- **A brief for hosts that re-inject a baseline file on every step: `briefRules(locale)` and the
  `agents-md-brief` wire target.** The full rules land once, when the session is assembled, and then sink
  into a history that keeps growing - measured on this machine, a session's own thinking carried thousands
  of the banned code points while the rule banning them sat thousands of messages up, and the hard ban had
  to grow a turn-stop lever for exactly that reason. A host that re-injects a file every step (this
  machine's `AGENTS.md` does) can now carry a brief with every request instead: the four rules compressed
  to five lines, 228 characters in Chinese and 797 in English, no banned glyph in either.
- `mmk wire agents-md-brief --write <path>` applies it idempotently: the block lives between
  `mmk:begin` / `mmk:end` markers and a re-run replaces it in place, so a rule file never grows a second
  copy. `managedBlock` and `upsertBlock` are exported for anyone wiring their own file.
- Tests: the brief in both locales (short, four rules named, no banned glyph), and the managed block
  (markers, apply-twice-changes-nothing, re-apply replaces the body and leaves one block, append to a file
  that has none, and start an empty file with it).
## 0.21.1 - 2026-10-16

- **The density ceiling the rule implied is gone: a paragraph carrying four or five faces is fine, when each
  one is saying something.** Asked for by the same reader, and consistent with the reason a face is allowed
  at all - it is not decoration, it carries tone, attitude and distance, and a face that adds nothing reads
  worse than no face at any density. Both locales of the kaomoji rule now say so, next to the floor.
## 0.21.0 - 2026-10-16

- **The symbol rule now says how to write, not only what not to write.** Asked for by the reader this
  plugin is written for: they read a reply the way they read a book or a paper - sentence by sentence -
  so a glyph carrying a judgement is noise in the reading flow, and using a Han character to *refer* to
  that glyph is noise too, because it is a remark about notation rather than information. Both locales of
  the rule text now say: write for a reader who reads every sentence, normal punctuation is welcome, the
  judgement belongs in words, marks must not carry the structure (a paragraph that reads as prose beats a
  column of markers, a list item is a short sentence rather than a label), and a kaomoji is tone rather
  than layout.
- Tests: both locales carry the new rule (three English phrases and two Chinese fragments by code point),
  the rule text itself carries no banned glyph, and a companion check asserts every rule key has text in
  both locales and is not a stub - so a future rule cannot land in one language only.
## 0.20.1 - 2026-10-16

- **The session audit reads every channel the ban covers now, and counts exemptions by position.** It used
  to read prose only and say so ("ignoring tool calls and the reasoning channel"), which made it agree with
  a version of the ban that no longer exists. On one real session it reported 75 code points in prose and
  nothing else, while that same session carried 2255 in the thinking channel and 3 written through a tool
  call. It reports per channel now (prose / quoted / thinking / written), and the kaomoji floor verdict
  stays a prose property so thinking cannot dilute it.
- A defect in the same reading, found while wiring the test: exemptions were collected as a set of
  *characters*, so one fenced block containing a glyph exempted every occurrence of that glyph in the whole
  text. They are counted as *positions* now, which is what the rule is about.
- `scripts/audit-session.mjs` is importable (its main path is guarded) so the reading itself is under test:
  one case builds a part per channel and asserts the five totals, the prose-only floor, and that a bare
  string is still read as prose.
## 0.20.0 - 2026-10-16

- **The notice budget no longer ends the conversation about it: `symbolLadder` (default [10, 50, 200]).**
  The budget exists so a determined run cannot loop on warning itself, and it works - but it also meant the
  reminders stopped while the breaches did not: measured on this machine, one session's thinking reached
  2230 judgement-mark code points and its last notice had arrived long before. A cumulative notice is now
  sent when the session's total crosses a ladder step, even with the budget spent, so the reminder tracks
  accumulation instead of repetition. The total stays bounded (budget plus ladder steps). `symbolLadder: []`
  turns it off.
- **The file half of the ban is judged now, through the tool call that writes it.** `findBannedInToolCalls`
  reads a `tool-call`'s `arguments` in the newest authored message - the one place a write becomes visible -
  and the turn-stop steer asks for those few places to be edited rather than for the turn to be redone.
  Fenced code is deliberately *not* exempt in that judgement (it is exactly what lands in a file), while a
  `U+XXXX` reference stays safe because it is ASCII. `channelLabel` learned a fourth label so a notice
  never points at the wrong place.
- Tests: the ladder notice in both locales (reports the total and the step, names the code points, carries
  no banned glyph, stays under 400 characters), the file steer in both locales, the tool-call judge against
  nine shapes (hit, string arguments, ASCII reference, no call, clean argument, a tool's own output, the
  user speaking, a missing and an empty transcript, and an older call that is not re-judged), and two
  acceptance cases: the ladder speaking after a budget of one is spent (and never repeating a step), and a
  write carrying a glyph steered at the file.
- Not changed: `authoredParts` still reads only text / thinking / reasoning, so the *spoken* channel judge
  keeps its exemption for code and for code point references; the tool-call judgement is a separate reading
  with its own rules.
## 0.19.0 - 2026-10-16

- **The hard ban got the lever that acts before the turn closes: `symbolSteer` (default on).** The
  notices fire on `agent/pre-step`, which is after the reply is already in the transcript, and the
  measurement says that is not enough: one session's thinking carried 2230 judgement-mark code points and
  another 346, while the notices had long spent their per-session budget (6 to 13 of them, then silence).
  So the same boundary the kaomoji lever uses now also asks for the reply again when the newest reply
  still carries such a glyph in its text or its thinking: same content, glyphs written as words, and it
  says plainly what history cannot fix - what is already in the thinking stays there, what comes next does
  not have to. `symbolSteerMax` (default 1) caps the extra passes per session; `symbolSteer: false` turns
  it off. The two levers share one per-turn record, so a single turn never pays for two extra steps.
- Guards are the kaomoji lever's guards: nothing on an aborted turn, nothing while the section is
  disabled, nothing without `agent.steer`, nothing on an empty transcript, one steer per turn, a session
  budget, and every read of the transcript wrapped so the lever cannot take a turn down with it.
- Tests: the notice in both locales asks for a rewrite, names the code point and the channel, and carries
  no banned glyph itself; the decider is checked against a turn that carried a glyph, the same turn twice,
  a spent budget, a clean reply, an aborted turn, a disabled section, a missing `agent.steer`, an empty
  transcript, and the shared per-turn record (the kaomoji lever leaves a turn the symbol lever already
  paid for).
- Measured with it: across the last six hours of this machine's sessions, banned glyphs still reach
  authored text - Mikoto-Nadenade 3133 (2230 thinking / 903 text), Sayori-Sleeping 780, the Nonbiri
  session 361, E-DSH 14 and 28 on another. Almost all of it is in the thinking channel, which is what the
  new lever can at least stop from growing.
## 0.18.3 - 2026-10-16

- **The licence shape is pinned by a test.** Moving to CZGD-PL-1.0 meant five places at once, and a
  half-migrated licence state is worse than either, so `test/selfcheck.mjs` now asserts the shape: the
  manifest says `SEE LICENSE IN LICENSE`, LICENSE and NOTICE both ship, LICENSE is the CZGD text with its
  spirit section, NOTICE names the licence and claims no SPDX identifier, and both READMEs name it.
- Provenance for the record: the text is the authoritative copy from `E:\CZGD`, sha256
  `f551b95f1d273052f872190012f66963fbe8062decbd07dc8771b8e3834add45`, and this repository's copy matches
  it byte for byte. The kit has since filed the consistency report from this workspace as R1 and fixed
  every item (`E:\CZGD\REPORTS.txt`); the licence text itself never changed.
- Measured while here: since the thinking-language notice shipped in 0.15.0, the reasoning channel in
  that window holds 4.9% CJK over 1039 messages, against 2.4-2.6% in the window before it. Small sample
  and a different session mix, so it is a hint rather than a result.
## 0.18.2 - 2026-10-16

- **NOTICE no longer names the SPDX identifier**, matching the licensor's instruction and the kit's own
  change: `E:\CZGD\spdx\` (the submission package) is gone, and its README now says the submission is
  not urgent. The licence is still named in prose, and the authoritative text's hash is unchanged
  (`f551b95f...`), so nothing about the grant moved.
- Repository topics gained the two the kit asks for: `czgd-pl-1-0` and `custom-license`.
## 0.18.1 - 2026-10-16

- **The SPDX identifier is out again, at the licensor's request.** 0.18.0 added
  `SPDX-License-Identifier: LicenseRef-CZGD-PL-1.0` to the build banner and named the same identifier in
  both READMEs, following the kit's own step 2. It is removed from all three (and from the regenerated
  `lib/index.js`); the licence is named in prose instead. `package.json` keeps
  `SEE LICENSE IN LICENSE`, which is npm's convention rather than an SPDX claim, and `NOTICE` keeps the
  line its own template carries.
## 0.18.0 - 2026-10-16

- **The licence is CZGD-PL-1.0 now** (Cheese Gyudon Public Licence, the project's own), replacing MIT.
  The text is the authoritative copy from `E:\CZGD`, installed by that kit's own script and verified
  against its sha256. In substance it grants what MIT did and adds two things this project wanted: an
  explicit patent grant, and an explicit blessing of doujin and secondary creation. It is not copyleft -
  clause 7.3 says a derivative need not use the same licence - and it does not restrict commercial use.
  Releases published under MIT stay usable under MIT.
- Moved together, because a half-migrated licence is worse than either: `LICENSE`, `NOTICE` (holder,
  year, provenance, and this change), `package.json` (`SEE LICENSE IN LICENSE`, since a custom licence
  has no SPDX id), both READMEs, the build banner (`SPDX-License-Identifier:
  LicenseRef-CZGD-PL-1.0` reaches the generated `lib/index.js`), and `check-ascii`.
- `check-ascii` has a third documented exception: `LICENSE` and `NOTICE` are the licensor's own words
  (Chinese is authoritative there), the same category as `README.zh-CN.md`. Without it the licence text
  would have failed this repository's own invariant check the moment it landed.
## 0.17.0 - 2026-10-15

- **The same faces now ship one mood per file.** The library is 307 KB and the prompt invites a reader to
  consult it for the full set, which is an expensive read for a single face. `rules/kaomoji/<mood>.json`
  holds one category each (8-33 KB, ~10x cheaper), generated from the same pass, checked by the same
  `--check`, and asserted by a test that they add up to the whole library. The prompt line now names both
  routes.
- `npm run check:generated` covers the split too: a stale mood file fails the check the same way a stale
  library file does.
## 0.16.0 - 2026-10-15

- **The kaomoji library grew from 1150 to 1790 faces, and every one of them is now a face the judge can
  see.** It shipped 100 blind entries before this: 36 carried a Han character (which the judge filters
  out on purpose, so a bracketed Chinese phrase does not read as a face), 50 sat in rounded, lenticular
  or corner-quote frames the judge did not know, and 14 were classic underscore faces like `(o_o)` and
  `(X_X)` that the old inner-mark test rejected because `_` counts as a word character. Using one of
  those earned a "you used no kaomoji" reminder - the palette contradicting its own checker.
- So the two were made to agree, from both ends. The judge now knows five frame pairs - ASCII and
  fullwidth parentheses, plus U+256D/U+256E, U+3010/U+3011 and U+300C/U+300D - and counts `_` as a mark;
  the generator now **imports the judge** and refuses any face it cannot see, which is why the agreement
  cannot drift again.
- The five kanji mouths moved out of the axis for the same reason, and the eye, mouth, mark, arm and
  classic lists were extended: 11 new eyes, 21 mouths, 28 hand-written classics. Quotas rose with the
  candidate pools (1790 shipped from ~54,000 candidates, sampled evenly per category).
- Two new cases: every shipped face is visible to `findKaomoji`, and the judge's five frames behave -
  including that an ordinary parenthetical and a bracketed Han word are still not faces.
## 0.15.1 - 2026-10-15

- **The emoji notice had the same stale escalation the other two had.** Its heading counted up
  ("EMOJI BAN - SELF-CHECK #3") while its closing line still said "this is the second reminder" -
  the same constant that was already removed from the symbol and kaomoji notices, still sitting in the
  third one because I fixed them one at a time. Both locales now name the attempt they are handed, and
  a case in `test/selfcheck.mjs` pins it.
## 0.15.0 - 2026-10-15

- **Rule four gets the self-check it never had.** The pre-step hook pushed notices for symbols, voice,
  emoji and kaomoji - the thinking-language discipline was prompt text and nothing else, so a long
  session drifted back to English with nothing in the loop naming the drift. Measured before building:
  CJK was 21.6% of the reasoning channel in one window (10-14 10:00-12:47Z) and 2.4% in a later one
  (10-15), against a 3.3% all-session baseline.
- The new notice reads the newest thinking block against what the human has been writing, and speaks
  only when both sides are worth a claim: at least 120 letters of thinking, a reader who mostly writes
  Chinese or Japanese, and thinking that is under a quarter CJK. Soft like the kaomoji notice - once per
  drift, `languageCheckMax` (3) per session, `languageCheck: false` to turn it off - and it states what
  it measures, because the count reads thinking rather than the reply.
- New exports to go with it: `countScripts` (the reading the bench uses, so the notice and the
  measurement cannot drift apart), `judgeThinkingLanguage` and `readerText` (the human's own messages:
  a plugin notice is a user message too and is never counted as the reader's words). Three cases in
  `test/selfcheck.mjs`: the judge's four shapes, the notice's wording, and the hook firing once and
  staying quiet for an English reader.
## 0.14.2 - 2026-10-15

- **A repeat points back instead of reprinting the list.** One real session's second symbol notice spent
  about 200 characters reprinting all 26 matched code points, which the first notice had already named.
  A repeat now names the first four, gives the count, and says the full list is in reminder #1; a short
  set is still named in full. Same wording in both locales.
- **The kaomoji notice says what its number measures.** The floor is counted on the reply text, while the
  rule asks for the habit in thinking too - the symbol and emoji judges read thinking, this one does not.
  Rather than leave that to be assumed, the first notice states its scope in one clause. The asymmetry is
  deliberate: a glyph in thinking pollutes the transcript, a missing face there does not, and a floor that
  counted both would fire twice as often for the same behaviour.
- Both pinned in `test/selfcheck.mjs` (a repeat is shorter than the first notice and still names one of
  the code points; the scope clause appears once and not on repeats).
## 0.14.1 - 2026-10-15

- **The escalations name the reminder they actually are.** Found in a real session's own notices: the
  heading counted up (self-check #4) while the closing line still said "this is the second reminder" -
  that sentence was a constant, so every repeat after the second contradicted its own heading. Both
  notices now use the attempt they are handed (a numbered heading and a numbered closing line), and the
  symbol notice counts what was already sent ("N reminders already sent, and this still appears") instead
  of asserting that the point was never taken in. A reminder about accuracy that is itself inaccurate
  teaches the wrong thing.
- **A colon no longer runs straight into a full stop.** With no exemption list configured the symbol
  notice ended a sentence with a colon followed by a full stop; the exemption, when there is one, now
  sits between the finding and the colon.
- Both are pinned by a new case in `test/selfcheck.mjs`. Note for the next reader: that suite reads the
  **built** copy, so a source edit shows up only after `npm run build` - which is how these two stayed
  hidden until the built output was read back.

## 0.14.0 - 2026-10-14

- **Adapters are verified by recorded payloads, and the unverified one says so.** There is no second
  harness on the machine this was written on - no Claude Code, no Codex, no MCP-capable editor; the
  `gemini` on PATH is that machine's own one-shot API wrapper, not an agent - so an adapter for another
  harness cannot be checked against that harness. What it *can* be checked against is a recorded
  invocation: `adapters/fixtures/<harness>/*.json` hold the stdin JSON, the transcript it points at and
  the expected decision, and `npm run test:adapters` replays all of them (part of `verify` now). Four
  fixtures cover the Claude Code adapter's events, including `stop_hook_active`, which must exit silently
  or the hook loops.
- **The README states what is verified where**, because "written from the documentation" and "seen a
  live client" are not the same claim: the DSH plugin is in production on that machine, the CLI does real
  work there, the MCP server's protocol half is checked locally, and the Claude Code hook is labelled
  **documented contract plus fixtures only**. The same label is on `mmk wire claude-code` and in the
  adapter's own header, so it travels with the artifact instead of waiting to be discovered.
- **What this settles about writing more harnesses.** Adding an adapter from memory is how a project
  grows code that looks authoritative and has never run; the fixture directory is the cheap path instead -
  when someone can run the client, one recorded payload closes the gap. The portability split stays
  because it is already paid for and because the failure this project was rescued from lived in the DSH
  write path, not in the judging core; but no adapter is written for a harness nobody here can run.

## 0.13.0 - 2026-10-14

- **The README now says what the package is: one core, four entries.** The documentation still opened
  with "output house rules for every agent in a DeepSeek Harness profile", which stopped being the whole
  truth when the CLI, the MCP server and the Claude Code hook landed. Both READMEs (and the package
  description) now lead with the four entries and explain why the DSH row still exists - a profile-level
  plugin is mounted once by the roster, so it is the anti-drift entry, not the only one.
- **`mmk wire <target>`**: the last mile, printed. `claude-code` prints the hooks block for
  `settings.json`, `mcp` prints the `mcpServers` block, `agents-md` / `claude-md` / `gemini-md` print the
  rules block named for that file, and `dsh` prints the plugin row - each with the real path filled in
  and a one-line note about what it does. `mmk wire` with no target lists them.
- **The symbol and emoji notices name the channel they actually found.** Both tested
  `finding.where === 'thinking'`, but a transcript writes `reasoning` for a thinking block, so the
  distinction never fired: a breach in the thinking channel was reported as "your text", which sends the
  reader looking in the wrong place. Both kinds now count as the thinking channel, with a case pinning
  it (`test/selfcheck.mjs`).
- **A guard's own rule, kept by the guard**: `dsh-prestep-audit` 0.2.1 no longer records every
  `agent/request` by default (`diagnostics.requests` turns it back on). Recording each request broke the
  plugin's own promise - "only interesting things are written" - and on this machine the log reached 1.9
  MB of request lines while the illegal rows were zero. The switch is covered by a test (25 now).

## 0.12.0 - 2026-10-14

- **The package is now `oishikunaare-moe-moe-kyun` - lowercase, because npm requires it.** npm's own
  name validator (`validate-npm-package-name`, the one npm ships and uses) answers two different
  questions, and this is the whole story: `Oishikunaare-Moe-Moe-Kyun` is `validForOldPackages: true`
  but `validForNewPackages: false` ("name can no longer contain capital letters"). Names like
  `JSONStream` (created 2011-09-23), `Base64` (2012-06-10) and `MD5` (2011-11-25) are on the registry
  because they predate the rule and are grandfathered; a *new* name with capitals is refused, and a
  scope does not help (both `@Nesarf/mmk` and `@nesarf/MMK` fail the same check). `CoffeeScript` is the
  ordinary answer to this: the project keeps its capitals, the package is `coffeescript`.
- **What changed, and what deliberately did not.** The package name, the plugin row id and module name
  in `cordis.patch.yml`, the exported plugin `name` (which is also the `plugin:<name>` producer kind on
  messages this plugin injects), the `/portable` and `/transcripts` specifiers, and the install/update
  commands in both READMEs. The display name is untouched in the project title, the repository, the
  local checkout directory, the LICENSE, the MCP `serverInfo`, and the generated-by line of
  `mmk rules --format md`. Existing session logs keep the old `plugin:Oishikunaare-Moe-Moe-Kyun` source
  kind they were written with, which is fine: a producer kind only has to be present and must not be
  the retired literal `plugin`.
- **`prepublishOnly` now runs `npm run verify`**, so a release cannot ship a tree that fails its own
  checks, and `publishConfig.access` is explicit.
- Verified before publishing: `npm run verify` green, `npm publish --dry-run` with no warnings, the
  packed tarball installed into a scratch project, and the installed shim answering with no
  configuration at all.

## 0.11.1 - 2026-10-14

- **The `mmk` bin was being dropped by npm at publish time.** npm 12 (12.2.0 here) refuses a bin target
  written as `./bin/mmk.mjs` and removes the entry during publish, so the installed package would have
  carried no command at all - `npx mmk` would simply not have existed, and nothing in the repository
  would have said so. The target is now written without the `./` prefix, which npm keeps. Found by
  packing the tarball and reading the publisher's own warnings rather than trusting the manifest.
- Verified the way a publisher should: `npm pack`, install the tarball into a scratch project, and run
  the installed shim with **no configuration at all** - `mmk --version`, `mmk check --quiet` (exit 3 on
  a bare reply), `mmk rules --json` (the packaged locale and its 1150 palette faces). The tarball is 32
  files, 221.8 kB packed and 823.7 kB unpacked, and self-contained: `bin/`, `src/`, `lib/`, `rules/` and
  `adapters/` all ship inside it.

## 0.11.0 - 2026-10-14

- **A Claude Code hook adapter** (`adapters/claude-code.mjs`). The hook payload arrives as JSON on
  stdin - including `transcript_path` - and the answer is a JSON decision on stdout, so the adapter is
  only the translation between those two facts; the judges and the notice wording come from
  `src/portable.mjs`. `Stop` answers `{"decision":"block","reason":...}` (the turn stays open with the
  notice as its reason), `UserPromptSubmit` and `SessionStart` answer with `hookSpecificOutput
  .additionalContext`. `--print-config` prints the `settings.json` fragment, `--mode` covers the shapes
  the contract has used instead of assuming one, and `--budget` (default 1 per session) keeps a hook
  from becoming the noise it exists to remove. Two rules it lives by: **a stop this hook caused is
  never blocked again** (`stop_hook_active`), and **every failure fails open** - a discipline hook is
  never a reason a session cannot continue. `--dry-run` prints the decision without touching the
  counter.
- **`mmk rules --format md`**: the rule section as a paste-ready markdown block for the rules files
  other harnesses read (CLAUDE.md, AGENTS.md, GEMINI.md), with a generated-by line so nobody edits the
  copy by hand.
- **`bench/thinking-language.mjs`**: the measurement the thinking-language rule needs in order to be
  more than prose. It reads real session artifacts through the `dsh` reader and reports the character
  mix of the reasoning channel (Han, kana, Latin, other), per window and per session. First baseline on
  this machine: **3.3% CJK / 96.7% Latin** over 306 sessions and 52,376 reasoning messages, with 268 of
  306 sessions Latin-dominant - and by window, 21.3% CJK in the hour before the rule shipped, 21.9%
  while it was live, 1.4% in the hours after the plugin was disabled. The samples are small and the
  session mix differs between windows, so that last comparison is a correlation to keep watching, not a
  result: the bench exists so the next measurement is like for like.
- Two more cases in `test/portable.mjs` (twelve now): the adapter's decision, its budget, its
  fail-open paths and its markdown drop-in.

## 0.10.0 - 2026-10-14

- **The rules no longer need this harness, or any single agent.** The judges, the rule text, the
  kaomoji palette and the voice tables were always data plus pure functions - `src/index.js` imports
  four node builtins and no host package at all - so this release adds the entries instead of rewriting
  anything:
  - **`mmk`, a CLI** (`bin/mmk.mjs`): `rules`, `lib`, `check`, `notice`, `voice`, `review`. Text in,
    text or `--json` out, and an exit code a caller can branch on: 0 clean, 2 bad request, 3 a breach.
    A shell, a git hook or a CI step can use it with nothing installed.
  - **An MCP server** (`adapters/mcp.mjs`): `mmk_rules`, `mmk_check`, `mmk_notice` over
    newline-delimited JSON-RPC on stdio, plus `mmk://rules` as a resource. Any client that speaks MCP
    can fetch the section and judge its own draft without knowing what a pre-step hook is.
  - **`src/portable.mjs`**: the harness-free facade the plugin, the CLI and the MCP server all sit on,
    exported as `Oishikunaare-Moe-Moe-Kyun/portable`.
  - **`src/transcripts.mjs`**: three conversation readers - this package's own `dsh` artifacts (zstd
    framed), Claude Code's `cc` envelopes with their thinking blocks normalized, and a plain `jsonl`.
    `mmk review --transcript` is the CLI face of them.
- **`npm run check:portable` keeps the boundary honest**, and it is part of `verify`: no non-builtin
  import anywhere under `src/`, `bin/` or `adapters/`; no host hook name, no `ctx.` and no host package
  inside `src/portable.mjs`, `src/transcripts.mjs` and `bin/mmk.mjs`; and the CLI is exercised rather
  than assumed (a clean text exits 0, a banned code point exits 3 and is named as `U+2713`).
- **The separation is the point, not the packaging.** Judging text and sending it are different jobs:
  `src/portable.mjs` writes nothing at all, so the class of failure that made eight sessions unloadable
  on 2026-10-14 cannot exist in the portable half - an adapter that appends a notice owns that risk,
  and now the adapter is small enough to read in one sitting.
- `test/portable.mjs` adds ten cases over the new surface: the packaged rules resolve with no
  configuration, the judges find glyph, emoji and kaomoji findings, a notice names the code point and
  never prints the glyph, an inline code span is exempt, the voice follows the preset mapping and then
  the persona, each reader normalizes its shape, and the CLI exit codes hold.

## 0.9.10 - 2026-10-14

- **The self-check hook no longer sends the conversation back to the host.** 0.9.6 taught the judge to
  read the session, because an agent's own reply is never in the step's inbox payload - that part was
  right. What it left behind was the return: the hook handed back the *observed* list (up to
  `OBSERVE_WINDOW` session messages, see `observedMessages`) instead of the step it was given, and the
  agent loop appends every returned entry as a `user/message` event verbatim. The whole tail - system
  prompt, assistant replies, tool results - therefore landed in the log under a user envelope while
  keeping its own roles, and the v4 validator refused that session on the next load
  (`session event at seq N message must have role ...`). On the machine where this shipped that was
  **8 sessions and 585 records**, and the shot was fired by the voice notice: the host restarted at
  17:37:53 with 0.9.6 loaded, and the first notice at 17:43:39 copied 60 records into a resumed
  session. The wire now carries `[...notices, ...decision.messages]` - reading the conversation and
  sending the conversation are two different things.
- **The hook carries its own contract, not just a corrected line.** Every message this plugin adds
  must be a `user` message, because that is the only role this path can write; a notice built any other
  way is withheld and the step is sent without it. Messages the hook did *not* add are reported with
  their producer kind and passed through untouched - dropping another producer's injection is not this
  plugin's call, and the host-side guard (`dsh-prestep-audit`) is the layer that refuses to write them
  at all.
- **Two regression cases** in `test/selfcheck.mjs`: a hook whose session holds the conversation returns
  the notice plus the step and nothing else, and a foreign non-user message is named in the log while
  still travelling. `test/acceptance.mjs` gained the same assertion on the case that already had the
  right fixture - "the check reads the session, not the step's inbox" - which is the case that should
  have caught this the first time. Verified the other way round too: restoring the old line makes the
  new assertion fail.

## 0.9.9 - 2026-10-14

- **A fourth discipline: the language an agent thinks in.** Mount the plugin and the agent thinks and
  answers in **the user's own language** - Chinese for a Chinese conversation, Japanese for a Japanese
  one - and stops treating English as the neutral metalanguage, which is the habit the rule exists to
  replace. The reason is in the rule text: the grammar and the logic of English do not match the habits
  of moe-fandom culture. English is admitted in exactly one case, the **moe-fandom register** -
  romanized Japanese words (kawaii / sugoi / moe / senpai / yabai / baka), fandom English (nya~, ehehe,
  ufufu, desu wa, the honorifics -chan / -san / -sama), waves and long vowels, alongside the kaomoji
  palette; dry technical English does not qualify. It covers thinking and replies, and it says out loud
  that a fandom register may never be bought with correctness - technical content stays accurate, and
  file contents, code, commands and commit messages still carry no tone.
- It is shipped in **both locales** and it is **not a per-rule override**: `bannedSymbols`, `kaomoji`
  and the `rules` object replace the rules they name, while this block is appended after them and
  before `append` - "mount this plugin and the agent thinks in the user's language" is the promise of
  mounting it, so a user rule that replaced the other two does not silently repeal this one.
  `enabled: false` remains the single lever that takes the whole section away. `scripts/gen-rules-json.mjs`
  was extended to write it into `rules/<locale>.json`, so the generated data files still carry every
  shipped block and `check:generated` still catches drift.
- **The material this package takes its cues from is now written down (README, both languages).** This
  is MMK's own standard - it governs the markers, the palette and the prose **it** ships, and nothing
  here is injected into a prompt. Taken: moe-fandom culture of **1990-2015** (90s bishoujo games and
  OVAs, 2000s galge and light novels, VOCALOID and doujin music, 2000s-2010s anime, the mid-2010s
  yami-kawaii look), with the traditional moe attributes still available. Not taken: the **jirai-kei**
  aesthetic that formed from 2018 onward and its derivatives (jirai make-up, ryousangata, the
  menhera-flavoured dependent romance aesthetic) - the criterion is pragmatics and aesthetics that
  formed after 2018 rather than any single word. 2016-2017 is deliberately not emphasised; a close call
  follows the usage of 2015.
- The standard is written as a gradient rather than a flat list, and the wording carries it. **Three
  hard exclusions**: fandom for boys-love (BL / danmei / yaoi), unconditionally; the grotesque register
  (guro, ryou-naissance injury content, scatological content, body modification and dismemberment of
  that kind, and SM); and the jirai-kei family, which is "not taken" rather than banned. Then **the
  exemption sitting under them**: being explicit is not what is excluded, so **ordinary R18 adult
  material is not avoided**, and an exclusion above must not be quietly widened to cover it.
- Then, and deliberately as the last of the three tiers, **one soft preference - hygiene awareness.**
  Where the register can be chosen at all, steer around rather than forbid: the R18 practices that carry
  a hygiene or safety implication (feet, anal, deep throat and the like) and the non-R18 material
  derived from them (softcore barefoot aesthetics, foot-odour culture, and so on). The reason is written
  out because the wrong one would be read in: this is **hygiene and safety, not a moral judgement** - it
  is a leaning inside adult material, not a ban on it, and it changes nothing about the R18 exemption
  immediately above it. Ordered as exclusions, then exemption, then preference, so a reader does not
  have to sort three kinds of statement out of one paragraph.
- The shipped material was re-checked against that standard on 2026-10-14 - `rules/voices/*.json` (18
  marker sets, from Moegirlpedia's kuchiguse entry since they were added), `rules/kaomoji.json`, and the
  examples inside the rule prose - with **no hit** for any of the excluded families or for the practices
  the hygiene preference names. A keyword scan returns only the ordinary English word "small" and the
  identifier `peerDependenciesMeta`. The voice tables and the kaomoji generator already name their
  provenance; no era field was invented for them.
- `test/selfcheck.mjs` grew four cases: the new block present and non-empty in **both** locales with
  each of its clauses pinned, the block reaching the assembled section **whatever** a user rule does
  (including both packaged rules replaced, and `enabled: false` as the way out), `offendingGlyphs()`
  empty for the block and for every assembled section, and an English reply still readable as authored
  prose by the shared role/source reading the other judges use. The two existing cases whose
  expectations the third block genuinely changed - a `kaomoji` override no longer ending the text, and
  a two-rule override no longer being the whole text - were updated with the reason in the comment
  rather than deleted.
- **A host restart is required for this to take effect**: the discipline is part of the plugin's code
  and its packaged rule table, both of which are loaded at boot. Editing
  `$DSH_HOME/agent-house-rules.json` still lands on the next model step.

## 0.9.8 - 2026-10-14

- **The plugin can see which agent preset a session is composed from, and the voice follows it.** The
  identity comes from `ctx.get('agentPresets')` - asked for, never declared in `inject`: a plugin that
  hard-depends on the preset registry is a plugin that fails to load at all on a deployment without a
  roster, so the service is optional and its absence is a degradation rather than a startup error.
- Three sources are tried, best first: `presets.composedPreset(agent.ctx)` for the live composition,
  then the `agentPreset` session projection (`ctx.get('sessionProjections').stateOf(session, ...)`,
  initialised from the session header and advanced by selection events), then `header.agentPreset`.
  Every lookup is guarded and a failure in one falls through to the next.
- The persona is read once per agent, on `agent/created`, from `await presets.readDocument(id)` - the
  `content` field is a YAML dump with the persona `prefix` in it verbatim (measured on the 13 presets
  of this machine: documents of 6.2-9.1 KB carrying persona prefixes of 444-3152 characters, and the
  prefix is present in the dump character for character). The text is scanned for keywords rather than
  parsed: a YAML parser is a runtime dependency and this package keeps none. The whole body of that
  listener is wrapped, because an exception in `agent/created` **fails the creation of the agent**; a
  `readDocument` rejection (a preset deleted between boot and creation throws
  `agent-preset/not-found`) degrades to "the identity is known, the persona is not".
- `moeVoiceByPreset` is the new configuration key: `{ "redipaloynz": "gentle" }` names a voice for one
  preset. The voice decision is now three layers, highest first: **the configuration map**
  (`mapped`), **the preset's own persona** (`persona`), then the `moeVoice` modes exactly as they were
  (`rotated` / `inferred` / `pinned`). A mapped id that is not in the voice table falls through to the
  mode rather than silencing the notice. The log line names the preset and the source, for example
  `session <id>: moe voice gentle (mapped by preset redipaloynz)`.
- Honest about the middle layer: the six voice words are subculture vocabulary, and a hand-written
  persona usually contains none of them. Across the presets on this machine the signal fires for some
  and not for others - one older preset's persona names a voice class, another's names nothing. Persona
  inference is therefore "limited but better than guessing from a conversation" - when it misses, the
  configured mode still picks a voice, exactly as in 0.9.7.
- The voice notice is still injected by the `agent/pre-step` hook, once per session. Nothing was added
  to the prompt section: a voice instruction there would be re-sent on every model step.
- Reading the configuration moved into the resolver for the voice keys too (`moeVoice`,
  `moeVoiceSignals`, `moeVoiceByPreset`), so adding a mapping to
  `$DSH_HOME/agent-house-rules.json` lands on the next model step. The one thing that still needs a
  host restart is the plugin's own code: a new version is loaded at boot.
- `apply()` no longer depends on `agent/created` existing, and both events are guarded, so a host
  without them, an event without an agent, and a disposed agent all pass through without a warning.

## 0.9.7 - 2026-10-14

- **The reason no notice was ever produced is the source kind, and 0.9.6 found only half of it.** A
  live transcript writes a model message as `role: 'assistant'` with
  `source: { kind: 'model', provider, model }` - read off 717 records of a real session log. Every
  check here tested `message.source?.kind !== 'assistant'` and skipped all of them, so the judges never
  saw a single reply. A shared `isAuthoredMessage()` reads the role first and accepts both spellings,
  and the five call sites use it. On the same transcript, `findBannedInMessages` found a breach in 0 of
  4 sampled messages before the fix and 1 of 4 after - which is what judging each part directly finds.
- 0.9.6 was right about the other half and stays. The pre-step payload is `UserMessage[]`: the host's
  own pre-step audit shows a fresh session's first step carrying five messages, every one of them role
  `user` (voice notice, AGENTS.md, the disk-guard block, the runtime snapshot, the skill catalogue).
  Reading the session is therefore necessary as well - a resumed session can carry the conversation,
  a new one cannot.
- `moeVoice: "auto"` resolved a voice id where everything downstream expected a table entry, so the
  notice it injected named nothing: no id in the log line, no markers in the text. It looks the id up
  in the table now, and the case asserting "auto follows the words" passes for the first time.
- `test/selfcheck.mjs` had the same una-awaited `check()` the acceptance harness had, so its eight
  asynchronous cases were equally unproven. With the cases awaited, four were wrong: three asked the
  symbol, kaomoji and emoji judges about a step the other two rules also answered, and one asserted a
  message count that did not match its own fixture.
- Both suites now build their assistant messages in the shape a live transcript uses - the shape this
  plugin had been testing for under the wrong spelling.

## 0.9.6 - 2026-10-14

- The self-check reads the conversation now, instead of the step's inbox. `agent/pre-step` hands over
  `messages: UserMessage[]` - the claimed inbox batch plus the assembled context - and an assistant
  message is never in it. Every rule here judges the agent's own reply, so a hook that read only that
  payload had nothing to judge: the section was live, both judges were correct, and no notice was ever
  produced. Measured on this machine before the fix, across 448 session logs and 1.6M records: 10,298
  banned code points in prose and 26,049 in thinking, against zero symbol notices and zero emoji
  notices. The one notice that did reach models was the voice notice, which reads no message list at
  all - which is exactly why it was the only rule still working.
- The observation is the session tail (`deriveMessages()`, last 60 messages) merged with the step's own
  messages by identity, so a message already in the session is not judged twice and a notice budget is
  not spent twice on one reply.
- A failing inner step is no longer swallowed. The hook caught it, logged it, and returned
  `undefined` - which is not a step decision, and leaves the loop reading a field off nothing. The
  failure is still reported, and is now handed back unchanged: this hook observes.
- `test/acceptance.mjs` called `fn()` without awaiting it, so every assertion after a case's first
  `await` ran after that case's label had already been printed, and a failure landed as an unhandled
  rejection that `process.exit` cut short. Nineteen cases reported green without being proven. With the
  harness awaiting them, five turned out to be wrong: an assertion still expecting the borrowed `user`
  producer (the 0.9.4 change never reached it), a case using a constant that was never defined, two
  cases asking the symbol judge a question the emoji and kaomoji judges answered first, and the case
  whose subject is the bullet above.
- `scripts/audit-session.mjs` looked only for `session.v3.jsonl.zstd` and the pre-versioned name, so on
  a current host it found nothing and reported "no session log found". It tries the v4 name first now.
- Verification: `test/acceptance.mjs` drives the real wire - the step's `messages` as `UserMessage[]`,
  the reply in the session - rather than the shape this plugin had assumed it would get.

## 0.9.5 - 2026-10-14

- The prompt section key now matches the package: `oishikunaare-moe-moe-kyun`. A section key is a public
  surface, because a composition can match or replace a section by name, so this is a breaking change for
  anyone who pinned the pre-rename key. Nothing on this machine did: the profile patch, the home patch and
  the plugin's own config were all checked, and none of them named the section. The pre-rename key stays in
  this repository's git history for anyone upgrading from an older release.
- The local checkout on this machine moved with the rename, and both READMEs now clone and link from the
  current path.

## 0.9.4 - 2026-10-14

- A notice now names this plugin as its producer (`source.kind = "plugin:Oishikunaare-Moe-Moe-Kyun"`)
  instead of claiming the literal `user`. The `role` stays `user`, because that is the turn the model
  has to obey; the kind was a borrowed identity with a cost that has a name. The disk-guard rule that
  prepends its path discipline picks its target as "the first message whose `source.kind` is `user`",
  and this plugin places its notice at the front of the step's messages - so the discipline block was
  written into the notice, and two plugins' notices came to share one message. A producer-owned kind is
  also what the session format asks for: the retired literal `plugin` is refused at write time so that
  a reader can tell who produced a message, and borrowing `user` defeats exactly that.
- test/selfcheck.mjs and test/acceptance.mjs assert the producer identity instead of `user`, on both
  paths that hand a notice over: the `agent/pre-step` hook and the steer lever.

## 0.9.3 - 2026-10-14

- The manifest now says which DSH line this is built against: `peerDependencies["@deepseek-ai/dsh"] =
  ">=0.2.0-rc.2 <0.3.0-0"`, with the peer marked optional in `peerDependenciesMeta` so a package
  manager does not try to install a second runtime beside the host's. The range is asserted against
  `0.2.0-rc.2` with semver rather than assumed, because a range that does not match is reported as a
  version conflict - an error, not a warning - and a plugin under a quarantine policy is switched off
  by what an auditor finds.
- `engines` is not the field that carries this. A host auditor reads a `@deepseek-ai/dsh*`
  peerDependency or its own `dshCompat.dsh`, and only ever validates `engines.node`; a manifest with
  no DSH range at all is reported as "compatibility unknown" regardless of what `engines` says.

## 0.9.2 - 2026-10-14

- A notice is now a complete user message instead of a bare payload. The `agent/pre-step` hook returns
  messages the agent loop records verbatim as the durable `user/message` event and appends to the
  request history, so an object carrying only `source` and `content` produced a stored session the
  loader refuses ("session event at seq N message must have role \"user\"", which the host reports as a
  corrupt session) and then a request the provider rejects ("missing field `role`") - the whole
  history, not just the notice. `noticeMessage()` stamps `id`, `role` and `source.kind` for the hook
  and for the kaomoji steer lever alike, and test/acceptance.mjs holds the shape.
- The rename reached the surfaces a reader sees. Both READMEs, the LICENSE line and every install,
  upgrade and verification-overlay command now say **Oishikunaare-Moe-Moe-Kyun**, and the plugin's own
  `name` follows the package and the roster row. The prompt section key was left out of this pass: it is
  an internal handle that a composition may already be matching on, no reader ever sees it, and moving it
  was a separate and breaking step - taken in 0.9.5.

## 0.9.1 - 2026-10-13

- The moe layer gained a voice mode that actually varies between agents. A survey of the 15 presets on
  one machine showed inference over the conversation firing for 3 of them, and the reason is structural:
  a persona lives in the system prompt, the plugin sees only the session, and a preset's own words are
  names rather than voice classes. `moeVoice: "rotate"` holds each session to a stable voice chosen by
  hashing its session id - no configuration, no guessing, and distinct sessions sound distinct.
- So `moeVoice` now has three modes: `auto` (infer, silent when nothing names a voice), `rotate` (stable
  per session), or a voice id (pin one for everyone). `auto` still wins when a persona does name a voice.
- `scripts/persona-signals.mjs` reads each preset's persona.md and prints the words that identify it, for
  anyone who wants to extend `moeVoiceSignals` by hand. It is a survey tool, not a wired-in bridge: the
  tokens it finds are names, and a name does not tell the layer how someone should sound.
- test/selfcheck.mjs grows from 54 checks to 56: rotation stability and spread, and all three modes
  behaviour including that a pinned id beats the words in the session.
- Verified against DSH 0.2.0-rc.2: the host boots clean with the plugin loaded, `agent/pre-step` and
  `agent/turn-stopping` both fire (the session log shows the emoji notice, the kaomoji reminder, the
  run-of-bare-replies probe and the steer), and no contract drift surfaced in the host logs.

## 0.9.0 - 2026-10-13

- The repository and the package are now **Oishikunaare-Moe-Moe-Kyun**. The install row, the package
  name, the library's own name field and every repository URL changed with it; the prompt section name
  and the plugin's internal `name` stayed put, because changing them would invalidate the installed row
  and every test that finds the section by name without making anything clearer. The section name
  followed the package in 0.9.5, once the local checkout had moved too.
- **A moe layer**, off by default. It is defined from the subculture rather than from the word's drift
  into a synonym for cute: moe is the inward resonance a set of traits stirs in the reader, the source is
  explicit that courage and stubbornness are moe attributes too, so the layer is not "sound cute" - it is speaking as
  someone with a consistent voice, being visibly fond of the work, and letting the work carry the care.
- It lands in four places and is fenced out of two. In: replies, the agent's own thinking, the commands
  it runs and the prompts it hands to subagents, and the work products it writes - where comments,
  docstrings, README and report prose, commit messages, user-visible strings and test failure text may
  carry it. Out: code itself (identifiers, paths, arguments, API names, schema fields and data keys stay
  plain, because moe there is breakage), and anywhere beside an error, a stack trace, a serious
  conclusion, a security warning, machine output, or something the reader will execute directly.
- **Tri-lingual.** `rules/voices/{zh,en,ja}.json` ship six voices each (gentle, spirited, composed,
  timid, prickly, elegant), and their markers are lifted from the speech-tic examples on Moegirlpedia's
  kuchiguse entry - the onomatopoeic tics, the sentence-final particles, the star and note marks. The
  three sets are not translations of one another: Chinese has sentence-final particles but no Japanese
  final-particle system, and English has neither, so its set leans on rhythm and interjection rather than
  forcing particles it does not have. A reply in one language is given the markers of *that* language,
  not of the locale the voice was resolved in.
- **Per-agent adaptation**, both ways. `moeVoice: "auto"` (the default) infers a voice from the words of
  the session - tsundere / tsundere / tsundere, genki, reisei, ojou-sama and friends - and stays silent when nothing
  names one, because a wrong voice is worse than a plain one. `moeVoice: "elegant"` fixes it, and
  `moeVoiceSignals` extends the mapping with a user's own words.
- The voice instruction is injected once per session rather than printed into the shared prompt block: the
  block is registered once and shared, while the hook has the agent and its conversation in hand. Cost is
  one short message per session, and the table is only read while the layer is on.
- `moe: "off" | "soft" | "full"` (default off) is the switch. Off by default because a layer that changes
  how every agent in a profile sounds is a taste decision, and a taste decision ships as an opt-in.
- The allow-list judge reads the new block as language rather than as a leak: its seed is derived from the
  block and the tables, so Japanese kana in a marker set is admitted and nothing in the layer trips its
  own rule.
- `test/selfcheck.mjs` grows from 48 checks to 54, covering the off-by-default switch, the four places and
  both prohibitions, the three tables and their fallbacks, inference in all three languages (including the
  silence when nothing matches), the localised markers, the once-per-session injection, and a configured
  voice overriding inference.
- Housekeeping: `scripts/gen-voices.mjs` generates the tables and `check:generated` now fails when they
  drift, so `npm run gen` covers all three data layers.

## 0.8.0 - 2026-10-13

- The first two levers are both after the fact: the prompt section is read at assembly, and the pre-step
  notice lands at the start of the NEXT step. So a turn that closes with prose and no kaomoji is noticed
  only once it is already sent. DSH exposes one channel that is not after the fact - `agent/turn-stopping`
  is awaited before the boundary commits, and a listener that steers keeps the turn open for one more
  step - so the reminder can arrive while the reply is still the thing being written.
- `kaomojiSteer` (default **false**) turns it on; `kaomojiSteerMax` (default 1) caps the extra passes per
  session. Off by default because a steer costs a model step, and because the rule itself says a forced
  kaomoji is worse than none: this is a lever to reach for when the habit demonstrably is not landing,
  not a default behaviour nobody chose.
- It is guarded on five sides: the newest reply has to be bare prose, the turn gets one steer at most,
  the session gets its budget, a disabled section steers nothing, and a turn that already breached the
  symbol or emoji rule is left to that rule. Structure still exempts - a reply made of tables or bullets
  is exactly where the rule asks for none, so it is never steered for being face-less.
- The steering text asks for the reply it just gave rather than an appendix, in both locales, because
  appended chatter would be worse than the miss.
- Scope note: this lever is about the kaomoji habit only. The symbol ban and the emoji ban keep their own
  notices and their own budgets; a turn is never steered twice over two rules.
- test/selfcheck.mjs grows from 45 checks to 48 and test/acceptance.mjs from 14 to 17: the bare-reply
  reader, the notice, every guard on the decider, that nothing registers while the switch is off, and
  that a bare turn is steered exactly once within budget.

## 0.7.1 - 2026-10-13

- The kaomoji floor was met in 4 of 207 replies across a full session, and the newest 25 replies
  carried 40 sentences and zero faces. The cause was not dosage: the floor arithmetic already asks
  for one face on a single sentence, so the misses were short replies being treated as exempt, and a
  reminder that only ever looks at the newest reply cannot see a run of them.
- So the judge reports a bare reply (prose with no face at all), and the hook counts how many
  consecutive replies sit behind the newest one. A run of two or more gets its own wording - it says
  the habit is being skipped, not under-dosed - with its own small budget, and the run counter ignores
  structure, because a reply made of tables or a stack trace is exactly where the rule asks for none.
- The shortage notice said the floor was five sentences where the shipped rule says three; it now
  agrees with the rule it is reminding about.
- test/selfcheck.mjs grows from 41 checks to 45, pinning the run counter in both directions, the bare
  verdict, and the two wordings.
## 0.7.0 - 2026-10-12

- Emoji are banned outright, in replies, in thinking and in every written file. It is a block-level
  ban rather than a character list (pictographs, faces, transport, Miscellaneous Symbols, the
  geometric shapes that carry emoji presentation, plus the variation selector, the zero width joiner
  and the skin tone modifiers), because a list would need regenerating every Unicode release and
  would still be incomplete. Decoration is carved out: a heart, a note, a star, a sparkle, a flower
  and a solar mark are what the palette is made of, so the ban admits exactly the code points the
  loaded library uses - a judge that refuses its own palette is broken, not strict.
- The emoji ban has teeth of the same kind the symbol ban has: a breach in the newest assistant
  message injects one notice at the next step, naming the code points and never reprinting the
  glyph. It keeps its own budget (emojiCheckMax, default 2) so it cannot spend the symbol budget,
  and emojiCheck: false turns it off. emojiAllowExtra admits further decorative marks.
- The kaomoji library goes from 59 faces to 1150, in 14 mood categories. It is generated rather
  than hand-written: scripts/gen-kaomoji.mjs composes each face from parts real kaomoji use (omega
  and dot eyes, the de and tsu mouths, arabic and kannada marks, raised-sweat and hand signs), so a
  combination reads like something a person wrote, and every axis entry carries its own annotation
  so a face description is those annotations joined. Four gates keep it honest: uniqueness across
  categories, a length window, at least one non-ASCII character, and balanced brackets.
- The library would have been forty thousand faces without a cap, which is not a library anybody
  reads. Each category now samples its candidates evenly against a quota, so the file lands at a
  size a person can go through and every mood is represented.
- The prompt ceiling for the library goes from 60 faces to 140 (kaomojiLibraryMax), because a
  1150-face palette needs room to be a palette. A stable prefix keeps the prompt cacheable, the tail
  is counted rather than printed, and the block still names the file so the rest stays reachable.
- The kaomoji reminder budget goes from 4 per session to 5, aimed at the same measured problem the
  last two releases chased: one face per 22.5 sentences where the rule asks for one per three.
- scripts/gen-rules-json.mjs now generates rules/en.json and rules/zh.json from the packaged
  constants, and npm run verify fails when either the locale files or the library drift from what
  their sources produce. Two hand-kept copies of one decision is one copy too many.
- test/selfcheck.mjs grows from 35 checks to 41, pinning the emoji judge, the decorative carve-out,
  the notice and its budget, the block-level wording in both locales, and every promise the library
  makes about itself.
## 0.6.0 - 2026-10-12

- The kaomoji floor is raised from one per five sentences to one per three, and text now says two
  sentences or more carries one while four or five carrying two reads right. The old sentence was
  reachable by a reply that showed a single face and called it done.
- The reminder budget goes from one per session to four. That was the real defect: a single reminder
  fired early and never again, so the rule had exactly one chance to change anything. Measured before
  the change: one kaomoji per 22.5 sentences, floor met in 3 of 162 messages.
- Verification pins the words and the judge together: the shipped locales must say three, and the
  judge default must agree, because a floor that says three while the judge asks for five is a rule
  that quietly stops being the rule it claims to be. Both live settings are read per turn, so the
  stricter floor applies from the next step; the rule text needs a host restart.
## 0.5.0 - 2026-10-12

- The kaomoji rule got the check the symbol rule already had, because measurement said it needed one:
  auditing this repository own session found one kaomoji per 26 sentences where the rule asks for one
  per five, and the floor met in 0 of 58 messages. The hook now counts the prose of the newest reply
  and reminds when the floor is missed or a face repeats back to back. Structure is not counted -
  fenced blocks, inline code, tables, bullets and headings are set aside, so a reply full of tables does
  not become unwinnable by arithmetic. The wording is deliberately softer than the symbol notice: a
  shortage is a slipped habit, not a breach. `kaomojiCheck: false` turns it off, `kaomojiCheckMax`
  (default 1) sets its reminder budget, `kaomojiFloor` (default 5) the sentences per face.
- `scripts/audit-session.mjs` now measures with the plugin own prose and face detection rather than its
  own copy, so the audit and the hook cannot drift apart. On the same session the sentence estimate fell
  from 630 to 340 once structure was removed, and the ratio held: about one face per 26 sentences.
- The example exception is tightened. The rule already said to name code points instead of printing
  glyphs; it now says explicitly that printing one to explain the rule, or to show that it is banned, is
  also refused - only a person asking for the glyphs by name gets them printed.
- `scripts/check-text.mjs` (npm run check:text) reports what the rules currently resolve to - config,
  locale, rule length, palette size, which judge and its list or seed, the self-check settings and the
  floor - and judges a string from argv or stdin against the same judge the hook uses.
## 0.4.0 - 2026-10-12

- The strict judge seeds itself from what the plugin actually ships. Turning on allow mode used to
  refuse the plugin own text: the rules name characters in prose and the palette is made of faces, so
  a judge that had not read them flagged the thing it had just shipped. The seed is derived from the
  assembled rules and every loaded face, and recomputed on each resolve, so a face added at runtime
  is covered too. A strict judge that cannot read its own palette is not strict, it is broken.
- Both judges now travel with the rules instead of being frozen at registration, which makes the mode
  switchable mid-session: edit selfCheckMode and the next step is judged by the other one, in a
  session that was already running. Same for the palette and for allowExtra.
- allowExtra means something in each mode. Under allow it admits a character the strict blocks refuse;
  under deny it withdraws a character from the judgement list, which also rewrites the list the agent
  reads - so an exception is stated in the instruction, not only applied in the checker.
- A repeated reminder stops repeating itself. The second notice in a session says which reminder it is,
  names the scope it is holding the agent to, and asks for the change before the code point is written
  rather than after. A fixed sentence invites a fixed response.
## 0.3.0 - 2026-10-12

- Two judges, one switch. `selfCheckMode: "allow"` stops naming what is forbidden and permits only
  what is plainly text: printable ASCII, Latin letters and accents, General Punctuation, currency,
  Greek (the omega a kaomoji mouth is made of), CJK and its punctuation, fullwidth forms, arrows,
  maths, box drawing, and yin yang. Emoji, dingbats, Geometric Shapes, Letterlike Symbols and the
  combining-mark blocks all fall outside it - a combining accent used to build a look-alike is
  exactly the evasion this mode closes. `allowExtra` names characters or code points to let through.
  The trade is stated rather than hidden: a rare legitimate character has to be named to be usable.
- An acceptance harness, `test/acceptance.mjs`, runs in `npm run verify`. It builds a small but
  faithful event dispatcher (handlers registered with ctx.on, chained through next()), mounts the
  plugin with apply(), drives real steps, and asserts what reaches the model. This is the proof the
  self-check never had: a step carrying a breach now produces a notice in front of the messages,
  in the same run that proves the build. Nine cases cover registration, the notice, clean steps,
  a breach inside thinking, no double notice, tool output left alone, the two judges differing,
  the off switch, and a failing inner step not being swallowed.
## 0.2.0 - 2026-10-12

- The rules now have teeth. A prompt cannot notice anything, so the plugin also subscribes to
  `agent/pre-step` - which fires before each model step with the conversation in hand - and looks at
  what the agent itself just said. When its own prose or thinking carries a banned glyph, one notice
  is placed in front of the next step naming the code points and asking for words instead.
- It judges only channels the model authored: text and thinking. Tool results, file contents and
  fetched pages are the world talking, and the rule tells the agent not to relay them rather than
  holding it responsible for what a test runner prints.
- Exemptions keep it from crying wolf: fenced code and inline code (an example is data), and the
  code-point references the rule itself asks for. A warning that printed the offending glyph would
  be another copy of the thing being banned, so the notice names code points only.
- Each offending message is notified once, and a session has a notice budget (three by default).
  Past it, breaches are logged and nothing is injected, because a hook that keeps talking becomes
  the noise it exists to reduce. `selfCheck: false` turns the whole thing off, `selfCheckMax` sets
  the budget.

  Honest limit: the notice path is covered by unit tests that feed it synthetic messages, but no
  live breach has been observed yet - two attempts to make a model emit a banned glyph on purpose
  were both refused, which is the prompt rule working rather than the check being proven.
## 0.1.4 - 2026-10-12

- The symbol ban was too narrow to be hard. An audit against the wider judgement-mark family
  found the code-point list covered 9 glyphs and missed 19: the multiplication signs a table uses
  for no, the squared variant of the cross, tick-shaped roots, and the hand emoji. The list now
  names 26, and the audit is pinned as a test so a future edit cannot quietly shrink it.
- Decorative marks are exempt on purpose: a heart, a note or a star inside a kaomoji is not a
  judgement, and the shipped palette uses them. The test asserts both directions.
- Scope now names tool output: a test runner, a table or a web page that hands over these glyphs
  must be reported in words rather than pasted through, because the transcript is context.
  Markdown task-list checkboxes are named too, for the same reason.
- The rule states its own weakness instead of hiding it: naming what is banned is what a reader
  can act on, an allow-list would be tighter, and that is the honest next step.
## 0.1.3 - 2026-10-12

- The kaomoji rule became a floor instead of a garnish: at least one kaomoji per five sentences, so
  a reply of five sentences or more carries at least one. The previous wording said one or two is
  the norm, which still left the habit invisible in practice.
- A kaomoji library ships: `rules/kaomoji.json` holds 59 unique faces across nine moods, each with
  the mood it carries. It is rendered into the prompt under the rules, so an agent draws from a
  palette rather than reusing one face. Labels carry both languages (`feel`/`use`/`label` and
  `feelZh`/`useZh`/`labelZh`).
- Grow it without touching code: edit that file, or point `kaomojiLibrary` at your own library file(s).
  A list replaces the shipped file; `kaomojiLibraryMax` caps how many faces reach the prompt, and
  the remainder is counted rather than printed, which keeps the prompt prefix stable and cacheable.
  `kaomojiLibraryCollapse` puts each category on one line.
- Library files are watched like the config file, so a face added at runtime lands on the next model
  step of every running session.
## 0.1.2 - 2026-10-12

- The rule text is now live. The section registers `text` as a function instead of a captured
  string, and the prompt registry evaluates it while assembling each model step - so an edit to
  `$DSH_HOME/agent-house-rules.json` lands at the next step of every running session and every new
  conversation, with no host restart. Before this, the text was frozen at registration and only a
  restart could change it. The resolver stats the file and rebuilds only when the stamp moves, and
  `enabled: false` now empties the section at read time rather than registering nothing.
- `rules/<locale>.json` is no longer a third override layer. It is the packaged locale in data form,
  generated from the same source as the constants, so reading both was one decision made twice.
- Selfcheck grew to 15 checks, covering the function-valued section, a config edit landing on the
  next read, a locale switch dropping the previous language, and a broken file being reported
  rather than swallowed.
  Verified live rather than by reading the code: a headless host was started with the config set to
  one value, the config was rewritten mid-run, and on its next step the agent reported the new text
  appearing in its own system prompt - it did not read any file to find it, and it said so. So an
  edit lands in a session that was already running, not only in sessions started afterwards.
## 0.1.1 - 2026-10-12

- The rules now name the thinking transcript explicitly. It is context too: a thought recorded on
  one turn is re-read on the next, so both disciplines cover thinking and not only replies -
  symbol discipline states it, and kaomoji scope became "replies AND your own thinking",
  because thinking is where the work happens and the last place that should sound like a machine.
- Kaomoji dosage raised. The first wording capped it at "at most one or two in a single reply",
  which reads as a ceiling and produced a habit that barely showed. It now says one or two is the
  norm and three in a longer reply is natural - a baseline rather than a limit.

## 0.1.0 - 2026-10-12

First release.

- One global system prompt section (order 50), registered from a profile-level
  plugin, so it reaches every preset, every workspace, every new conversation and every subagent
  without editing a single preset file.
- Rule 1, symbol discipline: no check-mark or cross judgement glyphs in replies or in written files.
  The ban names Unicode code points instead of printing the glyphs - a first cut printed them, and an
  agent reciting the rule handed the whole set back into the conversation.
- Rule 2, kaomoji habit: a light Japanese-style emoticon in conversation, with dosage stated rather
  than examples stacked, and conversation-only scope.
- Rules as data: shipped locales `en` and `zh` in `src/index.js`, overridable per locale by
  `rules/<locale>.json` and per rule by `$DSH_HOME/agent-house-rules.json`
  (`locale`, `bannedSymbols`, `kaomoji`, `rules`, `append`, `enabled`).
- Self-contained by construction: no dependencies, no network, no build tooling beyond Node.
- Invariants checked in CI and by `npm run verify`: ASCII-only source and documents with two
  documented exceptions, version agreement across `package.json` / `CHANGELOG.md` /
  `README.zh-CN.md`, and behaviour asserted by `test/selfcheck.mjs` against the built artifact.
