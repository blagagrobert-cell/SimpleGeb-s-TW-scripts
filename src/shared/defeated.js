    // Each public player ranking publishes its own cumulative score, including the total.
    const DEFEATED_PATHS=Object.freeze({
        oda:'/map/kill_att.txt',
        odd:'/map/kill_def.txt',
        ods:'/map/kill_sup.txt',
        odTotal:'/map/kill_all.txt'
    });
    function parseDefeated(text) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes) throw new Error('Invalid or oversized opponents defeated export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid opponents defeated export size.');
        const scores=new Map();
        for(const row of rows) {
            // Fields are rank, player ID and score. Only the player ID joins the resource ranking.
            const match=/^([1-9]\d{0,15}),([1-9]\d{0,29}),(0|[1-9]\d{0,15})$/.exec(row);
            if(!match || !Number.isSafeInteger(Number(match[1])) || !Number.isSafeInteger(Number(match[3])) || scores.has(match[2])) {
                throw new Error('Invalid or duplicate opponents defeated export row.');
            }
            scores.set(match[2],Number(match[3]));
        }
        return scores;
    }
    async function loadDefeated(options) {
        const {field}=options;
        if(typeof field!=='string' || !Object.hasOwn(DEFEATED_PATHS,field)) throw new Error('Unknown opponents defeated category.');
        return loadMapExport(options,DEFEATED_PATHS[field],parseDefeated);
    }
