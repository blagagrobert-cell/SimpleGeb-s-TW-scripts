    const TYPES = ['scavenge', 'loot_res', 'loot_vil'];
    const RECORD_FIELDS = {scavenge:'scavenge',loot_res:'loot',loot_vil:'villages'};
    const CATEGORY_NAMES = {scavenge:'scavenging', loot_res:'plundered resources', loot_vil:'villages plundered'};
    const MAX_PAGES_PER_CATEGORY = 10000;
    const REQUEST_TIMEOUT_MS = 20000;
    const numericIDs=new Intl.Collator('en',{numeric:true});
    function combine(scavenge, loot, villages = []) {
        const records = new Map();
        for (const [list, key] of [[scavenge, 'scavenge'], [loot, 'loot']]) for (const row of list) {
            const record = records.get(row.id) || {...row, scavenge:0, loot:0, scavengeDate:'—', lootDate:'—'};
            record[key] = row.score; record[key + 'Date'] = row.date;
            records.set(row.id, record);
        }
        const villageRecords = new Map(villages.map(row=>[row.id,row]));
        const result = [...records.values()].map(row => {
            const village = villageRecords.get(row.id);
            row.villages = village ? village.score : 0;
            row.villagesDate = village ? village.date : '—';
            const total = row.scavenge + row.loot;
            if (!Number.isSafeInteger(total)) throw new Error('Combined total exceeds the supported range.');
            return {...row, total};
        }).sort((a,b) => b.total - a.total || numericIDs.compare(a.id,b.id));
        result.forEach((row,i) => { row.rank = i && row.total === result[i-1].total ? result[i-1].rank : i+1; });
        return result;
    }
    // Only rank exact totals. The saved partial and the Full roster must
    // retain their own order, ranks and comparison history.
    function provisionalRanking(rows){
        const verified=[],unknown=[];
        for(const row of rows){
            const exact=row.pending?.total===false&&validSnapshotScore(row.loot)&&validSnapshotScore(row.scavenge);
            (exact?verified:unknown).push({...row,rank:null});
        }
        // Both the collector and the cache deliver descending total order.
        verified.forEach((row,i)=>{
            row.rank=i&&row.total===verified[i-1].total?verified[i-1].rank:i+1;
        });
        return {players:verified.concat(unknown),verified:verified.length};
    }
    function aggregateTribes(rows) {
        const tribes = new Map();
        for (const row of rows) {
            if (!row.tribe || !row.tribe.id || String(row.tribe.id) === '0') continue;
            const id = String(row.tribe.id);
            const tribe = tribes.get(id) || {...row.tribe, id, scavenge:0, loot:0, total:0, villages:0, members:0};
            for (const key of ['scavenge','loot','total','villages']) {
                // A missing component in a partial view contributes only a lower bound.
                if(row[key]===null&&row.pending?.[key]===true)continue;
                const value = row[key];
                if (!Number.isSafeInteger(value) || value < 0 || !Number.isSafeInteger(tribe[key] + value)) throw new Error('Tribe record sum exceeds the supported safe integer range.');
                tribe[key] += value;
            }
            tribe.members++;
            tribes.set(id, tribe);
        }
        const result = [...tribes.values()].sort((a,b) => b.total - a.total || numericIDs.compare(a.id,b.id));
        result.forEach((row,i) => {row.rank = i && row.total === result[i-1].total ? result[i-1].rank : i+1;});
        return result;
    }
    const PLAYER_SNAPSHOT_SCORES=['points','oda','odd','ods','odTotal'];
    const validSnapshotScore=value=>Number.isSafeInteger(value) && value>=0;
    function compareSnapshots(rows,previousRows) {
        const ranked=list=>{
            const sorted=[...list].sort((a,b)=>b.total-a.total||numericIDs.compare(String(a.id),String(b.id)));
            let rank=0;
            return sorted.map((row,index)=>{if(!index||row.total!==sorted[index-1].total)rank=index+1;return {...row,rank};});
        };
        const result={};
        for(const name of ['players','tribes']){
            const current=ranked(name==='players'?rows:aggregateTribes(rows)),previous=ranked(name==='players'?previousRows:aggregateTribes(previousRows));
            const old=new Map(previous.map(row=>[String(row.id),row]));
            result[name]=new Map(current.map(row=>{
                const id=String(row.id),before=old.get(id);
                if(!before) return [id,{isNew:true}];
                const changes={
                    isNew:false,totalDelta:row.total-before.total,lootDelta:row.loot-before.loot,
                    scavengeDelta:row.scavenge-before.scavenge,villagesDelta:row.villages-before.villages,
                    rankDelta:before.rank-row.rank
                };
                if(name==='players') {
                    for(const key of PLAYER_SNAPSHOT_SCORES) {
                        if(validSnapshotScore(row[key]) && validSnapshotScore(before[key])) changes[key+'Delta']=row[key]-before[key];
                    }
                }
                return [id,changes];
            }));
        }
        return result;
    }
