const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..'),target=path.join(root,'scripts/library/combined-records.js');
function buildLibrary(source){
 const version=/const VERSION='(\d+\.\d+\.\d+)'/.exec(source)?.[1];
 if(!version)throw Error('Missing source version.');
 let result=source;
 function exact(before,after){if(result.split(before).length!==2)throw Error('Library transform no longer matches: '+before.slice(0,80));result=result.replace(before,after);}
 function section(start,end,replacement){const a=result.indexOf(start),b=result.indexOf(end,a+start.length);if(a<0||b<0||result.indexOf(start,a+1)>=0)throw Error('Library section no longer matches: '+start);result=result.slice(0,a)+replacement+result.slice(b);}
 result=result.replace(/^\/\*[\s\S]*?\*\//,`/* Simple Geb — Combined daily records v${version}\n * UNAPPROVED Script Library acceptance candidate.\n * Proposed review bounds: 300 ms minimum, three requests maximum; not approved limits.\n * Same-origin ranking reads only. Today reads require an explicit button press.\n */`);
 section("    const VERSION=","    const TYPES =",`    const VERSION='${version}';\n`);
 exact('concurrency = 3, delay = 300,','concurrency = 3, delay: requestedDelay = 300,');
 exact("        if(!Number.isInteger(concurrency)","        if(!Number.isFinite(requestedDelay)||requestedDelay<0)throw new Error('Invalid request interval.');\n        const delay=Math.max(300,requestedDelay);\n        if(!Number.isInteger(concurrency)");
 exact('const limit=Math.min(concurrency,64),','const limit=Math.min(concurrency,3),');
 exact('wait=pause,delay=300}=options;','wait=pause,delay:requestedDelay=300}=options;\n        if(!Number.isFinite(requestedDelay)||requestedDelay<0)throw new Error(\'Invalid request interval.\');\n        const delay=Math.max(300,requestedDelay);');
 exact('todayLoader = loadPersonalToday, updateLaunch=null','todayLoader = loadPersonalToday');
 exact("        if (existing) {if(updateLaunch&&window[UPDATE_LAUNCH_KEY]===updateLaunch&&!updateLaunch.cancelled&&updateLaunch.panel===existing)existing.remove();else{existing.scrollIntoView?.();return;}}","        if (existing) {existing.scrollIntoView?.();return;}");
 exact('        let panelClosed=false;\n','');
 section("        const update=add('button','Update'",'        const description=', '');
 exact('for(const value of [300,100,50,25])','for(const value of [1000,500,300])');
 exact('for(const value of [64,32,18,6,3])','for(const value of [3,2,1])');
 result=result.replaceAll('[25,50,100,300]','[300,500,1000]').replaceAll('[3,6,18,32,64]','[1,2,3]');
 exact('requestDelay=50,requestMaximum=32','requestDelay=300,requestMaximum=3');
 exact('sg-combined-records:settings:v1:','sg-combined-records:library-settings:v1:');
 section('        let updateController=null;','        const updateSnapshotInfo=',"        const updateActions=()=>{const busy=controller!==null||todayController!==null;load.hidden=Boolean(lastComplete);refresh.hidden=!lastComplete;load.style.display=load.hidden?'none':'';refresh.style.display=refresh.hidden?'none':'';load.disabled=refresh.disabled=todayRefresh.disabled=busy;cancel.disabled=!busy;includeVillages.disabled=requestInterval.disabled=maximumRequests.disabled=busy;};\n");
 result=result.replaceAll('&&!updateController','').replaceAll('||updateController','').replaceAll('updateController?.abort();','');
 exact("close.onclick=()=>{panelClosed=true;if(updateLaunch){updateLaunch.closedByUser=true;updateLaunch.cancelled=true;}epoch++;todayEpoch++;stop();panel.remove();};","close.onclick=()=>{epoch++;todayEpoch++;stop();panel.remove();};");
 section('        const initialEpoch=epoch,initialTodayEpoch=todayEpoch;','    }\n    if (typeof module', '        updateTribeFilter();updateToday();render();restoreCached(true);\n');
 exact('else mount(window,undefined,undefined,undefined,entryUpdate);','else mount(window);');
 if(/api\.github|cdn\.jsdelivr|UPDATE_LAUNCH|LATEST_LAUNCH|updateLaunch|updateController|entryUpdate|createElement\(['"]script/.test(result))throw Error('External/update path remained in Library artifact.');
 return result;
}
module.exports={buildLibrary};
if(require.main===module){const output=buildLibrary(fs.readFileSync(path.join(root,'scripts/combined-records.js'),'utf8'));if(process.argv.includes('--check')){if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output)throw Error('Library artifact is stale. Run npm run build:library.');console.log('Library artifact matches source.');}else{fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,output);console.log('Built unapproved Library acceptance candidate.');}}
