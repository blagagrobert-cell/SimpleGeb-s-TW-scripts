    // Matching short readings can support a partial preview only. A hole at
    // the end of the preceding page leaves the last observed rank one short.
    function stableRankingGap(state,offset,original,fresh,nextOffset,previous,following,sameRecord){
        const {type,pageSize,gaps}=state;
        if(!previous||following?.sourceRank!==nextOffset+1||original.rows.length!==pageSize-1||
            fresh.rows.length!==original.rows.length||!original.rows.every((row,i)=>sameRecord(row,fresh.rows[i])))return null;

        const adjacent=previous.sourceRank===offset-1&&gaps.some(gap=>
            gap.type===type&&gap.offset===offset-pageSize&&gap.missing===1&&gap.rank===offset);
        if(previous.sourceRank!==offset&&!adjacent)return null;

        // Count from this page's native offset, excluding the previous hole.
        // The successor exposes a missing final position on this page.
        const rows=[...original.rows,following];
        if(rows.some((row,i)=>row.score>(i?rows[i-1]:previous).score))return null;
        const ordinal=rows.every((row,i)=>(row.sourceRank===offset+i+1||row.sourceRank===offset+i+2)&&
            (!i||row.sourceRank>rows[i-1].sourceRank));
        if(adjacent&&!ordinal)return null;
        const rank=ordinal?offset+1+rows.findIndex((row,i)=>row.sourceRank!==offset+i+1):null;
        return {type,offset,missing:1,rank};
    }
