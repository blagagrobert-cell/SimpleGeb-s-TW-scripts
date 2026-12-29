    // An ordinal page can start below its native offset after a dense tie.
    // Let only the exact displaced record reach the usual movement recheck.
    function denseBoundaryOverlap(rows,current,offset,pageSize){
        if(rows.length!==offset||offset<2*pageSize||current.actualOffset>=offset)return false;
        const last=rows.at(-1),first=current.rows[0];
        if(first.id!==last.id||first.sourceRank!==last.sourceRank+1||
            first.score!==last.score||first.date!==last.date)return false;

        // Verify the rank lag against observed ties before the disputed pair.
        // Never infer an offset from an unknown rank or a tie within the pair.
        let rank=0,score=Infinity;
        for(const [i,row] of rows.entries()){
            if(row.score>score)return false;
            if(row.score<score)rank++;
            else if(i>=offset-pageSize)return false;
            if(row.sourceRank!==rank)return false;
            score=row.score;
        }
        return true;
    }

    // The last player on the old page also opens the next page. Only accept
    // a reread that explains the overlap with a single local insertion.
    function verifiedBoundaryShift(before,replacement,current,offset,pageSize,preceding,confirmedEnd){
        const start=offset-pageSize;
        // A short page may retain Next even after its empty successor has confirmed the end.
        if(pageSize<2||start<0||before.rows.length!==pageSize||replacement.rows.length!==pageSize||
            !before.next||replacement.next!==before.next||!current.rows.length||current.rows.length>pageSize||
            current.rows.length<pageSize&&current.next&&confirmedEnd!==true)return false;

        // An interior page must retain its first player. A change there could
        // mean that the movement started on a page we did not reread.
        // The native offset counts players, while a verified dense prefix
        // counts distinct scores. The pair itself must remain strictly ordered.
        const rankStart=start?preceding?.sourceRank:0;
        if(start>0&&(!(rankStart>0&&rankStart<=start)||before.rows[0].id!==replacement.rows[0].id))return false;
        const recovered=replacement.rows.concat(current.rows);
        const ordered=rows=>rows.every((row,i)=>row.sourceRank===rankStart+i+1&&
            row.score<(i?rows[i-1].score:preceding?.score??Infinity));
        if(!ordered(before.rows)||!ordered(recovered)||new Set(recovered.map(row=>row.id)).size!==recovered.length)return false;

        // Skip exactly one new ID. The final comparison checks the displaced
        // player against the first row of the next page, including its score.
        const inserted=replacement.rows.findIndex((row,i)=>row.id!==before.rows[i].id);
        if(inserted<0)return false;
        return before.rows.every((row,i)=>{
            const fresh=recovered[i<inserted?i:i+1];
            return row.id===fresh.id&&row.score===fresh.score&&row.date===fresh.date;
        });
    }

    // A best score can rise between page reads without moving any player.
    // The preceding page must still describe the same positions and IDs.
    function verifiedScoreBoundary(before,fresh,current,previous){
        if(!before.next||before.next!==fresh.next||before.rows.length!==fresh.rows.length)return false;
        for(const [i,row] of fresh.rows.entries()){
            const prior=before.rows[i];
            if(row.id!==prior.id||row.sourceRank!==prior.sourceRank||row.score<prior.score)return false;
        }
        for(const page of [fresh,current]){
            for(const row of page.rows){
                if(row.sourceRank==null||previous&&(row.score>previous.score||
                    row.sourceRank===previous.sourceRank&&row.score!==previous.score))return false;
                previous=row;
            }
        }
        return true;
    }
