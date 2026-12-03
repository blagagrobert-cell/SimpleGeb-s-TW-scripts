    function parseScore(value) {
        const text = value.trim();
        if (!/^(?:\d+|\d{1,3}(?:([.,\s\u00a0\u202f])\d{3})+)$/.test(text)) throw new Error('Invalid resource score.');
        const n = Number(text.replace(/[.,\s\u00a0\u202f]/g, ''));
        if (!Number.isSafeInteger(n) || n < 0) throw new Error('Resource score is outside the supported range.');
        return n;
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
    function parsePage(document, base, type, probe = false, pageSize = null) {
        if (document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box')) throw new Error('Game returned a login, verification or error page. Stop and check the game.');
        const select = [...document.querySelectorAll('select')].find(el => el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
        // Observable category failures must stay fatal even when a probe has no table.
        if (select && !select.querySelector(`option[value="${type}"]`)) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        if (select && select.value !== type) throw new Error('Ranking response displays a different category.');
        const table = document.querySelector('#in_a_day_ranking_table');
        if (!table || table.querySelectorAll('tr:first-child th').length !== 5) {
            const error=new Error('Unsupported or unavailable ranking layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        if (!select) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        const rows = [];
        for (const tr of table.querySelectorAll('tr')) {
            if (tr.querySelector('th')) continue;
            const cells = [...tr.children];
            // Some worlds display a single informational row for an empty ranking.
            if (cells.length === 1 && cells[0].hasAttribute('colspan')) continue;
            if (cells.length !== 5) throw new Error('Unsupported ranking row.');
            const player = safeLink(cells[1].querySelector('a[href]'), base, 'info_player');
            if (!player || !player.name) throw new Error('Missing ranking player.');
            const tribe = safeLink(cells[2].querySelector('a[href]'), base, 'info_ally');
            const date = cells[4].textContent.trim();
            if (!date) throw new Error('Missing record date.');
            const rankText=cells[0].textContent.trim();
            let sourceRank=null;
            try {sourceRank=parseScore(rankText);} catch (_) { /* Invalid ordinal evidence leaves count discovery unknown. */ }
            rows.push({...player, tribe, score: parseScore(cells[3].textContent), date, sourceRank});
        }
        const offset = Number(new URL(base).searchParams.get('offset') || 0);
        // A validated empty category table is a boundary even when the game retains mechanical next links.
        if(!rows.length) return {rows,ordinal:false,actualOffset:null,next:null,empty:true};
        const ordinal = rows.length > 0 && rows.every((row,i)=>row.sourceRank !== null && row.sourceRank === rows[0].sourceRank+i) && rows[0].sourceRank > 0;
        const actualOffset = ordinal ? rows[0].sourceRank-1 : null;
        const navigationOffset = probe && actualOffset !== null ? actualOffset : offset;
        const candidates = [];
        // Native pagination is the table immediately after the ranking, not page actions or quickbar links.
        const navigation = table.nextElementSibling;
        if(navigation?.tagName !== 'TABLE' || navigation.querySelector('form,input,select,textarea,button')) {
            const error=new Error('Unsupported or unavailable ranking navigation layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        const links = navigation.querySelectorAll('a[href]');
        for (const a of links) {
            const href = a.getAttribute('href');
            const u = new URL(href, base);
            if (u.origin !== new URL(base).origin || !u.pathname.endsWith('/game.php') || u.searchParams.get('screen') !== 'ranking' || u.searchParams.get('mode') !== 'in_a_day' || u.searchParams.get('type') !== type) continue;
            const raw = u.searchParams.get('offset');
            if (raw !== null && Number(raw) === offset) continue;
            if (raw && /^\d+$/.test(raw) && Number(raw) > navigationOffset) candidates.push(Number(raw));
        }
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        const step=pageSize === null ? rows.length : pageSize;
        if (nextOffset !== null && (rows.length>step || nextOffset !== navigationOffset + step)) {
            const error=new Error(`Unsupported pagination gap [category=${type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}; returned offset=${actualOffset === null ? 'unknown' : actualOffset}; rows=${rows.length}; next offset=${nextOffset}]; no complete ranking can be produced.`);
            error.code='UNSUPPORTED_RANKING_PAGINATION';throw error;
        }
        return {rows, ordinal, actualOffset, next: nextOffset === null ? null : gameURL(base, {screen:'ranking', mode:'in_a_day', type, offset:nextOffset})};
    }
