    const rankingSortKeys=new Set(['rank','points','name','tribe','distance','total','loot','villages','scavenge','oda','odd','ods','odTotal','members','stable','average','owned']);
    const rankingNames=new Intl.Collator('en',{numeric:true,sensitivity:'accent'});
    function defaultSortDirection(key) {
        return ['rank','name','tribe','distance'].includes(key) ? 'asc' : 'desc';
    }
    function rankingValue(row,key) {
        if(row.pending?.[key]) return null;
        const value=key==='tribe'?row.tribe?.name:row[key];
        if(key==='name'||key==='tribe') return typeof value==='string'?value.trim()||null:null;
        if(key==='distance') return Number.isFinite(value) && value>=0 ? value : null;
        if(key==='stable'||key==='average')return Number.isFinite(value)?value:null;
        return Number.isSafeInteger(value) && value>=(key==='rank'?1:0) ? value : null;
    }
    function sortRankingRows(rows,key,direction=defaultSortDirection(key)) {
        if(!rankingSortKeys.has(key) || (direction!=='asc' && direction!=='desc')) return rows.slice();
        const text=key==='name' || key==='tribe';
        const sign=direction==='asc'?1:-1;
        // Normalize once per row. Stable sorting preserves the original order of ties in either direction.
        const items=rows.map(row=>({row,value:rankingValue(row,key)}));
        items.sort(({value:a},{value:b})=>{
            if(a===b) return 0;
            if(a===null) return 1;
            if(b===null) return -1;
            return sign*(text?rankingNames.compare(a,b):a-b);
        });
        return items.map(item=>item.row);
    }
