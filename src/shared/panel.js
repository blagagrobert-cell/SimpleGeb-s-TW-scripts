    function mount(window, cache, loader = loadRankings, todayLoader = loadPersonalToday, launchContext=null, continentServices={}) {
        const launchURL=new URL(window.location.href);
        if(launchURL.pathname.endsWith('/game.php') && (launchURL.searchParams.get('screen')!=='ranking' || launchURL.searchParams.get('mode')!=='in_a_day')) {
            // Full game navigation ends this execution; click the quickbar again after arrival.
            window.location.assign(gameURL(launchURL.href,{screen:'ranking',mode:'in_a_day',type:'scavenge'}));
            return;
        }
        const document = window.document;
        const tooltipValues=new WeakMap();
        const refreshPanelTooltips=()=>{if(typeof window.UI?.updateToolTip!=='function')return;for(const element of panel.querySelectorAll('[title]')){const text=element.title;if(tooltipValues.get(element)===text)continue;const escaped=text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));try{window.UI.updateToolTip(element,escaped);tooltipValues.set(element,element.title);}catch{/* Native tooltip support must never prevent access to record details. */}}};
        const clearPanelTooltip=element=>{if(tooltipValues.has(element)&&typeof window.UI?.updateToolTip==='function'){try{window.UI.updateToolTip(element,'');}catch{/* Removing native help must not prevent rendering. */}tooltipValues.delete(element);}element.removeAttribute('title');};
        const existing = document.getElementById('sg-combined-records');
        if(existing&&!prepareExistingPanel(window,existing,launchContext))return;
        const panel=document.createElement('section');panel.id='sg-combined-records';panel.className='vis';
        panel.style.cssText='padding:8px 10px;margin:5px 0;min-width:0;width:100%;box-sizing:border-box;';
        styleRecordsPanel(document,panel);
        const add=(tag,text,parent=panel)=>{const el=document.createElement(tag);if(text !== undefined)el.textContent=text;if(tag==='p')el.style.margin='6px 0';if(tag==='td')el.className='lit-item';if(tag==='button')el.className='btn';parent.append(el);return el;};
        const mast=add('div');mast.dataset.role='mast';
        const header=add('div',undefined,mast);header.dataset.role='header';
        const heading=add('h2','Combined daily records',header);heading.style.cssText='display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0;';heading.append(document.createTextNode(' '));
        const version=add('small',`v${VERSION}`,heading);version.dataset.role='version';version.setAttribute('aria-label',`Script version ${VERSION}`);version.style.cssText='font-size:60%;font-weight:normal;white-space:nowrap;';
        const pagePoints=add('span',undefined,header);pagePoints.dataset.role='page-points';pagePoints.hidden=true;
        const buttons=add('div',undefined,header);buttons.dataset.role='header-actions';
        buttons.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-left:auto;';
        const headingControls=addEditionHeading(add,buttons,launchContext);
        if(headingControls?.updateStatus){
            headingControls.updateStatus.style.fontSize='90%';
            header.insertBefore(headingControls.updateStatus,buttons);
        }
        const summary=add('div',undefined,mast);summary.dataset.role='status-line';
        const statusCopy=add('div',undefined,summary);statusCopy.dataset.role='status-copy';
        const status=add('span','Ready. Load rankings to calculate totals.',statusCopy);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
        const worldStatus=add('span',undefined,statusCopy);worldStatus.dataset.role='world-refresh';worldStatus.style.cssText=`display:${EDITION.worldRefreshInterval?'block':'none'};font-size:90%;`;worldStatus.hidden=!EDITION.worldRefreshInterval;
        const snapshotInfo=add('span',undefined,statusCopy);snapshotInfo.dataset.role='snapshot';snapshotInfo.hidden=true;snapshotInfo.style.display='none';
        const comparison=add('span',undefined,statusCopy);comparison.dataset.role='snapshot-comparison';
        const recordInfo=add('details',undefined,summary);recordInfo.dataset.role='record-info';recordInfo.hidden=true;recordInfo.style.cssText='display:none;max-width:100%;';add('summary','Record information',recordInfo).style.cursor='pointer';const recordInfoText=add('p',undefined,recordInfo);recordInfoText.style.margin='4px 0';

        const dates=createRecordDates(window,panel);
        const cacheNotice=add('p');cacheNotice.dataset.role='cache-notice';cacheNotice.hidden=true;cacheNotice.style.display='none';
        const settings=add('details',undefined,summary);settings.dataset.role='settings';add('summary','Settings',settings).style.cursor='pointer';
        const settingsFields=add('div',undefined,settings);settingsFields.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;';
        const todaySection=add('div');todaySection.dataset.role='personal-today';
        const actions=add('div');actions.dataset.role='actions';
        const filters=add('div',undefined,actions);filters.dataset.role='filters';
        const filterRow=add('div',undefined,filters);filterRow.dataset.role='filter-row';filterRow.style.cssText='display:grid;align-items:center;gap:8px;min-width:0;';
        const tools=add('div',undefined,filters);tools.dataset.role='tools';
        const searchRow=add('div',undefined,tools);searchRow.dataset.role='search-row';searchRow.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;';
        const load=add('button','Load rankings',buttons);load.dataset.action='load';load.type='button';
        const refresh=add('button','Refresh',buttons);refresh.dataset.action='refresh';refresh.type='button';refresh.hidden=true;refresh.style.display='none';
        const cancel=add('button','Cancel',buttons);cancel.dataset.action='cancel';cancel.type='button';cancel.disabled=true;cancel.hidden=true;cancel.style.display='none';
        const close=add('button','Close',buttons);close.dataset.action='close';close.type='button';
        const viewLabel=add('label',undefined,filterRow);
        add('span','View',viewLabel);
        const view=add('select',undefined,viewLabel);view.dataset.field='view';view.name='sg-record-view';view.disabled=true;
        for(const [value,title] of [['players','Players'],['tribes','Tribes']]){const option=add('option',title,view);option.value=value;}
        const tribeStats=add('div',undefined,filterRow);tribeStats.dataset.role='tribe-stats';tribeStats.hidden=true;
        const tribeCounts=['Tribes','Players listed','Unaffiliated'].map(label=>{
            const item=add('span',undefined,tribeStats);
            add('span',label,item);return add('strong',undefined,item);
        });
        const tribeNote=add('p',undefined,recordInfo);tribeNote.dataset.role='tribe-note';
        const odNote=add('p',undefined,recordInfo);odNote.dataset.role='od-note';
        const tribeFilter=add('div',undefined,filterRow);tribeFilter.dataset.role='tribe-filter';tribeFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;min-width:0;';
        const tribeLabel=add('label',undefined,tribeFilter),only=add('input',undefined,tribeLabel);only.type='checkbox';only.name='sg-tribe-members';only.dataset.field='tribe-only';tribeLabel.append(document.createTextNode('Members only'));
        const tribeSelect=add('select',undefined,tribeFilter);tribeSelect.dataset.field='tribe';tribeSelect.name='sg-filter-tribe';tribeSelect.setAttribute('aria-label','Filter tribe');tribeSelect.style.cssText='max-width:100%;min-width:0;';
        const continentFilter=add('div',undefined,filterRow);continentFilter.dataset.role='continent-filter';continentFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;min-width:0;';
        const continentLabel=add('label','Continent ',continentFilter),continentSelect=add('select',undefined,continentLabel);continentSelect.dataset.field='continent';continentSelect.name='sg-filter-continent';continentSelect.setAttribute('aria-label','Continent');
        const distanceFilter=add('div',undefined,filterRow);
        distanceFilter.dataset.role='distance-filter';distanceFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;';
        const distanceLabel=add('label',undefined,distanceFilter),distanceEnabled=add('input',undefined,distanceLabel);
        distanceEnabled.type='checkbox';distanceEnabled.name='sg-distance-enabled';distanceEnabled.dataset.field='distance-enabled';
        distanceLabel.append(document.createTextNode('Within distance'));
        const radiusLabel=add('label',undefined,distanceFilter),radius=add('input',undefined,radiusLabel);
        radius.type='number';radius.name='sg-distance';radius.dataset.field='distance';radius.min='0';radius.max='1413';radius.step='any';radius.value='10';
        radius.setAttribute('aria-label','Maximum distance in fields');radius.style.width='5.5em';
        const originText=add('span',undefined,radiusLabel);
        const continentRefresh=add('button','Load continents',continentFilter);continentRefresh.type='button';continentRefresh.dataset.action='refresh-continents';
        const continentStatus=add('span','Not loaded.',continentFilter);continentStatus.dataset.role='continent-status';continentStatus.setAttribute('aria-live','polite');continentStatus.style.fontSize='90%';
        const continentInfo=add('details',undefined,summary);continentInfo.dataset.role='continent-info';continentInfo.style.cssText='max-width:100%;overflow-wrap:anywhere;';add('summary','Map data',continentInfo).style.cursor='pointer';add('p','Current public village export presence: a player matches when they own at least one village on the selected continent at download time. Records remain player-wide; this does not measure resources earned there or historical ownership.',continentInfo);
        const distanceHelp=add('p',undefined,continentInfo);distanceHelp.id='sg-distance-help';
        distanceEnabled.setAttribute('aria-describedby',distanceHelp.id);
        const distanceHint=add('span',undefined,distanceFilter);distanceHint.style.fontSize='90%';
        const continentTimestamp=add('span',undefined,continentInfo);continentTimestamp.dataset.role='continent-timestamp';continentTimestamp.style.cssText='display:block;font-size:90%;margin:4px 0;';
        const villageLabel=add('label',undefined,settingsFields),includeVillages=add('input',undefined,villageLabel);includeVillages.type='checkbox';includeVillages.name='sg-include-villages';includeVillages.dataset.field='include-villages';includeVillages.checked=true;villageLabel.append(document.createTextNode('Villages'));
        const intervalLabel=add('label','Interval ',settingsFields),requestInterval=add('select',undefined,intervalLabel);requestInterval.name='sg-request-interval';requestInterval.dataset.field='request-interval';
        for(const value of EDITION.delayOptions){const option=add('option',`${value} ms`,requestInterval);option.value=String(value);}
        const maximumLabel=add('label','Max requests ',settingsFields),maximumRequests=add('select',undefined,maximumLabel);maximumRequests.name='sg-maximum-requests';maximumRequests.dataset.field='maximum-requests';
        for(const value of EDITION.concurrencyOptions){const option=add('option',String(value),maximumRequests);option.value=String(value);}
        const output=add('div',undefined,tools);output.style.display='contents';
        view.setAttribute('aria-label','Ranking view');only.setAttribute('aria-label','Show only members of the selected tribe');includeVillages.setAttribute('aria-label','Load village counts');requestInterval.setAttribute('aria-label','Request interval in milliseconds');maximumRequests.setAttribute('aria-label','Maximum concurrent requests');
        requestInterval.style.width='6em';maximumRequests.style.width='5em';
        let controller=null,todayController=null,ticker=null,epoch=0,todayEpoch=0,model=null,lastComplete=null,refreshing=false,page=0,pageSize=25,viewName='players',tribeOnly=false,lastFetchStartedAt=null,requestDelay=EDITION.defaultDelay,requestMaximum=EDITION.defaultConcurrency;
        let continentController=null,continentIndex=null,continentVersion=0,continentPhase='idle',continentError='',selectedContinent='';
        const worldGate=createWorldRefreshGate(window);
        let worldNextAllowedAt=0,worldGatePending=Boolean(EDITION.worldRefreshInterval),worldGateError='',worldTimer=null;
        let continentCache=continentServices.cache;
        try{if(continentCache===undefined)continentCache=createContinentCache(window);}catch(error){continentCache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const continentLoader=continentServices.loader||loadContinents;
        let renderedContinentIndex,renderedOrigin,distances=null;
        const coordinate=value=>/^([0-9]{1,3})$/.test(String(value))?Number(value):NaN;
        const validRadius=()=>Number.isFinite(radius.valueAsNumber)&&radius.validity.valid;
        const updateContinents=()=>{
            const village=window.game_data?.village,x=coordinate(village?.x),y=coordinate(village?.y);
            const origin=Number.isInteger(x)&&Number.isInteger(y)?x+'|'+y:'';
            const distanceAvailable=Boolean(origin&&continentIndex?.positions);
            if(renderedContinentIndex!==continentIndex||origin!==renderedOrigin){
                renderedOrigin=origin;distances=null;
                continentSelect.replaceChildren();const all=add('option','All continents',continentSelect);all.value='';
                distanceEnabled.disabled=!distanceAvailable;
                if(!distanceAvailable)distanceEnabled.checked=false;
                distanceHint.hidden=distanceAvailable;
                distanceHint.textContent=distanceAvailable?'':!origin?'· No location':'· Refresh map';
                if(!distanceAvailable)distanceEnabled.title=!origin?'Distance needs active village coordinates.':'Refresh the map to enable distance.';
                else if(distanceEnabled.hasAttribute('title'))clearPanelTooltip(distanceEnabled);
                distanceHelp.textContent=!origin?'Distance needs active village coordinates.':!continentIndex?.positions?
                    'Distance needs a fresh village map. Load or refresh continents when available.':
                    'Distance is measured in fields from '+origin+' to each listed player’s nearest village. Equal distances share a rank. Resource percentages still use world leaders.';
                const ownContinents=new Set(viewer?.id!=null?continentIndex?.players?.[String(viewer.id)]||[]:[]);
                for(const value of continentIndex?.continents||[]){const own=ownContinents.has(value),option=add('option','K'+value+(own?' (you)':''),continentSelect);option.value=value;if(own)option.style.fontWeight='bold';}
                if(selectedContinent&&!continentIndex?.continents.includes(selectedContinent)){
                    selectedContinent='';continentError='Selected continent is no longer populated. Showing all continents.';
                }
                renderedContinentIndex=continentIndex;
            }
            distanceFilter.hidden=viewName==='tribes';
            distanceFilter.style.display=distanceFilter.hidden?'none':'inline-flex';
            const distanceActive=distanceEnabled.checked&&!distanceFilter.hidden;
            radius.disabled=!distanceActive;
            radius.setAttribute('aria-invalid',String(distanceActive&&!validRadius()));
            originText.textContent=distanceActive?' fields from '+origin:' fields';
            if(distanceActive&&!distances)distances=nearestVillageDistances(continentIndex,x,y);
            continentSelect.value=selectedContinent;continentSelect.disabled=!continentIndex;
            continentRefresh.textContent=continentIndex?'Refresh continents':'Load continents';
            if(continentRefresh.parentElement!==(continentIndex?continentInfo:continentFilter))(continentIndex?continentInfo:continentFilter).append(continentRefresh);
            continentTimestamp.textContent=continentIndex?`Loaded ${new Date(continentIndex.loadedAt).toLocaleString()}`:'';continentTimestamp.hidden=!continentTimestamp.textContent;continentTimestamp.style.display=continentTimestamp.hidden?'none':'block';
            continentStatus.textContent=continentPhase==='loading'?'Loading continents…':continentIndex?continentError:continentError||'Not loaded.';continentStatus.hidden=!continentStatus.textContent;continentStatus.style.display=continentStatus.hidden?'none':'';
            continentFilter.hidden=viewName==='tribes';continentFilter.style.display=continentFilter.hidden?'none':'inline-flex';
        };
        requestInterval.onchange=()=>{const value=Number(requestInterval.value);if(!controller&&!todayController&&!continentController&&!editionControls.busy&&EDITION.delayOptions.includes(value)){requestDelay=value;saveSettings();}requestInterval.value=String(requestDelay);};
        maximumRequests.onchange=()=>{const value=Number(maximumRequests.value);if(!controller&&!todayController&&!continentController&&!editionControls.busy&&EDITION.concurrencyOptions.includes(value)){requestMaximum=value;saveSettings();}maximumRequests.value=String(requestMaximum);};
        const queries={players:'',tribes:''},drafts={players:'',tribes:''};
        const viewer=window.game_data?.player,currentURL=window.location.href;
        const settingsURL=new URL(currentURL),settingsWorld=/^[a-z0-9_-]{1,40}$/i.test(window.game_data?.world||'')?window.game_data.world:settingsURL.hostname;
        const settingsKey=`${EDITION.settingsNamespace}:${settingsURL.origin}:${settingsWorld}`;
        let savedSettings=null;
        try{
            const value=JSON.parse(window.localStorage.getItem(settingsKey));
            if(value?.version===1&&[25,50,100,250].includes(value.pageSize)&&['players','tribes'].includes(value.view)&&typeof value.tribeOnly==='boolean'&&typeof value.selectedTribe==='string'&&/^(?:[1-9]\d{0,19})?$/.test(value.selectedTribe)&&typeof value.includeVillages==='boolean'&&EDITION.delayOptions.includes(value.requestDelay)&&EDITION.concurrencyOptions.includes(value.requestMaximum))savedSettings=value;
        }catch{/* Preferences must never prevent loading or restoring rankings. */}
        if(savedSettings){pageSize=savedSettings.pageSize;viewName=savedSettings.view;tribeOnly=savedSettings.tribeOnly;includeVillages.checked=savedSettings.includeVillages;requestDelay=savedSettings.requestDelay;requestMaximum=savedSettings.requestMaximum;}
        requestInterval.value=String(requestDelay);maximumRequests.value=String(requestMaximum);
        const nativeTodayContext=Boolean(document.querySelector('#in_a_day_ranking_table'));
        const todayHeading=add('div',undefined,todaySection);todayHeading.dataset.role='today-heading';
        add('strong','Your resources today',todayHeading);
        const todayRefresh=add('button','Refresh today',todayHeading);todayRefresh.type='button';todayRefresh.dataset.action='refresh-today';
        const todayStatus=add('span','Not loaded.',todayHeading);todayStatus.dataset.role='today-status';todayStatus.setAttribute('aria-live','polite');
        const comparisonInfo=add('details',undefined,todayHeading);comparisonInfo.dataset.role='today-comparison-info';comparisonInfo.hidden=true;comparisonInfo.style.cssText='display:none;max-width:100%;';
        add('summary','Comparison info',comparisonInfo).style.cursor='pointer';const comparisonText=add('p',undefined,comparisonInfo);comparisonText.style.margin='4px 0';
        todayHeading.append(todayRefresh);
        let todayEnabled=nativeTodayContext,todayData=null,todayPhase='idle',todayReason='',todayCells=null;
        const updateToday=()=>{
            if(todayEnabled&&!todayCells){
                const todayScroll=add('div',undefined,todaySection);todayScroll.style.cssText='overflow-x:auto;max-width:100%;';
                const table=add('table',undefined,todayScroll);table.className='vis';table.style.width='100%';
                const head=add('tr',undefined,add('thead',undefined,table));for(const title of ['Player','Total','Plundered','Villages plundered','Scavenged'])add('th',title,head);
                const tr=add('tr',undefined,add('tbody',undefined,table));tr.className='lit';
                const player=add('td',undefined,tr),name=viewer?.name||'You';
                if(viewer?.id!=null&&/^[1-9]\d*$/.test(String(viewer.id))){const link=add('a',name,player);link.href=gameURL(currentURL,{screen:'info_player',id:String(viewer.id)});}else player.textContent=name;
                todayCells=['total','loot','villages','scavenge'].map(key=>({key,element:add('td','—',tr)}));
            }
            const ownRecord=model?.complete&&viewer?.id!=null?model.datasets.players.find(row=>row.id===String(viewer.id)):null;
            const labels={total:'combined resource total (sum of your personal resource records)',loot:'plundered resource record',villages:'villages plundered record',scavenge:'scavenged resource record'};
            const captions={total:'Total',loot:'Plundered',villages:'Villages plundered',scavenge:'Scavenged'},comparisons=[];
            for(const cell of todayCells||[]){
                if(todayPhase!=='ready'){cell.element.textContent=todayPhase==='loading'?'…':'—';continue;}
                let reason='';
                if(!model?.complete)reason='Load a complete ranking to compare with your own best-ever records.';
                else if(!ownRecord)reason='Your player has no listed record in this complete ranking; a comparison is unavailable.';
                else if(cell.key==='villages'&&!model.includeVillages)reason='Village records were not loaded in this snapshot; a comparison is unavailable.';
                else if(!Number.isSafeInteger(ownRecord[cell.key])||ownRecord[cell.key]<=0)reason=`Your listed best-ever ${labels[cell.key]} is zero or unavailable; a percentage is undefined.`;
                const percent=reason?'—':percentageFormat.format(todayData[cell.key]/ownRecord[cell.key]*100)+'%';
                cell.element.textContent=todayData[cell.key].toLocaleString();
                add('span',` (${percent})`,cell.element);
                comparisons.push(reason||`${captions[cell.key]} best: ${ownRecord[cell.key].toLocaleString()}.`);
            }
            comparisonInfo.hidden=todayPhase!=='ready';comparisonInfo.style.display=comparisonInfo.hidden?'none':'';
            comparisonText.textContent=todayPhase==='ready'?`% of your own best records${model?.complete?' (snapshot '+model.loadedTimeText+')':''}. Total = best scavenged + best plundered; percentages may exceed 100%. ${[...new Set(comparisons)].join(' ')}`:'';
            todayStatus.textContent=todayPhase==='ready'?`Server ${todayData.date} ${todayData.time}`:todayPhase==='loading'?'Updating…':todayPhase==='idle'?'Not loaded.':'Unavailable'+(todayReason?': '+todayReason.replace(/^Today values unavailable:\s*/i,''):'');
            refreshPanelTooltips();
        };
        const setToday=(phase,data=null,reason='')=>{todayPhase=phase;todayData=data;todayReason=reason;updateToday();};
        const sharedFetch=(url,options)=>{lastFetchStartedAt=window.performance.now();return window.fetch(url,{cache:'no-store',...options});};
        const waitForPanelPace=async (signal,delay)=>{
            while(lastFetchStartedAt!==null&&delay-(window.performance.now()-lastFetchStartedAt)>0){
                const remaining=delay-(window.performance.now()-lastFetchStartedAt);
                await new Promise((resolve,reject)=>{
                    aborted(signal);
                    const finish=()=>{signal.removeEventListener('abort',cancel);resolve();};
                    const timer=window.setTimeout(finish,remaining);
                    const cancel=()=>{window.clearTimeout(timer);signal.removeEventListener('abort',cancel);reject(new Error('Loading cancelled.'));};
                    signal.addEventListener('abort',cancel,{once:true});
                });
                aborted(signal);
            }
        };
        const ownTribe=viewer?.ally!=null && /^[1-9]\d*$/.test(String(viewer.ally))?String(viewer.ally):null;
        let selectedTribe=savedSettings?savedSettings.selectedTribe:ownTribe||'';
        const saveSettings=()=>{
            try{window.localStorage.setItem(settingsKey,JSON.stringify({version:1,pageSize,view:viewName,tribeOnly,selectedTribe,includeVillages:includeVillages.checked,requestDelay,requestMaximum}));}
            catch{/* Storage may be disabled or full; in-memory controls still work. */}
        };
        let tribeOptionsState=null;
        const updateTribeFilter=()=>{
            const dataset=model?.datasets.tribes,complete=Boolean(model?.complete);
            const selectedMissing=selectedTribe&&selectedTribe!==ownTribe&&!dataset?.some(row=>row.id===selectedTribe)?selectedTribe:'';
            if(!tribeOptionsState||tribeOptionsState.dataset!==dataset||tribeOptionsState.complete!==complete||tribeOptionsState.selectedMissing!==selectedMissing){
                // Rebuild only for new ranking data or a changed missing-selection placeholder.
                // The aggregate dataset already follows combined totals, including competition-rank ties.
                const tribes=new Map((dataset||[]).map(row=>[row.id,row]));
                if(ownTribe&&!tribes.has(ownTribe))tribes.set(ownTribe,{id:ownTribe,name:'Your tribe'});
                if(selectedMissing)tribes.set(selectedMissing,{id:selectedMissing,name:'Selected tribe'});
                const ordered=[...tribes.values()];
                if(ownTribe&&tribes.has(ownTribe)){const index=ordered.findIndex(row=>row.id===ownTribe);ordered.unshift(...ordered.splice(index,1));}
                tribeSelect.replaceChildren();const blank=add('option','Select tribe',tribeSelect);blank.value='';
                for(const row of ordered){const title=complete&&row.rank?`${row.rank}. ${row.name}`:row.name;const option=add('option',title,tribeSelect);option.value=row.id;}
                tribeOptionsState={dataset,complete,selectedMissing};
            }
            tribeSelect.value=selectedTribe;only.checked=tribeOnly;only.disabled=!selectedTribe;
            only.title=only.disabled?'Select a tribe to filter its members.':'';
            tribeFilter.hidden=viewName==='tribes';tribeFilter.style.display=tribeFilter.hidden?'none':'inline-flex';
        };
        try {if(cache === undefined)cache=createRankingCache(window);}
        catch(error){cache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const notice=message=>{if(panel.isConnected){cacheNotice.textContent=message;cacheNotice.hidden=!message;cacheNotice.style.display=message?'':'none';}};
        const clearTicker=()=>{if(ticker !== null){window.clearInterval(ticker);ticker=null;}};
        const editionControls=createEditionControls({window,document,panel,headingControls,isBusy:()=>controller!==null||todayController!==null||continentController!==null,onActions:()=>updateActions(),launchContext});
        const updateActions=()=>{const busy=controller!==null||todayController!==null||continentController!==null||editionControls.busy;const worldBlocked=Boolean(EDITION.worldRefreshInterval&&(worldGatePending||worldGateError||Date.now()<worldNextAllowedAt));load.hidden=Boolean(lastComplete);refresh.hidden=!lastComplete;load.style.display=load.hidden?'none':'';refresh.style.display=refresh.hidden?'none':'';load.disabled=refresh.disabled=busy||worldBlocked;todayRefresh.disabled=busy;continentRefresh.disabled=busy||worldBlocked||Boolean(EDITION.worldRefreshInterval&&!lastComplete);continentRefresh.title=EDITION.worldRefreshInterval?lastComplete?'Collecting map data uses the same hourly world refresh allowance.':'Load rankings first; their collection includes map data.':'';editionControls.setDisabled(busy);cancel.disabled=!busy;cancel.hidden=!busy;cancel.style.display=busy?'':'none';includeVillages.disabled=requestInterval.disabled=maximumRequests.disabled=busy;
            if(EDITION.worldRefreshInterval)worldStatus.textContent=worldGatePending?'Checking world refresh availability…':worldGateError|| (Date.now()<worldNextAllowedAt?`World refresh available ${new Date(worldNextAllowedAt).toLocaleString()}. Rankings and map data share one hourly allowance.`:'World refresh available now. Rankings and map data share one hourly allowance.');
        };
        const scheduleWorldAvailability=()=>{if(worldTimer!==null)window.clearTimeout(worldTimer);worldTimer=null;if(panel.isConnected&&worldNextAllowedAt>Date.now())worldTimer=window.setTimeout(()=>{worldTimer=null;if(panel.isConnected)updateActions();},Math.min(2147483647,worldNextAllowedAt-Date.now()+1));};
        const claimWorldRefresh=async signal=>{
            aborted(signal);
            try{const state=await worldGate.claim({signal});worldNextAllowedAt=state.nextAllowedAt;worldGateError='';}
            catch(error){if(error.code==='WORLD_REFRESH_COOLDOWN')worldNextAllowedAt=error.nextAllowedAt;else if(error.code==='WORLD_REFRESH_STORAGE')worldGateError=error.message;throw error;}
            finally{scheduleWorldAvailability();if(panel.isConnected)updateActions();}
            aborted(signal);
        };
        const updateSnapshotInfo=()=>{
            recordInfo.hidden=!model;recordInfo.style.display=model?'inline-block':'none';recordInfoText.textContent=model?(model.complete?`${model.saved?'Saved in this browser.':'Not saved in this browser.'} Best-ever scavenged + plundered records; dates may differ. Only players with listed resource records count. Relative dates use the snapshot load time shown above. Records may change during loading. Village records may be from different dates than resource records. Hover over, focus or tap an underlined record for its date. Select a header to sort or use its funnel to filter. Clear resets search and column filters. Resource percentages always use the full ranking. Points and opponents defeated (ODA attacking, ODD defending, ODS supporting and OD total) come from public exports, which may lag the game. A dash means unavailable. Changes need two recorded values. These scores do not affect resource rank.`:'Incomplete preview: missing records are pending, world ranks are not final, and no complete snapshot has been saved.'):'';
            snapshotInfo.hidden=!model;snapshotInfo.style.display=model?'':'none';
            if(!model)return;
            odNote.hidden=!model.odHint;
            odNote.textContent=model.odHint||'';
            const mode=model.includeVillages?'Villages on':'Villages off';
            const nextMode=model.includeVillages!==includeVillages.checked?` Next refresh: village counts ${includeVillages.checked?'included':'not loaded'}.`:'';
            if(!model.complete){snapshotInfo.textContent=' '+mode+nextMode+' '+(model.stopped?'Incomplete preview — loading stopped. No complete snapshot was saved. World ranks and leader percentages are unavailable.':'Incomplete preview — loading continues in this page. Missing values are pending; world ranks and leader percentages appear only after completion.');return;}
            const when=model.loadedTimeText;
            snapshotInfo.textContent=` · ${refreshing?'Refreshing · ':''}Loaded ${when} · ${mode}${model.saved?'':' · Not saved'}${nextMode}`;
            refreshPanelTooltips();
        };
        const prepare=(rows,meta)=>{
            const datasets={players:rows,tribes:aggregateTribes(rows)},maxima={};
            for(const name of ['players','tribes'])maxima[name]=datasets[name].reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
            const previous=meta.complete&&Array.isArray(meta.previous?.rows)&&Number.isSafeInteger(meta.previous.loadedAt)&&meta.previous.loadedAt>0&&!Number.isNaN(new Date(meta.previous.loadedAt).getTime())&&(meta.previous.includeVillages!==false)===(meta.includeVillages!==false)?meta.previous:null;
            const odKeys=Object.keys(DEFEATED_PATHS);
            const hasOD=list=>list.some(row=>odKeys.some(key=>validSnapshotScore(row[key])));
            let odHint='';
            if(meta.complete&&rows.length){
                if(!hasOD(rows))odHint='No opponents defeated scores in this snapshot. Use the main Refresh to collect available scores. Changes need two recorded values.';
                else if(!previous||!hasOD(previous.rows))odHint='OD changes appear after two complete snapshots contain scores for the same player and category.';
            }
            return {includeVillages:true,...meta,previous,odHint,changes:previous?compareSnapshots(rows,previous.rows):null,rows,datasets,maxima,loadedTimeText:meta.complete?new Date(meta.loadedAt).toLocaleString():'',unaffiliated:rows.length-datasets.tribes.reduce((sum,row)=>sum+row.members,0)};
        };
        const percentageFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const withPercentage=(value,maximum)=>{
            const percent=maximum===0?'—':value===maximum?'100%':`${percentageFormat.format(Math.min(99.99,value/maximum*100))}%`;
            return `${value.toLocaleString()} (${percent})`;
        };
        const searchForm=add('form',undefined,searchRow);searchForm.dataset.role='search-form';searchForm.autocomplete='off';searchForm.style.cssText='display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;';
        const searchLabel=add('label','Search',searchForm),search=add('input',undefined,searchLabel);search.type='text';search.name='sg-record-search';search.autocomplete='off';search.dataset.field='search';search.style.cssText='width:12em;max-width:100%;box-sizing:border-box;';
        const searchCount=add('span',undefined,searchLabel);searchCount.dataset.role='search-results';searchCount.hidden=true;
        const columns=createRankingColumns(window,panel,add,(action,key)=>{
            const left=output.querySelector('[data-role="ranking-scroll"]')?.scrollLeft||0;
            page=0;render();
            const scroll=output.querySelector('[data-role="ranking-scroll"]');
            if(scroll)scroll.scrollLeft=left;
            output.querySelector(`button[data-${action}="${key}"]`)?.focus({preventScroll:true});
        });
        const searchGo=add('button','Go',searchForm);searchGo.type='submit';searchGo.dataset.action='search';
        const clearSearch=add('button','Clear',searchForm);clearSearch.type='button';clearSearch.dataset.action='clear-search';
        const self=add('button','Go to yourself',searchRow);self.type='button';self.dataset.action='self';
        search.oninput=()=>{drafts[viewName]=search.value;clearSearch.disabled=!search.value&&!queries[viewName]&&!columns.hasFilters(viewName);};
        searchForm.onsubmit=event=>{event.preventDefault();drafts[viewName]=search.value;queries[viewName]=search.value.trim();page=0;render();};
        clearSearch.onclick=()=>{columns.clear(viewName);queries[viewName]=drafts[viewName]='';page=0;render();};
        const render=()=>{
            const previousSearch=search;
            const restoreSearchFocus=previousSearch===document.activeElement;
            const caret=restoreSearchFocus?[previousSearch.selectionStart,previousSearch.selectionEnd]:null;
            columns.close();dates.hide();output.replaceChildren();comparison.textContent='';updateTribeFilter();updateContinents();
            searchRow.hidden=!model;searchRow.style.display=model?'flex':'none';
            tribeStats.hidden=!model||viewName!=='tribes';
            tribeNote.hidden=tribeStats.hidden;
            if(!model){view.disabled=true;refreshPanelTooltips();return null;}
            const isTribe=viewName==='tribes',allEntries=model.datasets[viewName],max=model.maxima[viewName],preview=!model.complete;
            const query=queries[viewName].toLowerCase();
            const byDistance=!isTribe&&distanceEnabled.checked;
            const columnState=columns.prepare(viewName,byDistance,model.includeVillages);
            const maxDistance=validRadius()?radius.valueAsNumber:-1;
            // Apply both filters to the player. The nearest village may be across a continent boundary.
            const inArea=row=>isTribe||(
                (!selectedContinent||continentIndex?.players[row.id]?.includes(selectedContinent))&&
                (!byDistance||distances.get(row.id)<=maxDistance)
            );
            let entries=allEntries.filter(row=>inArea(row)&&(isTribe||!tribeOnly||!selectedTribe||row.tribe?.id===selectedTribe)&&(!query||row.name.toLowerCase().includes(query)||(!isTribe&&row.tribe?.name.toLowerCase().includes(query))));
            if(byDistance){
                // Local order and ranks never mutate the world snapshot or its comparison.
                entries=entries.map(row=>({...row,distance:distances.get(row.id)}))
                    .sort((a,b)=>a.distance-b.distance||numericIDs.compare(a.id,b.id));
                entries.forEach((row,i)=>{row.rank=i&&row.distance===entries[i-1].distance?entries[i-1].rank:i+1;});
            }
            if(!preview)entries=columns.apply(entries,columnState);
            const viewerId=isTribe?viewer?.ally:viewer?.id;
            const identified=viewerId!=null&&String(viewerId)!=='0';
            const viewerIndex=identified?entries.findIndex(row=>row.id===String(viewerId)):-1;
            const viewerHidden=identified&&viewerIndex<0&&allEntries.some(row=>row.id===String(viewerId));
            const pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.min(page,pages-1);
            view.disabled=false;view.value=viewName;
            if(isTribe){
                tribeCounts[0].textContent=allEntries.length.toLocaleString();
                tribeCounts[1].textContent=(model.rows.length-model.unaffiliated).toLocaleString();
                tribeCounts[2].textContent=model.unaffiliated.toLocaleString();
                tribeNote.textContent=`Totals sum listed contributors' records. Dates may differ. Changes include membership changes. ${model.unaffiliated} unaffiliated player${model.unaffiliated===1?'':'s'} excluded.${preview?' Tribe sums and player counts are provisional.':''}`;
            }
            const filtered=Boolean(query||byDistance||columns.hasFilters(viewName)||(!isTribe&&(selectedContinent||tribeOnly&&selectedTribe)));
            searchCount.hidden=!filtered;
            search.style.paddingRight=filtered?'6.5em':'';
            searchCount.textContent=filtered?`${entries.length}/${allEntries.length}`:'';
            searchCount.setAttribute('aria-label',`${entries.length} of ${allEntries.length} ${isTribe?'tribes':'players'} shown`);
            clearSearch.setAttribute('aria-label',columns.hasFilters(viewName)?'Clear search and column filters':'Clear search');
            comparison.textContent=preview?'Changes: — · Incomplete preview':model.previous?`Changes since ${new Date(model.previous.loadedAt).toLocaleString()}${model.previous.saved===false?' (previous snapshot not saved in this browser)':''}.`:'Changes: — · No matching previous snapshot';
            const controls=add('div',undefined,output);controls.dataset.role='pagination';controls.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;';
            const tableScroll=add('div',undefined,output);tableScroll.dataset.role='ranking-scroll';tableScroll.style.cssText='overflow-x:auto;max-width:100%;';
            if(byDistance&&maxDistance<0)add('p','Enter a distance from 0 to 1413 fields.',output);
            else if(!entries.length)add('p',`No matching ${isTribe?'tribes':'players'}. Clear the search or adjust the filters.`,output);
            const table=add('table',undefined,tableScroll);table.dataset.role='ranking-table';table.className='vis';if(byDistance)table.dataset.distance='true';table.style.width='100%';
            const head=add('thead',undefined,table),hr=add('tr',undefined,head);
            const headers=isTribe?[['rank','Rank'],['name','Tribe']]:[['rank','Rank'],['points','Points'],['name','Player']];
            if(byDistance)headers.push(['distance','Distance']);
            if(!isTribe)headers.push(['tribe','Tribe']);
            headers.push(['total','Combined total'],['loot','Plundered record'],['villages','Villages plundered'],['scavenge','Scavenged record']);
            if(isTribe)headers.push(['members',preview?'Players loaded':'Players listed']);
            else headers.push(['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']);
            for(const [key,title] of headers){
                const help=Object.hasOwn(DEFEATED_PATHS,key)?model.odHint:'';
                columns.header(hr,columnState,key,title,preview||key==='villages'&&!model.includeVillages,help);
            }
            const body=add('tbody',undefined,table);let selfRow=null;
            const link=(cell,record)=>{cell.classList.add('nowrap','sg-name');if(record?.href){const a=add('a',record.name,cell);a.href=record.href;a.classList.add(...(record.classes||[]));}else cell.textContent='—';};
            const number=(row,key)=>{
                if(!preview)return withPercentage(row[key],max[key]);
                if(isTribe)return '≥ '+row[key].toLocaleString();
                if(key!=='total'&&row.pending?.[key])return '…';
                return (key==='total'&&row.pending?.total?'≥ ':'')+row[key].toLocaleString();
            };
            const metric={total:'Total resources',loot:'Plundered resources',scavenge:'Scavenged resources',villages:'Villages plundered',
                points:'Player points',oda:'Opponents defeated attacking',odd:'Opponents defeated defending',ods:'Opponents defeated supporting',odTotal:'Total opponents defeated'};
            const change=(cell,row,kind)=>{
                const delta=model.changes?.[viewName].get(String(row.id));if(!delta)return;
                const value=delta[kind==='rank'?'rankDelta':kind+'Delta'];
                const score=PLAYER_SNAPSHOT_SCORES.includes(kind);
                if(score&&!Number.isSafeInteger(value))return;
                const text=delta.isNew?'New':kind==='rank'?(value>0?'↑'+value.toLocaleString():value<0?'↓'+(-value).toLocaleString():'='):(value>0?'+':'')+value.toLocaleString();
                const label=delta.isNew?'New entry since the previous complete snapshot':kind==='rank'?(value>0?`Rank improved by ${value}`:value<0?`Rank fell by ${-value}`:'Rank unchanged'):`${metric[kind]} changed by ${value>0?'+':''}${value.toLocaleString()}`;
                const indicator=add('small',' '+text,cell);indicator.dataset.role=kind+'-change';indicator.setAttribute('aria-label',label);indicator.style.cssText='display:block;font-weight:normal;white-space:nowrap;';
                if((kind==='rank'||score)&&!delta.isNew&&value!==0)indicator.style.color=value>0?'#006400':'#b00020';
            };
            const scoreCell=(row,key,tr)=>{
                const available=validSnapshotScore(row[key]);
                const cell=add('td',preview&&!model.stopped?'…':available?row[key].toLocaleString():'—',tr);
                cell.dataset.role=key==='points'?'player-points':key;
                cell.classList.add('nowrap');
                cell.style.cssText='text-align:right;font-variant-numeric:tabular-nums;';
                if(!preview&&!available)cell.setAttribute('aria-label',metric[key]+' unavailable');
                if(available)change(cell,row,key);
            };
            for(const row of entries.slice(page*pageSize,(page+1)*pageSize)){
                const tr=add('tr',undefined,body);
                if(isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');tr.tabIndex=-1;selfRow=tr;}
                else if(!isTribe&&viewer&&row.id===String(viewer.id)){tr.className='lit';tr.setAttribute('aria-label','Your player');tr.tabIndex=-1;selfRow=tr;}
                else if(!isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.tribe?.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');}
                const rankCell=add('td',preview?'—':String(row.rank),tr);if(!byDistance)change(rankCell,row,'rank');
                if(!isTribe)scoreCell(row,'points',tr);
                link(add('td',undefined,tr),row);
                if(byDistance){
                    const distance=add('td',row.distance.toFixed(2),tr);
                    distance.dataset.role='distance';distance.style.textAlign='right';
                }
                if(!isTribe)link(add('td',undefined,tr),row.tribe);
                const total=add('td',undefined,tr);total.classList.add('nowrap');add('strong',number(row,'total'),total);
                change(total,row,'total');
                const loot=add('td',number(row,'loot'),tr);loot.classList.add('nowrap');
                if(!isTribe&&!row.pending?.loot)dates.attach(loot,'Plundered',row.lootDate);
                change(loot,row,'loot');
                const villagePending=preview&&!isTribe&&row.pending?.villages;
                const villageText=!model.includeVillages?'Not loaded':villagePending?'…':(preview&&isTribe?'≥ ':'')+row.villages.toLocaleString();
                const villageDetail=!model.includeVillages?'Village counts not loaded.':villagePending?'Village record pending.':isTribe?`Members' village records: ${row.villages.toLocaleString()} · Mixed dates.`:`Village record: ${row.villages.toLocaleString()} · ${row.villagesDate}`;
                const villages=add('td',villageText,tr);villages.classList.add('nowrap');villages.setAttribute('aria-label',villageDetail);
                if(!isTribe&&model.includeVillages&&!villagePending)dates.attach(villages,'Villages plundered',row.villagesDate);
                if(model.includeVillages)change(villages,row,'villages');
                const scavenge=add('td',number(row,'scavenge'),tr);scavenge.classList.add('nowrap');
                if(!isTribe&&!row.pending?.scavenge)dates.attach(scavenge,'Scavenged',row.scavengeDate);
                change(scavenge,row,'scavenge');
                if(isTribe)add('td',String(row.members),tr);
                else for(const key of Object.keys(DEFEATED_PATHS))scoreCell(row,key,tr);
            }
            const browse=add('div',undefined,controls);browse.style.cssText='display:flex;align-items:center;gap:5px;white-space:nowrap;flex-wrap:wrap;';
            const prev=add('button','Previous',browse);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>{page--;render();};
            const next=add('button','Next',browse);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>{page++;render();};
            const sizeLabel=add('label',' Per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';size.name='sg-page-size';
            size.setAttribute('aria-label',isTribe?'Tribes per page':'Players per page');
            for(const count of [25,50,100,250]){const option=add('option',String(count),size);option.value=String(count);}size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;page=0;saveSettings();render();}};
            const jump=add('form',undefined,browse);jump.dataset.role='page-jump';jump.style.cssText='display:flex;gap:4px;align-items:center;';jump.autocomplete='off';
            const jumpLabel=add('label',preview?'Preview page':'Page',jump),input=add('input',undefined,jumpLabel);input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.name='sg-page-number';input.autocomplete='off';input.style.width='4.4em';
            input.setAttribute('aria-label','Go to page');
            add('span','of '+pages,jump);
            const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
            browse.append(next);
            for(const button of [prev,next]){
                button.setAttribute('aria-label',button.textContent+' page');
                const text=button.textContent;button.textContent='';
                add('span',text,button);
            }
            self.textContent=isTribe?'Go to your tribe':'Go to yourself';self.disabled=viewerIndex<0;if(!self.disabled)clearPanelTooltip(self);else self.removeAttribute('title');
            if(self.disabled)self.title=viewerHidden?`${isTribe?'Your tribe':'Your player'} is hidden by the current filters.`:isTribe?(!viewer?.ally||String(viewer.ally)==='0'?'Current tribe identity is unavailable.':preview?'Your tribe has not loaded yet.':'Your tribe is not listed in these records.'):(viewer?.id==null?'Current player identity is unavailable.':preview?'Your player has not loaded yet.':'Your player is not listed in these records.');
            self.onclick=()=>{if(viewerIndex<0)return;page=Math.floor(viewerIndex/pageSize);const row=render();row?.scrollIntoView?.({block:'center',behavior:'smooth'});row?.focus({preventScroll:true});};
            if(search.value!==drafts[viewName])search.value=drafts[viewName];search.placeholder=isTribe?'Tribe tag':'Player or tribe';clearSearch.disabled=!drafts[viewName]&&!queries[viewName]&&!columns.hasFilters(viewName);
            const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
            jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();const value=Number(input.value);if(!input.value.trim()||!Number.isInteger(value)||value<1||value>pages){error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}page=value-1;render();};
            if(restoreSearchFocus){search.focus({preventScroll:true});if(caret[0]!==null)search.setSelectionRange(Math.min(caret[0],search.value.length),Math.min(caret[1],search.value.length));}
            refreshPanelTooltips();return selfRow;
        };
        only.onchange=()=>{tribeOnly=only.checked;page=0;saveSettings();render();};
        continentSelect.onchange=()=>{selectedContinent=continentSelect.value;page=0;render();};
        distanceEnabled.onchange=()=>{
            page=0;render();
            if(!radius.disabled){radius.focus();radius.select();}
        };
        radius.oninput=()=>{page=0;render();};
        tribeSelect.onchange=()=>{selectedTribe=tribeSelect.value;page=0;saveSettings();render();};
        view.onchange=()=>{if(model&&model.datasets[view.value]){viewName=view.value;page=0;saveSettings();render();}};
        const install=prepared=>{model=prepared;if(model.complete)lastComplete=model;updateSnapshotInfo();updateToday();render();updateActions();};
        const stop=()=>{clearTicker();controller?.abort();todayController?.abort();continentController?.abort();editionControls.abort();if(todayPhase==='loading')setToday('unavailable',null,'Today loading was cancelled.');};cancel.onclick=stop;close.onclick=()=>{columns.close();dates.hide();editionControls.close();epoch++;todayEpoch++;stop();if(worldTimer!==null)window.clearTimeout(worldTimer);worldTimer=null;panel.remove();};
        const refreshContinents=async(runController,active)=>{
            ++continentVersion;continentPhase='loading';continentError='';updateContinents();
            try{
                await waitForPanelPace(runController.signal,requestDelay);aborted(runController.signal);
                const index=await continentLoader({url:new URL('/map/village.txt',currentURL).href,fetch:sharedFetch,signal:runController.signal});aborted(runController.signal);if(!active())return;
                const loadedAt=Date.now();continentIndex={...index,loadedAt};continentPhase='ready';page=0;render();
                try{await continentCache.write(currentURL,index,loadedAt,{signal:runController.signal});}
                catch(error){if(runController.signal.aborted)throw error;if(active())continentError='Not saved: '+error.message;}
            }catch(error){if(active()||panel.isConnected&&runController.signal.aborted){continentPhase=continentIndex?'ready':'idle';continentError=(continentIndex?'Stale · ':'')+(runController.signal.aborted?'Continent loading cancelled.':'Continent load failed: '+error.message);}}
            finally{if(panel.isConnected){if(continentPhase==='loading')continentPhase=continentIndex?'ready':'idle';updateContinents();}}
        };
        continentRefresh.onclick=async()=>{
            if(controller||todayController||continentController||editionControls.busy||!panel.isConnected)return;
            if(EDITION.worldRefreshInterval&&!lastComplete){continentError='Load rankings first; their collection includes map data.';updateContinents();return;}
            const runController=new AbortController();continentController=runController;updateActions();
            const active=()=>panel.isConnected&&continentController===runController&&!runController.signal.aborted;
            try{if(EDITION.worldRefreshInterval)await claimWorldRefresh(runController.signal);await refreshContinents(runController,active);}catch(error){if(panel.isConnected){continentError=error.message;updateContinents();}}finally{if(continentController===runController)continentController=null;if(panel.isConnected)updateActions();}
        };
        const startToday=async()=>{
            if(controller||todayController||continentController||editionControls.busy||!panel.isConnected)return;
            const runEpoch=epoch,token=++todayEpoch,runDelay=requestDelay,runController=new AbortController();todayController=runController;todayEnabled=true;setToday('loading');updateActions();
            const current=()=>panel.isConnected&&epoch===runEpoch&&todayEpoch===token&&todayController===runController&&!runController.signal.aborted;
            try{
                if(lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<runDelay)await waitForPanelPace(runController.signal,runDelay);
                aborted(runController.signal);
                const data=await todayLoader({url:window.location.href,delay:runDelay,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                if(current())setToday('ready',data);
            }catch(error){if(panel.isConnected&&epoch===runEpoch&&todayEpoch===token)setToday('unavailable',null,runController.signal.aborted?'Today loading was cancelled.':error.message);}
            finally{if(todayController===runController)todayController=null;if(panel.isConnected&&epoch===runEpoch&&todayEpoch===token)updateActions();}
        };
        todayRefresh.onclick=startToday;
        const startLoad=async()=>{
            if(controller||todayController||continentController||editionControls.busy)return;
            const runEpoch=++epoch,runIncludeVillages=includeVillages.checked,runDelay=requestDelay,runMaximum=requestMaximum;notice('');refreshing=Boolean(lastComplete);
            const todayToken=++todayEpoch,todayValues=new Map();let todayFailed=false;setToday('loading');
            if(!lastComplete){model=null;render();snapshotInfo.hidden=true;}
            controller=new AbortController();const runController=controller,startedAt=window.performance.now();updateActions();updateSnapshotInfo();
            const elapsed=()=>formatDuration(window.performance.now()-startedAt);let progressText=refreshing?'Refreshing rankings; displaying the previous complete snapshot.':'Starting ranking load.';
            const active=()=>panel.isConnected&&epoch===runEpoch&&controller===runController&&!runController.signal.aborted;
            const updateStatus=()=>{if(active())status.textContent=`${progressText} Elapsed: ${elapsed()}.`;};
            clearTicker();ticker=window.setInterval(updateStatus,1000);updateStatus();
            try {
                if(lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<runDelay)await waitForPanelPace(runController.signal,runDelay);
                aborted(runController.signal);
                const current=new URL(window.location.href);
                if(current.pathname!=='/game.php'||current.searchParams.get('screen')!=='ranking'||current.searchParams.get('mode')!=='in_a_day')throw new Error('Open Rankings → In a day before running this script.');
                if(EDITION.worldRefreshInterval)await claimWorldRefresh(runController.signal);
                const options={url:current.href,includeVillages:runIncludeVillages,delay:runDelay,concurrency:runMaximum,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,onFirstPage:({type,document:sourceDocument})=>{
                    if(!active()||todayEpoch!==todayToken||todayFailed||!TYPES.includes(type))return;
                    try{todayValues.set(type,parsePersonalToday(sourceDocument,type));todayEnabled=true;updateToday();if(todayValues.size===TYPES.length)setToday('ready',pairPersonalToday(todayValues));}
                    catch(error){todayFailed=true;setToday('unavailable',null,error.message);}
                },onProgress:p=>{
                    if(p.phase==='discover')progressText=`Discovering page totals: ${CATEGORY_NAMES[p.type]}; ${p.requests} requests made.`;
                    else {const reason=p.unknownReasons?.length?` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.`:'';progressText=`Loading ${CATEGORY_NAMES[p.type]}: ${p.pages} of ${p.totalPages===null?'unknown':p.totalPages} pages; overall ${p.overallPages} of ${p.overallTotalPages===null?'unknown':p.overallTotalPages} pages; ${p.players} records in this category.${reason}`;}
                    if(p.categoryProgress?.length){
                        const counts=p.categoryProgress.map(item=>`${CATEGORY_NAMES[item.type]}: ${item.pages||0} of ${(item.total??item.totalPages)==null?'unknown':(item.total??item.totalPages)} pages${item.done?' (complete)':''}`).join('; ');
                        progressText=`${p.phase==='discover'?'Discovering page totals':'Loading'} — ${counts}; overall ${p.overallPages||0} of ${p.overallTotalPages==null?'unknown':p.overallTotalPages} pages.${p.phase==='discover'?` ${p.requests} requests made.`:''}`;
                        if(p.unknownReasons?.length)progressText+=` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.`;
                    }
                    updateStatus();
                }};
                if(!lastComplete)options.onPreview=snapshot=>{if(active()&&snapshot.complete===false){install(prepare(snapshot.rows,{complete:false,cached:false,loadedAt:null,stopped:false,includeVillages:runIncludeVillages}));}};
                let rows=await loader(options);aborted(runController.signal);if(!active())return;
                // Resource-only world loads still need one personal village page, not its full ranking.
                if(!runIncludeVillages&&!todayFailed&&todayValues.has('scavenge')&&todayValues.has('loot_res')&&!todayValues.has('loot_vil')){
                    progressText='Loading your villages plundered today.';updateStatus();
                    try{
                        if(lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<runDelay)await waitForPanelPace(runController.signal,runDelay);
                        aborted(runController.signal);
                        const data=await todayLoader({url:current.href,delay:runDelay,initialValues:todayValues,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                        if(active()&&todayEpoch===todayToken)setToday('ready',data);
                    }catch(error){if(runController.signal.aborted)throw error;todayFailed=true;if(active()&&todayEpoch===todayToken)setToday('unavailable',null,error.message);}
                }
                aborted(runController.signal);if(!active())return;
                // Serialize the optional map reads under the same world admission and start gate.
                // Keep failures isolated to their own column and missing observations distinct from zero.
                const unavailable=[];
                if(rows.length){
                    rows=rows.map(row=>({...row}));
                    const labels={points:'Player points',oda:'ODA',odd:'ODD',ods:'ODS',odTotal:'OD total'};
                    for(const field of PLAYER_SNAPSHOT_SCORES){
                        progressText='Loading '+labels[field]+'.';updateStatus();
                        await waitForPanelPace(runController.signal,runDelay);
                        aborted(runController.signal);if(!active())return;
                        const path=field==='points'?'/map/player.txt':DEFEATED_PATHS[field];
                        const request={field,url:new URL(path,currentURL).href,fetch:sharedFetch,signal:runController.signal};
                        let scores;
                        try{
                            scores=await (field==='points'?loadPlayerPoints(request):loadDefeated(request));
                        }catch(error){
                            if(runController.signal.aborted)throw error;
                            unavailable.push(labels[field]+' unavailable.');
                        }
                        aborted(runController.signal);if(!active())return;
                        for(const row of rows)row[field]=scores?.get(row.id)??null;
                    }
                }
                const baseline=lastComplete?.complete&&lastComplete.includeVillages===runIncludeVillages?{rows:lastComplete.rows,loadedAt:lastComplete.loadedAt,includeVillages:runIncludeVillages,saved:lastComplete.saved}:null;
                const loadedAt=Date.now();let prepared=prepare(rows,{complete:true,cached:false,loadedAt,saved:false,includeVillages:runIncludeVillages,previous:baseline});
                progressText='Saving complete ranking snapshot.';updateStatus();
                try {const written=await cache.write(current.href,rows,loadedAt,{complete:true,includeVillages:runIncludeVillages,signal:runController.signal});prepared=prepare(rows,{complete:true,cached:false,loadedAt,saved:true,includeVillages:runIncludeVillages,previous:written&&Object.hasOwn(written,'previous')?written.previous:baseline});}
                catch(error){if(runController.signal.aborted)throw error;notice(`Cache could not be saved: ${error.message}. Fresh results are available; any previous saved snapshot remains unchanged.`);}
                aborted(runController.signal);if(!active())return;
                refreshing=false;install(prepared);clearTicker();
                status.textContent=`Complete: ${rows.length.toLocaleString()} players. Loaded in ${elapsed()} (${runDelay} ms interval; max ${runMaximum} requests).${unavailable.length?' '+unavailable.join(' '):''}`;
                await refreshContinents(runController,active);
            } catch(error) {
                clearTicker();refreshing=false;
                if(panel.isConnected&&epoch===runEpoch){if(model&&!model.complete)model.stopped=true;updateSnapshotInfo();const retained=lastComplete?' Previous complete snapshot remains displayed.':model?' Incomplete preview remains displayed; no complete snapshot was saved.':' No ranking produced.';status.textContent=runController.signal.aborted?`Cancelled after ${elapsed()}.${retained}`:`No ranking produced after ${elapsed()}: ${error.message}.${retained}`;}
            } finally {clearTicker();if(panel.isConnected&&epoch===runEpoch&&todayEpoch===todayToken&&todayPhase==='loading')setToday('unavailable',null,'All current-day scores were not available from this load.');if(controller===runController)controller=null;updateActions();}
        };
        load.onclick=startLoad;refresh.onclick=startLoad;
        (document.getElementById('content_value')||document.body).prepend(panel);
        showPagePoints(window,panel,pagePoints);
        updateActions();
        if(EDITION.worldRefreshInterval)worldGate.read().then(state=>{if(!panel.isConnected)return;worldNextAllowedAt=Math.max(worldNextAllowedAt,state.nextAllowedAt);worldGatePending=false;scheduleWorldAvailability();updateActions();},error=>{if(panel.isConnected){worldGatePending=false;worldGateError=error.message;updateActions();}});
        const restoreCached=async(startup=false)=>{
            const hydrationEpoch=epoch,requested=includeVillages.checked;
            try {
                let saved=await cache.read(currentURL,{includeVillages:requested});
                if(startup&&!saved&&requested&&panel.isConnected&&epoch===hydrationEpoch&&!controller)saved=await cache.read(currentURL,{includeVillages:false});
                if(!saved||!panel.isConnected||epoch!==hydrationEpoch||controller)return;
                install(prepare(saved.rows,{complete:true,cached:true,loadedAt:saved.loadedAt,saved:true,includeVillages:saved.includeVillages!==false,previous:saved.previous}));
                status.textContent=`Cached · ${saved.rows.length.toLocaleString()} players`;
            } catch(error){if(panel.isConnected&&epoch===hydrationEpoch&&!controller)notice(`Saved rankings unavailable: ${error.message}. Manual loading is still available.`);}
        };
        includeVillages.onchange=()=>{if(controller||todayController||continentController||editionControls.busy)return;saveSettings();epoch++;updateSnapshotInfo();restoreCached();};
        const localContinentVersion=continentVersion;
        Promise.resolve().then(()=>continentCache.read(currentURL)).then(saved=>{if(!saved||!panel.isConnected||continentVersion!==localContinentVersion)return;continentIndex=saved;continentPhase='ready';page=0;render();},error=>{if(panel.isConnected&&continentVersion===localContinentVersion){continentError='Saved continents unavailable: '+error.message;updateContinents();}});
        const initialEpoch=epoch,initialTodayEpoch=todayEpoch;updateTribeFilter();updateToday();render();restoreCached(true).then(()=>{if(EDITION.automaticToday&&nativeTodayContext&&panel.isConnected&&epoch===initialEpoch&&todayEpoch===initialTodayEpoch&&!controller&&!todayController)startToday();});
        editionControls.mounted();
    }
