const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const readme = fs.readFileSync('README.md', 'utf8');
const developmentSection = readme.match(/^### Quickbar installation and use\r?\n([\s\S]*?)(?=^### Saved world rankings and Refresh\r?$)/m)?.[1];
assert.ok(developmentSection, 'README must identify the development quickbar section');
const launchers = developmentSection.split(/\r?\n/).filter(line => line.startsWith('javascript:'));
const latestSource = 'https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@codex%2Fcombined-records/scripts/combined-records.js';
const pinnedSource = 'https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@ff342bffdeadfd80cdc9e9c68d77b7da5ae69382/scripts/combined-records.js';
const stableSource = pinnedSource + '?sg_latest=1';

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
 assert.equal(script.src, index === 0 ? stableSource : index === 1 ? latestSource + '?v=' + stamp : pinnedSource);
 assert.equal(clockReads, index === 1 ? 1 : 0);
 return {script, alerts, removals: () => removals};
}

test('README provides the stable latest loader, legacy branch entry and fixed runtime separately', () => {
 assert.equal(launchers.length, 3);
 const first=runLauncher(0);assert.equal(new URL(first.script.src).searchParams.get('sg_latest'),'1');
 assert.equal(runLauncher(0,1700000000123,true).script.src,first.script.src);
});

test('latest launcher follows the fixed publishing branch with a fresh browser-cache query on each invocation', () => {
 const first = runLauncher(1, 1700000000000), second = runLauncher(1, 1700000000123);
 assert.notEqual(first.script.src, second.script.src);
 for(const {script} of [first, second]) {
  const url = new URL(script.src);
  assert.equal(url.origin, 'https://cdn.jsdelivr.net');
  assert.equal(url.pathname, new URL(latestSource).pathname);
  assert.deepEqual([...url.searchParams.keys()], ['v']);
 }
});

test('latest bookmark survives percent-decoding before JavaScript evaluation', () => {
 const {script} = runLauncher(1, 1700000000000, true);
 assert.equal(script.src, latestSource + '?v=1700000000000');
 assert.doesNotMatch(launchers[1], /%/);
});

for(const [index, name] of [[0, 'stable latest'], [1, 'legacy branch'], [2, 'pinned']]) {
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
