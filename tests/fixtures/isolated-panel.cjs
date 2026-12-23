'use strict';
const {compileFunction}=require('node:vm');
const {assembleEdition,editions}=require('../../tools/build.cjs');

// UI units simulate several jobs in a single turn or supply only a stub ranking
// cache. Keep this fixture in memory. Integration tests exercise the hourly gate
// and real IndexedDB transactions on both generated artifacts.
const development=editions.development;
const script=assembleEdition({
    ...development,
    profile:{...development.profile,worldRefreshInterval:0}
});
const instance={exports:{}};
compileFunction(script,['module'])(instance);
module.exports={mount:instance.exports.mount,script};
