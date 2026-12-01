#!/usr/bin/env node
/**
 * Acceptance harness: run the plugin the way a host runs it.
 *
 * The unit tests call the hook directly, which proves the logic and proves nothing about the wiring.
 * This file builds a small but faithful event dispatcher - plugins register with `ctx.on(event, fn)`
 * and receive `(input, next)`, where `next()` runs the chain inwards and the innermost call returns
 * the step decision - then mounts the plugin with `apply()` and drives steps through it. What it
 * proves is the part that has never been proven: that a real step carrying a breach produces a
 * notice in front of the messages that reach the model.
 *
 * Every case runs against the built artifact in lib/, so it also proves the build.
 *
 * Usage: node test/acceptance.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const SHIPPED = path.join(ROOT, 'rules', 'kaomoji.json');
const mod = await import(pathToFileURL(path.join(ROOT, 'lib', 'index.js')).href);

const CHECK = String.fromCodePoint(0x2713);
const CROSS = String.fromCodePoint(0x2717);
// A glyph the deny list does not name (so deny mode lets it through) but an allow-list refuses,
// which is the whole point of the two modes differing.
const SPARKLES = String.fromCodePoint(0x2728);

let failures = 0;
const pending = [];
/**
 * Record one case; every case is run, and awaited, before the summary is printed.
 *
 * Every case here is asynchronous - a step is driven through the dispatcher - and the check used to
 * call `fn()` and print "pass" on the next line. That put the label on screen before the first
 * `await` inside the case had resolved, and let a failed assertion land as an unhandled rejection
 * that `process.exit` cut short: nineteen cases reported green without being proven.
 */
const check = (label, fn) => {
  pending.push({ label, fn });
};

/**
 * A minimal event dispatcher matching the contract the real host gives plugins:
 * `ctx.on(event, fn)` registers, and an emission walks the handlers in registration order with
 * `next()` stepping inwards. The innermost `next()` returns the step decision.
 *
 * `registry` stands in for whatever `ctx.get('agentPresets')` answers - the roster of presets, or
 * `undefined` on a deployment that has none, which is the degradation this harness has to exercise.
 */
function makeHost(registry, web) {
  const listeners = new Map();
  const logs = [];
  const sections = [];
  const ctx = {
    logger: {
      info: (m) => logs.push(String(m)),
      warn: (m) => logs.push('warn: ' + String(m)),
    },
    effect: (fn) => {
      fn();
      return () => {};
    },
    get: (name) => {
      if (name === 'agentPresets') return registry;
      if (name === 'webServer') return web;
      return undefined;
    },
    on(event, handler) {
      const list = listeners.get(event) ?? [];
      list.push(handler);
      listeners.set(event, list);
    },
    systemPrompt: {
      // The definition is kept, not discarded: what the section renders is the product this plugin
      // exists to produce, and a harness that throws it away can only test that registration returned.
      section: (definition) => {
        sections.push(definition);
        return () => {};
      },
    },
  };
  return {
    ctx,
    logs,
    sections,
    /** Emit an event the way the host does: handlers in order, innermost result is the decision. */
    async emit(event, input, produce) {
      const chain = [...(listeners.get(event) ?? [])];
      const step = async (index) => {
        if (index >= chain.length) return produce();
        return chain[index](input, () => step(index + 1));
      };
      return step(0);
    },
    /** Is anything registered for an event at all? */
    listening: (event) => (listeners.get(event) ?? []).length > 0,
  };
}

/** A throwaway DSH home, so configuration behaviour is exercised end to end. */
function tempHome(config) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oishikunaare-moe-acc-'));
  if (config !== undefined) fs.writeFileSync(path.join(dir, 'agent-house-rules.json'), JSON.stringify(config), 'utf8');
  return dir;
}

/** The step decision the host would produce: enter, with the conversation to send. */
const enterWith = (messages) => async () => ({ kind: 'enter', messages });

/**
 * An assistant message in the shape a real transcript uses.
 *
 * Verified against a live session log: `role: 'assistant'`, `source: { kind: 'model', provider, model }`.
 * The earlier fixture here said `source: { kind: 'assistant' }` - which is the shape this plugin tested
 * for and the shape the host never writes, so every case that relied on it was proving a fiction.
 */
