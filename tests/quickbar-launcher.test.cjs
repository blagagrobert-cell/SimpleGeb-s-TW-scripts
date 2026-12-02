const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const launcher = fs.readFileSync('README.md', 'utf8').split(/\r?\n/).find(line => line.startsWith('javascript:'));
const pinnedSource = 'https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@013533f01779d33b8972c1ee51fbb795b0193941/scripts/combined-records.js';

function runLauncher() {
 const appended = [], alerts = [];
 let removals = 0;
 const script = {remove() {removals++;}};
 const document = {
  createElement(tag) {assert.equal(tag, 'script');return script;},
  head: {appendChild(element) {appended.push(element);}}
 };
 assert.ok(launcher, 'README must contain a quickbar launcher');
 assert.doesNotMatch(launcher, /\beval\s*\(|\bfetch\s*\(|\bFunction\s*\(|blob:|data:/);
 vm.runInNewContext(launcher.slice('javascript:'.length), {document, alert(message) {alerts.push(message);}}, {timeout: 1000, codeGeneration: {strings: false, wasm: false}});
 assert.deepEqual(appended, [script]);
 assert.equal(script.src, pinnedSource);
 return {script, alerts, removals: () => removals};
}

test('quickbar launcher appends the pinned external script and removes it after load', () => {
 const {script, alerts, removals} = runLauncher();
 assert.equal(removals(), 0);
 script.onload();
 assert.equal(removals(), 1);
 assert.deepEqual(alerts, []);
});

test('quickbar launcher removes a failed script and explains possible host restrictions', () => {
 const {script, alerts, removals} = runLauncher();
 script.onerror();
 assert.equal(removals(), 1);
 assert.equal(alerts.length, 1);
 assert.match(alerts[0], /could not load/i);
 assert.match(alerts[0], /external host/i);
 assert.match(alerts[0], /do not disable browser security controls/i);
});
