const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {buildEdition,buildAll,editions}=require('../tools/build.cjs');
test('both standalone editions are deterministic and checked artifacts are fresh',()=>{
 const first=buildAll();assert.deepEqual(buildAll(),first);
 for(const name of ['development','library']){
  assert.equal(first[name],buildEdition(name));
  assert.equal(first[name],fs.readFileSync(editions[name].output,'utf8'));
  assert.match(first[name],/Edit src\/.*npm run build/);
 }
 assert.throws(()=>buildEdition('unknown'),/Unknown edition/);
});
test('explicit manifests share algorithms and isolate development modules',()=>{
 for(const name of ['core','parser','requests','ranking','cache','today','continents','points','defeated','details','layout','sort','columns','panel']){
  const file=`src/shared/${name}.js`;
  assert.ok(editions.development.modules.includes(file));assert.ok(editions.library.modules.includes(file));
 }
 assert.ok(editions.development.modules.includes('src/development/bootstrap.js'));
 assert.ok(editions.development.modules.includes('src/development/panel-update.js'));
 assert.ok(editions.library.modules.every(file=>!file.startsWith('src/development/')));
 assert.doesNotMatch(buildEdition('library'),/api\.github|cdn\.jsdelivr|UPDATE_LAUNCH|LATEST_LAUNCH|updateLaunch|createElement\(['"]script/);
});
