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
        panel.style.cssText='padding:6px 8px;margin:5px 0;min-width:0;width:100%;box-sizing:border-box;';
        styleRecordsPanel(document,panel);
        const add=(tag,text,parent=panel)=>{const el=document.createElement(tag);if(text !== undefined)el.textContent=text;if(tag==='p')el.style.margin='6px 0';if(tag==='td')el.className='lit-item';if(tag==='button')el.className='btn';parent.append(el);return el;};
        const mast=add('div');mast.dataset.role='mast';
        const header=add('div',undefined,mast);header.dataset.role='header';
        const heading=add('h2','Tribal Chronicle',header);heading.style.margin='0';heading.append(document.createTextNode(' '));
        const version=add('small',`v${VERSION}`,heading);version.dataset.role='version';version.setAttribute('aria-label',`Script version ${VERSION}`);version.style.cssText='font-weight:normal;white-space:nowrap;';
        const signature=add('small','Made by Simple Geb',header);signature.dataset.role='signature';
        const buttons=add('div',undefined,header);buttons.dataset.role='header-actions';

        const headingControls=addEditionHeading(add,buttons,launchContext);
        if(headingControls?.updateStatus){
            headingControls.updateStatus.style.fontSize='90%';
            header.insertBefore(headingControls.updateStatus,buttons);
        }
        const summary=add('div',undefined,mast);summary.dataset.role='status-line';
        const statusCopy=add('div',undefined,summary);statusCopy.dataset.role='status-copy';
        const status=add('span','',statusCopy);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
        // A later map-only save resolves just the map warning. Keep the
        // original ranking result, elapsed time and missing-score notices.
        const mapWarning=document.createElement('span');
        let mapWarningAt=0;
        function showCollectionResult(result,mapProblem,details=''){
            status.textContent=result;
            if(mapProblem){
                mapWarningAt=Date.now();
                mapWarning.textContent=' '+mapProblem;
                status.append(mapWarning);
            }
            if(details)status.append(details);
        }
        const worldStatus=add('span',undefined,buttons);worldStatus.dataset.role='world-refresh';worldStatus.style.cssText=`display:${EDITION.worldRefreshInterval?'block':'none'};font-size:90%;`;worldStatus.hidden=!EDITION.worldRefreshInterval;buttons.prepend(worldStatus);
        const snapshotInfo=add('span',undefined,statusCopy);snapshotInfo.dataset.role='snapshot';snapshotInfo.hidden=true;snapshotInfo.style.display='none';
        const freshness=add('div',undefined,summary);freshness.hidden=true;freshness.dataset.role='freshness';
        const ageBadge=parent=>{const el=add('span',undefined,parent);el.dataset.age='unknown';return el;};
        const recordAge=ageBadge(freshness),statsAge=ageBadge(freshness),mapAge=ageBadge(freshness);
        const recordInfo=add('details',undefined,summary);recordInfo.dataset.role='record-info';recordInfo.hidden=true;recordInfo.style.cssText='display:none;max-width:100%;';
        const recordSummary=add('summary','Details',recordInfo);
        recordSummary.setAttribute('aria-label','Record details');recordSummary.style.cursor='pointer';
        const recordInfoText=add('p',undefined,recordInfo);recordInfoText.style.margin='4px 0';

        const collectionTimes=add('p',undefined,recordInfo);
        add('p','Quick Refresh updates statistics, tribe performance and the map. Full Refresh also rebuilds the resource rankings and their tribe assignments. Both share the map refresh cooldown. Time comparisons use the closest saved readings at or before each target, up to 24 hours earlier. The dates shown are the actual baselines.',recordInfo);
        const dates=createRecordDates(window,panel),tableFit=fitRankingTable(window,panel);
        const cacheNotice=add('p');cacheNotice.dataset.role='cache-notice';cacheNotice.hidden=true;cacheNotice.style.display='none';
        const settings=add('details',undefined,summary);settings.dataset.role='settings';add('summary','Settings',settings).style.cursor='pointer';
        const settingsFields=add('div',undefined,settings);settingsFields.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;';
        const todaySection=add('div');todaySection.dataset.role='personal-today';
        const actions=add('div');actions.dataset.role='actions';
        const filters=add('div',undefined,actions);filters.dataset.role='filters';
        const filterRow=add('div',undefined,filters);filterRow.dataset.role='filter-row';filterRow.style.cssText='display:grid;align-items:center;gap:8px;min-width:0;';
        const historyBar=add('div',undefined,filters);historyBar.dataset.role='history-bar';historyBar.hidden=true;
        const period=add('label','Period ',historyBar);period.dataset.role='compare-period';
        const compare=add('select',undefined,period);compare.dataset.field='comparison';compare.setAttribute('aria-label','Comparison period');
        for(const [key,label] of [['full','Last full snapshot'],['1','Last 24 hours'],['7','Last 7 days'],['30','Last 30 days']]){
            add('option',label,compare).value=key;
        }
        const comparisonMeta=add('div',undefined,historyBar);comparisonMeta.dataset.role='comparison-meta';
        const comparison=add('span',undefined,comparisonMeta);comparison.dataset.role='snapshot-comparison';
        const tools=add('div',undefined,filters);tools.dataset.role='tools';
        const searchRow=add('div',undefined,tools);searchRow.dataset.role='search-row';searchRow.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;';
        const load=add('button','Load rankings',buttons);load.dataset.action='load';load.type='button';
        const quick=add('button','Quick Refresh',buttons);quick.dataset.action='quick-refresh';quick.type='button';quick.hidden=true;
        quick.title='Update points, OD, tribe performance and the map. Uses the shared hourly refresh.';
        const refresh=add('button','Full Refresh',buttons);refresh.title='Reload rankings, statistics and the map. Uses the shared hourly refresh.';refresh.dataset.action='refresh';refresh.type='button';refresh.hidden=true;refresh.style.display='none';
        const cancel=add('button','Cancel',buttons);cancel.dataset.action='cancel';cancel.type='button';cancel.disabled=true;cancel.hidden=true;cancel.style.display='none';
        const close=add('button','Close',buttons);close.dataset.action='close';close.type='button';
        if(headingControls?.update)buttons.insertBefore(headingControls.update,close);
        const viewLabel=add('label',undefined,filterRow);viewLabel.dataset.role='view-label';
        add('span','Rankings',viewLabel);
        const view=add('select',undefined,viewLabel);view.dataset.field='view';view.name='sg-record-view';view.disabled=true;
        for(const [value,title] of [['players','Players'],['tribes','Tribes'],['favorites','Favorites']]){const option=add('option',title,view);option.value=value;}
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
        distanceEnabled.setAttribute('aria-label','Within distance');distanceLabel.append(document.createTextNode('Within'));
        const radiusLabel=add('label',undefined,distanceFilter),radius=add('input',undefined,radiusLabel);
        radius.type='number';radius.name='sg-distance';radius.dataset.field='distance';radius.min='0';radius.max='1413';radius.step='any';radius.value='10';
        radius.setAttribute('aria-label','Maximum distance in fields');radius.style.width='5.5em';
        const originText=add('span',undefined,radiusLabel);
        const sizeFilter=add('div',undefined,filterRow);sizeFilter.dataset.role='minimum-points-filter';
        const minimumLabel=add('label',undefined,sizeFilter),minimumPoints=add('input',undefined,minimumLabel);
        minimumPoints.type='checkbox';minimumPoints.name='sg-minimum-points';minimumPoints.dataset.field='minimum-points';
        const sizeText=add('span',undefined,minimumLabel);
        const sizeHelp=add('p',undefined,recordInfo);sizeHelp.id='sg-minimum-points-help';
        minimumPoints.setAttribute('aria-describedby',sizeHelp.id);
        const continentRefresh=add('button','Load continents',continentFilter);continentRefresh.type='button';continentRefresh.dataset.action='refresh-continents';
        const continentStatus=add('span','Not loaded.',continentFilter);continentStatus.dataset.role='continent-status';continentStatus.setAttribute('aria-live','polite');continentStatus.style.fontSize='90%';
        const continentInfo=add('details',undefined,summary);continentInfo.dataset.role='continent-info';continentInfo.style.cssText='max-width:100%;overflow-wrap:anywhere;';add('summary','Map',continentInfo).style.cursor='pointer';add('p','Current public village export presence: a player matches when they own at least one village on the selected continent at download time. Records remain player-wide; this does not measure resources earned there or historical ownership.',continentInfo);
        const distanceHelp=add('p',undefined,continentInfo);distanceHelp.id='sg-distance-help';
        distanceEnabled.setAttribute('aria-describedby',distanceHelp.id);
        summary.append(settings);
        const distanceHint=add('span',undefined,distanceFilter);distanceHint.style.fontSize='90%';
        const continentTimestamp=add('span',undefined,continentInfo);continentTimestamp.dataset.role='continent-timestamp';continentTimestamp.style.cssText='display:block;font-size:90%;margin:4px 0;';
        const villageLabel=add('label',undefined,settingsFields),includeVillages=add('input',undefined,villageLabel);includeVillages.type='checkbox';includeVillages.name='sg-include-villages';includeVillages.dataset.field='include-villages';includeVillages.checked=true;villageLabel.append(document.createTextNode('Villages'));
        const requestDelay=EDITION.minimumDelay,requestMaximum=EDITION.maximumConcurrency;
        add('span',requestDelay+' ms between requests · '+requestMaximum+' simultaneous requests max.',settingsFields).dataset.role='request-limits';
        const output=add('div',undefined,tools);output.style.display='contents';
        view.setAttribute('aria-label','Ranking view');only.setAttribute('aria-label','Show only members of the selected tribe');includeVillages.setAttribute('aria-label','Load village counts');
        let controller=null,todayController=null,ticker=null,epoch=0,todayEpoch=0,model=null,lastComplete=null,refreshing=false,page=0,pageSize=25,viewName='players',tribeOnly=false,lastFetchStartedAt=null;
        let continentController=null,continentIndex=null,continentVersion=0,continentPhase='idle',continentError='',selectedContinent='';
        const worldGate=createWorldRefreshGate(window);
        let worldNextAllowedAt=0,worldGatePending=Boolean(EDITION.worldRefreshInterval),worldGateError='',worldTimer=null;
        let continentCache=continentServices.cache;
        try{if(continentCache===undefined)continentCache=createContinentCache(window);}catch(error){continentCache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const continentLoader=continentServices.loader||loadContinents;
        let renderedContinentIndex,renderedOrigin,distances=null;
        const coordinate=value=>/^([0-9]{1,3})$/.test(String(value))?Number(value):NaN;
        const validRadius=()=>Number.isFinite(radius.valueAsNumber)&&radius.validity.valid;
        const activeVillage=()=>{
            const village=window.game_data?.village,x=coordinate(village?.x),y=coordinate(village?.y);
            const origin=Number.isInteger(x)&&Number.isInteger(y)?x+'|'+y:'';
            return {x,y,origin};
        };
        const updateMapStatus=()=>{
            continentStatus.textContent=continentPhase==='loading'?'Loading continents…':continentIndex?continentError:continentError||'Not loaded.';continentStatus.hidden=!continentStatus.textContent;continentStatus.style.display=continentStatus.hidden?'none':'';
        };
        // Status-only updates must not mark a changed origin as rendered
        // before the distance order has been rebuilt for that village.
        const syncMapStatus=()=>{
            if(!syncVillage())updateMapStatus();
        };
        const updateContinents=()=>{
            const {x,y,origin}=activeVillage();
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
            updateMapStatus();
            continentFilter.hidden=viewName==='tribes';continentFilter.style.display=continentFilter.hidden?'none':'inline-flex';
        };
        const queries={players:'',tribes:'',favorites:''},drafts={players:'',tribes:'',favorites:''};
        const currentURL=window.location.href;
        let viewer=window.game_data?.player;
        // A village switch can replace game_data or the URL without remounting.
        // Never reuse a snapshot's navigation context for profile links.
        const villageId=()=>String(window.game_data?.village?.id??'');
        // During same-document navigation the URL can still name the last
        // village. Use the same game context as distance, including at mount.
        const profileURL=(location,id)=>{
            if(!/^[1-9]\d*$/.test(id))return location;
            const base=new URL(location);
            base.searchParams.set('village',id);
            return base.href;
        };
        let profileLocation=currentURL,profileVillage=villageId();
        let profileBase=profileURL(profileLocation,profileVillage);
        function syncProfiles(){
            if(todayContextExpired)return;
            const location=window.location.href,id=villageId();
            if(profileLocation===location&&profileVillage===id)return;
            profileVillage=id;profileLocation=location;
            const next=profileURL(location,id);
            if(next===profileBase)return;
            profileBase=next;
            rowCache?.rows.clear();
            for(const link of panel.querySelectorAll('tbody a[href]')){
                const params=new URL(link.href).searchParams;
                link.href=gameURL(profileBase,{screen:params.get('screen'),id:params.get('id')});
            }
        }
        const settingsURL=new URL(currentURL),settingsWorld=/^[a-z0-9_-]{1,40}$/i.test(window.game_data?.world||'')?window.game_data.world:settingsURL.hostname;
        const settingsKey=`${EDITION.settingsNamespace}:${settingsURL.origin}:${settingsWorld}`;
        let savedSettings=null;
        try{
            const value=JSON.parse(window.localStorage.getItem(settingsKey));
            if(value?.version===1&&[25,50,100,250].includes(value.pageSize)&&['players','tribes','favorites'].includes(value.view)&&typeof value.tribeOnly==='boolean'&&typeof value.selectedTribe==='string'&&/^(?:[1-9]\d{0,19})?$/.test(value.selectedTribe)&&typeof value.includeVillages==='boolean')savedSettings=value;
        }catch{/* Preferences must never prevent loading or restoring rankings. */}
        if(savedSettings){pageSize=savedSettings.pageSize;viewName=savedSettings.view;tribeOnly=savedSettings.tribeOnly;includeVillages.checked=savedSettings.includeVillages;}
        if(['full','1','7','30'].includes(savedSettings?.comparison))compare.value=savedSettings.comparison;
        const nativeTodayContext=Boolean(document.querySelector('#in_a_day_ranking_table'));
        const todayHeading=add('div',undefined,todaySection);todayHeading.dataset.role='today-heading';
        const todayToggle=add('button','Today',todayHeading);
        add('span','’s resources',todayToggle).dataset.role='today-label-tail';
        todayToggle.setAttribute('aria-label','Today’s resources');
        todayToggle.type='button';todayToggle.className='';todayToggle.dataset.action='toggle-today';
        const todaySummary=add('small',undefined,todayHeading);todaySummary.dataset.role='today-total-summary';
        const todayRefresh=add('button','Refresh today',todayHeading);todayRefresh.type='button';todayRefresh.dataset.action='refresh-today';
        const todayStatus=add('span','Not loaded.',todayHeading);todayStatus.dataset.role='today-status';todayStatus.setAttribute('aria-live','polite');
        const todayAge=ageBadge(todayStatus);todayAge.hidden=true;
        const comparisonInfo=add('details',undefined,todayHeading);comparisonInfo.dataset.role='today-comparison-info';comparisonInfo.hidden=true;comparisonInfo.style.cssText='display:none;max-width:100%;';
        const todayDetails=add('summary','Details',comparisonInfo);
        todayDetails.setAttribute('aria-label','Today details');todayDetails.style.cursor='pointer';
        const readingText=add('p',undefined,comparisonInfo);readingText.style.margin='4px 0';
        const comparisonText=add('p',undefined,comparisonInfo);comparisonText.style.margin='4px 0';
        todayHeading.append(todayRefresh);
        const todayBody=add('div',undefined,todaySection);todayBody.dataset.role='today-body';todayBody.id='sg-today-body';
        todayToggle.setAttribute('aria-controls',todayBody.id);
        const todayCollapseKey=settingsKey+':today-collapsed';
        try{todayBody.hidden=window.localStorage.getItem(todayCollapseKey)==='1';}catch{/* Open by default. */}
        const todayScroll=add('div',undefined,todayBody);
        todayScroll.dataset.role='today-table';todayScroll.style.cssText='overflow-x:auto;max-width:100%;';
        const todayCache=createTodayCache(window,settingsWorld);
        const daily=createDailyPerformance(window,add,todayScroll,settingsWorld,todayCache);
        const pendingPageScores=new Map();
        // Remember a newer day across panel relaunches on the same stale page.
        const observedDay=Symbol.for('sg-combined-records:observed-server-day:v1');
        // A validated category can establish midnight even if the three
        // readings span two days and cannot form a complete personal row.
        const onServerDay=(date,day=serverDay(document))=>{
            if(day&&date>day&&date>(document[observedDay]||''))document[observedDay]=date;
        };
        let priorToday=null,savedAtStart=null,todayContextExpired=false,todayUnsaved=false;
        let todayReadAt=null,todayEnabled=nativeTodayContext,todayData=null,todayPhase='idle',todayReason='',todayCells=null;
        const updateTodayAge=now=>{
            const source=todayData.cached?'Cached':todayUnsaved?'Server':'Saved';
            updateAge(todayAge,source,todayReadAt,now,true);
        };
        const syncTodayHeading=()=>{
            const ready=!todayContextExpired&&todayPhase==='ready';
            todayToggle.setAttribute('aria-expanded',String(!todayBody.hidden));
            todayToggle.disabled=todayContextExpired;
            todaySummary.hidden=!todayBody.hidden||!ready||!validSnapshotScore(todayData.total);
            todaySummary.textContent=todaySummary.hidden?'':'Total '+todayData.total.toLocaleString();
            comparisonInfo.hidden=todayBody.hidden||!ready;
            comparisonInfo.style.display=comparisonInfo.hidden?'none':'';
        };
        todayToggle.onclick=()=>{
            // Check the server day and account before revealing a previously hidden row.
            updateClock();
            if(todayContextExpired)return;
            todayBody.hidden=!todayBody.hidden;
            syncTodayHeading();
            try{window.localStorage.setItem(todayCollapseKey,todayBody.hidden?'1':'0');}catch{/* Keep the in-panel choice. */}
        };
        const updateToday=()=>{
            if(todayEnabled&&!todayCells){
                const table=add('table',undefined,todayScroll);table.className='vis';table.style.width='100%';
                const head=add('tr',undefined,add('thead',undefined,table));for(const title of ['Player','Total','Plundered','Villages plundered','Scavenged'])add('th',title,head);
                const tr=add('tr',undefined,add('tbody',undefined,table));tr.className='lit';
                const player=add('td',undefined,tr),name=viewer?.name||'You';
                if(todayContextExpired)player.textContent='—';
                else if(viewer?.id!=null&&/^[1-9]\d*$/.test(String(viewer.id))){const link=add('a',name,player);link.href=gameURL(profileBase,{screen:'info_player',id:String(viewer.id)});}else player.textContent=name;
                todayCells=['total','loot','villages','scavenge'].map(key=>({key,element:add('td','—',tr)}));
            }
            const ownRecord=model?.complete&&viewer?.id!=null?model.datasets.players.find(row=>row.id===String(viewer.id)):null;
            const labels={total:'combined resource total (sum of your personal resource records)',loot:'plundered resource record',villages:'villages plundered record',scavenge:'scavenged resource record'};
            const captions={total:'Total',loot:'Plundered',villages:'Villages plundered',scavenge:'Scavenged'},comparisons=[];
            for(const cell of todayCells||[]){
                if(todayPhase!=='ready'||!validSnapshotScore(todayData[cell.key])){cell.element.textContent=todayPhase==='loading'?'…':'—';continue;}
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
            syncTodayHeading();
            comparisonText.textContent=todayPhase==='ready'?`% of your own best records${model?.complete?' (snapshot '+model.loadedTimeText+')':''}. Total = best scavenged + best plundered; percentages may exceed 100%. ${[...new Set(comparisons)].join(' ')}`:'';
            daily.update(todayPhase==='ready'?todayData:null,ownRecord,todayContextExpired);
            if(todayPhase==='ready'){
                const origin=todayData.pageOnly?'On page':todayData.cached?'Cached':'Server';
                readingText.textContent=origin+(todayData.mixed?' + page':'')+' · '+todayData.date+' '+todayData.time+
                    ' server time.'+(todayData.mixed?' Page updates are not saved.':'');
                if(todayData.pageOnly)todayStatus.textContent='On page '+todayData.time;
                else{
                    todayStatus.replaceChildren(todayAge);
                    if(todayData.mixed)todayStatus.append(' + page');
                    if(todayUnsaved)todayStatus.append(' · Not saved');
                }
                if(todayReason)todayStatus.append(' · '+todayReason);
            }else{
                readingText.textContent='';
                todayStatus.textContent=todayPhase==='loading'?'Updating…':todayPhase==='idle'?'Not loaded.':
                    'Unavailable'+(todayReason?': '+todayReason.replace(/^Today values unavailable:\s*/i,''):'');
            }
            refreshPanelTooltips();
        };
        const checkTodayContext=()=>{
            if(!todayContextExpired&&todayCache.sameContext())return true;
            todayRefresh.disabled=true;
            if(!todayContextExpired){
                todayContextExpired=true;
                invalidateNativeToday(document);
                todayController?.abort();
                pendingPageScores.clear();priorToday=null;savedAtStart=null;todayData=null;todayReadAt=null;
                todayPhase='unavailable';todayReason='Player context changed. Reload the page.';
                todayAge.hidden=true;todayAge.textContent='';todayAge.removeAttribute('aria-label');
                if(todayCells)todayCells[0].element.parentElement.cells[0].textContent='—';
                updateToday();
                clearViewer();
            }
            return false;
        };
        // replaceState does not dispatch popstate. Validate on activation too,
        // including opening a profile in another tab or via its context menu.
        const checkProfile=event=>{
            if(!event.target.closest?.('tbody a[href]'))return;
            if(!checkTodayContext()){event.preventDefault();return;}
            syncProfiles();
        };
        for(const event of ['click','auxclick','contextmenu'])panel.addEventListener(event,checkProfile,true);
        const mergePageScore=(data,part,initial=false)=>{
            const key=RECORD_FIELDS[part.type];
            if(!key)return data;
            // Only changes observed after opening can overlay a complete row
            // restored from another tab. Initial or replayed markup may be stale.
            const liveCategories=initial?undefined:{...(data?.date===part.date?data.liveCategories:{}),[key]:part};
            // A standalone label belongs to its current category. Switching
            // categories must not assemble a complete row out of page fragments.
            if(!data||data.date<part.date||data.pageOnly&&data.date===part.date&&!Object.hasOwn(data,key)){
                return {[key]:part.value,date:part.date,time:part.time,pageOnly:true,liveCategories};
            }
            // A complete read wins a tie with a native label. Consecutive
            // native changes for one category have an observable order.
            const previousTime=personalTime(data,key);
            if(data.date!==part.date||part.time<previousTime||
                part.time===previousTime&&!data.pageOnly&&!data.liveCategories?.[key])return data;
            const next={...data,[key]:part.value,liveCategories};
            if(validSnapshotScore(next.loot)&&validSnapshotScore(next.scavenge)){
                if(!validSnapshotScore(next.loot+next.scavenge))return data;
                next.total=next.loot+next.scavenge;
            }
            next.mixed=!next.pageOnly;
            if(data.serverTimes){
                next.serverTimes={...data.serverTimes,[key]:part.time};
                next.time=personalTimeRange(next.serverTimes);
            }else next.time=next.pageOnly?part.time:data.time.slice(0,8)+'–'+part.time;
            return next;
        };
        const setToday=(phase,data=null,reason='')=>{
            if(!checkTodayContext())return;
            const now=Date.now(),day=serverDay(document);
            if(phase==='ready'&&!data.cached&&!data.pageOnly)onServerDay(data.date,day);
            const staleDay=day&&day<document[observedDay];
            // Only an interrupted read can restore the in-memory display. Never
            // revive it after a rejected server day or a superseding tab write.
            const fallback=phase==='unavailable'&&day&&priorToday?.data.date===day?priorToday:null;
            let retainedAt=null,unsaved=false;
            if(phase==='loading'){
                priorToday=todayPhase==='ready'?{data:todayData,readAt:todayReadAt,unsaved:todayUnsaved}:null;
                savedAtStart=todayCache.read();
                pendingPageScores.clear();
            }else if(staleDay){
                // Neither the saved row nor native changes on this page can
                // represent today until its server calendar catches up.
                pendingPageScores.clear();
                phase='unavailable';data=null;reason='Server day changed. Reload the page or refresh today once the date updates.';
            }else if(phase==='ready'&&day&&day!==data.date){
                phase='unavailable';data=null;reason='Server day changed. Use Refresh today.';
            }else if(phase==='ready'&&!data.cached&&!data.pageOnly){
                const result=todayCache.save(data,now,savedAtStart);
                if(result==='saved')daily.save(data);
                if(result==='superseded'){
                    phase='unavailable';data=null;reason='A newer reading is already saved.';
                }else if(result!=='saved')unsaved=true;
            }
            if(phase==='unavailable'&&!staleDay){
                const saved=todayCache.read();
                if(fallback&&(!saved||!fallback.data.cached&&fallback.readAt>saved.readAt)){
                    phase='ready';data=fallback.data;retainedAt=fallback.readAt;unsaved=fallback.unsaved;
                }else if(saved){
                    phase='ready';data={...saved,cached:true};
                    // A native change leaves the complete row's readAt unchanged.
                    // Recheck each observation against the restored category time
                    // before applying any changes that arrived during the read.
                    // Legacy rows have a single range end that advances on each change.
                    const priorParts=Object.values(fallback?.data.liveCategories??{});
                    priorParts.sort((a,b)=>a.time.localeCompare(b.time));
                    for(const part of priorParts)data=mergePageScore(data,part);
                }
            }
            if(phase!=='loading'){priorToday=null;savedAtStart=null;}
            // Apply newer changes per category only after saving the complete
            // reading. Without one, the last standalone label remains visible.
            for(const part of pendingPageScores.values()){
                if(part.date!==day)continue;
                data=mergePageScore(data,part);
                if(data)phase='ready';
            }
            pendingPageScores.clear();
            if(phase==='ready')todayEnabled=true;
            todayPhase=phase;todayData=data;todayReason=reason;todayUnsaved=unsaved;
            todayReadAt=phase==='ready'&&!data.pageOnly?(retainedAt??(data.cached?data.readAt:now)):null;
            todayAge.hidden=!todayReadAt;
            if(todayReadAt)updateTodayAge(now);
            updateToday();
        };
        const acceptPageScore=(part,initial)=>{
            if(!nativeTodayContext||part.date<document[observedDay])return;
            if(todayPhase==='loading'){
                // Repeated categories move to the end in observation order.
                pendingPageScores.delete(part.type);
                pendingPageScores.set(part.type,part);
                return;
            }
            const next=mergePageScore(todayData,part,initial);
            if(next===todayData)return;
            if(next.pageOnly)setToday('ready',next);
            else{todayData=next;updateToday();}
        };
        const serverStatus=add('div',undefined,statusCopy);serverStatus.dataset.role='server-pause';serverStatus.hidden=true;
        const serverPause=createServerPause(window,scheduleWorldAvailability);
        const acquireCollection=createCollectionLock(window,()=>{
            // A suspended tab may have missed both notifications and the
            // stale-write check. Reconcile from local storage when idle.
            pendingSync.add('scores');
            pendingSync.add('map');
            readWorldAvailability();
        });
        let collection=null,collectionStart=null;
        const enterCollection=async signal=>{
            collection=await acquireCollection(signal);
            collectionStart=lastFetchStartedAt;
            aborted(signal);
            collection.check?.();
        };
        const leaveCollection=async()=>{
            if(!collection)return;
            // Keep the final start interval even when the next job is in another tab.
            const owner=collection;
            collection=null;
            if(lastFetchStartedAt!==collectionStart){
                const remaining=requestDelay-(window.performance.now()-lastFetchStartedAt);
                if(remaining>0)await pause(Math.ceil(remaining));
            }
            await owner.release();
        };
        const sharedFetch=async (url,options,markStart)=>{
            if(!panel.isConnected){dispose();throw new Error('Panel closed.');}
            if(serverPause.blocked())throw Object.assign(new Error('The server requested a pause.'),{code:'RATE_LIMITED'});
            checkActiveGameAccess(document);
            collection?.check?.();
            // The storage check can block. Measure pacing from the actual
            // network start in both the panel and the caller's request pool.
            lastFetchStartedAt=window.performance.now();
            markStart?.();
            const response=await window.fetch(url,{cache:'no-store',...options});
            serverPause.observe(response);
            return response;
        };
        const fetchToday=(url,options,markStart)=>{
            if(!checkTodayContext())throw new Error('Player context changed. Reload the page.');
            return sharedFetch(url,options,markStart);
        };
        const needsPanelPace=()=>lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<requestDelay;
        const waitForPanelPace=async signal=>{
            while(needsPanelPace()){
                const remaining=requestDelay-(window.performance.now()-lastFetchStartedAt);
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
        const tribeId=player=>/^[1-9]\d*$/.test(String(player?.ally))?String(player.ally):null;
        let ownTribe=tribeId(viewer);
        function syncTribe(){
            if(todayContextExpired)return false;
            const current=window.game_data?.player,next=tribeId(current);
            if(ownTribe===next)return false;
            if(!tribeOnly&&selectedTribe===(ownTribe||''))selectedTribe=next||'';
            viewer=current;ownTribe=next;rowCache=null;tribeOptionsState=null;
            return true;
        }
        function clearViewer(){
            // Never reuse a previous account's highlighted rows, self jump or
            // ownership labels after the personal data context has expired.
            viewer=null;ownTribe=null;
            rowCache=null;tribeOptionsState=null;renderedContinentIndex=undefined;
            if(panel.isConnected)render();
        }
        let selectedTribe=savedSettings?savedSettings.selectedTribe:ownTribe||'';
        const saveSettings=()=>{
            try{window.localStorage.setItem(settingsKey,JSON.stringify({version:1,pageSize,view:viewName,comparison:compare.value,tribeOnly,selectedTribe,includeVillages:includeVillages.checked}));}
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
        let cleaning=false,restoring=false,restoreVersion=0;
        let pendingSave=null,saveController=null;
        const working=()=>Boolean(controller||todayController||continentController||cleaning||saveController);
        const editionControls=createEditionControls({window,document,panel,headingControls,isBusy:working,onActions:()=>updateActions(),launchContext});
        const isBusy=()=>working()||editionControls.busy;
        const diagnostics=createDiagnostics(add,recordInfo,settings,source=>cache.describe(currentURL,{
            includeVillages:source.includeVillages,fullLoadedAt:source.loadedAt,statsLoadedAt:source.statsLoadedAt,currentRows:source.rows
        }));
        const refreshReport=createRefreshReport(window,add,statusCopy,settings);
        const saveHelp=add('div',undefined,statusCopy);
        const retrySave=add('button','Retry save',saveHelp);
        retrySave.type='button';
        retrySave.dataset.action='retry-save';
        saveHelp.append(' Save locally before closing. No new requests.');
        // A separate local result can be reopened without changing the roster
        // used by Quick, comparisons or local history.
        const unsavedPartials=new Map();
        // A manual switch lasts for this result. A new partial opens by
        // default, even if a Quick subsequently updates the older Full.
        let partialResult=null,preferComplete=false;
        const partialBar=add('div',undefined,statusCopy);
        partialBar.dataset.role='partial-ranking';
        const partialLabel=add('div',undefined,partialBar);
        partialLabel.style.display='inline';
        const showPartial=add('button','View partial results',partialBar);
        showPartial.type='button';showPartial.dataset.action='show-partial';
        function setPartial(result){
            partialResult=result;preferComplete=false;
            partialLabel.replaceChildren();
            if(!result)return;
            const {gaps,completedSources,includeVillages,loadedAt,totalPages,saved}=result;
            partialLabel.append('Partial · '+(saved?'Saved ':'This panel only · ')+new Date(loadedAt).toLocaleString()+
                (includeVillages?' · Villages on':' · Villages off')+(totalPages===null?' · Stopped early':'')+' · ');
            const expanded=gaps.length>1||gaps.some(gap=>gap.detail);
            const issues=expanded?add('details',undefined,partialLabel):partialLabel;
            if(expanded){
                issues.style.display='inline-block';
                add('summary',gaps.length+' ranking issue'+(gaps.length===1?'':'s'),issues);
            }
            for(const type of TYPES){
                if(type==='loot_vil'&&!includeVillages)continue;
                const pages=gaps.filter(gap=>gap.type===type);
                if(!pages.length&&completedSources?.[type]!==false)continue;
                const missing=pages.filter(gap=>gap.missing===1).length;
                const label=add(expanded?'div':'span',CATEGORY_NAMES[type],issues);
                if(!pages.length)label.append(' · incomplete');
                if(missing>1)label.append(' · '+(totalPages===null||missing<pages.length?'at least ':'')+missing+' missing records');
                for(const gap of pages){
                    if(gap.reason==='coverage'){
                        label.append(' · previously listed record missing');
                        continue;
                    }
                    const reason=gap.missing===1?(gap.rank?'missing rank '+gap.rank:'missing record'):
                        gap.reason==='movement'?'ranking positions changed':
                        gap.reason==='budget'?'verification limit reached'+(gap.skipped?', page omitted':', ranking stopped'):'incomplete page';
                    label.append(' · offset '+gap.offset+' · '+reason+(gap.detail?' ('+gap.detail+')':''));
                }
            }
            partialLabel.append(' ');
        }
        const modeMatches=()=>lastComplete?.includeVillages===includeVillages.checked;
        const quickReady=()=>!restoring&&modeMatches()&&lastComplete.saved&&lastComplete.rows.length>0;
        // Finish restoring the fallback before offering an hourly collection.
        const waitingForSnapshot=()=>Boolean(EDITION.worldRefreshInterval&&restoring);
        const worldBlocked=()=>serverPause.blocked()||waitingForSnapshot()||worldGatePending||worldGateError!==''||Date.now()<worldNextAllowedAt;
        const approved=action=>!EDITION.worldRefreshInterval||confirmCollection(window,action,includeVillages.checked);
        function updateClock(){
            const now=Date.now(),pause=serverPause.remaining(now);
            serverStatus.hidden=!pause;
            serverStatus.textContent=pause?'Server pause · retry in '+formatRemaining(pause):'';
            if(EDITION.worldRefreshInterval){
                const remaining=Math.max(worldNextAllowedAt-now,pause);
                const text=worldGatePending?'Checking world refresh…':worldGateError||
                    (remaining>0?'Refresh in '+formatRemaining(remaining):waitingForSnapshot()?'Reading saved rankings…':'Refresh ready');
                if(worldStatus.textContent!==text)worldStatus.textContent=text;
                worldStatus.dataset.state=worldGateError?'error':remaining>0?'waiting':'ready';
            }
            if(model?.complete){
                // A Full refresh can finish its map request a few seconds after the rankings.
                // Keep separate ages for Quick refreshes, missing sources and older maps.
                const mapTime=continentIndex?.loadedAt;
                const together=model.loadedAt===model.statsLoadedAt&&Number.isSafeInteger(mapTime)&&
                    model.loadedAt>0&&mapTime>=model.loadedAt&&mapTime<=now&&mapTime-model.loadedAt<60000;
                statsAge.hidden=mapAge.hidden=together;
                updateAge(recordAge,together?'Updated':'Records',model.loadedAt,now,together);
                if(!together){
                    updateAge(statsAge,'Statistics',model.statsLoadedAt,now);
                    updateAge(mapAge,'Map',mapTime,now);
                }
            }
            if(!checkTodayContext())return;
            if(todayReadAt)updateTodayAge(now);
            const day=serverDay(document);
            if(todayPhase==='ready'&&day&&day>todayData.date){
                setToday('unavailable',null,'New server day. Use Refresh today.');
            }else if(daily.dayChanged(day))updateToday();
        }
        const updateActions=()=>{
            const busy=isBusy(),blocked=worldBlocked();
            load.hidden=Boolean(lastComplete);refresh.hidden=!lastComplete;quick.hidden=!lastComplete;
            load.style.display=load.hidden?'none':'';refresh.style.display=refresh.hidden?'none':'';
            load.disabled=refresh.disabled=busy||blocked;
            quick.disabled=busy||blocked||!quickReady();
            const retryable=pendingSave&&(!pendingSave.source||pendingSave.source.includeVillages===lastComplete?.includeVillages);
            saveHelp.hidden=retrySave.hidden=!retryable;
            retrySave.disabled=busy||restoring||!retryable;
            partialBar.hidden=!partialResult;
            const toggle=Boolean(partialResult&&lastComplete);
            showPartial.hidden=!toggle;showPartial.style.display=toggle?'':'none';
            showPartial.disabled=!toggle||busy||restoring;
            showPartial.textContent=!toggle?'':model?.partial?'View complete ranking':'View partial results';
            diagnostics.setLocked(busy||restoring||!modeMatches()||!model?.complete);
            todayRefresh.disabled=busy||serverPause.remaining()>0;
            continentRefresh.disabled=busy||blocked||Boolean(EDITION.worldRefreshInterval&&!lastComplete);
            continentRefresh.title=lastComplete?'Collecting map data uses the same hourly world refresh allowance.':'Load rankings first; their collection includes map data.';
            const cancellable=busy&&!cleaning&&!saveController;
            editionControls.setDisabled(busy);cancel.disabled=!cancellable;cancel.hidden=!cancellable;cancel.style.display=cancellable?'':'none';
            includeVillages.disabled=busy;
            updateClock();
            if(!busy)window.queueMicrotask(syncTabs);
        };
        worldStatus.title='Quick Refresh, Full Refresh and map refresh share one collection per hour, including failed and cancelled starts.';
        function scheduleWorldAvailability(deadline=0){
            if(worldTimer!==null)window.clearTimeout(worldTimer);
            if(!panel.isConnected)return;
            // A filter change can replace the expiry tick before it runs. Recheck
            // controls on every explicit reschedule, and only at expiry on ticks.
            const now=Date.now();
            if(now>=deadline)updateActions();
            else updateClock();
            const world=worldNextAllowedAt-now,pause=serverPause.remaining(now);
            if(!EDITION.worldRefreshInterval&&!pause)return;
            const remaining=world>0&&pause?Math.min(world,pause):Math.max(world,pause);
            const nextDeadline=remaining>0?now+remaining:Infinity;
            worldTimer=window.setTimeout(()=>{
                if(!panel.isConnected)return;
                syncVillage();
                scheduleWorldAvailability(nextDeadline);
            },remaining>0?Math.min(remaining,1000):(distanceEnabled.checked||minimumPoints.checked)&&viewName!=='tribes'?1000:30000);
        }
        let gateRead=0;
        async function readWorldAvailability(){
            if(!EDITION.worldRefreshInterval)return;
            const version=++gateRead;
            try{
                const state=await worldGate.read(cache.lastFullCollection&&asyncLegacyTime);
                async function asyncLegacyTime(){
                    // Closing the panel can skip rendering. Use the actual storage read
                    // for migration and retry a failed map lookup on the next focus.
                    initialMap??=restoreMap();
                    const lookup=initialMap;
                    try{
                        const [latest,mapAt]=await Promise.all([cache.lastFullCollection(currentURL),lookup]);
                        if(mapAt===undefined)return;
                        return Math.max(latest,mapAt);
                    }finally{if(initialMap===lookup)initialMap=null;}
                }
                if(!panel.isConnected||version!==gateRead)return;
                worldNextAllowedAt=Math.max(worldNextAllowedAt,state.nextAllowedAt);worldGateError='';
            }catch(error){
                if(!panel.isConnected||version!==gateRead)return;
                worldGateError=error.message;
            }
            worldGatePending=false;scheduleWorldAvailability();
        }
        const collectionStarts=new WeakMap();
        // All world actions finish the pacing wait and these checks before
        // claiming the hour. A committed start always survives cancellation.
        const worldPage=signal=>{
            aborted(signal);
            if(!panel.isConnected)throw new Error('Panel closed.');
            checkActiveGameAccess(document);
            if(window.navigator?.onLine===false){
                const notice=collectionStarts.has(signal)?'The original hourly cooldown still applies.':'No hourly refresh used.';
                throw Object.assign(new Error('Offline. Reconnect and try again. '+notice),{code:'OFFLINE'});
            }
            const current=new URL(window.location.href);
            if(current.pathname!=='/game.php'||current.searchParams.get('screen')!=='ranking'||current.searchParams.get('mode')!=='in_a_day')throw new Error('Open Rankings → In a day before running this script.');
            return current.href;
        };
        const claimWorldRefresh=async (signal,action)=>{
            aborted(signal);
            if(acquireCollection)await enterCollection(signal);
            worldPage(signal);
            if(serverPause.blocked()||worldGatePending||worldGateError||Date.now()<worldNextAllowedAt)throw new Error(worldGateError||'World refresh is not available yet.');
            const requestedAt=Date.now();
            try{
                const state=await worldGate.claim({signal,serverPause,preflight:()=>worldPage(signal)});
                worldNextAllowedAt=state.nextAllowedAt;worldGateError='';
                const startedAt=state.nextAllowedAt-EDITION.worldRefreshInterval;
                if(EDITION.worldRefreshInterval)collectionStarts.set(signal,startedAt);
                pendingSave=null;
                refreshReport.start(action,startedAt);
                if(signal.aborted)refreshReport.cancel();
                tabs.send('gate');
            }catch(error){
                if(error.code==='WORLD_REFRESH_COOLDOWN')worldNextAllowedAt=error.nextAllowedAt;
                else if(error.code==='WORLD_REFRESH_STORAGE'){
                    worldGateError=error.message;
                    refreshReport.blocked(action,requestedAt,error);
                }
                throw error;
            }
            finally{scheduleWorldAvailability();}
            aborted(signal);
        };
        const updateSnapshotInfo=()=>{
            recordInfo.hidden=!model;recordInfo.style.display=model?'inline-block':'none';recordInfoText.textContent=model?(model.complete?`${model.saved?'Saved in this browser.':'Not saved in this browser.'} Only players with listed resource records count. Combined total adds personal bests for scavenging and plundering. Record dates may differ. Relative dates refer to the snapshot. Hover over, focus or tap a record for its date. Plundered and scavenged records also show the percentage of the leader in the full ranking. Public points and OD scores may lag. A dash means unavailable.`:'Incomplete preview: missing records are pending, world ranks are not final, and no complete snapshot has been saved.'):'';
            snapshotInfo.hidden=!model;snapshotInfo.style.display=model?'':'none';
            if(!model)return;
            const whenRead=stamp=>stamp?new Date(stamp).toLocaleString():'unavailable';
            collectionTimes.textContent='Collected in this browser · Records '+whenRead(model.loadedAt)+' · Statistics '+whenRead(model.statsLoadedAt)+' · Map '+whenRead(continentIndex?.loadedAt)+'.';
            updateClock();
            odNote.hidden=!model.odHint;
            odNote.textContent=model.odHint||'';
            const mode=model.includeVillages?'Villages on':'Villages off';
            const nextMode=model.includeVillages!==includeVillages.checked?` Next refresh: village counts ${includeVillages.checked?'included':'not loaded'}. Use Full Refresh for this setting.`:'';
            if(model.partial){
                const count=model.rows.length,known=model.verified;
                snapshotInfo.textContent=' · Partial results · ';
                const coverage=add('strong',known.toLocaleString()+' / '+count.toLocaleString()+
                    ' listed totals verified ('+percentage(known,count)+')',snapshotInfo);
                coverage.dataset.role='verified-coverage';
                coverage.title='Players with both resource scores known, out of all players listed in these results. Some players may be absent.';
                snapshotInfo.append(' · — unavailable · ≥ minimum'+nextMode);
                recordInfoText.textContent='Provisional ranks include only listed players with both resource scores known. Village counts do not affect totals. Some players may be absent. Switch to a complete ranking for world ranks, history and comparisons.';
                return;
            }
            if(!model.complete){snapshotInfo.textContent=' '+mode+nextMode+' '+(model.stopped?'Incomplete preview — loading stopped. No complete snapshot was saved. World ranks and leader percentages are unavailable.':'Incomplete preview — loading continues in this page. Missing values are pending; world ranks and leader percentages appear only after completion.');return;}
            const when=model.loadedTimeText;
            snapshotInfo.textContent=refreshing?' · Refreshing':'';
            // Keep the exact collection dates in Details at all widths.
            add('span',' · Loaded '+when,snapshotInfo).dataset.role='loaded-time';
            snapshotInfo.append((!model.includeVillages||nextMode?' · '+mode:'')+(model.saved?'':' · Not saved')+nextMode);
            refreshPanelTooltips();
        };
        const matchingPrevious=meta=>meta.complete&&Array.isArray(meta.previous?.rows)&&Number.isSafeInteger(meta.previous.loadedAt)&&meta.previous.loadedAt>0&&!Number.isNaN(new Date(meta.previous.loadedAt).getTime())&&(meta.previous.includeVillages!==false)===(meta.includeVillages!==false)?meta.previous:null;
        const prepare=(rows,meta)=>{
            const datasets={players:rows,tribes:aggregateTribes(rows)},maxima={};
            for(const name of ['players','tribes'])maxima[name]=datasets[name].reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
            const previous=matchingPrevious(meta);
            const coverage={points:0,oda:0,odd:0,ods:0,odTotal:0};
            // A partial view may display newer Quick scores for matching IDs.
            if(meta.complete||meta.partial&&meta.statsLoadedAt)for(const row of rows)for(const key of PLAYER_SNAPSHOT_SCORES)if(validSnapshotScore(row[key]))coverage[key]++;
            const viewerPoints=coverage.points&&viewer?.id?rows.find(row=>row.id===String(viewer.id))?.points:null;
            const prepared={includeVillages:true,...meta,previous,rows,datasets,maxima,coverage,viewerPoints,fullRows:meta.fullRows||rows,
                statsLoadedAt:Object.values(coverage).some(Boolean)?meta.statsLoadedAt??meta.loadedAt:null,
                loadedTimeText:meta.complete?new Date(meta.loadedAt).toLocaleString():'',
                unaffiliated:rows.length-datasets.tribes.reduce((sum,row)=>sum+row.members,0)};
            return prepared;
        };
        const percentageFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const percentage=(value,maximum)=>maximum===0?'—':value===maximum?'100%':
            percentageFormat.format(Math.min(99.99,value/maximum*100))+'%';
        const searchForm=add('form',undefined,searchRow);searchForm.dataset.role='search-form';searchForm.autocomplete='off';searchForm.style.cssText='display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;';
        const searchLabel=add('label',undefined,searchForm),search=add('input',undefined,searchLabel);search.type='text';search.name='sg-record-search';search.autocomplete='off';search.dataset.field='search';search.style.cssText='width:12em;max-width:100%;box-sizing:border-box;';
        const searchCount=add('span',undefined,searchLabel);searchCount.dataset.role='search-results';searchCount.hidden=true;
        const columns=createRankingColumns(window,panel,add,(action,key)=>{
            if(action==='sort'&&viewName!=='tribes')playerTools.resetGain();
            const left=output.querySelector('[data-role="ranking-scroll"]')?.scrollLeft||0;
            page=0;render();
            const scroll=output.querySelector('[data-role="ranking-scroll"]');
            if(scroll)scroll.scrollLeft=left;
            output.querySelector(`button[data-${action}="${key}"]`)?.focus({preventScroll:true});
        });
        const searchGo=add('button','Search',searchForm);searchGo.type='submit';searchGo.dataset.action='search';
        const clearSearch=add('button','Clear',searchForm);clearSearch.type='button';clearSearch.dataset.action='clear-search';
        const self=add('button','Find me',searchRow);self.type='button';self.dataset.action='self';
        let jumpToViewer;
        self.onclick=()=>{
            if(!checkTodayContext())return;
            if(syncTribe())render();
            jumpToViewer?.();
        };
        const columnView=()=>tribeView.active()?'performance':viewName;
        search.oninput=()=>{drafts[viewName]=search.value;clearSearch.disabled=!search.value&&!queries[viewName]&&!columns.hasFilters(columnView());};
        searchForm.onsubmit=event=>{event.preventDefault();drafts[viewName]=search.value;queries[viewName]=search.value.trim();page=0;render();};
        clearSearch.onclick=()=>{columns.clear(columnView());queries[viewName]=drafts[viewName]='';page=0;render();};
        let distanceOrder=null,radiusTimer=null,renderedRadius,updateRadiusRows=null,rowCache=null;
        const cancelRadius=()=>{
            if(radiusTimer!==null)window.clearTimeout(radiusTimer);
            radiusTimer=null;
        };
        const chartSelection={events:new window.EventTarget()};
        const playerDetails=createPlayerDetails(window,add,cache,currentURL,()=>model,chartSelection);
        const playerTools=createPlayerTools(window,add,{parent:filters,comparisonMeta,cache,base:currentURL,
            world:settingsWorld,selection:chartSelection,checkContext:checkTodayContext,
            redraw:()=>{page=0;render();},
            favoritesChanged:()=>{if(viewName==='favorites')render();},
            toggleFavorites:()=>{view.value=viewName==='favorites'?'players':'favorites';view.onchange();},
            refit:()=>tableFit.rowsChanged()
        });
        const tribeView=createTribeView(window,add,{parent:filters,before:historyBar,cache,base:currentURL,
            profile:()=>profileBase,changeView:()=>{page=0;render();},redraw:()=>render()
        });
        const columnPicker=createColumnPicker(window,add,historyBar,settingsKey,{
            gain:playerTools.gain,clearGain:playerTools.resetGain,
            reorder:()=>{page=0;render();},refit:()=>tableFit.refit()
        });
        // A partial view suspends the filter without changing the player's choice.
        let renderedMinimum=0,minimumRequested=false;
        const pointsFloor=()=>{
            if(todayContextExpired||!model?.complete||!model.coverage.points)return 0;
            const live=window.game_data?.player?.points;
            const current=typeof live==='string'&&/^\d+$/.test(live)?Number(live):live;
            const points=validSnapshotScore(current)&&current>0?current:model.viewerPoints;
            return validSnapshotScore(points)&&points>0?Math.ceil(points/20):0;
        };
        const updateSizeFilter=()=>{
            sizeFilter.hidden=sizeHelp.hidden=viewName==='tribes';
            filterRow.toggleAttribute('data-player-filters',!sizeFilter.hidden);
            renderedMinimum=pointsFloor();
            minimumPoints.disabled=!renderedMinimum;
            minimumPoints.checked=minimumRequested&&!minimumPoints.disabled;
            const cutoff=renderedMinimum.toLocaleString();
            sizeText.textContent=minimumPoints.checked?'≥ '+cutoff+' pts (1/20)':'≥ 1/20 of my points';
            sizeHelp.textContent=renderedMinimum?
                'Show players with at least 1/20 of your points ('+cutoff+' pts). Unknown scores are hidden. Scores can lag and do not confirm attack eligibility.':
                'The size filter needs your points and a complete ranking with player scores.';
            minimumPoints.setAttribute('aria-label','At least 1/20 of my points'+(renderedMinimum?' ('+cutoff+' pts)':''));
            minimumLabel.title=sizeHelp.textContent;
            return !sizeFilter.hidden&&minimumPoints.checked?renderedMinimum:0;
        };
        const render=()=>{
            if(!todayContextExpired&&!checkTodayContext())return;
            syncTribe();syncProfiles();
            cancelRadius();
            renderedRadius=radius.value;updateRadiusRows=null;
            const previousSearch=search;
            const restoreSearchFocus=previousSearch===document.activeElement;
            const caret=restoreSearchFocus?[previousSearch.selectionStart,previousSearch.selectionEnd]:null;
            playerDetails.close();columns.close();dates.hide();output.replaceChildren();comparison.textContent='';updateTribeFilter();updateContinents();
            const minPoints=updateSizeFilter();
            searchRow.hidden=!model;searchRow.style.display=model?'flex':'none';
            tribeStats.hidden=!model||viewName!=='tribes';
            tribeNote.hidden=tribeStats.hidden;
            historyBar.hidden=!model||Boolean(model.partial);compare.disabled=!model?.complete;
            freshness.hidden=!model?.complete;
            if(!model?.complete)columnPicker.hide();
            playerTools.update(model,viewName,todayContextExpired);
            const performance=tribeView.update(model,viewName==='tribes'&&!todayContextExpired,compare.value);
            if(!model){jumpToViewer=null;view.disabled=true;refreshPanelTooltips();return null;}
            const isTribe=viewName==='tribes',isFavorite=viewName==='favorites',preview=!model.complete;
            const source=isTribe?'tribes':'players',max=model.maxima[source];
            view.disabled=false;view.value=viewName;
            if(performance?.loading){
                columnPicker.hide();
                jumpToViewer=null;self.disabled=true;searchRow.hidden=true;searchRow.style.display='none';
                tribeNote.hidden=true;tribeStats.hidden=true;
                comparison.textContent=model.comparisonText;
                return null;
            }
            const allEntries=performance?performance.rows:isFavorite?playerTools.filter(model.rows):model.datasets[source];
            const gain=playerTools.gain();
            const query=queries[viewName].toLowerCase();
            const byDistance=!isTribe&&distanceEnabled.checked;
            const columnState=columns.prepare(columnView(),byDistance,model.includeVillages);
            let maxDistance=validRadius()?radius.valueAsNumber:-1;
            const clipDistance=()=>distanceOrder.rows.filter(row=>row.distance<=maxDistance);
            const members=!isTribe&&tribeOnly?selectedTribe:'';
            const continent=isTribe?'':selectedContinent;
            const matches=row=>(!minPoints||validSnapshotScore(row.points)&&row.points>=minPoints)&&
                (!continent||continentIndex?.players[row.id]?.includes(continent))&&
                (!members||row.tribe?.id===members)&&(!query||row.name.toLowerCase().includes(query)||
                (!isTribe&&row.tribe?.name.toLowerCase().includes(query)));
            let entries,displayState=columnState;
            if(byDistance){
                // Rank the matches first. A Rank filter then selects those positions
                // without renumbering them, even when another column is sorted.
                const filters=preview?[]:[...columnState.filters].filter(([key])=>key!=='rank');
                const rank=columnState.filters.get('rank');
                displayState={...columnState,filters:rank?[['rank',rank]]:[]};
                // Changing the radius clips the same nearest-first order. Neither
                // the membership of a tie nor its rank depends on a larger radius.
                const order=distanceOrder;
                if(!order||order.source!==allEntries||order.distances!==distances||
                    order.minPoints!==minPoints||order.members!==members||order.query!==query||order.continent!==continent||
                    order.filters.size!==filters.length||filters.some(([key,value])=>order.filters.get(key)!==value)){
                    let rows=allEntries.filter(row=>distances.has(row.id)&&matches(row))
                        .map(row=>({...row,distance:distances.get(row.id)}));
                    rows=columns.filterRows(rows,filters);
                    rows.sort((a,b)=>a.distance-b.distance||numericIDs.compare(a.id,b.id));
                    let ranked=0,previous;
                    for(const row of rows){
                        if(model.partial&&row.rank==null)continue;
                        ranked++;
                        row.rank=previous?.distance===row.distance?previous.rank:ranked;
                        previous=row;
                    }
                    distanceOrder={source:allEntries,distances,minPoints,members,query,continent,filters:new Map(filters),rows};
                }
                entries=clipDistance();
            }else entries=minPoints||query||members||continent?allEntries.filter(matches):allEntries;
            if(!preview)entries=playerTools.order(entries,displayState,columns);
            const viewerId=isTribe?viewer?.ally:viewer?.id;
            const identified=viewerId!=null&&String(viewerId)!=='0';
            let viewerIndex;
            let pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.min(page,pages-1);
            if(isTribe)tribeCounts[1].previousElementSibling.textContent=performance?'Members':'Players listed';
            if(performance){
                tribeCounts[0].textContent=allEntries.length.toLocaleString();
                tribeCounts[1].textContent=allEntries.reduce((n,row)=>n+row.members,0).toLocaleString();
                tribeCounts[2].textContent=performance.unaffiliated.toLocaleString();
                tribeNote.textContent='Performance uses the public player roster when available. Choose the arrow next to a tribe for membership and score details.';
                comparison.textContent=performance.previousAt?'Since '+compactComparisonDate(performance.previousAt)+
                    (model.tribeReference?.saved===false?' (not saved)':''):'';
            }else if(isTribe){
                tribeCounts[0].textContent=allEntries.length.toLocaleString();
                tribeCounts[1].textContent=(model.rows.length-model.unaffiliated).toLocaleString();
                tribeCounts[2].textContent=model.unaffiliated.toLocaleString();
                tribeNote.textContent=`Totals sum listed contributors' records. Dates may differ. Changes include membership changes. ${model.unaffiliated} unaffiliated player${model.unaffiliated===1?'':'s'} excluded.${preview?' Tribe sums and player counts are provisional.':''}`;
            }
            const filtered=Boolean(minPoints||query||byDistance||columns.hasFilters(columnView())||(!isTribe&&(selectedContinent||tribeOnly&&selectedTribe)));
            searchCount.hidden=!filtered;
            search.style.paddingRight=filtered?'6.5em':'';
            clearSearch.setAttribute('aria-label',columns.hasFilters(columnView())?'Clear search and column filters':'Clear search');
            if(!performance)comparison.textContent=preview?'Changes: — · Incomplete preview':model.comparisonText;
            const controls=add('div',undefined,output);controls.dataset.role='pagination';controls.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;';
            const tableScroll=add('div',undefined,output);tableScroll.dataset.role='ranking-scroll';tableScroll.style.cssText='overflow-x:auto;max-width:100%;';
            let empty;
            function updateCount(){
                searchCount.textContent=filtered?`${entries.length}/${allEntries.length}`:'';
                searchCount.setAttribute('aria-label',`${entries.length} of ${allEntries.length} ${isTribe?'tribes':'players'} shown`);
                const message=performance&&!allEntries.length?'No affiliated players in this reading.':
                    isFavorite&&!allEntries.length?'No favorites in this ranking. Star a player in the Players view to follow them.':
                    byDistance&&maxDistance<0?'Enter a distance from 0 to 1413 fields.':
                    !entries.length?`No matching ${isTribe?'tribes':'players'}. Clear the search or adjust the filters.`:'';
                if(message){
                    empty??=add('p',undefined,output);
                    empty.textContent=message;
                }else if(empty){empty.remove();empty=null;}
            }
            updateCount();
            const table=add('table',undefined,tableScroll);table.dataset.role='ranking-table';table.className='vis';if(byDistance)table.dataset.distance='true';table.style.width='100%';
            const head=add('thead',undefined,table),hr=add('tr',undefined,head);
            if(performance)table.dataset.tribes='performance';
            const provisional=model.partial&&!isTribe;
            const rankTitle=provisional?(byDistance?'Provisional distance rank':'Provisional rank'):'Rank';
            const headers=performance?tribeView.headers:isTribe?[['rank','Rank'],['name','Tribe']]:[['rank',rankTitle],['points','Points'],['name','Player']];
            if(!performance){
                if(byDistance)headers.push(['distance','Distance']);
                if(!isTribe)headers.push(['tribe','Tribe']);
                headers.push(['total','Combined'],['loot','Plundered'],['villages','Villages plundered'],['scavenge','Scavenged']);
                if(isTribe)headers.push(['members',preview?'Players loaded':'Players listed']);
                else headers.push(['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']);
            }
            if(!preview)columnPicker.bind(columnView(),headers,columnState,table);
            for(const [key,title] of headers){
                const help=!performance&&Object.hasOwn(DEFEATED_PATHS,key)?model.odHint:'';
                columns.header(hr,columnState,key,title,preview||key==='villages'&&!model.includeVillages,help,gain);
            }
            let selfRow=null;
            const link=(cell,record,screen)=>{
                cell.classList.add('nowrap','sg-name');
                if(!record?.href){cell.textContent='—';return;}
                const name=add(todayContextExpired?'span':'a',record.name,cell);
                if(!todayContextExpired)name.href=gameURL(profileBase,{screen,id:record.id});
                name.classList.add(...(record.classes||[]));
            };
            const number=(row,key)=>{
                if(!preview)return row[key].toLocaleString();
                if(isTribe)return '≥ '+row[key].toLocaleString();
                if(key!=='total'&&row.pending?.[key])return model.partial?'—':'…';
                return (key==='total'&&row.pending?.total?'≥ ':'')+row[key].toLocaleString();
            };
            const metric={total:'Total resources',loot:'Plundered resources',scavenge:'Scavenged resources',villages:'Villages plundered',
                points:'Player points',oda:'Opponents defeated attacking',odd:'Opponents defeated defending',ods:'Opponents defeated supporting',odTotal:'Total opponents defeated'};
            const change=(cell,row,kind)=>{
                const delta=(PLAYER_SNAPSHOT_SCORES.includes(kind)?model.scoreChanges:model.changes?.[source])?.get(String(row.id));if(!delta)return;
                const value=delta[kind==='rank'?'rankDelta':kind+'Delta'];
                const score=PLAYER_SNAPSHOT_SCORES.includes(kind);
                if(score&&!Number.isSafeInteger(value))return;
                const text=delta.isNew?'New':kind==='rank'?(value>0?'↑'+value.toLocaleString():value<0?'↓'+(-value).toLocaleString():'='):(value>0?'+':'')+value.toLocaleString();
                const label=delta.isNew?'New entry since the selected baseline':kind==='rank'?(value>0?`Rank improved by ${value}`:value<0?`Rank fell by ${-value}`:'Rank unchanged'):`${metric[kind]} changed by ${value>0?'+':''}${value.toLocaleString()}`;
                const indicator=add('small',' '+text,cell);indicator.dataset.role=kind+'-change';indicator.setAttribute('aria-label',label);indicator.style.cssText='display:block;font-weight:normal;white-space:nowrap;';
                if(value===0)indicator.dataset.unchanged='true';
                if(kind===gain&&!delta.isNew)indicator.dataset.gain='true';
                if((kind==='rank'||score||kind===gain)&&!delta.isNew&&value!==0)indicator.style.color=value>0?'#006400':'#b00020';
            };
            const recordCell=(row,key,label,tr)=>{
                const cell=add('td',number(row,key),tr);
                cell.classList.add('nowrap','sg-resource');
                if(!preview){
                    const comparison=max[key]===0?'Leader percentage unavailable':
                        percentage(row[key],max[key])+(isTribe?' of tribe leader':' of player leader');
                    dates.attach(cell,label,isTribe?'Mixed dates':row[key+'Date'],comparison);
                }else if(!isTribe&&!row.pending?.[key])dates.attach(cell,label,row[key+'Date']);
                change(cell,row,key);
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
            // Sorting, narrowing the radius and paging back often show the same
            // players. Retain at most two pages of rows for the current comparison.
            if(!rowCache||rowCache.model!==model||rowCache.view!==viewName||rowCache.byDistance!==byDistance||rowCache.gain!==gain||
                rowCache.changes!==model.changes||rowCache.scores!==model.scoreChanges||rowCache.stopped!==model.stopped){
                rowCache={model,view:viewName,byDistance,gain,changes:model.changes,scores:model.scoreChanges,stopped:model.stopped,rows:new Map()};
            }
            function drawRows(){
                playerDetails.close();tribeView.close();
                selfRow=null;
                const body=document.createElement('tbody');
                const retained=rowCache.rows;
                for(const row of entries.slice(page*pageSize,(page+1)*pageSize)){
                    const cached=retained.get(row);
                    if(cached){
                        retained.delete(row);retained.set(row,cached);body.append(cached);
                        if(identified&&String(row.id)===String(viewerId))selfRow=cached;
                        continue;
                    }
                    const tr=add('tr',undefined,body);
                    retained.set(row,tr);
                    if(isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');tr.tabIndex=-1;selfRow=tr;}
                    else if(!isTribe&&viewer&&row.id===String(viewer.id)){tr.className='lit';tr.setAttribute('aria-label','Your player');tr.tabIndex=-1;selfRow=tr;}
                    else if(!isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.tribe?.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');}
                    const rankCell=add('td',(preview&&!provisional)||row.rank==null?'—':String(row.rank),tr);if(!byDistance&&!performance)change(rankCell,row,'rank');
                    if(!isTribe)scoreCell(row,'points',tr);
                    const nameCell=add('td',undefined,tr);
                    link(nameCell,row,isTribe?'info_ally':'info_player');
                    if(performance){
                        tribeView.draw(tr,nameCell,row);
                        continue;
                    }
                    if(!isTribe&&!preview){
                        playerDetails.attach(nameCell,row);
                        playerTools.attach(rankCell,row);
                    }
                    if(byDistance){
                        const distance=add('td',row.distance.toFixed(2),tr);
                        distance.dataset.role='distance';distance.style.textAlign='right';
                    }
                    if(!isTribe)link(add('td',undefined,tr),row.tribe,'info_ally');
                    const total=add('td',undefined,tr);total.classList.add('nowrap','sg-resource');
                    const amount=add('strong',number(row,'total'),total);
                    if(!preview)add('span',' ('+percentage(row.total,max.total)+')',amount);
                    change(total,row,'total');
                    recordCell(row,'loot','Plundered',tr);
                    const villagePending=preview&&!isTribe&&row.pending?.villages;
                    const villageText=!model.includeVillages?'Not loaded':villagePending?(model.partial?'—':'…'):(preview&&isTribe?'≥ ':'')+row.villages.toLocaleString();
                    const villageDetail=!model.includeVillages?'Village counts not loaded.':villagePending?(model.partial?'Village record unavailable.':'Village record pending.'):isTribe?`Members' village records: ${row.villages.toLocaleString()} · Mixed dates.`:`Village record: ${row.villages.toLocaleString()} · ${row.villagesDate}`;
                    const villages=add('td',villageText,tr);villages.classList.add('nowrap');villages.setAttribute('aria-label',villageDetail);
                    if(!isTribe&&model.includeVillages&&!villagePending)dates.attach(villages,'Villages plundered',row.villagesDate);
                    if(model.includeVillages)change(villages,row,'villages');
                    recordCell(row,'scavenge','Scavenged',tr);
                    if(isTribe)add('td',String(row.members),tr);
                    else for(const key of Object.keys(DEFEATED_PATHS))scoreCell(row,key,tr);
                }
                while(retained.size>pageSize*2)retained.delete(retained.keys().next().value);
                if(!isTribe&&!preview)playerTools.syncRows(body);
                if(table.tBodies.length)table.tBodies[0].replaceWith(body);
                else table.append(body);
                if(!preview)columnPicker.apply(table);
            }
            drawRows();
            const browse=add('div',undefined,controls);browse.style.cssText='display:flex;align-items:center;gap:5px;white-space:nowrap;flex-wrap:wrap;';
            const prev=add('button','Previous',browse);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>navigate(page-1);
            const next=add('button','Next',browse);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>navigate(page+1);
            const sizeLabel=add('label',' Per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';size.name='sg-page-size';
            size.setAttribute('aria-label',isTribe?'Tribes per page':'Players per page');
            for(const count of [25,50,100,250]){const option=add('option',String(count),size);option.value=String(count);}size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;saveSettings();navigate(0,true);}};
            const jump=add('form',undefined,browse);jump.dataset.role='page-jump';jump.style.cssText='display:flex;gap:4px;align-items:center;';jump.autocomplete='off';
            const jumpLabel=add('label',preview&&!model.partial?'Preview page':'Page',jump),input=add('input',undefined,jumpLabel);input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.name='sg-page-number';input.autocomplete='off';input.style.width='4.4em';
            input.setAttribute('aria-label','Go to page');
            const pageCount=add('span','/ '+pages,jump);
            const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
            browse.append(next);
            for(const button of [prev,next]){
                button.setAttribute('aria-label',button.textContent+' page');
                button.textContent='';
                add('span',button===prev?'‹ Prev':'Next ›',button);
            }
            function updateSelf(){
                viewerIndex=identified?entries.findIndex(row=>row.id===String(viewerId)):-1;
                const viewerHidden=identified&&viewerIndex<0&&allEntries.some(row=>row.id===String(viewerId));
                self.textContent=isTribe?'Find my tribe':'Find me';self.disabled=viewerIndex<0;if(!self.disabled)clearPanelTooltip(self);else self.removeAttribute('title');
                if(self.disabled)self.title=viewerHidden?`${isTribe?'Your tribe':'Your player'} is hidden by the current filters.`:isTribe?(!viewer?.ally||String(viewer.ally)==='0'?'Current tribe identity is unavailable.':preview?'Your tribe has not loaded yet.':'Your tribe is not listed in these records.'):(viewer?.id==null?'Current player identity is unavailable.':preview?'Your player has not loaded yet.':'Your player is not listed in these records.');
            }
            updateSelf();
            jumpToViewer=()=>{
                if(viewerIndex<0)return;
                const row=navigate(Math.floor(viewerIndex/pageSize));
                row?.scrollIntoView?.({block:'center',behavior:'smooth'});row?.focus({preventScroll:true});
            };
            if(search.value!==drafts[viewName])search.value=drafts[viewName];search.placeholder=isTribe?'Tribe tag':'Player or tribe';
            search.setAttribute('aria-label',isTribe?'Search by tribe tag':'Search by player or tribe');
            clearSearch.disabled=!drafts[viewName]&&!queries[viewName]&&!columns.hasFilters(columnView());
            const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
            jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();const value=Number(input.value);if(!input.value.trim()||!Number.isInteger(value)||value<1||value>pages){error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}navigate(value-1);};
            if(restoreSearchFocus){search.focus({preventScroll:true});if(caret[0]!==null)search.setSelectionRange(Math.min(caret[0],search.value.length),Math.min(caret[1],search.value.length));}
            // Keep the sorted/filtered list, heading controls and table attached
            // when only the page or page size changes.
            function navigate(target,resized=false){
                if(!table.isConnected||syncVillage())return;
                columns.close();dates.hide();error.textContent='';
                if(resized)pages=Math.max(1,Math.ceil(entries.length/pageSize));
                target=Math.max(0,Math.min(pages-1,target));
                if(target!==page||resized){
                    page=target;drawRows();tableFit.rowsChanged();
                    prev.disabled=page===0;next.disabled=page+1>=pages;
                    input.max=String(pages);pageCount.textContent='/ '+pages;
                }
                input.value=String(page+1);
                return selfRow;
            }
            // A number field commits on blur between pointer-down and click.
            // Keep the pressed header or page control mounted through that commit.
            if(byDistance)updateRadiusRows=()=>{
                renderedRadius=radius.value;
                maxDistance=validRadius()?radius.valueAsNumber:-1;
                radius.setAttribute('aria-invalid',String(maxDistance<0));
                entries=clipDistance();
                if(!preview)entries=playerTools.order(entries,displayState,columns);
                updateCount();updateSelf();navigate(0,true);refreshPanelTooltips();
            };
            const sorted=headers.find(([key])=>key===(gain||columnState.key));
            const toggle=add('button',preview?'Columns':'Sort & filter · '+(sorted?.[1]||'Rank')+(gain?' gains ↓':columnState.direction==='asc'?' ↑':' ↓')+
                (columnState.filters.size?' · '+columnState.filters.size+' active':''),tableScroll);
            toggle.type='button';toggle.dataset.role='stack-controls';toggle.hidden=true;
            tableScroll.prepend(toggle);
            tableFit.measure(table,headers,toggle);refreshPanelTooltips();return selfRow;
        };
        only.onchange=()=>{tribeOnly=only.checked;page=0;saveSettings();render();};
        continentSelect.onchange=()=>{selectedContinent=continentSelect.value;page=0;render();};
        minimumPoints.onchange=()=>{
            minimumRequested=minimumPoints.checked;
            page=0;render();scheduleWorldAvailability();
        };
        distanceEnabled.onchange=()=>{
            page=0;render();
            if(!radius.disabled){scheduleWorldAvailability();radius.focus();radius.select();}
        };
        const flushRadius=()=>{
            cancelRadius();
            if(panel.isConnected&&!syncVillage()&&!radius.disabled&&radius.value!==renderedRadius)updateRadiusRows?.();
        };
        radius.oninput=()=>{
            cancelRadius();
            radius.setAttribute('aria-invalid',String(!validRadius()));
            if(radius.value!==renderedRadius)radiusTimer=window.setTimeout(flushRadius,175);
        };
        radius.onchange=flushRadius;
        radius.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();flushRadius();}};
        tribeSelect.onchange=()=>{selectedTribe=tribeSelect.value;page=0;saveSettings();render();};
        view.onchange=()=>{
            if(!model||!['players','tribes','favorites'].includes(view.value))return;
            viewName=view.value;page=0;saveSettings();render();
            if(!radius.disabled||minimumPoints.checked)scheduleWorldAvailability();
        };
        let comparisonEpoch=0;
        function applyComparison(){
            const target=model,version=++comparisonEpoch;
            if(!target?.complete)return;
            const selected=compare.value;
            // Each complete model has immutable observations. Reuse its deltas
            // until a new full/quick save or a cleanup installs a new model.
            const memo=target.comparisons??=new Map();
            function calculate(records,stats){
                const reference=selected==='full'?(target.statsLoadedAt>target.loadedAt?
                    {loadedAt:target.loadedAt,rows:target.fullRows,tribeSnapshot:target.fullTribeSnapshot}:target.previous):stats;
                // Older timed observations separated the roster from scores.
                // Rejoin by ID only when the two timestamps actually match.
                let tribeReference=reference;
                if(selected!=='full'&&stats){
                    tribeReference={loadedAt:stats.loadedAt};
                    if(stats.loadedAt===records?.loadedAt){
                        tribeReference.rows=records.rows;
                        tribeReference.scores=stats.rows;
                    }
                }
                const result={rows:target.rows,tribeReference};
                compareRankingSources(result,records,stats);
                if(selected!=='full'&&!records&&!stats)result.comparisonText='No matching history for this period';
                memo.set(selected,result);
                return result;
            }
            if(selected==='full'&&!memo.has(selected))calculate(target.previous,target.fullScoreBaseline);
            if(memo.has(selected)){Object.assign(target,memo.get(selected));return;}
            target.changes=null;target.scoreChanges=null;target.tribeReference=null;target.comparisonText='Reading history…';target.odHint='';
            const valid=()=>panel.isConnected&&version===comparisonEpoch&&model===target;
            const pending=target.pendingPeriods??=new Map();
            if(!pending.has(selected)){
                pending.set(selected,Promise.resolve().then(()=>cache.readHistory(currentURL,{
                    includeVillages:target.includeVillages,days:Number(selected),
                    fullLoadedAt:target.loadedAt,statsLoadedAt:target.statsLoadedAt,currentRows:target.rows
                })).then(({records,stats})=>calculate(records,stats)).finally(()=>pending.delete(selected)));
            }
            pending.get(selected).then(result=>{
                if(!valid())return;
                Object.assign(target,result);updateSnapshotInfo();render();
            }).catch(()=>{
                if(!valid())return;
                target.comparisonText='Could not read saved history';render();
            });
            return true;
        }
        compare.onchange=()=>{
            if(!model?.complete)return;
            saveSettings();
            // The chosen period determines the entire order in Biggest gains.
            if(playerTools.gain()||tribeView.active())page=0;
            const waiting=applyComparison();
            updateSnapshotInfo();
            if(waiting&&!playerTools.gain()&&!tribeView.active()){
                if(rowCache){
                    rowCache.rows.clear();
                    rowCache.changes=rowCache.scores=null;
                }
                comparison.textContent=model.comparisonText;
                for(const delta of output.querySelectorAll('small[data-role$="-change"]'))delta.remove();
            }else render();
        };
        // A saved Full can follow an unsaved Full. Keep that reference only in
        // this panel, tied to the exact mode and new Full across local restores.
        const unsavedBaselines=new Map();
        const install=prepared=>{
            model=prepared;distanceOrder=null;
            if(model.complete){
                if(model.loadedAt>=unsavedPartials.get(model.includeVillages)?.loadedAt)unsavedPartials.delete(model.includeVillages);
                if(partialResult&&model.loadedAt>=partialResult.loadedAt&&model.includeVillages===partialResult.includeVillages)setPartial(null);
                const target=pendingSave?.source;
                if(target?.includeVillages===model.includeVillages&&
                    (model.loadedAt>target.loadedAt||model.loadedAt===target.loadedAt&&model.statsLoadedAt>target.statsLoadedAt))pendingSave=null;
                if(model.saveNotice||lastComplete?.saveNotice===cacheNotice.textContent)notice(model.saveNotice||'');
                if(model.saved&&model.previous?.saved===false)unsavedBaselines.set(model.includeVillages,{loadedAt:model.loadedAt,previous:model.previous});
                else unsavedBaselines.delete(model.includeVillages);
                refreshReport.setSnapshot(model);
                model.fullScoreBaseline=fullScoreBaseline(model);
                lastComplete=model;
                if(partialResult&&!preferComplete)model=preparePartial();
            }
            diagnostics.show(model);applyComparison();updateSnapshotInfo();updateToday();render();updateActions();
        };
        function preparePartial(){
            const {rows,includeVillages,loadedAt}=partialResult;
            const stats=lastComplete?.includeVillages===includeVillages&&lastComplete.statsLoadedAt>=loadedAt?lastComplete:null;
            const {players,verified}=provisionalRanking(rows);
            const visible=stats?overlayScores(players,stats.rows):players;
            return prepare(visible,{partial:true,verified,stopped:true,complete:false,saved:false,loadedAt,
                statsLoadedAt:stats?.statsLoadedAt??null,includeVillages});
        }
        function displayPartial(){
            install(preparePartial());
        }
        showPartial.onclick=()=>{
            if(showPartial.disabled||!panel.isConnected||!partialResult||!lastComplete)return;
            page=0;
            preferComplete=Boolean(model?.partial);
            if(preferComplete)install(lastComplete);
            else displayPartial();
        };
        const stop=()=>{
            clearTicker();refreshReport.cancel();
            controller?.abort();todayController?.abort();continentController?.abort();editionControls.abort();
            if(panel.isConnected&&todayPhase==='loading')setToday('unavailable',null,'Today loading was cancelled.');
        };
        cancel.onclick=stop;
        close.onclick=()=>{editionControls.close();dispose();panel.remove();};
        const readMap=async signal=>{
            await waitForPanelPace(signal);aborted(signal);
            const index=await continentLoader({url:new URL('/map/village.txt',currentURL).href,fetch:sharedFetch,signal,pace:()=>waitForPanelPace(signal)});
            aborted(signal);checkActiveGameAccess(document);return index;
        };
        // Keep only completed data from the latest collection in this panel.
        // Partial reads, cancelled writes and superseded snapshots are never queued.
        function retainSave(signal,source,parts){
            if(signal.aborted||!panel.isConnected)return;
            pendingSave??={startedAt:collectionStarts.get(signal),source};
            Object.assign(pendingSave,parts);
        }
        async function saveRanking(action,source,signal){
            const {rows,loadedAt,includeVillages,tribeSnapshot}=source;
            const options={signal,startedAt:collectionStarts.get(signal),includeVillages,tribeRoster:tribeSnapshot?.roster};
            if(action==='quick'){
                await cache.writeQuick(currentURL,rows,source.statsLoadedAt,{...options,fullLoadedAt:loadedAt});
            }else{
                const written=await cache.write(currentURL,rows,loadedAt,{...options,complete:true});
                if(written&&Object.hasOwn(written,'previous')){
                    const stored=matchingPrevious({complete:true,includeVillages,previous:written.previous});
                    const local=source.previous;
                    const useLocal=local?.saved===false&&local.loadedAt<loadedAt&&local.loadedAt>(stored?.loadedAt||0);
                    source.previous=useLocal?local:stored;
                }
            }
            source.saved=true;
            tabs.send(action);
        }
        async function saveTribeMap(source,signal){
            if(!cache.writeTribeMap||!source.tribeSnapshot?.positions)return;
            const {loadedAt,positions}=source.tribeSnapshot;
            try{
                // false means the matching observation is no longer available.
                source.tribeMapUnsaved=!await cache.writeTribeMap(currentURL,{includeVillages:source.includeVillages,loadedAt,positions,signal});
            }catch{
                source.tribeMapUnsaved=true;
                retainSave(signal,source,{tribe:true});
            }
        }
        async function publishMap(index,loadedAt,signal,ranking,source=ranking){
            ++continentVersion;
            refreshReport.stage('saving');
            let failure;
            try{
                await continentCache.write(currentURL,index,loadedAt,{signal,startedAt:collectionStarts.get(signal)});
                // A map-only refresh must never change historical ownership.
                // A failed optional history write does not invalidate the saved map.
                if(source?.tribeSnapshot&&index.positions&&!signal.aborted){
                    source.tribeSnapshot={...source.tribeSnapshot,positions:index.positions};
                    if(source.saved)await saveTribeMap(source,signal);
                }
                tabs.send('map');refreshReport.finish();
            }catch(error){
                failure=error;
                refreshReport.finish(error);
                if(error.code==='STALE_MAP_SNAPSHOT')pendingSync.add('map');
                else retainSave(signal,source,{map:{index,loadedAt}});
            }
            if(!panel.isConnected)return !failure;
            if(!failure)mapWarning.remove();
            // Do not change distances or clear filters for a cancelled or
            // superseded map. Quick statistics have already committed separately.
            if(!failure||(!signal.aborted&&failure.code!=='STALE_MAP_SNAPSHOT')){
                continentIndex={...index,loadedAt};continentPhase='ready';continentError='';page=0;
            }
            if(ranking)install(ranking);
            else {updateSnapshotInfo();render();}
            if(failure){
                if(signal.aborted)throw failure;
                continentError='Not saved: '+failure.message;
                syncMapStatus();
            }
            return !failure;
        }
        retrySave.onclick=async()=>{
            if(!panel.isConnected||!pendingSave||retrySave.disabled||isBusy()||restoring)return;
            const job=pendingSave;
            saveController=new AbortController();
            const {signal}=saveController;
            // Keep the original start for the cross-tab ordering checks. This
            // operation has no network path and never touches world admission.
            collectionStarts.set(signal,job.startedAt);
            updateActions();
            try{
                if(job.primary){
                    const source={...job.source,saveNotice:null,comparisons:null,pendingPeriods:null};
                    if(job.primary==='quick')source.previous=lastComplete.previous;
                    await saveRanking(job.primary,source,signal);
                    if(job.primary==='full')refreshReport.updateSave(job.startedAt,'primary');
                    else if(!job.map)refreshReport.updateSave(job.startedAt,'staleMap');
                    if(signal.aborted)return;
                    unsavedRankings.delete(source.includeVillages);
                    status.textContent=job.primary==='full'?'Ranking saved.':'Statistics saved.';
                    job.source=source;
                    job.primary=null;
                    install(source);
                    // The map may already have committed after the Full write failed.
                    if(source.tribeSnapshot?.positions)job.tribe=true;
                }
                if(job.map){
                    const {index,loadedAt}=job.map;
                    job.map=null;
                    const saved=await publishMap(index,loadedAt,signal,null,job.source);
                    if(signal.aborted)return;
                    refreshReport.updateSave(job.startedAt,saved?'map':job.map?'storage':'staleMap');
                }else if(job.tribe){
                    job.tribe=false;
                    await saveTribeMap(job.source,signal);
                    if(!signal.aborted)render();
                }
                if(!job.map&&!job.tribe)pendingSave=null;
            }catch(error){
                if(signal.aborted)return;
                if(error.code==='STALE_RANKING_SNAPSHOT'){
                    pendingSave=null;
                    refreshReport.updateSave(job.startedAt,'stale');
                    status.textContent='Saved ranking changed.';
                    await restoreCached(false,true,'stale');
                }else status.textContent='Could not save locally. Check browser storage and try again.';
            }finally{
                saveController=null;
                if(panel.isConnected)updateActions();
            }
        };
        const refreshContinents=async(runController,active,source)=>{
            ++continentVersion;continentPhase='loading';continentError='';syncMapStatus();
            try{
                const index=await readMap(runController.signal);
                if(!active())return 'cancelled';
                const saved=await publishMap(index,Date.now(),runController.signal,null,source);
                return saved?'saved':'unsaved';
            }catch(error){
                refreshReport.finish(error);
                if(active()||panel.isConnected&&runController.signal.aborted){
                    continentPhase=continentIndex?'ready':'idle';
                    continentError=(continentIndex?'Stale · ':'')+(runController.signal.aborted?'Continent loading cancelled.':'Continent load failed: '+error.message);
                }
                return runController.signal.aborted?'cancelled':'failed';
            }
            finally{if(panel.isConnected){if(continentPhase==='loading')continentPhase=continentIndex?'ready':'idle';syncMapStatus();}}
        };
        quick.onclick=async()=>{
            if(isBusy()||worldBlocked()||!panel.isConnected||!quickReady()||!approved('quick'))return;
            const run=controller=new AbortController();
            notice('');updateActions();
            try{await refreshSavedPlayers(run,++epoch,false);}
            finally{
                if(collection)await leaveCollection();
                if(controller===run)controller=null;
                if(panel.isConnected)updateActions();
            }
        };
        // Full can still use its six scheduled exports on the verified saved
        // roster. Share Quick's preflight, strict joins, writes and cancellation.
        async function refreshSavedPlayers(run,version,fallback,retryIn=0){
            const source=lastComplete,signal=run.signal;
            const active=()=>panel.isConnected&&version===epoch&&controller===run&&!signal.aborted;
            const prefix=fallback?'Ranking incomplete. Quick Refresh · ':'';
            const progress=name=>{if(active())status.textContent=prefix+'Refreshing '+name+'…';};
            if(fallback){refreshReport.fallback();progress('saved players');}
            let committed=false;
            try{
                if(retryIn>0){
                    const until=window.performance.now()+retryIn;
                    while(retryIn>0){
                        await pause(Math.ceil(retryIn),signal);
                        retryIn=until-window.performance.now();
                    }
                }
                if(needsPanelPace())await waitForPanelPace(signal);
                try{
                    await cache.checkQuick(currentURL,{includeVillages:source.includeVillages,fullLoadedAt:source.loadedAt,signal});
                }catch(error){
                    if(signal.aborted)throw error;
                    pendingSync.add('scores');
                    if(fallback)throw error;
                    notice('Saved ranking changed or is unavailable. No hourly refresh used. '+error.message);
                    return;
                }
                aborted(signal);
                if(!active()||!modeMatches())return;
                worldPage(signal);
                if(!fallback)await claimWorldRefresh(signal,'quick');
                const {rows,tribeRoster}=await collectPlayerScores(source.fullRows,{
                    signal,pace:()=>waitForPanelPace(signal),fetch:sharedFetch,url:currentURL,progress,strict:true
                });
                if(!rows.some(row=>PLAYER_SNAPSHOT_SCORES.some(key=>validSnapshotScore(row[key])))){
                    throw new Error('The public files contain no scores for the saved players.');
                }
                progress('village map');refreshReport.stage('map');
                const index=await readMap(signal);
                if(!active())return;
                const loadedAt=Date.now();
                progress('saved statistics');refreshReport.stage('saving');
                const ranking=prepare(rows,{complete:true,cached:source.cached,loadedAt:source.loadedAt,saved:false,includeVillages:source.includeVillages,
                    previous:source.previous,fullRows:source.fullRows,statsLoadedAt:loadedAt,tribeSnapshot:{roster:tribeRoster,loadedAt}});
                collection?.check?.();
                try{await saveRanking('quick',ranking,signal);}
                catch(error){
                    if(error.code!=='STALE_RANKING_SNAPSHOT')retainSave(signal,ranking,{primary:'quick',map:{index,loadedAt}});
                    throw error;
                }
                committed=true;refreshReport.primary(true);
                if(!panel.isConnected||epoch!==version||controller!==run)return;
                if(signal.aborted){
                    install(ranking);
                    showCollectionResult('Statistics saved.','Map update cancelled.');
                    return;
                }
                const mapSaved=await publishMap(index,loadedAt,signal,ranking);
                if(panel.isConnected&&epoch===version){
                    const count=rows.length.toLocaleString()+(rows.length===1?' player':' players');
                    if(mapSaved)status.textContent='Updated statistics and map · '+count;
                    else showCollectionResult('Statistics saved.','Map not saved.',' '+count);
                }
            }catch(error){
                refreshReport.finish(error);
                if(error.code==='STALE_RANKING_SNAPSHOT')pendingSync.add('scores');
                if(panel.isConnected&&epoch===version){
                    if(committed)showCollectionResult('Statistics saved.','Map save interrupted.');
                    else status.textContent=(signal.aborted?'Quick Refresh cancelled.':'Quick Refresh failed. '+error.message)+' Saved data unchanged.';
                }
            }
        }
        continentRefresh.onclick=async()=>{
            if(isBusy()||worldBlocked()||!panel.isConnected)return;
            if(EDITION.worldRefreshInterval&&!lastComplete){continentError='Load rankings first; their collection includes map data.';syncMapStatus();return;}
            if(!approved('map'))return;
            const runController=new AbortController();continentController=runController;updateActions();
            const active=()=>panel.isConnected&&continentController===runController&&!runController.signal.aborted;
            try{
                if(needsPanelPace())await waitForPanelPace(runController.signal);
                worldPage(runController.signal);
                if(EDITION.worldRefreshInterval)await claimWorldRefresh(runController.signal,'map');
                await refreshContinents(runController,active);
            }catch(error){
                if(panel.isConnected){continentError=error.message;syncMapStatus();}
            }finally{
                if(collection)await leaveCollection();
                if(continentController===runController)continentController=null;
                if(panel.isConnected)updateActions();
            }
        };
        const startToday=async()=>{
            if(isBusy()||!panel.isConnected||serverPause.blocked()||!checkTodayContext())return;
            const runEpoch=epoch,token=++todayEpoch,runController=new AbortController();todayController=runController;todayEnabled=true;setToday('loading');updateActions();
            const current=()=>panel.isConnected&&epoch===runEpoch&&todayEpoch===token&&todayController===runController&&!runController.signal.aborted;
            try{
                if(needsPanelPace())await waitForPanelPace(runController.signal);
                aborted(runController.signal);
                if(acquireCollection)await enterCollection(runController.signal);
                if(!checkTodayContext())return;
                const data=await todayLoader({url:window.location.href,delay:requestDelay,fetch:fetchToday,onServerDay,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                if(current())setToday('ready',data);
            }catch(error){
                // Cancel already settled the display and replayed the pending page score.
                if(current())setToday('unavailable',null,error.message);
            }
            finally{
                if(collection)await leaveCollection();
                if(todayController===runController)todayController=null;
                if(panel.isConnected&&epoch===runEpoch&&todayEpoch===token)updateActions();
            }
        };
        todayRefresh.onclick=startToday;
        async function resourceReference(includeVillages,signal){
            if(!lastComplete||lastComplete.includeVillages!==includeVillages)return lastComplete?.fullRows;
            // Keep the selected ranking on screen. Only shared resource coverage
            // can come from the other setting, including a newer unsaved Full.
            const local=unsavedRankings.get(!includeVillages);
            const fullAfter=Math.max(lastComplete.loadedAt,local?.loadedAt??0);
            const other=await cache.read(currentURL,{includeVillages:!includeVillages,fullAfter,signal});
            if(other?.loadedAt>fullAfter)return other.rows;
            return local?.loadedAt>lastComplete.loadedAt?local.rows:lastComplete.fullRows;
        }
        const startLoad=async()=>{
            if(isBusy()||worldBlocked()||!panel.isConnected||!approved('full'))return;
            const runEpoch=++epoch,runIncludeVillages=includeVillages.checked;notice(lastComplete?.saveNotice||'');refreshing=Boolean(lastComplete);
            const todayToken=++todayEpoch,todayValues=new Map();let todayFailed=false;setToday('loading');
            controller=new AbortController();const runController=controller,startedAt=window.performance.now();updateActions();updateSnapshotInfo();
            const elapsed=()=>formatDuration(window.performance.now()-startedAt);let progressText=refreshing?'Refreshing rankings.':'Starting ranking load.';
            const ownsPanel=()=>panel.isConnected&&epoch===runEpoch&&controller===runController;
            const active=()=>ownsPanel()&&!runController.signal.aborted;
            // Keep the previous verified result separate from live previews.
            // A retry can stop before it produces a replacement.
            let priorPartial=null;
            const stopped=(error,discardPreview=false)=>{
                refreshReport.finish(error);
                if(!ownsPanel())return;
                if(!lastComplete&&priorPartial){
                    setPartial(priorPartial);
                    displayPartial();
                }else if(!lastComplete&&discardPreview){
                    model=null;distanceOrder=null;
                    diagnostics.show(null);render();
                }else if(model&&!model.complete)model.stopped=true;
                updateSnapshotInfo();
                const retained=model?.partial?' Previous partial results remain displayed.':
                    lastComplete?' Previous complete snapshot remains displayed.':
                    model?' Incomplete preview remains displayed. No complete snapshot was saved.':'';
                const reason=runController.signal.aborted?`Cancelled after ${elapsed()}.`:
                    discardPreview?'No verified rows remain after checking the ranking. No ranking was saved.':
                    `No ranking produced after ${elapsed()}. ${error.message}`;
                status.textContent=reason+retained;
            };
            const updateStatus=()=>{if(active())status.textContent=`${progressText} Elapsed: ${elapsed()}.`;};
            clearTicker();ticker=window.setInterval(updateStatus,1000);updateStatus();
            try {
                const signal=runController.signal;
                if(needsPanelPace())await waitForPanelPace(signal);
                const url=worldPage(signal);
                let previousResources;
                // A tab can miss a notification while suspended. Reconcile
                // with storage before committing the hourly start.
                if(EDITION.worldRefreshInterval){
                    progressText='Checking saved rankings.';updateStatus();
                    await restoreCached(false,true,null,runController);
                    aborted(signal);
                    if(!active())return;
                    if(rankingReadError)throw new Error('Could not verify the saved ranking. No hourly refresh used');
                    try{previousResources=await resourceReference(runIncludeVillages,signal);}
                    catch(error){throw new Error('Could not verify the saved resource records. No hourly refresh used',{cause:error});}
                    aborted(signal);
                    if(!active())return;
                    refreshing=Boolean(lastComplete);
                    await claimWorldRefresh(signal,'full');
                }
                if(!lastComplete){
                    priorPartial=partialResult;
                    setPartial(null);model=null;render();snapshotInfo.hidden=true;
                }
                const previousRows=lastComplete?.includeVillages===runIncludeVillages?lastComplete.fullRows:undefined;
                const options={url,allowPartial:true,previousRows,previousResources,includeVillages:runIncludeVillages,delay:requestDelay,concurrency:requestMaximum,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,onFirstPage:({type,document:sourceDocument})=>{
                    if(!active()||todayEpoch!==todayToken||todayFailed||!TYPES.includes(type)||!checkTodayContext())return;
                    try{
                        const part=parsePersonalToday(sourceDocument,type);
                        onServerDay(part.date);
                        todayValues.set(type,part);todayEnabled=true;updateToday();
                        if(todayValues.size===TYPES.length)setToday('ready',pairPersonalToday(todayValues));
                    }catch(error){todayFailed=true;setToday('unavailable',null,error.message);}
                },onProgress:p=>{
                    const count=(pages,total)=>total==null?pages+(pages===1?' page':' pages'):pages+' of '+total;
                    const sources=p.categoryProgress??[{type:p.type,pages:p.pages,total:p.totalPages}];
                    const counts=sources.map(item=>CATEGORY_NAMES[item.type]+': '+count(item.pages||0,item.total??item.totalPages)+
                        (item.done?' (complete)':'')).join(' · ');
                    progressText='Loading — '+counts+' · overall '+count(p.overallPages||0,p.overallTotalPages)+'.';
                    updateStatus();
                }};
                if(!lastComplete)options.onPreview=snapshot=>{if(active()&&snapshot.complete===false){install(prepare(snapshot.rows,{complete:false,cached:false,loadedAt:null,stopped:false,includeVillages:runIncludeVillages}));}};
                let rows=await loader(options);aborted(runController.signal);if(!active())return;
                // Resource-only world loads still need one personal village page, not its full ranking.
                if(!runIncludeVillages&&!todayFailed&&todayValues.has('scavenge')&&todayValues.has('loot_res')&&!todayValues.has('loot_vil')&&checkTodayContext()){
                    refreshReport.stage('today');progressText='Loading your villages plundered today.';updateStatus();
                    try{
                        if(needsPanelPace())await waitForPanelPace(runController.signal);
                        aborted(runController.signal);
                        const data=await todayLoader({url,delay:requestDelay,initialValues:todayValues,fetch:fetchToday,onServerDay,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                        if(active()&&todayEpoch===todayToken)setToday('ready',data);
                    }catch(error){
                        if(runController.signal.aborted||stopsCollection(error))throw error;
                        todayFailed=true;
                        if(active()&&todayEpoch===todayToken)setToday('unavailable',null,error.message);
                    }
                }
                aborted(runController.signal);if(!active())return;
                refreshReport.stage('statistics');
                const scores=await collectPlayerScores(rows,{
                    signal:runController.signal,pace:()=>waitForPanelPace(runController.signal),fetch:sharedFetch,url:currentURL,
                    progress:label=>{progressText='Loading '+label+'.';updateStatus();}
                });
                const unavailable=scores.unavailable;rows=scores.rows;
                aborted(runController.signal);if(!active())return;
                const baseline=lastComplete?.complete&&lastComplete.includeVillages===runIncludeVillages?{rows:lastComplete.fullRows,loadedAt:lastComplete.loadedAt,includeVillages:runIncludeVillages,saved:lastComplete.saved,
                    tribeSnapshot:lastComplete.tribeSnapshot?.loadedAt===lastComplete.loadedAt?lastComplete.tribeSnapshot:lastComplete.fullTribeSnapshot??null}:null;
                const loadedAt=Date.now(),prepared=prepare(rows,{complete:true,cached:false,loadedAt,saved:false,includeVillages:runIncludeVillages,previous:baseline,
                    tribeSnapshot:scores.tribeRoster?{loadedAt,roster:scores.tribeRoster}:null});
                checkActiveGameAccess(document);
                collection?.check?.();
                refreshReport.stage('saving');progressText='Saving complete ranking snapshot.';updateStatus();
                try {
                    await saveRanking('full',prepared,runController.signal);
                }
                catch(error){
                    if(error.code==='STALE_RANKING_SNAPSHOT'){pendingSync.add('scores');throw error;}
                    if(runController.signal.aborted)throw error;
                    retainSave(runController.signal,prepared,{primary:'full'});
                    prepared.saveNotice=`Cache could not be saved: ${error.message}. Fresh results are available; any previous saved snapshot remains unchanged.`;
                }
                refreshReport.primary(prepared.saved,unavailable.length>0,runIncludeVillages);
                if(!panel.isConnected||epoch!==runEpoch||controller!==runController)return;
                // The ranking transaction may have committed just before Cancel.
                // Reflect it immediately without starting the map request.
                if(!prepared.saved)aborted(runController.signal);
                // A previously empty mode can still have the other mode's
                // partial on screen. Leave that result in its own cache.
                if(partialResult&&partialResult.includeVillages!==runIncludeVillages)setPartial(null);
                refreshing=false;install(prepared);
                const rankingStatus=prepared.saved?'Ranking saved.':'Ranking ready but not saved.';
                // Keep progress visible through the map write even in Tribes,
                // where the separate continent status is hidden.
                progressText=rankingStatus+' Updating the map…';
                updateStatus();
                const mapResult=runController.signal.aborted?'cancelled':await refreshContinents(runController,active,prepared);
                if(!panel.isConnected||epoch!==runEpoch||controller!==runController)return;
                if(mapResult==='cancelled'){
                    showCollectionResult(rankingStatus,'Map update cancelled.');
                    return;
                }
                const mapNotice=mapResult==='saved'?'':mapResult==='unsaved'?'Map not saved.':'Map update failed.';
                const count=rows.length.toLocaleString()+(rows.length===1?' player':' players');
                showCollectionResult(`Complete: ${count}.`,mapNotice,
                    ` Loaded in ${elapsed()} (${requestDelay} ms interval; max ${requestMaximum} requests).${unavailable.length?' '+unavailable.join(' '):''}`);
            } catch(error) {
                clearTicker();refreshing=false;
                if(error.code==='INCOMPLETE_RANKING'&&active()&&collectionStarts.has(runController.signal)){
                    if(error.partial?.rows.length){
                        const partial={...error.partial,loadedAt:Date.now()};
                        // A storage failure must never prevent the admitted Quick fallback.
                        let saved=false;
                        try{saved=await cache.writePartial?.(currentURL,partial,{signal:runController.signal});}
                        catch{/* Keep the verified rows available in this panel. */}
                        if(saved)tabs.send('partial');
                        if(!ownsPanel())return;
                        // Cancel can race the IndexedDB commit. Only a committed
                        // result may replace the old one after cancellation.
                        if(runController.signal.aborted&&!saved)return stopped(error,true);
                        const result={...partial,saved};
                        if(saved)unsavedPartials.delete(runIncludeVillages);
                        else unsavedPartials.set(runIncludeVillages,result);
                        setPartial(result);
                        page=0;displayPartial();
                        if(runController.signal.aborted){
                            updateSnapshotInfo();
                            status.textContent='Cancelled after saving partial results.';
                            return;
                        }
                    }else if(error.unverified&&!lastComplete){
                        // The boundary check discarded every row in the live preview.
                        return stopped(error,true);
                    }
                    updateSnapshotInfo();
                    if(quickReady()&&!serverPause.blocked()&&checkTodayContext()){
                        await refreshSavedPlayers(runController,runEpoch,true,error.retryIn);
                        return;
                    }
                    if(error.partial?.rows.length){
                        refreshReport.finish(error);
                        status.textContent=lastComplete?'Previous complete snapshot retained.':'No complete ranking was saved.';
                        return;
                    }
                }
                stopped(error);
            } finally {
                clearTicker();
                if(collection)await leaveCollection();
                if(panel.isConnected&&epoch===runEpoch&&todayEpoch===todayToken&&todayPhase==='loading')setToday('unavailable',null,'All current-day scores were not available from this load.');
                if(controller===runController)controller=null;
                updateActions();
            }
        };
        load.onclick=startLoad;refresh.onclick=startLoad;
        (document.getElementById('content_value')||document.body).prepend(panel);
        const savedToday=todayCache.read();
        if(savedToday)setToday('ready',{...savedToday,cached:true});
        // The game clock keeps advancing even on an old ranking page. Only
        // subsequent changes to its native score can update a restored row.
        let opening=true;
        // The document may outlive a player or sitter switch. Do not reuse the
        // old native score on relaunch. A changed native score is still eligible.
        let needsChange=document[nativeOwner]&&!document[nativeOwner]();
        if(needsChange)invalidateNativeToday(document);
        // A placeholder may resolve while this panel is closed. Remember its
        // owner even before a numeric score is available.
        else if(nativeTodayContext)document[nativeOwner]=todayCache.sameContext;
        const stopObservation=observePageToday(window,panel,(part,replayed)=>{
            // A placeholder can resolve after opening with the same old value.
            const initial=opening||replayed;
            if(!checkTodayContext())return false;
            if(needsChange){needsChange=false;return false;}
            document[nativeOwner]=todayCache.sameContext;
            if(!initial||todayPhase==='idle')acceptPageScore(part,initial);
        });
        window.addEventListener('focus',checkTodayContext);
        const stopToday=()=>{
            window.removeEventListener('focus',checkTodayContext);
            stopObservation();
        };
        opening=false;
        updateActions();
        function invalidateHistory(previous){
            // A new model also invalidates pending reads and memoized periods.
            install({...lastComplete,previous,comparisons:null,pendingPeriods:null});
        }
        // Keep only the unsaved full reading for each mode, without retaining its
        // rendered rows, comparison cache or pending history reads.
        const unsavedRankings=new Map();
        // Retry failed local reads on focus. Full also needs a verified baseline.
        let rankingReadError='',mapReadError='';
        function showSnapshot(snapshot){
            const {rows:fullRows,quick,loadedAt,previous}=snapshot;
            const saved=snapshot.saved!==false,rows=quick?overlayScores(fullRows,quick.rows):fullRows;
            // A Quick uses its own stored tribe roster. Keep the local Full roster
            // only as the reference for the comparison with that newer reading.
            install(prepare(rows,{complete:true,cached:saved,loadedAt,saved,includeVillages:snapshot.includeVillages!==false,
                previous,fullRows,statsLoadedAt:quick?.loadedAt,saveNotice:snapshot.saveNotice,
                tribeSnapshot:quick?null:snapshot.tribeSnapshot,fullTribeSnapshot:quick?snapshot.tribeSnapshot:null}));
            status.textContent=model.partial?'Previous complete snapshot retained.':rows.length.toLocaleString()+(rows.length===1?' player':' players');
        }
        const restoreCached=async(startup=false,fromTab=false,cleanup=null,owner=null)=>{
            const hydrationEpoch=epoch,version=++restoreVersion;
            const current=()=>panel.isConnected&&version===restoreVersion&&epoch===hydrationEpoch&&controller===owner&&!owner?.signal.aborted;
            let requested=cleanup?lastComplete.includeVillages:includeVillages.checked;
            if(lastComplete){
                const {includeVillages,fullRows,rows,loadedAt,statsLoadedAt,previous,saved,saveNotice,tribeSnapshot,fullTribeSnapshot}=lastComplete;
                if(saved)unsavedRankings.delete(includeVillages);
                else unsavedRankings.set(includeVillages,{includeVillages,rows:fullRows,loadedAt,previous,saved,saveNotice,
                    tribeSnapshot:fullTribeSnapshot??tribeSnapshot,quick:statsLoadedAt>loadedAt?{rows,loadedAt:statsLoadedAt}:null});
            }
            restoring=true;updateActions();
            try {
                let saved=await cache.read(currentURL,{includeVillages:requested,signal:owner?.signal});
                if(!current())return;
                // A failed partial read cannot block a Full or change the hourly gate.
                const readPartial=async mode=>{
                    const local=partialResult?.includeVillages===mode?partialResult:unsavedPartials.get(mode)??null;
                    try{
                        const stored=await cache.readPartial?.(currentURL,{includeVillages:mode,signal:owner?.signal});
                        if(stored&&(!local||stored.loadedAt>local.loadedAt))return {...stored,saved:true};
                    }catch{/* Complete rankings are independently usable. */}
                    return local;
                };
                // History cleanup touches only complete readings. Finish its
                // reconciliation before the next cleanup notification arrives.
                let partial=cleanup?partialResult:await readPartial(requested);
                if(!current())return;
                // The selected mode can be an empty preference for the next Full
                // Refresh. Continue synchronizing the ranking still on screen.
                const fallback=lastComplete?.includeVillages??!requested;
                if(!cleanup&&(startup||fromTab)&&!saved&&!unsavedRankings.has(requested)&&requested!==fallback){
                    requested=fallback;
                    saved=await cache.read(currentURL,{includeVillages:requested,signal:owner?.signal});
                    if(!current())return;
                    if(!partial)partial=await readPartial(requested);
                    if(!current())return;
                }
                if(rankingReadError&&cacheNotice.textContent===rankingReadError)notice(lastComplete?.saveNotice||'');
                rankingReadError='';
                // Scoped cleanup already invalidated this model before the read.
                // A legacy notice still needs to refresh same-time comparisons.
                let refreshHistory=cleanup==='legacy'||cleanup==='stale';
                const local=unsavedRankings.get(requested);
                if(local&&(!saved||local.loadedAt>=saved.loadedAt)){
                    // Clearing retains the saved full, which can still be the
                    // reference for a more recent unsaved result.
                    if(saved&&!saved.previous&&local.previous?.saved!==false&&local.previous?.loadedAt<saved.loadedAt){
                        local.previous=null;refreshHistory=true;
                    }
                    // Another tab can run Quick against the last stored Full while
                    // this panel has newer resource records that failed to save.
                    // Keep the Full intact. Only statistics share the Quick date.
                    const quick=saved?.quick;
                    if(quick?.loadedAt>(local.quick?.loadedAt??local.loadedAt)){
                        const ids=new Set(local.rows.map(row=>row.id));
                        if(quick.rows.some(row=>ids.has(row.id)&&PLAYER_SNAPSHOT_SCORES.some(key=>validSnapshotScore(row[key])))){
                            local.quick=quick;
                            local.saveNotice='Resource records are not saved. Showing newer saved statistics for matching players.';
                        }else{
                            local.saveNotice='Resource records are not saved. The newer Quick Refresh had no matching scores.';
                            refreshHistory=true;
                        }
                    }
                    saved=local;
                }else if(saved){
                    unsavedRankings.delete(requested);
                    const memory=unsavedBaselines.get(requested);
                    if(memory&&memory.loadedAt===saved.loadedAt)saved={...saved,previous:memory.previous};
                }
                const fullForPartial=partial?.includeVillages===requested?saved:lastComplete;
                if(partial&&fullForPartial?.includeVillages===partial.includeVillages&&fullForPartial.loadedAt>=partial.loadedAt)partial=null;
                const changed=partialResult!==partial&&Boolean(saved||partial);
                if(changed)setPartial(partial);
                // A new partial can arrive on its own, without a new Full or
                // Quick. If both changed, install the new baseline first.
                const showChangedPartial=()=>{
                    if(!changed)return;
                    page=0;
                    if(partial){
                        displayPartial();
                        status.textContent=lastComplete?'Previous complete snapshot retained.':'No complete ranking was saved.';
                    }else if(model?.partial&&lastComplete)install(lastComplete);
                };
                if(!saved)return showChangedPartial();
                if(lastComplete&&lastComplete.includeVillages===(saved.includeVillages!==false)){
                    // A cleanup queued during Full Refresh may predate the new
                    // snapshot. Reconcile its previous reading even on a later
                    // focus retry, when the original cleanup hint is gone.
                    if(saved.previous?.loadedAt!==lastComplete.previous?.loadedAt)refreshHistory=true;
                    const full=saved.loadedAt-lastComplete.loadedAt;
                    const scores=(saved.quick?.loadedAt||saved.loadedAt)-(lastComplete.statsLoadedAt||lastComplete.loadedAt);
                    if(full<0||full===0&&(scores<0||scores===0&&!refreshHistory))return showChangedPartial();
                }
                showSnapshot(saved);
            } catch(error){
                if(current()){
                    const local=unsavedRankings.get(requested);
                    if(local&&requested!==lastComplete?.includeVillages)showSnapshot(local);
                    rankingReadError=`Saved rankings unavailable: ${error.message} Refocus this tab or use Full Refresh to retry.`;
                    notice(rankingReadError);
                }
            }
            finally{
                if(version===restoreVersion){
                    restoring=false;
                    if(panel.isConnected){
                        if(!status.textContent)status.textContent='Load rankings to calculate totals.';
                        updateActions();
                    }
                }
            }
        };
        includeVillages.onchange=()=>{if(isBusy())return;saveSettings();epoch++;updateSnapshotInfo();restoreCached();};
        diagnostics.clear.onclick=async()=>{
            if(isBusy()||restoring||diagnostics.clear.disabled||!panel.isConnected||!modeMatches())return;
            const {includeVillages:mode,saved}=lastComplete,loadedAt=diagnostics.storedAt;
            if(!window.confirm('Delete older comparison history for this world with village counts '+(mode?'on':'off')+
                '? This cannot be undone. Your latest saved ranking, latest Quick scores, map, Today and cooldown will stay.'+
                (saved?'':' Your newer unsaved ranking will stay in this open panel only.')))return;
            let quick;
            cleaning=true;updateActions();
            try{
                quick=await cache.clearHistory(currentURL,{includeVillages:mode,fullLoadedAt:loadedAt});
            }catch(error){
                if(error.code==='STALE_RANKING_SNAPSHOT')pendingSync.add('scores');
                diagnostics.feedback.textContent='History unchanged. '+error.message;
                return;
            }finally{cleaning=false;if(panel.isConnected)updateActions();}
            tabs.send(mode?'cleanup:villages':'cleanup:resources');
            if(panel.isConnected){
                if(!saved){
                    const prior=lastComplete.previous;
                    invalidateHistory(prior&&(prior.saved===false||prior.loadedAt===loadedAt)?prior:null);
                }else if(quick?.loadedAt>(lastComplete.statsLoadedAt||loadedAt)){
                    showSnapshot({includeVillages:mode,rows:lastComplete.fullRows,loadedAt,quick});
                }else invalidateHistory(null);
                diagnostics.feedback.textContent='Older history cleared.';
            }
        };
        const restoreMap=async()=>{
            const version=continentVersion;
            try{
                const saved=await continentCache.read(currentURL);
                if(version===continentVersion&&panel.isConnected&&mapReadError){
                    if(continentError===mapReadError){continentError='';syncMapStatus();}
                    mapReadError='';
                }
                if(!saved)return 0; // A completed lookup with no map is a known empty cache.
                if(panel.isConnected&&continentVersion===version&&(!continentIndex||saved.loadedAt>continentIndex.loadedAt)){
                    // A tab notification alone is insufficient. Verify the saved map is newer.
                    if(saved.loadedAt>mapWarningAt)mapWarning.remove();
                    if(pendingSave?.map&&saved.loadedAt>pendingSave.map.loadedAt){
                        pendingSave.map=null;
                        if(!pendingSave.primary)pendingSave=null;
                        updateActions();
                    }
                    tribeView.invalidate();
                    continentIndex=saved;continentPhase='ready';continentError='';page=0;updateSnapshotInfo();render();
                }
                return saved.loadedAt;
            }catch(error){
                if(panel.isConnected&&continentVersion===version){
                    mapReadError='Saved continents unavailable: '+error.message;
                    continentError=mapReadError;syncMapStatus();
                }
            }
        };
        const pendingSync=new Set();
        function syncTabs(){
            if(!panel.isConnected||isBusy()||restoring)return;
            // Older editions send an unscoped hint. Read only the displayed
            // mode, which can differ from the setting for the next refresh.
            const legacy=pendingSync.delete('cleanup');
            const villages=pendingSync.delete('cleanup:villages'),resources=pendingSync.delete('cleanup:resources');
            if(villages)unsavedBaselines.delete(true);
            if(resources)unsavedBaselines.delete(false);
            const affected=lastComplete&&(lastComplete.includeVillages?villages:resources);
            if(lastComplete&&(legacy||affected)){
                // A scoped cleanup has committed. Remove deleted comparisons now,
                // even if the reread fails or a mode change supersedes it. Older
                // unscoped messages need a read first to identify what changed.
                if(affected)invalidateHistory(lastComplete.saved?null:lastComplete.previous);
                restoreCached(false,true,affected?'scoped':'legacy');
            }else if(pendingSync.delete('scores'))restoreCached(false,true);
            if(pendingSync.delete('map'))initialMap=restoreMap();
        }
        const tabs=connectRecordsTabs(window,type=>{
            if(!panel.isConnected)return;
            if(type==='gate'){readWorldAvailability();return;}
            pendingSync.add(type==='full'||type==='quick'||type==='partial'?'scores':type);
            syncTabs();
        });
        function syncVillage(){
            if(!panel.isConnected)return false;
            if(!todayContextExpired&&!checkTodayContext())return true;
            syncProfiles();
            const tribeChanged=syncTribe();
            const moved=activeVillage().origin!==renderedOrigin;
            const sizeChanged=viewName!=='tribes'&&pointsFloor()!==renderedMinimum;
            if((sizeChanged&&minimumRequested)||(moved&&distanceEnabled.checked&&viewName!=='tribes')){
                page=0;render();return true;
            }
            if(tribeChanged){render();return true;}
            if(sizeChanged){updateSizeFilter();refreshPanelTooltips();}
            // Keep the active page and its controls when the order is unchanged.
            if(moved)updateContinents();
            return false;
        }
        function onNavigation(){
            if(!panel.isConnected)return;
            checkTodayContext();syncVillage();
        }
        function onFocus(){
            if(!panel.isConnected)return;
            if(rankingReadError&&!restoring)pendingSync.add('scores');
            if(mapReadError)pendingSync.add('map');
            readWorldAvailability();syncTabs();
            syncVillage();
        }
        window.addEventListener('popstate',onNavigation);
        window.addEventListener('hashchange',onNavigation);
        window.addEventListener('focus',onFocus);
        let disposed=false;
        const dispose=()=>{
            if(disposed)return;
            disposed=true;pendingSave=null;partialResult=null;unsavedPartials.clear();saveController?.abort();epoch++;todayEpoch++;
            playerDetails.close();playerTools.dispose();tribeView.invalidate();daily.dispose();columns.close();dates.hide();stop();
            if(worldTimer!==null)window.clearTimeout(worldTimer);
            worldTimer=null;cancelRadius();tabs.close();serverPause.close();refreshReport.close();tableFit.close();stopToday?.();
            window.removeEventListener('focus',onFocus);
            window.removeEventListener('popstate',onNavigation);
            window.removeEventListener('hashchange',onNavigation);
            lifetime?.disconnect();
        };
        // A game page can replace the content container without clicking Close.
        // Observe its ancestor chain, avoiding all mutations within the table.
        const lifetime=window.MutationObserver&&new window.MutationObserver(()=>{
            if(!panel.isConnected)dispose();
        });
        for(let node=panel.parentNode;node&&lifetime;node=node.parentNode)lifetime.observe(node,{childList:true});
        updateTribeFilter();updateToday();render();
        let initialMap=restoreMap();
        restoreCached(true);readWorldAvailability();
        editionControls.mounted();
    }
