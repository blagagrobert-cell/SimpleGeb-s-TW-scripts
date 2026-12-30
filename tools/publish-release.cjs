// Publish only an already-validated commit whose immutable CDN bytes match checkout.
// Branch CDN cache purges are deliberately not part of this release gate.
const {readFile}=require('node:fs/promises');
const {setTimeout:pause}=require('node:timers/promises');

const REPOSITORY='blagagrobert-cell/SimpleGeb-s-TW-scripts';
const SOURCE_REF='heads/codex/combined-records',RELEASE_REF='heads/release/combined-records';
const isSHA=value=>typeof value==='string'&&value.length===40&&/^[0-9a-f]+$/.test(value);

async function publishRelease({repository,sha,token,expectedBytes,fetch=globalThis.fetch,wait=pause,timeoutMs=20000,retryDelayMs=2000,maxAttempts=5}){
 if(repository!==REPOSITORY||!isSHA(sha))throw Error('Invalid publication repository or commit SHA.');
 if(typeof token!=='string'||!token.trim())throw Error('Missing publication token.');
 if(!Buffer.isBuffer(expectedBytes)||!expectedBytes.length)throw Error('Missing expected script bytes.');
 if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>5||!Number.isFinite(timeoutMs)||timeoutMs<=0||!Number.isFinite(retryDelayMs)||retryDelayMs<0)throw Error('Invalid publication bounds.');

 const api=`https://api.github.com/repos/${REPOSITORY}`;
 const headers={Accept:'application/vnd.github+json',Authorization:`Bearer ${token}`,'X-GitHub-Api-Version':'2022-11-28'};
 let readSequence=0;const nonce=()=>`${sha}-${Date.now()}-${readSequence++}`;
 async function discard(response){try{await response.body?.cancel();}catch{}}
 async function request(url,options,consume,label){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{return await consume(await fetch(url,{cache:'no-store',redirect:'error',...options,signal:controller.signal}));}
  catch(error){if(controller.signal.aborted)throw Error(`${label} timed out.`);throw error;}
  finally{clearTimeout(timer);}
 }
 function checkedRef(value,ref){
  if(value?.ref!==`refs/${ref}`||value?.object?.type!=='commit'||!isSHA(value?.object?.sha))throw Error(`Invalid ${ref===RELEASE_REF?'release':'source'} reference response.`);
  return value.object.sha;
 }
 async function readRef(ref,{missing=false}={}){
  return request(`${api}/git/ref/${ref}?release_check=${nonce()}`,{headers},async response=>{
   if(missing&&response.status===404){await discard(response);return null;}
   if(!response.ok){await discard(response);throw Error(`Reading ${ref===RELEASE_REF?'release':'source'} reference failed (HTTP ${response.status}).`);}
   return checkedRef(await response.json(),ref);
  },'GitHub reference read');
 }
 const superseded=async()=>await readRef(SOURCE_REF)!==sha;
 if(await superseded())return {published:false,reason:'superseded'};

 const immutable=`https://cdn.jsdelivr.net/gh/${REPOSITORY}@${sha}/scripts/combined-records.js`;
 let matched=false;
 for(let attempt=0;attempt<maxAttempts;attempt++){
  try{
   matched=await request(immutable,{credentials:'omit',referrerPolicy:'no-referrer'},async response=>{
    if(!response.ok){await discard(response);return false;}
    return Buffer.from(await response.arrayBuffer()).equals(expectedBytes);
   },'Immutable CDN request');
  }catch{matched=false;}
  if(matched)break;
  if(attempt+1<maxAttempts)await wait(retryDelayMs);
 }
 if(!matched)throw Error('The immutable CDN source did not match the validated script within the publication bounds.');
 // A newer push while CDN propagation was pending must not publish the old run.
 if(await superseded())return {published:false,reason:'superseded'};

 const previous=await readRef(RELEASE_REF,{missing:true});
 if(previous!==sha){
  const create=previous===null,url=create?`${api}/git/refs`:`${api}/git/refs/${RELEASE_REF}`;
  const body=create?{ref:`refs/${RELEASE_REF}`,sha}:{sha,force:false};
  await request(url,{method:create?'POST':'PATCH',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)},async response=>{
   if(!response.ok){await discard(response);throw Error(`Updating release reference failed (HTTP ${response.status}); no forced update was attempted.`);}
   checkedRef(await response.json(),RELEASE_REF);
  },'GitHub reference update');
 }
 if(await readRef(RELEASE_REF)!==sha)throw Error('The release pointer did not match the verified immutable commit after publication.');
 return {published:true,sha,unchanged:previous===sha};
}

module.exports={publishRelease};
if(require.main===module){
 (async()=>{
  const result=await publishRelease({repository:process.env.GITHUB_REPOSITORY,sha:process.env.GITHUB_SHA,token:process.env.GH_TOKEN,expectedBytes:await readFile('scripts/combined-records.js')});
  console.log(result.published?`Verified immutable source and published release pointer: ${result.sha}${result.unchanged?' (unchanged)':''}.`:'Skipped obsolete publication: a newer source commit is available.');
 })().catch(error=>{console.error(error.message);process.exitCode=1;});
}
