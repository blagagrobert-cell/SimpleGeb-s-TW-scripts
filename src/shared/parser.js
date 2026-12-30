    function parseScore(value) {
        const text = value.trim();
        if (!/^(?:\d+|\d{1,3}([.,\p{Zs}])\d{3}(?:\1\d{3})*)$/u.test(text)) throw new Error('Invalid resource score.');
        const n = Number(text.replace(/[.,\p{Zs}]/gu, ''));
        if (!Number.isSafeInteger(n) || n < 0) throw new Error('Resource score is outside the supported range.');
        return n;
    }
    // textContent includes concealed digits. DOMParser responses have no live
    // stylesheets, so only inspect explicit attributes and inline styles there.
    function hiddenScoreText(element,visible) {
        const view=element.isConnected&&element.ownerDocument?.defaultView;
        const hidden=node=>{
            if(node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden')?.trim().toLowerCase()==='true' ||
                ['SCRIPT','STYLE','NOSCRIPT'].includes(node.tagName))return true;
            const style=view?view.getComputedStyle(node):node.hasAttribute?.('style')?node.style:null;
            return style && (/^none$/i.test(style.display) || /^(hidden|collapse)$/i.test(style.visibility) ||
                /^hidden$/i.test(style.contentVisibility) || Number.parseFloat(style.opacity)<=0);
        };
        // Rank and score cells share their row, table and page ancestors.
        for(let node=element;node&&!visible?.has(node);node=node.parentElement){
            if(hidden(node))return true;
            visible?.add(node);
        }
        if(element.childElementCount)for(const child of element.querySelectorAll('*')){
            // A line break would concatenate separate values in textContent.
            if(child.tagName==='BR'||child.tagName==='HR'||hidden(child))return true;
            // Detached HTML has no computed style. Never merge digit fragments
            // inside a nested element with digits outside it. Native thousands
            // separators and a single wrapper around the full number are fine.
            if(!view&&/\d/.test(child.textContent)&&child.textContent.trim()!==element.textContent.trim())return true;
        }
        return false;
    }
    function gameURL(base, values) {
        const current = new URL(base);
        const url = new URL('game.php', current);
        for (const key of ['village', 't']) if (current.searchParams.has(key)) url.searchParams.set(key, current.searchParams.get(key));
        for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
        return url.href;
    }
    function safeLink(anchor, base, screen) {
        if (!anchor) return null;
        const url = new URL(anchor.getAttribute('href'), base);
        if (url.origin !== new URL(base).origin || !url.pathname.endsWith('/game.php') || url.searchParams.get('screen') !== screen || !/^\d+$/.test(url.searchParams.get('id') || '')) throw new Error('Unexpected ranking link.');
        const classes = screen === 'info_player' ? [...anchor.classList].filter(name => /^(?:cosmetic-name|cosmetic-name-animated|cosmetic-name-(?:pink|green|turquoise|blue|red|purple|brown))$/.test(name)) : [];
        return {id: url.searchParams.get('id'), name: anchor.textContent.trim(), classes, href: gameURL(base, {screen, id: url.searchParams.get('id')})};
    }
    // DOMParser silently closes tables at EOF. An occupied ranking also
    // needs complete navigation before a missing forward link can mean "end".
    function closedRankingTables(html,requireNavigation) {
        const markup=html.replace(/<!--[\s\S]*?(?:-->|$)|<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,'');
        const table=/<table\b[^>]*\sid\s*=\s*(?:"in_a_day_ranking_table"|'in_a_day_ranking_table'|in_a_day_ranking_table(?=[\s>]))[^>]*>/i.exec(markup);
        if(!table)return false;
        const tags=/<table\b[^>]*>|<\/table\s*>/gi;
        tags.lastIndex=table.index+table[0].length;
        if(tags.exec(markup)?.[0][1]!=='/')return false;
        if(!requireNavigation)return true;
        const navigation=tags.exec(markup);
        if(!navigation||navigation[0][1]==='/')return false;
        let depth=1;
        while(depth){
            const tag=tags.exec(markup);
            if(!tag)return false;
            depth+=tag[0][1]==='/'?-1:1;
        }
        return true;
    }
    function checkGameAccess(document) {
        if(document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box')){
            const error=new Error('Game returned a login, verification or error page. Stop and check the game.');
            error.code='ACCESS_DENIED';
            throw error;
        }
    }
    function parsePage(document, base, type, probe = false, pageSize = null, allowShortFirst = false) {
        checkGameAccess(document);
        const select = [...document.querySelectorAll('select')].find(el => el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
        // Check the category before accepting even an empty ranking.
        if (select && !select.querySelector(`option[value="${type}"]`)) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        if (select && select.value !== type) throw new Error('Ranking response displays a different category.');
        const table = document.querySelector('#in_a_day_ranking_table');
        const [header,...body] = table ? table.querySelectorAll('tr') : [];
        if (!header || header.children.length !== 5 || ![...header.children].every(cell=>cell.tagName==='TH')) {
            const error=new Error('Unsupported or unavailable ranking layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        if (!select) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        const rows = [], visible = new Set();
        for (const tr of body) {
            const cells = [...tr.children];
            // Unknown status messages must not replace a complete snapshot with an empty list.
            if (body.length===1 && cells.length===1 && cells[0].tagName==='TD' && cells[0].getAttribute('colspan')==='5' &&
                !cells[0].childElementCount && /^No (?:records|results|entries)(?: at this offset| found| available)?[.]?$/i.test(cells[0].textContent.trim())) continue;
            if (cells.length !== 5 || cells.some(cell=>cell.tagName!=='TD')) throw new Error('Unsupported ranking row.');
            const player = safeLink(cells[1].querySelector('a[href]'), base, 'info_player');
            if (!player || !player.name) throw new Error('Missing ranking player.');
            const tribe = safeLink(cells[2].querySelector('a[href]'), base, 'info_ally');
            const date = cells[4].textContent.trim();
            if (!date) throw new Error('Missing record date.');
            if(hiddenScoreText(cells[0],visible)||hiddenScoreText(cells[3],visible))throw new Error('Hidden or ambiguous ranking position or score.');
            const rankText=cells[0].textContent.trim();
            let sourceRank=null;
            try {sourceRank=parseScore(rankText);} catch (_) { /* Non-numeric positions cannot establish ordinal evidence. */ }
            rows.push({...player, tribe, score: parseScore(cells[3].textContent), date, sourceRank});
        }
        const offset = Number(new URL(base).searchParams.get('offset') || 0);
        const ordinal = rows.length > 0 && rows.every((row,i)=>row.sourceRank !== null && row.sourceRank === rows[0].sourceRank+i) && rows[0].sourceRank > 0;
        const actualOffset = ordinal ? rows[0].sourceRank-1 : null;
        const navigationOffset = probe && actualOffset !== null ? actualOffset : offset;
        const candidates = [];
        // Native pagination is the table immediately after the ranking, not page actions or quickbar links.
        const navigation = table.nextElementSibling;
        const hasNavigation = navigation?.tagName === 'TABLE' && !navigation.querySelector('form,input,select,textarea,button');
        if(rows.length && !hasNavigation) {
            const error=new Error('Unsupported or unavailable ranking navigation layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        const links = hasNavigation ? navigation.querySelectorAll('a[href]') : [];
        for (const a of links) {
            const href = a.getAttribute('href');
            const u = new URL(href, base);
            if (u.origin !== new URL(base).origin || !u.pathname.endsWith('/game.php') || u.searchParams.get('screen') !== 'ranking' || u.searchParams.get('mode') !== 'in_a_day' || u.searchParams.get('type') !== type) continue;
            const offsets = u.searchParams.getAll('offset');
            if (!offsets.length) continue;
            const target = Number(offsets[0]);
            if (offsets.length!==1 || !/^\d+$/.test(offsets[0]) || !Number.isSafeInteger(target)) {
                throw new Error(`Invalid ranking navigation offset [category=${type}; requested offset=${offset}].`);
            }
            if (target !== offset && target > navigationOffset) candidates.push(target);
        }
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        // Never follow a chain of empty pages. The loader may check one
        // mechanical link to distinguish an empty boundary from a hole.
        if(!rows.length)return {rows,ordinal:false,actualOffset:null,next:null,empty:true,followingOffset:nextOffset};
        const step=pageSize === null ? rows.length : pageSize;
        // Only the loader may request a fresh first page to prove a one-row gap.
        const shortFirst=allowShortFirst&&offset===0&&pageSize===null&&nextOffset===rows.length+1;
        if (!shortFirst && nextOffset !== null && (rows.length>step || nextOffset !== navigationOffset + step)) {
            const error=new Error(`Unsupported pagination gap [category=${type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}; returned offset=${actualOffset === null ? 'unknown' : actualOffset}; rows=${rows.length}; next offset=${nextOffset}]; no complete ranking can be produced.`);
            error.code='UNSUPPORTED_RANKING_PAGINATION';throw error;
        }
        return {rows, ordinal, actualOffset, next: nextOffset === null ? null : gameURL(base, {screen:'ranking', mode:'in_a_day', type, offset:nextOffset})};
    }
