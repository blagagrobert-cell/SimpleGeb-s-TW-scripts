    // Group one public roster once, including players outside the record ranking.
    // Unknown snapshots are distinct from a known roster with no members of a tribe.
    function groupTribeRoster(snapshot){
        if(!Array.isArray(snapshot?.roster))return null;
        const groups=new Map(),seen=new Set();
        for(const row of snapshot.roster){
            if(!Array.isArray(row))return null;
            const [player,tribe]=row;
            if(!continentId(player)||seen.has(player)||tribe!=='0'&&!continentId(tribe))return null;
            seen.add(player);
            if(tribe==='0')continue;
            if(!groups.has(tribe))groups.set(tribe,new Map());
            groups.get(tribe).set(player,row);
        }
        return groups;
    }

    function territoryForMembers(members,positions){
        if(!positions||typeof positions!=='object'||Array.isArray(positions))return null;
        const owned=new Set();
        for(const [id,row] of members){
            const count=row[2];
            if(!validSnapshotScore(count))return null;
            if(!Object.hasOwn(positions,id)){
                if(count===0)continue;
                return null;
            }
            const villages=positions[id];
            // The two public exports may have been produced at different times.
            if(!Array.isArray(villages)||villages.length!==count)return null;
            for(const position of villages){
                if(!validPosition(position)||owned.has(position))return null;
                owned.add(position);
            }
        }
        return owned;
    }

    function summarizeTribe(current,previous,positions,priorPositions){
        const members=current?.size??null,priorMembers=previous?.size??null;
        const comparable=Boolean(current&&previous);
        const joined=comparable?[]:null,left=comparable?[]:null,stayed=comparable?[]:null;
        let territory=null;
        if(comparable){
            for(const id of current.keys())(previous.has(id)?stayed:joined).push(id);
            for(const id of previous.keys())if(!current.has(id))left.push(id);
            // Compare tribe-wide ownership so transfers between members cancel.
            const now=territoryForMembers(current,positions),then=territoryForMembers(previous,priorPositions);
            if(now&&then){
                let retained=0;
                for(const position of now)if(then.has(position))retained++;
                territory={gained:now.size-retained,lost:then.size-retained};
            }
        }
        function sum(roster,index){
            if(!roster)return {value:null,count:null};
            let value=0,count=0;
            for(const row of roster.values())if(validSnapshotScore(row[index])){
                if(value!==null)value=row[index]<=Number.MAX_SAFE_INTEGER-value?value+row[index]:null;
                count++;
            }
            return {value:count?value:null,count};
        }
        const metrics={};
        for(const [key,index] of Object.entries({points:3,oda:4,odd:5,ods:6,odTotal:7,owned:2})){
            const {value:now,count}=sum(current,index),{value:then,count:priorCount}=sum(previous,index);
            const complete=now!==null&&then!==null&&count===members&&priorCount===priorMembers;
            // Keep signed changes exact even when large gains and losses cancel.
            let paired=comparable?0:null,change=0n;
            if(stayed)for(const id of stayed){
                const after=current.get(id)[index],before=previous.get(id)[index];
                if(!validSnapshotScore(after)||!validSnapshotScore(before))continue;
                change+=BigInt(after)-BigInt(before);
                paired++;
            }
            const stable=paired&&Number.isSafeInteger(Number(change))?Number(change):null;
            metrics[key]={current:now,previous:then,delta:complete?now-then:null,stable,
                average:stable===null?null:stable/paired,count,priorCount,paired};
        }
        return {members,priorMembers,joined,left,stayed,metrics,territory};
    }

    function tribePerformance(id,current,previous){
        const group=snapshot=>{
            const groups=continentId(id)&&groupTribeRoster(snapshot);
            return groups?groups.get(id)||new Map():null;
        };
        return summarizeTribe(group(current),group(previous),current?.positions,previous?.positions);
    }

    function tribePerformances(current,previous){
        const results=new Map(),groups=groupTribeRoster(current);
        if(!groups)return results;
        const prior=groupTribeRoster(previous);
        for(const [id,members] of groups){
            const before=prior?prior.get(id)||new Map():null;
            results.set(id,summarizeTribe(members,before,current.positions,previous?.positions));
        }
        return results;
    }
