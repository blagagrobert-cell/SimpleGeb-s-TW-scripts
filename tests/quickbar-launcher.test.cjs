const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const launchers = fs.readFileSync('README.md', 'utf8').split(/\r?\n/).filter(line => line.startsWith('javascript:'));
const latestSource = 'https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@codex%2Fcombined-records/scripts/combined-records.js';
const pinnedSource = 'https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@75d1fc63800a5ce43864d372be9621778771ebe3/scripts/combined-records.js';

function runLauncher(index, stamp = 1700000000000, percentDecoded = false) {
 const launcher = launchers[index];
 const appended = [], alerts = [];
 let removals = 0, clockReads = 0;
 const script = {remove() {removals++;}};
 const document = {
  createElement(tag) {assert.equal(tag, 'script');return script;},
  head: {appendChild(element) {appended.push(element);}}
 };
 assert.ok(launcher, 'README must contain this quickbar launcher');
 assert.doesNotMatch(launcher, /\beval\s*\(|\bfetch\s*\(|\bFunction\s*\(|blob:|data:/);
 const source = percentDecoded ? decodeURIComponent(launcher) : launcher;
 vm.runInNewContext(source.slice('javascript:'.length), {document, Date: {now() {clockReads++;return stamp;}}, alert(message) {alerts.push(message);}}, {timeout: 1000, codeGeneration: {strings: false, wasm: false}});
 assert.deepEqual(appended, [script]);
 assert.equal(script.src, index === 0 ? latestSource + '?v=' + stamp : pinnedSource);
 assert.equal(clockReads, index === 0 ? 1 : 0);
 return {script, alerts, removals: () => removals};
}

test('README provides the latest launcher first and an optional pinned launcher second', () => {
 assert.equal(launchers.length, 2);
});

test('latest launcher follows the fixed publishing branch with a fresh browser-cache query on each invocation', () => {
 const first = runLauncher(0, 1700000000000), second = runLauncher(0, 1700000000123);
 assert.notEqual(first.script.src, second.script.src);
 for(const {script} of [first, second]) {
  const url = new URL(script.src);
  assert.equal(url.origin, 'https://cdn.jsdelivr.net');
  assert.equal(url.pathname, new URL(latestSource).pathname);
  assert.deepEqual([...url.searchParams.keys()], ['v']);
 }
});

test('latest bookmark survives percent-decoding before JavaScript evaluation', () => {
 const {script} = runLauncher(0, 1700000000000, true);
 assert.equal(script.src, latestSource + '?v=1700000000000');
 assert.doesNotMatch(launchers[0], /%/);
});

for(const [index, name] of [[0, 'latest'], [1, 'pinned']]) {
 test(`${name} launcher appends only its external script and removes it after load`, () => {
  const {script, alerts, removals} = runLauncher(index);
  assert.equal(removals(), 0);
  script.onload();
  assert.equal(removals(), 1);
  assert.deepEqual(alerts, []);
 });

 test(`${name} launcher removes a failed script and explains possible host restrictions`, () => {
  const {script, alerts, removals} = runLauncher(index);
  script.onerror();
  assert.equal(removals(), 1);
  assert.equal(alerts.length, 1);
  assert.match(alerts[0], /could not load/i);
  assert.match(alerts[0], /external host/i);
  assert.match(alerts[0], /do not disable browser security controls/i);
 });
}
