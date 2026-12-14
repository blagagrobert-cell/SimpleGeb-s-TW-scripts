const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const editions=Object.freeze({development:require('../src/editions/development.cjs'),library:require('../src/editions/library.cjs')});
function buildEdition(name){
 if(!Object.hasOwn(editions,name))throw Error('Unknown edition: '+name);
 return assembleEdition(editions[name]);
}
function assembleEdition(edition){
 const {version}=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
 if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Invalid package version.');
 if(new Set(edition.modules).size!==edition.modules.length)throw Error('Duplicate source module.');
 const modules=edition.modules.map(file=>{
  if(!/^src\/[a-z/-]+\.js$/.test(file))throw Error('Invalid source module path: '+file);
  return `    // Source: ${file}\n`+fs.readFileSync(path.join(root,file),'utf8').trimEnd()+'\n';
 });
 return `/* Simple Geb — Combined daily records v${version}\n * ${edition.header}\n * Generated file. Edit src/ modules and run npm run build.\n */\n(function () {\n    'use strict';\n    const VERSION='${version}';\n    const EDITION=Object.freeze(${JSON.stringify(edition.profile)});\n`+modules.join('')+'}());\n';
}
function buildAll(){return Object.fromEntries(Object.keys(editions).map(name=>[name,buildEdition(name)]));}
function run(names=Object.keys(editions),check=false){
 for(const name of names){
  const output=buildEdition(name),target=path.join(root,editions[name].output);
  if(check){
   if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output)throw Error(`${name} artifact is stale. Run npm run build.`);
   console.log(`${name} artifact matches source.`);
  }else{
   fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,output);
   console.log(`Built ${name} standalone artifact.`);
  }
 }
}
module.exports={assembleEdition,buildEdition,buildAll,editions,run};
if(require.main===module)run(undefined,process.argv.includes('--check'));