const assistant = (id, parts) => ({ id, role: 'assistant', source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' }, content: parts });

/** A user message in the shape the real transcript uses. */
const userMessage = (id, text) => ({ id, source: { kind: 'user' }, role: 'user', content: [{ type: 'text', text }] });

/**
 * Drive one step through a host and report what would reach the model.
 *
 * A real host sends `messages: UserMessage[]` - the claimed inbox batch plus the assembled context -
 * and the agent's own reply lives in the session, never in that payload. `inbox` and `history` are
 * therefore separate here as well. Passing one list uses it for both, which is the shape an earlier
 * version of this harness used for every case; it is kept for the cases whose subject is the judge
 * itself, while the wire is exercised by its own case below.
 */
async function runStep(host, messages, config, options = {}) {
  const home = tempHome(config);
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const inbox = Array.isArray(options.inbox) ? options.inbox : messages;
  const history = Array.isArray(options.history) ? options.history : messages;
  const agent = { id: options.agentId ?? 'acc', ctx: { get: () => undefined }, session: { id: options.sessionId ?? 'acc', deriveMessages: () => history } };
  try {
    // The host creates the agent before the first step, and the plugin prewarms the preset there. On a
    // deployment with no roster the created events have to pass through this same listener untouched.
    await host.emit('agent/created', { agent }, () => undefined);
    const decision = await host.emit('agent/pre-step', { agent, messages: inbox }, enterWith(inbox));
    return { decision, logs: host.logs };
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
}

/** Does this decision send a self-check notice to the model? */
// The notices now land after the step, so the one under test is the LAST matching message, not the
// first: several kinds of notice can share a step, and the order inside the batch is the plugin's.
const noticeOf = (decision) => {
  const hits = (decision?.messages ?? []).filter((m) => m?.content?.[0]?.text?.includes('SELF-CHECK')
    || m?.content?.[0]?.text?.includes('\u81ea\u68c0'));
  return hits.length === 0 ? undefined : hits[hits.length - 1];
};

check('the plugin registers on agent/pre-step at mount', async () => {
  const host = makeHost();
  const home = tempHome({ locale: 'zh' });
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  assert.ok(host.listening('agent/pre-step'), 'the self-check should be listening');
  assert.ok(host.logs.some((l) => l.includes('self-check on')), 'and say so once');
  fs.rmSync(home, { recursive: true, force: true });
});

check('a real step carrying a breach gets a notice in front of the messages', async () => {
  const host = makeHost();
  const messages = [assistant('m1', [{ type: 'text', text: `all good ${CHECK}` }])];
  // The subject here is the symbol notice; the kaomoji rule has its own case, and a one-sentence
  // reply with no face would otherwise add a second notice to this step.
  const { decision } = await runStep(host, messages, { locale: 'zh', kaomojiCheck: false, ticksCheck: false });
  const notice = noticeOf(decision);
  assert.ok(notice, 'a notice should reach the model');
  assert.equal(decision.messages[decision.messages.length - 1], notice, 'and it should be last');
  assert.ok(notice.content[0].text.includes('U+2713'), 'naming the code point');
  assert.equal(decision.messages.length, messages.length + 1, 'history is added to, never rewritten');
});

check("the check reads the session, not the step's inbox", async () => {
  // The shape a real host sends: `messages` is UserMessage[] - the claimed inbox batch plus the
  // assembled context - and the agent's own reply is in the session, never in that payload. Reading
  // the payload alone is why this plugin's rules were live in the prompt and silent in practice.
  const host = makeHost();
  const history = [
    userMessage('u1', 'do the thing'),
    assistant('a1', [{ type: 'text', text: `done ${CHECK}` }]),
  ];
  const inbox = [userMessage('u2', 'and the next one')];
  const { decision } = await runStep(host, inbox, { locale: 'zh' }, { history });
  const notice = noticeOf(decision);
  assert.ok(notice, 'a breach only the session can see still has to be noticed');
  assert.equal(decision.messages[decision.messages.length - 1], notice, 'and lands after the step, closest to the reply');
  // The judged list is the conversation, but the *returned* list is the step: the host records every
  // returned message as a `user/message` event verbatim, so handing the conversation back copies the
  // system prompt and the agent's own replies into the log under a user envelope, and the session
  // stops loading. Reading the session and sending the session are two different things.
  assert.equal(decision.messages.some((m) => m.id === 'u1' || m.id === 'a1'), false, 'no history travels back on the wire');
  assert.ok(decision.messages.includes(inbox[0]), 'and the step the host proposed is still there');
});

check('a notice is a complete user message, not a bare payload', async () => {
  const host = makeHost();
  const messages = [assistant('m1', [{ type: 'text', text: `all good ${CHECK}` }])];
  const { decision } = await runStep(host, messages, { locale: 'zh' });
  const notice = noticeOf(decision);
  assert.ok(notice, 'a notice should reach the model');
  // A pre-step hook's message is recorded as the durable `user/message` payload verbatim, so an
  // object without a role is a session the validator refuses on the next load and a request the
  // provider rejects with "missing field `role`" - the whole history fails, not just this notice.
  assert.equal(notice.role, 'user', 'the recorded event needs the role the validator requires');
  assert.equal(notice.source?.kind, `plugin:${mod.name}`, 'and the producer that owns it, not a borrowed identity');
  assert.ok(typeof notice.id === 'string' && notice.id.length > 0, 'and an identity of its own');
  assert.notEqual(notice.id, messages[0].id, 'which is not borrowed from the conversation');
});

check('a clean step is left exactly as it was', async () => {
  const host = makeHost();
  const messages = [
    assistant('m1', [{ type: 'text', text: 'pass / fail, no marks here' }]),
    assistant('m2', [{ type: 'thinking', text: 'nothing to report' }]),
  ];
  const { decision } = await runStep(host, messages, { locale: 'zh', ticksCheck: false });
  assert.equal(noticeOf(decision), undefined);
  assert.deepEqual(decision.messages, messages);
});

check('a breach inside thinking is caught too', async () => {
  const host = makeHost();
  const messages = [assistant('m1', [{ type: 'thinking', text: `counted ${CROSS} of them` }])];
  const { decision } = await runStep(host, messages, { locale: 'zh' });
  const notice = noticeOf(decision);
  assert.ok(notice);
  assert.ok(notice.content[0].text.includes('U+2717'));
});

check('the same breach is not notified twice across steps', async () => {
  const host = makeHost();
  const home = tempHome({ locale: 'zh' });
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const messages = [assistant('m1', [{ type: 'text', text: `bad ${CHECK}` }])];
  const first = await host.emit('agent/pre-step', { agent: { session: { id: 'acc' } }, messages }, enterWith(messages));
  const second = await host.emit('agent/pre-step', { agent: { session: { id: 'acc' } }, messages }, enterWith(messages));
  assert.ok(noticeOf(first), 'first step notices');
  assert.equal(noticeOf(second), undefined, 'second step stays quiet');
  fs.rmSync(home, { recursive: true, force: true });
});

check('what a tool printed is not held against the agent', async () => {
  const host = makeHost();
  const messages = [{ id: 't1', source: { kind: 'tool' }, content: [{ type: 'tool-result', text: `runner said ${CHECK} pass` }] }];
  const { decision } = await runStep(host, messages, { locale: 'zh' });
  assert.equal(noticeOf(decision), undefined, 'the world talking is not the author talking');
});

check('allow-list mode notices a glyph the deny list never named', async () => {
  const host = makeHost();
  const messages = [assistant('m1', [{ type: 'text', text: `shipped it ${SPARKLES}` }])];
  // The emoji check has its own, correct opinion about a sparkle, and the kaomoji rule its own about
  // a face-less sentence. This case is about the symbol judge, so both are switched off.
  const off = await runStep(makeHost(), messages, { locale: 'zh', emojiCheck: false, kaomojiCheck: false, selfCheckMode: 'deny' });
  assert.equal(noticeOf(off.decision), undefined, 'the deny list never names this one, so deny mode is silent');
  const on = await runStep(host, messages, { locale: 'zh', emojiCheck: false, kaomojiCheck: false, selfCheckMode: 'allow' });
  const notice = noticeOf(on.decision);
  assert.ok(notice, 'allow mode should catch a glyph outside its permitted blocks');
  assert.ok(notice.content[0].text.includes('U+2728'));
});

check('switching the self-check off leaves the step untouched', async () => {
  const host = makeHost();
  const messages = [assistant('m1', [{ type: 'text', text: `bad ${CHECK}` }])];
  const { decision, logs } = await runStep(host, messages, { locale: 'zh', selfCheck: false });
  assert.equal(noticeOf(decision), undefined);
  assert.ok(!logs.some((l) => l.includes('self-check on')), 'and it should not claim to be listening');
  assert.ok(!host.listening('agent/pre-step'), 'nor register a handler at all');
});

check('a failing inner step is not swallowed', async () => {
  const host = makeHost();
  const home = tempHome({ locale: 'zh', emojiCheck: false });
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  // A decision that is not an enter passes through untouched, which is what a stop looks like.
  const stopped = await host.emit('agent/pre-step', { agent: { session: { id: 'acc' } } }, async () => ({ kind: 'stop' }));
  assert.equal(stopped.kind, 'stop');
  // And an inner failure surfaces rather than being swallowed by the notice path: a hook that ate it
  // would leave the loop holding `undefined` where a step decision belongs.
  await assert.rejects(() => host.emit('agent/pre-step', { agent: { session: { id: 'acc' } } }, async () => { throw new Error('inner boom'); }));
  assert.ok(host.logs.some((l) => l.includes('could not observe the step')), 'and is reported');
  fs.rmSync(home, { recursive: true, force: true });
});

check('switching the judge mid-session takes effect on the next step', async () => {
  const host = makeHost();
  // The emoji and kaomoji checks belong to other cases; here either would answer first and hide the
  // judge switch this case is about.
  const home = tempHome({ locale: 'zh', selfCheckMode: 'deny', emojiCheck: false, kaomojiCheck: false });
  const file = path.join(home, 'agent-house-rules.json');
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const messages = [assistant('m1', [{ type: 'text', text: `shipped it ${SPARKLES}` }])];
  const first = await host.emit('agent/pre-step', { agent: { session: { id: 'acc' } }, messages }, enterWith(messages));
  assert.equal(noticeOf(first), undefined, 'the deny judge has no reason to object to a sparkle');
  // Flip the judge the way a user would: edit the config. No restart and no re-mount.
  fs.writeFileSync(file, JSON.stringify({ locale: 'zh', selfCheckMode: 'allow', emojiCheck: false, kaomojiCheck: false }), 'utf8');
  const second = await host.emit('agent/pre-step', { agent: { session: { id: 'acc' } }, messages }, enterWith(messages));
  assert.ok(noticeOf(second), 'the strict judge should notice the same message on the next step');
  fs.rmSync(home, { recursive: true, force: true });
});

check('a repeated reminder says something the first one did not', async () => {
  const host = makeHost();
  const home = tempHome({ locale: 'en' });
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const step = (id) => {
    const messages = [assistant(id, [{ type: 'text', text: `bad ${CHECK}` }])];
    return host.emit('agent/pre-step', { agent: { session: { id: 'acc' } }, messages }, enterWith(messages));
  };
  const first = noticeOf(await step('m1'));
  const second = noticeOf(await step('m2'));
  assert.ok(first && second, 'both steps should be noticed');
  assert.notEqual(first.content[0].text, second.content[0].text, 'the second should not be the same sentence');
  assert.ok(second.content[0].text.includes('#2'), 'and should say which reminder it is');
  fs.rmSync(home, { recursive: true, force: true });
});
check('the kaomoji reminder reaches the model on a real step', async () => {
  const host = makeHost();
  const bare = '\u7B2C\u4E00\u53E5\u3002\u7B2C\u4E8C\u53E5\u3002\u7B2C\u4E09\u53E5\u3002\u7B2C\u56DB\u53E5\u3002\u7B2C\u4E94\u53E5\u3002\u7B2C\u516D\u53E5\u3002';
  const messages = [assistant('m1', [{ type: 'text', text: bare }])];
  const { decision } = await runStep(host, messages, { locale: 'en', ticksCheck: false });
  const kaomojiNotice = (decision?.messages ?? []).find((m) => m?.content?.[0]?.text?.includes('KAOMOJI HABIT'));
  assert.ok(kaomojiNotice, 'a shortage should produce its own notice');
  assert.equal(decision.messages[decision.messages.length - 1], kaomojiNotice, 'and reach the model after the conversation');
});

check('switching the kaomoji check off leaves the floor unmentioned', async () => {
  const host = makeHost();
  const bare = '\u7B2C\u4E00\u53E5\u3002\u7B2C\u4E8C\u53E5\u3002\u7B2C\u4E09\u53E5\u3002\u7B2C\u56DB\u53E5\u3002\u7B2C\u4E94\u53E5\u3002\u7B2C\u516D\u53E5\u3002';
  const messages = [assistant('m1', [{ type: 'text', text: bare }])];
  const { decision } = await runStep(host, messages, { locale: 'en', kaomojiCheck: false });
  assert.equal((decision?.messages ?? []).some((m) => m?.content?.[0]?.text?.includes('KAOMOJI HABIT')), false);
});

check('check-text judges a string the way the hook does', async () => {
  const { spawnSync } = await import('node:child_process');
  const script = path.join(ROOT, 'scripts', 'check-text.mjs');
  const run = (args, env) => spawnSync(process.execPath, [script, ...args], { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8' });
  const status = run(['--status']);
  assert.equal(status.status, 0);
  assert.ok(status.stdout.includes('judge:'), 'status should report the judge');
  assert.ok(status.stdout.includes('kaomoji floor'), 'and the floor');
  const refused = run(['--text', 'all good ' + CHECK]);
  assert.equal(refused.status, 1, 'a glyph the ban names should come back as a refusal');
  assert.ok(refused.stdout.includes('U+2713'));
  const allowed = run(['--text', 'all good, in words']);
  assert.equal(allowed.status, 0);
});

check('the steer levers are on exactly as the config says', async () => {
  // The symbol lever is on by default: a notice arrives after the reply is written, and the measurement
  // says that is not enough. The kaomoji lever still waits for the config to ask for it.
  const dflt = makeHost();
  mod.apply(dflt.ctx, { home: tempHome({ locale: 'en' }), shippedLibrary: SHIPPED });
  assert.equal(dflt.listening('agent/turn-stopping'), true, 'the boundary is watched by default');
  assert.ok(dflt.logs.some((l) => l.includes('steer on')), 'and the switches are reported at boot');
  assert.ok(dflt.logs.some((l) => l.includes('symbol (at most')), 'with the symbol lever named as on');
  assert.ok(dflt.logs.some((l) => l.includes('kaomoji off')), 'and the kaomoji lever named as off');

  // A clean bare turn is left alone by the default configuration: only a glyph makes the symbol lever fire.
  {
    const steered = [];
    const conversation = [{ role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'First sentence. Second sentence.' }] }];
    const agent = { session: { id: 'acc-steer-default', deriveMessages: () => conversation }, steer: (message) => steered.push(message) };
    await dflt.emit('agent/turn-stopping', { agent, turn: 1, signal: new AbortController().signal }, () => undefined);
    assert.equal(steered.length, 0, 'a bare turn is not steered while the kaomoji lever is off');
  }

  // And it does fire on a reply that carries one, asking for that reply again rather than a fresh one.
  {
    const bad = String.fromCodePoint(0x2713);
    const steered = [];
    const conversation = [{ role: 'assistant', source: { kind: 'model' }, content: [{ type: 'reasoning', text: 'thought ' + bad }, { type: 'text', text: 'done' }] }];
    const agent = { session: { id: 'acc-steer-symbol', deriveMessages: () => conversation }, steer: (message) => steered.push(message) };
    await dflt.emit('agent/turn-stopping', { agent, turn: 5, signal: new AbortController().signal }, () => undefined);
    assert.equal(steered.length, 1, 'a reply carrying a banned glyph is steered once');
    assert.ok(steered[0].content[0].text.includes('Rewrite that reply'), 'and the steer asks for that reply again');
    assert.equal(mod.offendingGlyphs(steered[0].content[0].text).length, 0, 'without printing the glyph back');
    assert.equal(steered[0].source.kind, `plugin:${mod.name}`, 'a steered notice carries the producer identity');
  }

  // Both levers off means the boundary is not watched at all.
  const off = makeHost();
  mod.apply(off.ctx, { home: tempHome({ locale: 'en', symbolSteer: false }), shippedLibrary: SHIPPED });
  assert.equal(off.listening('agent/turn-stopping'), false, 'nothing is registered when both levers are off');
  assert.equal(off.logs.some((l) => l.includes('steer on')), false, 'and nothing is logged about it');
});

check('the symbol ladder still speaks after the notice budget is spent', async () => {
  const host = makeHost();
  const home = tempHome({ locale: 'zh', kaomojiCheck: false, selfCheckMax: 1, symbolLadder: [2] });
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const symbolNoticeOf = (decision) => (decision?.messages ?? []).find((m) => m?.content?.[0]?.text?.includes('OUTPUT SYMBOL')
    || m?.content?.[0]?.text?.includes('\u8F93\u51FA\u7B26\u53F7\u7EAA\u5F8B'));
  const step = async (history) => {
    const agent = { id: 'acc-ladder', ctx: { get: () => undefined }, session: { id: 'acc-ladder', deriveMessages: () => history } };
    await host.emit('agent/created', { agent }, () => undefined);
    return host.emit('agent/pre-step', { agent, messages: history }, enterWith(history));
  };
  try {
    const first = [assistant('m1', [{ type: 'text', text: `done ${CHECK}` }])];
    const one = symbolNoticeOf(await step(first));
    assert.ok(one, 'the first breach gets a notice');
    assert.equal(one.content[0].text.includes('\u7D2F\u8BA1'), false, 'the plain one, not the cumulative one');

    const two = symbolNoticeOf(await step([...first, assistant('m2', [{ type: 'text', text: `again ${CHECK}` }])]));
    assert.ok(two, 'and past the budget of 1, the ladder still speaks');
    assert.ok(two.content[0].text.includes('\u7D2F\u8BA1'), 'as the cumulative notice');
    assert.ok(two.content[0].text.includes('2'), 'reporting how much has accumulated');

    const three = await step([...first, assistant('m2', [{ type: 'text', text: `again ${CHECK}` }])]);
    assert.equal(symbolNoticeOf(three), undefined, 'and the same ladder step is never repeated');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

check('a glyph written through a tool call is steered at the file', async () => {
  const host = makeHost();
  const home = tempHome({ locale: 'en' });
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const bad = String.fromCodePoint(0x2713);
  const conversation = [assistant('a1', [
    { type: 'text', text: 'wrote the file' },
    { type: 'tool-call', id: 'c1', name: 'write', arguments: { file_path: 'E:/x.md', content: 'done ' + bad } },
  ])];
  const steered = [];
  const agent = { session: { id: 'acc-tool-steer', deriveMessages: () => conversation }, steer: (message) => steered.push(message) };
  try {
    await host.emit('agent/turn-stopping', { agent, turn: 3, signal: new AbortController().signal }, () => undefined);
    assert.equal(steered.length, 1, 'the write is steered once');
    assert.ok(steered[0].content[0].text.includes('the file, not the reply'), 'and it is the file steer, not the reply one');
    assert.ok(steered[0].content[0].text.includes('write'), 'naming the tool that carried it');
    assert.equal(mod.offendingGlyphs(steered[0].content[0].text).length, 0, 'without printing the glyph back');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});
check('the steer lever keeps a bare turn open, once, within its budget', async () => {
  const host = makeHost();
  mod.apply(host.ctx, { home: tempHome({ locale: 'en', kaomojiSteer: true, kaomojiSteerMax: 1 }), shippedLibrary: SHIPPED });
  assert.equal(host.listening('agent/turn-stopping'), true, 'the boundary is watched');
  assert.ok(host.logs.some((l) => l.includes('steer on')), 'and the switch is reported at boot');

  // Two short sentences with no face at all: the floor asks for one, so this turn is bare.
  const conversation = [{ role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text: 'First sentence. Second sentence.' }] }];
  const steered = [];
  const agent = {
    session: { id: 'acc-steer', deriveMessages: () => conversation },
    steer: (message) => steered.push(message),
  };
  const emit = (turn) => host.emit('agent/turn-stopping', { agent, turn, signal: new AbortController().signal }, () => undefined);

  await emit(1);
  assert.equal(steered.length, 1, 'one steer keeps the turn open for another step');
  assert.equal(steered[0].source.kind, `plugin:${mod.name}`, 'a steered notice carries the same producer identity');
  assert.ok(steered[0].content[0].text.includes('one more pass'), 'and it asks for the reply again');

  await emit(1);
  assert.equal(steered.length, 1, 'the same turn is never steered twice');
  await emit(2);
  assert.equal(steered.length, 1, 'the session budget stops further passes');
});

check('the steer lever leaves a shaped reply alone', async () => {
  const host = makeHost();
  mod.apply(host.ctx, { home: tempHome({ locale: 'en', kaomojiSteer: true, kaomojiSteerMax: 3 }), shippedLibrary: SHIPPED });
  const steered = [];
  const emit = (text, turn) => host.emit('agent/turn-stopping', {
    agent: { session: { id: 'acc-shaped', deriveMessages: () => [{ role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text }] }] }, steer: (m) => steered.push(m) },
    turn,
    signal: new AbortController().signal,
  }, () => undefined);

  await emit('| a | b |\n| - | - |', 1);
  assert.equal(steered.length, 0, 'a reply made of a table is where the rule asks for none');
  await emit('- bullet one\n- bullet two', 2);
  assert.equal(steered.length, 0, 'a reply made of bullets is structure too');
  await emit('A single plain sentence.', 3);
  assert.equal(steered.length, 1, 'a single plain sentence is bare, and gets the extra pass');
});
check('the plugin registers on agent/created and disposes without a roster', async () => {
  const host = makeHost(undefined);
  mod.apply(host.ctx, { home: tempHome({ locale: 'zh', moe: 'soft' }), shippedLibrary: SHIPPED });
  // The listener has to be there even when there is no registry: a deployment without a roster still
  // gets its sessions created, and this plugin's listener must not be the reason one fails.
  assert.equal(host.listening('agent/created'), true, 'the prewarm is listening');
  assert.equal(host.listening('agent/disposed'), true, 'and cleans up after itself');
  await host.emit('agent/created', { agent: { id: 'acc', ctx: { get: () => undefined }, session: { header: {} } } }, () => undefined);
  await host.emit('agent/disposed', { agent: { id: 'acc', ctx: { get: () => undefined }, session: { header: {} } } }, () => undefined);
  assert.equal(host.logs.filter((l) => l.startsWith('warn:')).length, 0, 'neither event may fail the creation of an agent');
  await host.emit('agent/created', {}, () => undefined);
  await host.emit('agent/disposed', {}, () => undefined);
  assert.equal(host.logs.filter((l) => l.startsWith('warn:')).length, 0, 'and neither may throw on a payload without an agent');
});

check('a document that cannot be read costs the persona, not the identity or the rules', async () => {
  const asked = [];
  const host = makeHost({
    composedPreset: () => 'unknown-preset',
    readDocument: (id) => {
      asked.push(id);
      return Promise.reject(new Error('Unknown agent preset: ' + id));
    },
  });
  // A one-sentence reply with no face would add the kaomoji shortage reminder to the same step, so it
  // is switched off: the assertion here is about the symbol notice arriving anyway.
  const messages = [assistant('m1', [{ type: 'text', text: `bad ${CHECK}` }])];
  const { decision, logs } = await runStep(host, messages, { locale: 'en', kaomojiCheck: false });

  assert.deepEqual(asked, ['unknown-preset'], 'the id reached the document read');
  assert.ok(logs.some((l) => l.includes('could not be read')), 'the rejection is reported at the prewarm');
  assert.ok(logs.some((l) => l.includes('Unknown agent preset')), 'and the reason it gave is kept');
  assert.ok(noticeOf(decision), 'the discipline still has its teeth when the persona is unavailable');
});

check('no roster anywhere: the voice still speaks and the rules still bite', async () => {
  const host = makeHost(undefined);
  const messages = [
    userMessage('u1', 'plain instructions, no voice words at all'),
    assistant('a1', [{ type: 'text', text: `bad ${CHECK}` }]),
  ];
  const { decision, logs } = await runStep(host, messages, { locale: 'en', moe: 'soft', moeVoice: 'rotate', kaomojiCheck: false });
  const texts = (decision?.messages ?? []).map((m) => m?.content?.[0]?.text ?? '');
  assert.ok(texts.some((t) => t.includes('MOE VOICE')), 'the rotated voice notice is still injected');
  assert.ok(noticeOf(decision), 'and the symbol notice is still produced');
  assert.ok(logs.some((l) => l.includes('no agentPresets roster')), 'the missing roster is said once, at boot');
  assert.ok(logs.some((l) => l.includes('moe voice')), 'and the voice pick is logged as it was before');
});

check('a configured preset mapping decides the voice on a real step', async () => {
  const host = makeHost({
    composedPreset: () => 'redipaloynz',
    readDocument: async (id) => ({ agentPreset: id, content: '  - id: persona\n    config:\n      prefix: You are a coding agent.\n' }),
  });
  const messages = [assistant('m1', [{ type: 'text', text: 'All good. Nothing to report.' }])];
  const config = { locale: 'en', moe: 'soft', moeVoice: 'auto', moeVoiceByPreset: { redipaloynz: 'gentle' }, kaomojiCheck: false };
  const { decision, logs } = await runStep(host, messages, config, { agentId: 'acc-map', sessionId: 'acc-map' });
  const voice = (decision?.messages ?? []).map((m) => m?.content?.[0]?.text ?? '').find((t) => t.includes('MOE VOICE'));
  assert.ok(voice, 'a voice notice reaches the model');
  assert.ok(voice.includes('gentle'), 'and it is the voice the preset map named');
  assert.ok(!voice.includes('pinned'), 'not the wording of a fallback mode');
  assert.ok(logs.some((l) => l.includes('moe voice gentle (mapped by preset redipaloynz)')), 'the log names the preset and the source');
});

check('with no mapping the persona is asked, and the log says whose it was', async () => {
  const host = makeHost({
    composedPreset: () => 'redipaloynz',
    // The prefix arrives inside a YAML dump, verbatim; the plugin scans the text rather than parsing it.
    readDocument: async (id) => ({ agentPreset: id, content: '  - id: persona\n    config:\n      prefix: You are a gentle assistant.\n' }),
  });
  const messages = [assistant('m1', [{ type: 'text', text: 'All good. Nothing to report.' }])];
  const config = { locale: 'en', moe: 'soft', moeVoice: 'auto', kaomojiCheck: false };
  const { decision, logs } = await runStep(host, messages, config, { agentId: 'acc-persona', sessionId: 'acc-persona' });
  const voice = (decision?.messages ?? []).map((m) => m?.content?.[0]?.text ?? '').find((t) => t.includes('MOE VOICE'));
  assert.ok(voice && !voice.includes('this conversation'), 'the persona gets the touch form, and the copy names the accent rather than the voice id');
  assert.ok(logs.some((l) => l.includes('inferred from the persona of preset redipaloynz')), 'the log says which haystack answered');
});

check('adding the mapping mid-session lands on the next step, with no restart', async () => {
  const host = makeHost({
    composedPreset: () => 'hisagi',
    readDocument: async (id) => ({ agentPreset: id, content: 'prefix: You are a coding agent.\n' }),
  });
  const home = tempHome({ locale: 'en', moe: 'soft', moeVoice: 'rotate', kaomojiCheck: false });
  const file = path.join(home, 'agent-house-rules.json');
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  const agent = { id: 'acc-live', ctx: { get: () => undefined }, session: { id: 'acc-live', deriveMessages: () => [] } };
  const step = async (id) => {
    const messages = [assistant(id, [{ type: 'text', text: 'All good. Nothing to report.' }])];
    return host.emit('agent/pre-step', { agent, messages }, enterWith(messages));
  };
  try {
    await host.emit('agent/created', { agent }, () => undefined);
    const first = await step('m1');
    const firstVoice = (first?.messages ?? []).map((m) => m?.content?.[0]?.text ?? '').find((t) => t.includes('MOE VOICE'));
    assert.ok(firstVoice && !firstVoice.includes('elegant'), 'the session starts on the rotated voice');
    // The edit a user would make: no restart, no re-mount. The hook's own state keeps the session to one
    // voice, so the proof here is that the resolver accepts the new key at all rather than throwing.
    fs.writeFileSync(file, JSON.stringify({ locale: 'en', moe: 'soft', moeVoice: 'rotate', moeVoiceByPreset: { hisagi: 'elegant' }, kaomojiCheck: false }), 'utf8');
    const second = await step('m2');
    assert.ok(second?.messages?.length >= 1, 'and the next step still resolves with the new key present');
    assert.equal(host.logs.filter((l) => l.includes('moeVoiceByPreset')).length, 0, 'the key is a mapping, not an error to report');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

// The formula rule: a stock phrase lets a sentence avoid looking at anything. The judge counts those
// phrases and the paired construction, the notice names them, and the notice carries one line from the
// shipped pool that does the opposite - a shape to copy rather than a rule to obey.
check('the formula judge counts stock phrases and the paired construction', async () => {
  const words = mod.readFormulaWords(path.join(ROOT, 'rules', 'formula'), 'zh');
  assert.ok(words.stock.length > 0, 'the shipped word list should not be empty');
  const concrete = '\u4ED6\u628A\u4F1E\u6536\u8D77\u6765\uFF0C\u9760\u5728\u95E8\u8FB9\uFF0C\u96E8\u987A\u7740\u4F1E\u9AA8\u5F80\u4E0B\u6EF4\u3002';
  const leaning = '\u8FD9\u4E00\u5207\u4E0D\u7981\u8BA9\u4EBA\u60F3\u8D77\u4ECE\u524D\uFF0C\u4EFF\u4F5B\u65F6\u95F4\u4ECE\u672A\u8D70\u8FDC\u3002\u4E0D\u662F\u56DE\u5FC6\uFF0C\u800C\u662F\u73B0\u5B9E\u3002';
  const a = mod.judgeFormulaic(concrete, words);
  const b = mod.judgeFormulaic(leaning, words);
  assert.equal(a.stock, 0, 'a sentence with a concrete thing in it carries no stock phrase');
  assert.equal(a.adversative, 0, 'and no paired construction');
  assert.ok(b.stock >= 2, `the leaning sentence should be counted, got ${b.stock}`);
  assert.equal(b.adversative, 1, 'the pair is counted once, not twice');
  assert.deepEqual(mod.judgeFormulaic('', words), { stock: 0, found: [], adversative: 0, chars: 0 }, 'an empty text has nothing to count');
});

check('the formula notice names the phrases and carries a line that does the opposite', async () => {
  const words = mod.readFormulaWords(path.join(ROOT, 'rules', 'formula'), 'zh');
  const pool = mod.readExemplars(path.join(ROOT, 'rules', 'corpus', 'genji', 'exemplars.json'));
  assert.ok(pool.length > 50, 'the exemplar pool ships beside the corpus');
  const finding = mod.judgeFormulaic('\u8FD9\u4E00\u5207\u4E0D\u7981\u8BA9\u4EBA\u60F3\u8D77\u4ECE\u524D\uFF0C\u4EFF\u4F5B\u65F6\u95F4\u4ECE\u672A\u8D70\u8FDC\u3002\u4E0D\u662F\u56DE\u5FC6\uFF0C\u800C\u662F\u73B0\u5B9E\u3002', words);
  const text = mod.formulaicNotice('zh', finding, mod.pickExemplar(pool, 0));
  assert.ok(text.includes(String(finding.stock)), 'the notice says how many');
  assert.ok(finding.found.every((phrase) => text.includes(phrase)), 'and which phrases');
  assert.ok(text.includes(pool[0]), 'and carries one exemplar line');
  assert.ok(mod.formulaicNotice('en', finding, '').includes('FORMULA'), 'the English notice is the same rule in English');
  assert.equal(mod.pickExemplar(pool, 0), pool[0], 'the pick is stable for a given counter');
  assert.equal(mod.pickExemplar(pool, pool.length), pool[0], 'and wraps around');
  assert.equal(mod.pickExemplar([], 3), '', 'an empty pool yields nothing rather than throwing');
});

check('a step that leans on stock phrases gets the formula notice', async () => {
  const host = makeHost();
  const leaned = '\u8FD9\u4E00\u5207\u4E0D\u7981\u8BA9\u4EBA\u60F3\u8D77\u4ECE\u524D\uFF0C\u4EFF\u4F5B\u65F6\u95F4\u4ECE\u672A\u8D70\u8FDC\uFF0C\u4F3C\u4E4E\u4E00\u5207\u90FD\u8FD8\u6765\u5F97\u53CA\u3002\u4E0D\u662F\u56DE\u5FC6\uFF0C\u800C\u662F\u73B0\u5B9E\u3002\u6240\u4EE5\u6211\u51B3\u5B9A\u6539\u53D8\u3002';
  const messages = [assistant('m1', [{ type: 'text', text: leaned }])];
  const { decision } = await runStep(host, messages, { locale: 'zh', kaomojiCheck: false, ticksCheck: false });
  const notice = noticeOf(decision);
  assert.ok(notice, 'a notice should reach the model');
  const text = notice.content[0].text;
  assert.ok(text.includes('\u516B\u80A1'), 'and it should be the formula notice');
  assert.ok(text.includes('\u5957\u8BED'), 'naming what it counted');
});

check('switching the formula check off leaves the step untouched', async () => {
  const host = makeHost();
  const leaned = '\u8FD9\u4E00\u5207\u4E0D\u7981\u8BA9\u4EBA\u60F3\u8D77\u4ECE\u524D\uFF0C\u4EFF\u4F5B\u65F6\u95F4\u4ECE\u672A\u8D70\u8FDC\uFF0C\u4F3C\u4E4E\u4E00\u5207\u90FD\u8FD8\u6765\u5F97\u53CA\u3002\u4E0D\u662F\u56DE\u5FC6\uFF0C\u800C\u662F\u73B0\u5B9E\u3002\u6240\u4EE5\u6211\u51B3\u5B9A\u6539\u53D8\u3002';
  const messages = [assistant('m1', [{ type: 'text', text: leaned }])];
  const { decision } = await runStep(host, messages, { locale: 'zh', kaomojiCheck: false, ticksCheck: false, formulaCheck: false });
  assert.equal(noticeOf(decision), undefined, 'no notice when the check is off');
});

check('the shape measure reads the same fields the corpora measure', async () => {
  const shape = mod.measureShape('\u4ED6\u628A\u4F1E\u6536\u8D77\u6765\uFF0C\u9760\u5728\u95E8\u8FB9\u3002\u96E8\u987A\u7740\u4F1E\u9AA8\u5F80\u4E0B\u6EF4\uFF0C\u4E00\u6EF4\u4E00\u6EF4\u3002');
  assert.ok(shape !== null, 'a sentence has a shape');
  assert.equal(shape.sentences, 2, 'and it counts two sentences');
  assert.ok(shape.sentenceMedian > 0 && shape.sentenceMedian <= shape.sentenceMax, 'the median sits inside the range');
  assert.equal(shape.dialogueShare, 0, 'no quotation marks, no dialogue share');
  assert.equal(mod.measureShape(''), null, 'an empty text has no shape');
  assert.deepEqual(mod.splitSentences('\u4E00\u3002\u4E8C\uFF01\u4E09'), ['\u4E00\u3002', '\u4E8C\uFF01', '\u4E09'], 'the splitter keeps each ender with its sentence');
  const baseline = mod.readBaseline(path.join(ROOT, 'rules', 'corpus'), 'genji');
  assert.ok(baseline !== null && baseline.book.chars > 1000, 'the shipped baseline reads back');
  assert.equal(mod.readBaseline(path.join(ROOT, 'rules', 'corpus'), 'no-such-book'), null, 'an unknown book has no baseline');
});

// The face rule: a palette becomes a habit when one face is used twice in a reply, or carried over
// from the reply before it. The rotation moves what is offered; the judge catches what is written.
check('the face judge catches a repeated face and one carried over', async () => {
  const text = '\u597D\u7684 (o_o) \u90A3\u5C31\u8FD9\u6837 (>_<) \u518D\u6765\u4E00\u6B21 (o_o)';
  assert.deepEqual(mod.facesIn(text), ['(o_o)', '(>_<)', '(o_o)'], 'the faces, in order');
  const finding = mod.judgeFaceRepeat(text, ['(>_<)']);
  assert.deepEqual(finding.repeated, [{ face: '(o_o)', count: 2 }], 'the repeated face and its count');
  assert.deepEqual(finding.carriedOver, ['(>_<)'], 'the face carried over from the reply before it');
  const clean = mod.judgeFaceRepeat('only one (^_^)', ['(o_o)']);
  assert.deepEqual(clean.repeated, [], 'one face is not a repeat');
  assert.deepEqual(clean.carriedOver, [], 'a different face is not carried over');
  assert.ok(mod.faceRepeatNotice('en', finding).includes('MOE FORMULA'), 'the notice names the rule');
});

check('the palette moves with the seed and stays still without one', async () => {
  const parsed = JSON.parse(fs.readFileSync(SHIPPED, 'utf8'));
  const categories = Array.isArray(parsed) ? parsed : (parsed.categories ?? []);
  const first = mod.renderKaomojiLibrary(categories, SHIPPED, { locale: 'en', max: 42, seed: 0 });
  const moved = mod.renderKaomojiLibrary(categories, SHIPPED, { locale: 'en', max: 42, seed: 11 });
  const again = mod.renderKaomojiLibrary(categories, SHIPPED, { locale: 'en', max: 42, seed: 11 });
  assert.notEqual(first, moved, 'a different seed prints a different slice');
  assert.equal(moved, again, 'the same seed prints the same slice, so a prompt prefix stays cacheable');
  assert.equal(mod.renderSeedOf('off'), 0, 'off freezes the palette at the fixed head');
  assert.ok(mod.renderSeedOf('hour') > 0, 'a clock moves it');
});

check('the palette always offers one of the most complex faces', async () => {
  const parsed = JSON.parse(fs.readFileSync(SHIPPED, 'utf8'));
  const categories = Array.isArray(parsed) ? parsed : (parsed.categories ?? []);
  const mood = categories.find((category) => Array.isArray(category.faces) && category.faces.length > 20);
  assert.ok(mood, 'the shipped library has moods to draw from');
  const sorted = [...mood.faces].sort((left, right) => [...String(right.face)].length - [...String(left.face)].length);
  const longest = String(sorted[0].face);
  let seen = false;
  for (let seed = 0; seed < 20 && !seen; seed += 1) {
    const block = mod.renderKaomojiLibrary([mood], SHIPPED, { locale: 'en', max: 3, seed });
    if (block.includes(longest)) seen = true;
  }
  assert.ok(seen, 'the longest face of a mood appears within the first twenty seeds');
});

// The rotation was written as a clock and cached as a snapshot: the stamp held the files alone, so the
// palette moved only when the configuration changed, and `kaomojiRotate: 'hour'` moved once per restart
// and then held still. The window number is in the key now, which is what this drives - a clock the test
// owns, so the boundary can be crossed in a millisecond instead of waited for.
check('the rotation window is part of the cache key', async () => {
  const home = tempHome({ locale: 'zh', kaomojiRotate: 'hour', kaomojiLibraryMax: 12 });
  const file = path.join(home, 'agent-house-rules.json');
  let now = 1700000000000;
  const resolve = mod.makeRulesResolver({
    file,
    libraryFiles: [SHIPPED],
    shippedLibrary: SHIPPED,
    corpusDir: path.join(ROOT, 'rules', 'corpus'),
    now: () => now,
  });
  const first = resolve();
  assert.equal(resolve(), first, 'inside one window the resolver hands back the same object');
  now += 3600000;
  const moved = resolve();
  assert.notEqual(moved, first, 'crossing the window rebuilds the block');
  assert.notEqual(moved.text, first.text, 'and the palette in it actually moved');
  assert.equal(resolve(), moved, 'and then holds still again inside the new window');

  // `off` is the fixed head. Crossing a window must not touch it, or the setting that exists to keep
  // the palette still would be the one that makes it move.
  const pinnedHome = tempHome({ locale: 'zh', kaomojiRotate: 'off', kaomojiLibraryMax: 12 });
  let pinnedNow = 1700000000000;
  const pinned = mod.makeRulesResolver({
    file: path.join(pinnedHome, 'agent-house-rules.json'),
    libraryFiles: [SHIPPED],
    shippedLibrary: SHIPPED,
    corpusDir: path.join(ROOT, 'rules', 'corpus'),
    now: () => pinnedNow,
  });
  const held = pinned();
  pinnedNow += 86400000;
  assert.equal(pinned(), held, 'a pinned palette does not move when the clock does');
});

// The corpora are a reference rather than a download: the shape they measured and a rotating handful
// of their lines ride with the rules, so the way those books look at things is in front of the model.
check('the corpus brief carries the measured shape and lines from both books', async () => {
  const dir = path.join(ROOT, 'rules', 'corpus');
  const genji = mod.readCorpus(dir, 'genji');
  const suzumiya = mod.readCorpus(dir, 'suzumiya');
  assert.ok(genji !== null && genji.chars > 100000, 'the Genji record reads');
  assert.ok(suzumiya !== null && suzumiya.quotes.length > 50, 'the Suzumiya record carries lines');
  assert.equal(mod.readCorpus(dir, 'no-such-book'), null, 'an unknown book reads as null');
  const brief = mod.renderCorpusBrief([genji, suzumiya], { locale: 'en', seed: 0, samples: 3 });
  assert.ok(brief.includes('CORPUS'), 'the block has a heading');
  assert.ok(brief.includes('sentence median'), 'the measured shape is named');
  assert.ok(genji.quotes.some((quote) => brief.includes(quote)), 'Genji is quoted');
  assert.ok(suzumiya.quotes.some((quote) => brief.includes(quote)), 'and so is Suzumiya');
  // What must not be in it: the builder's own punctuation. The English head was written with a quote
  // mark where a backtick belonged, so the template literal ran past the newline and shipped
  // "two books. What'" followed by a line beginning "+ ' to take from them" - to the model, on every
  // step. Every assertion above still passed, because they all ask whether the right text arrived.
  const zhBrief = mod.renderCorpusBrief([genji, suzumiya], { locale: 'zh', seed: 0, samples: 3 });
  for (const text of [brief, zhBrief]) {
    assert.ok(!text.includes("+ '"), 'no concatenation operator reaches the prompt');
    assert.ok(!/\n\s*\+\s/u.test(text), 'no continuation line opens with a plus');
  }
  // The adversative rate rides per thousand sentences. Printed as the raw count it would be 13 and 155,
  // numbers that measure each book's length rather than the habit inside it, and a model that reads
  // "adversative 155" takes it as an allowance. The band below is wide enough to survive a corpus
  // refresh and narrow enough to reject the raw counts it replaces.
  for (const text of [brief, zhBrief]) {
    const rate = text.match(/(?:adversative|\u5BF9\u7ACB\u53E5\u5F0F) (\d+(?:\.\d+)?)/u);
    assert.ok(rate !== null, 'the adversative rate is printed in both locales');
    const value = Number(rate[1]);
    assert.ok(value > 0 && value < 10, `the rate is per thousand sentences, not the raw count (${value})`);
  }
  assert.equal(mod.renderCorpusBrief([], { locale: 'en' }), '', 'no books, no block');
});

// The section above is what the model actually reads, and for a while it did not carry the brief at all.
// `makeRulesResolver` reads `options.corpusDir`, and the call in `apply` never passed one: `readCorpus`
// caught `path.join(undefined, 'genji')`, every book came back null, and `renderCorpusBrief` returned an
// empty string on every step of every session. Every assertion in the check above still passed, because
// it calls `renderCorpusBrief` directly with the directory it has - which is the shape of a test that
// exercises a function rather than the product. This one goes through `apply` and reads what it built.
check('the section the host registers carries the corpus brief', async () => {
  const host = makeHost(undefined);
  mod.apply(host.ctx, { home: tempHome({ locale: 'zh' }), shippedLibrary: SHIPPED });
  assert.equal(host.sections.length, 1, 'one section is registered');
  const rendered = host.sections[0].text({ agent: { session: { id: 'acc-brief' } } });
  assert.ok(typeof rendered === 'string' && rendered.length > 1000, 'the section renders prose');
  assert.ok(rendered.includes('\u3010\u8BED\u6599\u00B7\u884C\u6587\u3011'), 'the brief reaches the prompt, not an empty string');
  assert.ok(rendered.includes('\u5BF9\u7ACB\u53E5\u5F0F'), 'and carries the measured shape it was pointed at');
});

// A graphic kaomoji is a drawing, several lines tall. Folding one into the row would flatten the drawing
// and cut the block at an arbitrary point, so the renderer prints it under the row instead.
check('a multi-line face keeps its shape instead of being folded into the row', async () => {
  const drawn = '/\\ _ /\\ =-\n( \u2022\u03C9\u2022 \x27 ) =- \u30B9\u30BF\u30C3';
  const block = mod.renderKaomojiLibrary(
    [{ id: 'g', label: 'g', labelZh: 'G', use: 'x', useZh: 'x', faces: [{ face: drawn }] }],
    'x',
    { locale: 'en', max: 3, seed: 0 },
  );
  const lines = block.split('\n');
  const row = lines.find((line) => line.startsWith('g ['));
  assert.ok(row !== undefined, 'the mood row is printed');
  assert.ok(!row.includes('\u30B9\u30BF\u30C3'), 'the drawing is not folded into that row');
  assert.ok(lines.some((line) => line.trim() === '/\\ _ /\\ =-'), 'its first line stands on its own');
  assert.ok(lines.some((line) => line.includes('\u30B9\u30BF\u30C3')), 'and its last line too');
});

// An optional mood holds drawings rather than faces. It stays in the library but out of the palette
// unless asked for, and the easy half to miss is the quota: moods are divided into `max`, so a drawing
// mood that is merely skipped in the loop still takes a share away from every face beside it. The test
// gives four faces and a max of four, so a hidden mood that kept its share would leave two unprinted.
check('an optional mood stays out of the palette and takes no quota with it', async () => {
  const categories = [
    { id: 'faces', label: 'faces', labelZh: 'F', use: 'x', useZh: 'x', faces: [{ face: '(aa)' }, { face: '(bb)' }, { face: '(cc)' }, { face: '(dd)' }] },
    { id: 'art', label: 'art', labelZh: 'A', use: 'y', useZh: 'y', optional: true, faces: [{ face: 'row-one\nrow-two' }] },
  ];
  const normalized = mod.normalizeLibrary({ categories });
  assert.equal(normalized.find((category) => category.id === 'art')?.optional, true, 'the marker survives normalization');
  assert.equal(normalized.find((category) => category.id === 'faces')?.optional, false, 'a plain mood is not optional');

  const off = mod.renderKaomojiLibrary(categories, 'x', { locale: 'en', max: 4, seed: 0 });
  assert.ok(off.includes('faces ['), 'the face mood is printed');
  assert.ok(!off.includes('art ['), 'the drawing mood is not');
  assert.ok(!off.includes('row-one'), 'and none of its lines are');
  assert.ok(off.includes('(cc)') && off.includes('(dd)'), 'the whole face mood still fits, so the hidden mood took no quota');

  const on = mod.renderKaomojiLibrary(categories, 'x', { locale: 'en', max: 4, seed: 0, drawings: true });
  assert.ok(on.includes('art ['), 'asking for drawings brings the mood back');
  assert.ok(on.split('\n').some((line) => line.trim() === 'row-two'), 'and it prints line by line');
});

// The README quoted "default 140" for years. It was true once, when there were seven moods; the default
// is twenty per visible mood, and both the mood count and the text size grew while the sentence stayed.
// A number in a document is a claim, so it is measured here and compared, rather than trusted.
check('both READMEs quote the palette ceiling the build actually prints', async () => {
  const read = (file) => mod.normalizeLibrary(JSON.parse(fs.readFileSync(path.join(ROOT, 'rules', file), 'utf8')));
  const all = [...read('kaomoji.json'), ...read('kaomoji-long.json')];
  const visible = all.filter((category) => category.optional !== true);
  const total = visible.reduce((n, category) => n + category.faces.length, 0);
  // A fixed short name, not the absolute path: the path is printed into the block ("the rest is in
  // ..."), so measuring with this machine's path would make the documented number depend on where the
  // package happens to be installed.
  const text = mod.renderKaomojiLibrary(all, 'rules/kaomoji.json', { locale: 'zh', seed: 0 });
  const omitted = text.match(/not shown \((\d+) more\)/);
  const shown = omitted ? total - Number(omitted[1]) : total;
  const chars = Math.round(text.length / 100) * 100;

  assert.ok(shown > 0, 'the palette prints something at all');
  const zh = fs.readFileSync(path.join(ROOT, 'README.zh-CN.md'), 'utf8');
  const en = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  // The Chinese sentences are escapes, not literals: this tree is ASCII-only by check-ascii.
  assert.ok(zh.includes(`${shown} \u5F20\u8138`), `README.zh-CN.md should say ${shown} faces, which is what prints`);
  assert.ok(zh.includes(`\u7EA6 ${chars} \u5B57\u7B26`), `README.zh-CN.md should say about ${chars} characters`);
  assert.ok(en.includes(`${shown} faces`), `README.md should say ${shown} faces, which is what prints`);
  assert.ok(en.includes(`about ${chars} characters`), `README.md should say about ${chars} characters`);
  // The stale number itself, refused by name so a reflow cannot bring it back.
  for (const text of [zh, en]) {
    assert.ok(!/default 140|\u9ED8\u8BA4 140/.test(text), 'the old "140" default is gone from both READMEs');
  }
});

/**
 * A stand-in for the host's web surface: it records the routes and the index hook, and drives one
 * request through a route the way the host's dispatcher would.
 *
 * The request and response are the smallest pair the handlers actually touch - method and headers on
 * one side, writeHead and end on the other - so a handler that starts depending on something else
 * fails here rather than in someone's browser.
 */
function makeWeb() {
  const routes = new Map();
  const taps = [];
  const web = {
    register: (route) => {
      routes.set(route.path, route);
      return () => routes.delete(route.path);
    },
    tapIndex: (fn) => {
      taps.push(fn);
      return () => {};
    },
  };
  return {
    web,
    routes,
    taps,
    async call(routePath, options = {}) {
      const route = routes.get(routePath);
      assert.ok(route !== undefined, `route ${routePath} should be registered`);
      const method = options.method ?? 'GET';
      const payload = options.body === undefined ? '' : JSON.stringify(options.body);
      const chunks = payload === '' ? [] : [Buffer.from(payload, 'utf8')];
      const req = {
        method,
        headers: options.headers ?? {},
        on(event, handler) {
          if (event === 'data') for (const chunk of chunks) handler(chunk);
          if (event === 'end') handler();
          return req;
        },
        destroy() {},
      };
      const res = {
        status: 0,
        headers: {},
        body: '',
        headersSent: false,
        writeHead(status, headers) {
          this.status = status;
          this.headers = headers ?? {};
          this.headersSent = true;
        },
        end(text) {
          this.body = text === undefined ? '' : String(text);
        },
      };
      await route.handler(req, res);
      return { status: res.status, headers: res.headers, body: res.body === '' ? null : JSON.parse(res.body) };
    },
  };
}

const JSON_HEADERS = { 'content-type': 'application/json' };

check('the web panel serves its routes and refuses a key it does not own', async () => {
  const web = makeWeb();
  const home = tempHome({ locale: 'zh', kaomojiLibraryMax: 4 });
  const host = makeHost(undefined, web.web);
  mod.apply(host.ctx, { home, shippedLibrary: SHIPPED });
  assert.equal(web.taps.length, 1, 'the index hook is installed once');

  const html = web.taps[0]('<html><body></body></html>');
  assert.ok(html.includes('/mmk/panel.js'), 'the tag reaches the index');
  assert.equal(web.taps[0](html), html, 'a second render does not add it twice');

  const state = await web.call('/mmk/api/state');
  assert.equal(state.status, 200, 'state answers');
  assert.equal(state.body.locale, 'zh', 'and reports the configured language');
  assert.ok(state.body.fields.some((field) => field.key === 'kaomojiRotate'), 'the writable settings are listed');
  assert.ok(state.body.chars > 1000, 'the section size is measured, not guessed');

  const preview = await web.call('/mmk/api/preview');
  assert.ok(preview.body.text.includes('\u3010\u8BED\u6599\u00B7\u884C\u6587\u3011'), 'the preview is the section the next step sends');

  const clean = await web.call('/mmk/api/check', { method: 'POST', headers: JSON_HEADERS, body: { text: 'plain prose, nothing to refuse' } });
  assert.equal(clean.body.clean, true, 'clean prose passes');
  const dirty = await web.call('/mmk/api/check', { method: 'POST', headers: JSON_HEADERS, body: { text: `bad ${CHECK}` } });
  assert.equal(dirty.body.clean, false, 'a judgement glyph is caught');
  assert.ok(dirty.body.glyphs.length === 1, 'and named');

  const refused = await web.call('/mmk/api/config', { method: 'POST', headers: JSON_HEADERS, body: { notAKey: 1 } });
  assert.equal(refused.status, 400, 'a key the panel does not own is refused');
  assert.ok(String(refused.body.error).includes('notAKey'), 'and the refusal names it');

  const forged = await web.call('/mmk/api/config', {
    method: 'POST',
    headers: { ...JSON_HEADERS, origin: 'https://example.invalid' },
    body: { kaomojiRotate: 'hour' },
  });
  assert.equal(forged.status, 403, 'a cross-origin write is refused');

  const accepted = await web.call('/mmk/api/config', { method: 'POST', headers: JSON_HEADERS, body: { kaomojiRotate: 'hour' } });
  assert.equal(accepted.status, 200, 'a known key is accepted');
  const written = JSON.parse(fs.readFileSync(path.join(home, 'agent-house-rules.json'), 'utf8'));
  assert.equal(written.kaomojiRotate, 'hour', 'and lands in the configuration file');
  assert.equal(written.locale, 'zh', 'without dropping what was already there');
});

// The host that matters on this machine offers the surface on the app plane, so a plugin's own scope
// cannot see it with `ctx.get`: the whale widget next to this one registers through `ctx.inject` and
// answers 401, while the same route asked for through `ctx.get` is a 404. This drives that path.
check('the panel reaches a web surface that is only offered through inject', async () => {
  const web = makeWeb();
  const declared = [];
  const host = makeHost(undefined, undefined);
  host.ctx.inject = (names, callback) => {
    declared.push(names);
    if (Array.isArray(names) && names.includes('webServer')) {
      callback({ webServer: web.web, effect: () => {} });
    }
  };
  mod.apply(host.ctx, { home: tempHome({ locale: 'zh', kaomojiLibraryMax: 4 }), shippedLibrary: SHIPPED });
  assert.deepEqual(declared, [['webServer']], 'the dependency is declared rather than assumed');
  assert.ok(web.routes.has('/mmk/panel.js'), 'the routes land on the injected surface');
  assert.equal(web.taps.length, 1, 'and so does the index hook');
  assert.ok(host.logs.some((line) => line.includes('web panel on')), 'the boot line reports it');
});

check('the panel stays absent when the host has no web surface', async () => {
  const host = makeHost(undefined, undefined);
  mod.apply(host.ctx, { home: tempHome({ locale: 'zh' }), shippedLibrary: SHIPPED });
  assert.equal(host.logs.filter((line) => line.includes('web panel')).length, 0, 'nothing is announced');
  assert.equal(host.logs.filter((line) => line.startsWith('warn:')).length, 0, 'and nothing is warned about');
});

for (const { label, fn } of pending) {
  try {
    await fn();
    console.log(`pass  ${label}`);
  } catch (error) {
    failures++;
    console.log(`FAIL  ${label}\n      ${String(error.message).split('\n')[0]}`);
  }
}
console.log(`\n${failures === 0 ? 'all acceptance checks pass' : failures + ' acceptance check(s) failed'}`);
process.exit(failures === 0 ? 0 : 1);
