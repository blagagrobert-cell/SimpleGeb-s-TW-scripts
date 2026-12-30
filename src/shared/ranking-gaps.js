    // Dense ties can hide a later missing row from absolute position checks.
    // Competition ranks may jump by the size of the preceding tied group.
    // Look back across the boundary only as far as a jump needs to explain.
    function unexplainedRankJump(rows,priorRows=[]){
        for(const [i,row] of rows.entries()){
            const rank=row.sourceRank;
            if(rank==null)continue;
            const previous=i?rows[i-1]:priorRows.at(-1);
            if(!previous){
                if(rank>1)return true;
                continue;
            }
            if(previous.sourceRank==null||rank<=previous.sourceRank+1)continue;
            const jump=rank-previous.sourceRank;
            // A competition jump must match the entire tie. Inspect one
            // extra row to catch smaller jumps such as 31,31,31,33.
            for(let back=2;back<=jump+1;back++){
                const tied=back<=i?rows[i-back]:priorRows.at(i-back);
                if(tied&&tied.sourceRank==null)break; // Unknown positions cannot disprove a tie.
                const sameRank=tied?.sourceRank===previous.sourceRank;
                if(sameRank!==(back<=jump))return true;
            }
        }
        return false;
    }

    function followsMissingRank({type,pageSize,gaps},offset,previous){
        return previous?.sourceRank===offset-1&&gaps.some(gap=>
            gap.type===type&&gap.offset===offset-pageSize&&gap.missing===1&&gap.rank===offset);
    }

    // Matching short readings can support a partial preview only. A hole at
    // the end of the preceding page leaves the last observed rank one short.
    function stableRankingGap(state,offset,original,fresh,nextOffset,previous,following,sameRecord){
        const {type,pageSize}=state;
        if(!previous||following?.sourceRank!==nextOffset+1||original.rows.length!==pageSize-1||
            fresh.rows.length!==original.rows.length||!original.rows.every((row,i)=>sameRecord(row,fresh.rows[i])))return null;

        const adjacent=followsMissingRank(state,offset,previous);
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

    // A single short reading never proves which score is missing. Require
    // unambiguous native positions on both sides before omitting the whole page.
    function canSkipShortPage(state,offset,original,nextOffset,previous,successor){
        const {pageSize,players,omitted}=state;
        if(previous?.sourceRank!==offset&&!followsMissingRank(state,offset,previous))return false;
        if(nextOffset!==offset+pageSize||
            !original.rows.length||original.rows.length!==pageSize-1||
            !successor.rows.length||successor.rows.length>pageSize)return false;
        const seen=new Set();
        for(const page of [original,successor]){
            for(const [i,row] of page.rows.entries()){
                const position=(page===original?offset:nextOffset)+i+1;
                if(row.sourceRank!==position&&!(page===original&&row.sourceRank===position+1))return false;
                if(row.sourceRank<=previous.sourceRank||row.score>=previous.score||
                    players.has(row.id)||omitted?.has(row.id)||seen.has(row.id))return false;
                seen.add(row.id);
                previous=row;
            }
        }
        return true;
    }
