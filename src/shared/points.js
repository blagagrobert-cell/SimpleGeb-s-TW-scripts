    // Public player.txt fields are ID, encoded name, tribe ID, village count, points and rank.
    // Keep names and export ranks out of the roster. OD columns are filled by player ID.
    function parsePlayerExport(text,includeRoster=false) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes || /[<>\u0000]/.test(text)) throw new Error('Invalid or oversized player export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid player export size.');
        const points=new Map(),tribeRoster=includeRoster?[]:null;
        const validCount=value=>/^(?:0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value));
        for(const row of rows) {
            if(row.length>8192) throw new Error('Player export row is too large.');
            const fields=row.split(',');
            if(fields.length!==6) throw new Error('Invalid or truncated player export row.');
            const [id,name,tribe,villages,score,rank]=fields;
            if(!continentId(id) || points.has(id) || !name.trim() || name.length>4096 || /[\r\n\t]/.test(name) ||
                !(tribe==='0' || continentId(tribe)) || !validCount(villages) || !validCount(score) || !validCount(rank)) {
                throw new Error('Invalid or duplicate player export row.');
            }
            points.set(id,Number(score));
            tribeRoster?.push([id,tribe,Number(villages),Number(score),null,null,null,null]);
        }
        return {points,tribeRoster};
    }
    function parsePlayerPoints(text) {
        return parsePlayerExport(text).points;
    }
    function loadPlayerPoints(options) {
        return loadMapExport(options,'/map/player.txt',parsePlayerPoints);
    }
