    // Scoped to the panel. Keep the game's native palette and button styling.
    function styleRecordsPanel(document,panel) {
        const style=document.createElement('style');
        style.textContent=`
#sg-combined-records {
    --sg-rule:1px solid #a1723960;
    --sg-band:linear-gradient(#f7e3b6,#efd49d);
    --sg-inset:inset 0 1px #fff7dfac;
    color:#342310; line-height:1.35;
}
#sg-combined-records[data-widened] {
    position:relative; background-color:#f6e2b9;
    box-shadow:0 1px 5px #50331255, inset 0 0 0 1px #b58a4d;
}
#sg-combined-records [hidden] { display:none !important; }
#sg-combined-records [data-role="mast"] { container:sg-mast / inline-size; }
#sg-combined-records [data-role="header"] {
    display:flex; flex-wrap:wrap; align-items:center; gap:4px 9px;
    background:linear-gradient(#f2d89f,#dfb974); border:1px solid #bc9456;
    padding:4px 6px; box-shadow:var(--sg-inset);
}
#sg-combined-records [data-role="header"] h2 {
    display:flex; align-items:center; gap:6px; padding:0;
    color:#37230f; font:bold 1.36em/1.2 Verdana,Arial,sans-serif; text-shadow:0 1px #ffecc1;
}
#sg-combined-records [data-role="header"] h2::before {
    content:""; width:21px; height:24px;
    clip-path:polygon(0 5%,50% 0,100% 5%,94% 63%,80% 82%,50% 100%,20% 82%,6% 63%);
    background:linear-gradient(#ffdc83,#f8bb48) 4px 11px/3px 5px,
        linear-gradient(#ffdc83,#f8bb48) 9px 8px/3px 8px,
        linear-gradient(#ffdc83,#f8bb48) 14px 5px/3px 11px,
        linear-gradient(90deg,#93411d 50%,#763313 50%);
    background-repeat:no-repeat; box-shadow:inset 0 2px #6a331c;
}
#sg-combined-records [data-role="version"] { color:#624318; font-size:64%; }
#sg-combined-records [data-role="signature"] { padding-left:9px; border-left:1px solid #a77a3f; color:#5f3b17; font-size:90%; white-space:nowrap; }
#sg-combined-records [data-role="header-actions"] { display:flex; gap:4px; flex-wrap:wrap; margin-left:auto; align-items:center; }
#sg-combined-records [data-role="header-actions"] .btn { padding-inline:7px; }
#sg-combined-records [data-action="update"] { margin-left:5px !important; }
#sg-combined-records [data-role="update-status"] { order:1; flex-basis:100%; overflow-wrap:anywhere; }
#sg-combined-records [data-role="settings"] label { display:inline-flex; align-items:center; gap:4px; }
#sg-combined-records :is([data-role="coverage"],[data-role="local-storage"]) { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; margin:6px 0; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="coverage"] span { white-space:nowrap; }
#sg-combined-records [data-partial] { color:#8a3c11; }
#sg-combined-records [data-role="periods"] { display:grid; grid-template-columns:max-content repeat(2,minmax(0,1fr)); gap:2px 12px; padding:5px 0; border-block:var(--sg-rule); font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="periods"] > * { overflow-wrap:anywhere; }
#sg-combined-records [data-role="status-line"],
#sg-combined-records [data-role="today-heading"] { display:flex; align-items:center; gap:4px 10px; flex-wrap:wrap; }
#sg-combined-records [data-role="status-line"] { padding:5px 6px; font-size:93%; color:#543b20; }
#sg-combined-records [data-role="status-copy"] { flex:0 1 auto; overflow-wrap:anywhere; min-width:0; }
#sg-combined-records [data-role="refresh-warning"] { display:block; color:#852e0d; font-weight:bold; margin-top:3px; }
#sg-combined-records [data-role="last-refresh"] { margin-top:5px; overflow-wrap:anywhere; }
#sg-combined-records [data-role="world-refresh"] { font-weight:bold; font-variant-numeric:tabular-nums; color:#3e5822; margin-right:5px; }
#sg-combined-records [data-role="world-refresh"][data-state="waiting"] { color:#79501e; }
#sg-combined-records [data-role="world-refresh"][data-state="error"] { color:#902309; flex-basis:100%; }
#sg-combined-records [data-role="loaded-time"] { display:none; }
#sg-combined-records [data-role="freshness"] { display:flex; flex-wrap:wrap; gap:3px 10px; margin-right:auto; border-left:var(--sg-rule); padding-left:10px; }
#sg-combined-records [data-role="status-line"] > details:first-of-type { margin-left:auto; }
#sg-combined-records [data-role="history-bar"] {
    display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px;
    background:#fff3d280; padding:4px 7px; border-inline:var(--sg-rule); border-bottom:var(--sg-rule);
}
#sg-combined-records [data-role="compare-period"] { display:inline-flex; align-items:center; gap:6px; font-weight:bold; }
#sg-combined-records [data-role="history-bar"] label select { font-weight:normal; }
#sg-combined-records [data-role="comparison-meta"] {
    order:1; display:flex; flex:1 1 144px; flex-direction:column; min-width:0;
    color:#68451e; font-size:91%; font-variant-numeric:tabular-nums; overflow-wrap:anywhere;
}
#sg-combined-records [data-role="snapshot-comparison"]:empty { display:none; }
#sg-combined-records [data-age] { white-space:nowrap; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-age]::before { content:""; display:inline-block; width:.6em; height:.6em; margin-right:4px; border-radius:50%; vertical-align:.05em; background:#897d6d; }
#sg-combined-records [data-age="recent"]::before { background:#467329; }
#sg-combined-records [data-age="older"]::before { background:#b5680b; }
#sg-combined-records [data-age="stale"]::before { background:#a43015; }
#sg-combined-records [data-role="today-heading"] [data-age] { color:#634925; font-size:92%; }
#sg-combined-records details { max-width:100%; min-width:0; }
#sg-combined-records details[open] { order:5; flex:1 0 100%; padding:4px 0; border-top:var(--sg-rule); }
#sg-combined-records summary { cursor:pointer; font-weight:bold; color:#633b17; }
#sg-combined-records summary:hover { text-decoration:underline; }
#sg-combined-records [data-role="personal-today"] { container:sg-today / inline-size; min-width:0; margin-bottom:6px; border:var(--sg-rule); }
#sg-combined-records [data-role="today-heading"] { padding:3px 6px; background:var(--sg-band); box-shadow:var(--sg-inset); }
#sg-combined-records [data-action="toggle-today"] {
    display:inline-flex; align-items:center; gap:6px; background:none; box-shadow:none; border:0;
    text-shadow:none; color:#432607; font:inherit; font-weight:bold; cursor:pointer; padding:0; min-height:23px;
}
#sg-combined-records [data-action="toggle-today"]:hover { color:#833c0e; }
#sg-combined-records [data-action="toggle-today"]::before { content:"▸"; color:#74400d; }
#sg-combined-records [data-action="toggle-today"][aria-expanded=true]::before { content:"▾"; }
#sg-combined-records [data-role="today-total-summary"] { font-weight:bold; color:#36561e; font-size:100%; }
#sg-combined-records [data-role="today-status"] { order:1; margin-right:auto; font-size:92%; color:#634925; overflow-wrap:anywhere; }
#sg-combined-records [data-role="today-heading"] details:not([open]) { order:2; }
#sg-combined-records [data-action="refresh-today"] { order:3; }
#sg-combined-records [data-role="today-table"] table { width:100%; table-layout:fixed; border-spacing:1px; margin:0; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="today-table"] :is(td,th) { text-align:center; padding:3px; overflow-wrap:anywhere; }
#sg-combined-records [data-role="today-table"] th { font-size:94%; }
#sg-combined-records [data-role="today-table"] :is(td,th):first-child { text-align:left; padding-left:7px; width:17%; }
#sg-combined-records [data-role="today-table"] td { font-weight:bold; }
#sg-combined-records [data-role="today-table"] td span { font-weight:normal; color:#664521; white-space:nowrap; }
#sg-combined-records [data-role="daily-performance"] { font-variant-numeric:tabular-nums; container:sg-daily / inline-size; }
#sg-combined-records :is([data-role="daily-strip"],[data-role="daily-privacy"],[data-role="player-history-heading"]) { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; justify-content:space-between; }
#sg-combined-records [data-role="daily-strip"] { background:#e9ca8a50; color:#634925; padding:2px 6px; }
#sg-combined-records [data-role="today-projection"] { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 12px; min-width:0; flex:1 1 16em; }
#sg-combined-records [data-role="today-projection"] strong { color:#354e22; }
#sg-combined-records button:is([data-action="daily-history"],[data-action="player-history"]) { font:inherit; font-weight:bold; background:none; box-shadow:none; border:0; padding:1px; color:#673d15; cursor:pointer; }
#sg-combined-records button[data-action="daily-history"]::before { content:"▸ "; }
#sg-combined-records button[data-action="daily-history"][aria-expanded="true"]::before { content:"▾ "; }
#sg-combined-records button[data-action="daily-history"]:hover { text-decoration:underline; }
#sg-combined-records #sg-daily-history { padding:5px 0; color:#60411f; border-bottom:var(--sg-rule); }
#sg-combined-records #sg-daily-history table { margin:2px 0; width:100%; table-layout:fixed; border-spacing:1px; }
#sg-combined-records #sg-daily-history :is(th,td) { text-align:right; padding:3px 6px; overflow-wrap:anywhere; }
#sg-combined-records #sg-daily-history th:first-child { text-align:left; }
#sg-combined-records #sg-daily-history tbody th { background:#f0d8a7; }
#sg-combined-records #sg-daily-history [data-sign="gain"] { color:#236124; }
#sg-combined-records #sg-daily-history [data-sign="loss"] { color:#982d21; }
#sg-combined-records #sg-daily-history details { margin:4px 0; }
#sg-combined-records [data-role="daily-privacy"] span { flex:1 1 22em; font-size:93%; }
#sg-combined-records :is([data-role="player-tools"],[data-role="player-toolbar"]) { display:contents; }
#sg-combined-records [data-role="player-toolbar"] label { display:inline-flex; align-items:center; gap:6px; font-weight:bold; }
#sg-combined-records [data-role="gains-status"] { color:#60411f; }
#sg-combined-records [data-role="gains-status"]:empty { display:none; }
#sg-combined-records [data-action="compare-players"] { order:4; }
#sg-combined-records [data-role="compare-selection"] { display:flex; align-items:center; flex-wrap:wrap; gap:4px 8px; padding:5px 6px; }
#sg-combined-records :is([data-role="compare-selection"],[data-role="player-comparison-body"]) { order:8; flex:1 0 100%; min-width:0; box-sizing:border-box; }
#sg-combined-records [data-role="tribe-view"] { display:flex; border-inline:var(--sg-rule); flex-wrap:wrap; align-items:center; gap:4px 12px; padding:4px 6px; background:#fff3ce85; border-block:var(--sg-rule); }
#sg-combined-records [data-role="tribe-view"] [role=group] { display:flex; border:1px solid #ac8453; border-radius:3px; overflow:hidden; }
#sg-combined-records [data-role="tribe-view"] button { border:0; border-radius:0; font:inherit; font-weight:bold; padding:4px 10px; cursor:pointer; color:#673d15; background:#f9edcf; }
#sg-combined-records [data-role="tribe-view"] button[aria-pressed=true] { background:#795023; color:#fff9de; }
#sg-combined-records [data-role="tribe-view"] button[aria-pressed=false]:hover { background:#f5cd86; }
#sg-combined-records [data-role="tribe-status"] { color:#704824; font-size:93%; margin-right:auto; }
#sg-combined-records table[data-tribes] td > small { display:block; white-space:nowrap; color:#704824; font-weight:normal; }
#sg-combined-records table[data-tribes] [data-sign=gain] { color:#236124; }
#sg-combined-records table[data-tribes] [data-sign=loss] { color:#982d21; }
#sg-combined-records table[data-tribes] small span + span { margin-left:3px; }
#sg-combined-records table[data-tribes] [data-role=tribe-points] { font-weight:bold; }
#sg-combined-records [data-action=tribe-breakdown] { vertical-align:middle; width:20px; height:21px; cursor:pointer; margin:0 0 0 2px; padding:0; border:0; box-shadow:none; text-shadow:none; background:none; color:#794513; font:14px/1 Arial,sans-serif; }
#sg-combined-records [data-action=tribe-breakdown]::before { content:"▸"; }
#sg-combined-records [data-action=tribe-breakdown][aria-expanded=true]::before { content:"▾"; }
#sg-combined-records [data-action=tribe-breakdown]:is(:hover,:focus-visible,[aria-expanded=true]) { color:#fff8df; background:#795023; }
#sg-combined-records table[data-tribes] tr[data-role=tribe-breakdown] { display:table-row; }
#sg-combined-records table[data-tribes] tr[data-role=tribe-breakdown] > td:first-child { text-align:left; padding:7px 10px; background:#fff6e2; color:#593a1d; font-weight:normal; border-block:1px solid #ba914d; }
#sg-combined-records table[data-fit=stack] tr[data-role=tribe-breakdown] { display:block; }
#sg-combined-records table[data-fit=stack] tr[data-role=tribe-breakdown] > td:first-child { display:block; }
#sg-combined-records table[data-fit=stack] tr[data-role=tribe-breakdown] > td::before { display:none; }
#sg-combined-records .sg-breakdown-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; }
#sg-combined-records .sg-movement { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 12px; margin:4px 0; }
#sg-combined-records .sg-movement > div { display:flex; flex-wrap:wrap; gap:3px 8px; align-items:baseline; overflow-wrap:anywhere; }
#sg-combined-records .sg-movement strong { white-space:nowrap; }
#sg-combined-records [data-role=tribe-joined] strong { color:#236124; }
#sg-combined-records [data-role=tribe-left] strong { color:#982d21; }
#sg-combined-records .sg-tribe-metrics { margin:6px 0; }
#sg-combined-records .sg-tribe-metrics > div { display:grid; grid-template-columns:.75fr repeat(6,minmax(0,1fr)); gap:3px; padding:3px 6px; align-items:end; overflow-wrap:anywhere; }
#sg-combined-records .sg-tribe-metrics > div:nth-child(odd) { background:#efdbb4; }
#sg-combined-records .sg-tribe-metrics > div > span { text-align:right; }
#sg-combined-records .sg-tribe-metrics small { display:none; color:#71451c; font-weight:bold; }
#sg-combined-records .sg-tribe-metrics > div:first-child small { display:block; }
@container sg-filters (max-width:740px) {
    #sg-combined-records .sg-movement { grid-template-columns:minmax(0,1fr); }
    #sg-combined-records .sg-tribe-metrics > div { grid-template-columns:repeat(3,minmax(0,1fr)); padding:5px; }
    #sg-combined-records .sg-tribe-metrics > div > strong { grid-column:1/-1; }
    #sg-combined-records .sg-tribe-metrics > div > span { text-align:left; }
    #sg-combined-records .sg-tribe-metrics small { display:block; }
    #sg-combined-records [data-role="tribe-status"] { order:3; flex-basis:100%; }
    #sg-combined-records [data-role="tribe-view"] details { margin-left:auto; }
}
#sg-combined-records [data-role="favorites-info"] { order:3; margin-left:auto; padding:2px; color:#634925; cursor:pointer; font:inherit; border:0; background:none; box-shadow:none; text-shadow:none; }
#sg-combined-records [data-role="favorites-info"]:is(:hover,[aria-pressed=true]) { text-decoration:underline; text-underline-offset:2px; }
#sg-combined-records [data-role="favorites-info"]::before { content:"★ "; color:#905307; }
#sg-combined-records [data-role="compare-selection"] { background:#e9c58560; border-top:var(--sg-rule); }
#sg-combined-records [data-role="compare-chips"] { display:flex; flex:1 1 200px; flex-wrap:wrap; align-items:center; gap:4px; min-width:0; color:#664521; }
#sg-combined-records [data-action="remove-player"].btn { max-width:100%; overflow-wrap:anywhere; white-space:normal; background:#fff7e2; color:#5f3914; border:1px solid #ba914d; box-shadow:none; text-shadow:none; }
#sg-combined-records [data-action="remove-player"].btn:hover { background:#f7d8a1; }
#sg-combined-records [data-role="player-comparison-body"] { padding:7px; background:#f8eaca; border-top:var(--sg-rule); }
#sg-combined-records table[data-role="ranking-table"] td.sg-player-rank:first-child { position:relative; padding-left:22px; }
#sg-combined-records table[data-role="ranking-table"] td.sg-player-rank.sg-comparing { padding-left:40px; }
#sg-combined-records .sg-player-rank > :is([data-action="favorite"],[data-field="compare-player"]) { position:absolute; top:50%; transform:translateY(-50%); }
#sg-combined-records .sg-player-rank [data-field="compare-player"] { left:23px; width:13px; height:13px; }
#sg-combined-records th[data-gains] { background:#e6c374; color:#463008; }
#sg-combined-records small[data-gain] { font-weight:bold !important; background:#ffe5a1; padding-inline:2px; }
#sg-combined-records .sg-player > :is(a,span) { display:inline-block; vertical-align:middle; }
#sg-combined-records button[data-action="favorite"] { display:inline-grid; place-items:center; vertical-align:middle; left:1px; width:19px; height:19px; margin:0; border:0; padding:0; background:none; box-shadow:none; color:#82633b; text-shadow:none; cursor:pointer; font:16px/1 Arial,sans-serif; }
#sg-combined-records button[data-action="favorite"]::before { content:"☆"; }
#sg-combined-records button[data-action="favorite"][aria-pressed=true]::before { content:"★"; color:#b66808; }
#sg-combined-records button[data-action="favorite"]:is(:hover,:focus-visible) { background:#f6cb80; }
@container sg-filters (max-width: 580px) {
    #sg-combined-records [data-role="player-toolbar"] label { flex:1 1 100%; }
    #sg-combined-records [data-field="gains"] { flex:1; min-width:0; }
    #sg-combined-records [data-role="favorites-info"] { margin-left:0; margin-right:auto; }
    #sg-combined-records [data-role="compare-selection"] { display:grid; grid-template-columns:1fr repeat(3,auto); gap:5px; }
    #sg-combined-records [data-role="compare-chips"] { grid-row:1; grid-column:1/-1; }
    #sg-combined-records [data-action="show-comparison"] { grid-column:4; }
}
#sg-combined-records button[data-action="player-history"] { vertical-align:middle; width:18px; height:18px; margin:0 2px 0 0; border-radius:2px; }
#sg-combined-records button[data-action="player-history"] svg { width:100%; height:100%; display:block; }
#sg-combined-records button[data-action="player-history"]:is(:hover,:focus-visible,[aria-expanded="true"]) { color:#fff9de; background:#664019; }
#sg-combined-records [data-role="player-history"] > td:first-child { background:#f8eaca; padding:6px 9px; text-align:left; border-block:1px solid #ba914d; }
#sg-combined-records [data-role="player-history-heading"] { margin-bottom:5px; overflow-wrap:anywhere; }
#sg-combined-records table[data-fit="stack"] > tbody > tr[data-role="player-history"] { display:block; }
#sg-combined-records table[data-fit="stack"] > tbody > tr[data-role="player-history"] > td { display:block; }
#sg-combined-records table[data-fit="stack"] > tbody > tr[data-role="player-history"] > td::before { display:none; }
#sg-combined-records [data-role="actions"] { min-width:0; }
#sg-combined-records [data-role="filters"] { container:sg-filters / inline-size; min-width:0; }
#sg-combined-records [data-role="filter-row"] { padding:4px 7px; grid-template-columns:211px minmax(188px,1.25fr) minmax(153px,1fr) minmax(272px,1.42fr); background:var(--sg-band); border:var(--sg-rule); box-shadow:var(--sg-inset); }
#sg-combined-records [data-role="filter-row"] > * { min-width:0; }
#sg-combined-records [data-role="view-label"] > span { font-weight:bold; color:#432607; margin-right:4px; }
#sg-combined-records [data-role="tribe-stats"] { display:contents; }
#sg-combined-records [data-role="tribe-stats"] > span { display:flex; align-items:center; gap:7px; min-height:23px; }
#sg-combined-records [data-role="distance-filter"] { justify-content:flex-end; }
#sg-combined-records [data-action="self"] { min-width:10em; }
#sg-combined-records [data-role="page-jump"] > span { min-width:5.5ch; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="search-results"] { position:absolute; right:6px; pointer-events:none; font-size:88%; color:#71512c; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="distance-filter"] > label:nth-child(2) { flex:1; }
#sg-combined-records [data-field="distance"] { flex:1; min-width:4em; }
#sg-combined-records [data-role="continent-filter"] > label { flex:1 1 auto; }
#sg-combined-records [data-role="filter-row"] select { flex:1 1 0; width:0; min-width:72px; }
#sg-combined-records [data-role="filter-row"] label,
#sg-combined-records [data-role="search-form"] label,
#sg-combined-records [data-role="pagination"] label { display:inline-flex; align-items:center; gap:4px; min-width:0; white-space:nowrap; }
#sg-combined-records :is(select,input:not([type="checkbox"])) { box-sizing:border-box; height:23px; padding:1px 4px; font:inherit; border:1px solid #ad8b59; border-radius:2px; background:#fffaf0; color:inherit; }
#sg-combined-records input[type="checkbox"] { margin:0; accent-color:#805125; }
#sg-combined-records :is(input,select):disabled { opacity:.63; }
#sg-combined-records .btn { min-height:23px; box-sizing:border-box; white-space:nowrap; }
#sg-combined-records :focus-visible { outline:2px solid #7e4c15; outline-offset:1px; }
#sg-combined-records [data-role="tools"] { display:flex; flex-wrap:wrap; align-items:center; gap:4px 10px; min-width:0; margin-top:5px; }
#sg-combined-records [data-role="search-row"] { flex:1 1 310px; }
#sg-combined-records [data-role="search-form"] { flex:1 1 188px; min-width:0; }
#sg-combined-records [data-role="search-form"] label { flex:1 1 90px; position:relative; }
#sg-combined-records [data-field="search"] { flex:1; min-width:48px; }
#sg-combined-records [data-role="pagination"] { flex:0 1 auto; margin-left:auto; }
#sg-combined-records [data-role="pagination"] :is(form,label) { white-space:nowrap; }
#sg-combined-records [data-role="page-error"]:empty { display:none; }
#sg-combined-records [data-role="ranking-scroll"] { flex:1 0 100%; min-width:0; }
#sg-combined-records [data-role="ranking-table"] { border-spacing:1px; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="ranking-table"] :is(th,td) { padding:3px 4px; vertical-align:middle; }
#sg-combined-records [data-role="ranking-table"] th { position:relative; height:2.4em; text-align:left; line-height:1.18; }
#sg-combined-records th button:is([data-sort],[data-filter]) { border:none; margin:0; border-radius:0; font:inherit; color:inherit; cursor:pointer; background:none; box-shadow:none; text-shadow:none; }
#sg-combined-records th button[data-sort] { display:block; width:100%; text-align:inherit; padding:0 12px 0 0; min-height:2.4em; white-space:normal; }
#sg-combined-records th button[data-filter] { display:grid; place-items:center; position:absolute; inset:0 0 0 auto; width:15px; padding:0; opacity:.53; }
#sg-combined-records th button[data-filter]::after { content:""; width:9px; height:9px; background:currentColor; clip-path:polygon(0 0,100% 0,63% 46%,63% 80%,37% 100%,37% 46%); }
#sg-combined-records th button[data-sort]:hover { color:#773004; text-decoration:underline; }
#sg-combined-records th button[data-filter]:is(:hover,:focus-visible,[aria-expanded="true"]),#sg-combined-records th[data-filtered] button[data-filter] { background:#79501e; opacity:1; color:#fff6d7; }
#sg-combined-records th[aria-sort] { box-shadow:inset 0 -2px #773004; }
#sg-combined-records th[aria-sort]::after { content:""; pointer-events:none; position:absolute; bottom:2px; left:calc(50% - 5px); border-inline:4px solid transparent; border-bottom:4px solid #773004; }
#sg-combined-records th[aria-sort="descending"]::after { border-top:4px solid #773004; border-bottom:0; }
#sg-combined-records [data-role="column-filter"] { position:fixed; z-index:100001; padding:10px; background:#fff0cd; color:#432b13; border:1px solid #92632f; border-radius:3px; box-shadow:0 3px 12px #35220840; box-sizing:border-box; width:min(278px,95vw); max-height:93vh; overflow:auto; }
#sg-combined-records [data-role="column-filter"] div { display:flex; align-items:center; gap:6px; margin-top:7px; }
#sg-combined-records [data-role="column-filter"] label { flex:1; min-width:0; }
#sg-combined-records [data-role="column-filter"] input { display:block; width:100%; margin-top:3px; }
#sg-combined-records [data-role="column-filter"] [role="alert"] { color:#9a2605; }
#sg-combined-records [data-role="column-filter"] button:last-child { margin-left:auto; }
#sg-combined-records [data-role="ranking-table"][data-distance] :is(th,td) { padding-inline:3px; }
#sg-combined-records [data-role="ranking-table"] :is(.sg-numeric,td:not(.sg-name)) { text-align:right; }
#sg-combined-records [data-role="ranking-table"] .sg-name { min-width:4em; white-space:nowrap; }
#sg-combined-records [data-role="ranking-table"] td:nth-child(3).sg-name { min-width:7.6em; }
#sg-combined-records [data-role="ranking-table"] [data-record-date] { line-height:1.35; text-underline-offset:2px; }
/* Let the table report its natural width without stretching the native column. */
#sg-combined-records [data-role="ranking-scroll"] { container-type:inline-size; }
#sg-combined-records table[data-fit] :is(th,td) { padding-inline:2px; }
#sg-combined-records table[data-fit] .sg-resource, #sg-combined-records table[data-fit] .sg-resource [data-record-date] { white-space:normal !important; }
#sg-combined-records table[data-fit] td.sg-name { min-width:3.3em; }
#sg-combined-records table[data-fit] td.sg-name:nth-child(3) { min-width:7em; }
#sg-combined-records table[data-fit="tight"] { font-size:92%; }
#sg-combined-records table[data-fit="tight"] :is(th,td) { padding-inline:1px; }
#sg-combined-records table[data-fit="stack"] { display:block; }
#sg-combined-records [data-role="stack-controls"] { width:100%; text-align:left; height:38px; border:var(--sg-rule); background:#e9c585; color:#442700; padding-inline:8px; cursor:pointer; font:inherit; font-weight:bold; }
#sg-combined-records [data-role="stack-controls"]::before { content:"▸ "; }
#sg-combined-records [data-role="stack-controls"][aria-expanded="true"]::before { content:"▾ "; }
#sg-combined-records table[data-fit="stack"] :is(thead,tbody) { display:block; }
#sg-combined-records table[data-fit="stack"] tr { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(99px,100%),1fr)); gap:1px; border-bottom:2px solid #ba914d; }
#sg-combined-records table[data-fit="stack"] :is(td,th):nth-child(n) { box-sizing:border-box; width:auto; min-width:0; max-width:none; height:auto; padding:4px; white-space:normal !important; overflow-wrap:anywhere; }
/* In the stacked layout the name gets the rest of the rank line. */
#sg-combined-records table[data-fit="stack"] > tbody > tr > td:first-child { order:-2; }
#sg-combined-records table[data-fit="stack"] > tbody > tr > td.sg-name:is(:nth-child(2),:nth-child(3)) {
    order:-1; grid-column:2/-1; white-space:nowrap !important;
}
#sg-combined-records table[data-fit="stack"] td.sg-name > :is(a,span) {
    display:inline-block; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; vertical-align:middle;
}
#sg-combined-records table[data-fit="stack"] td.sg-player > :is(a,span),
#sg-combined-records table[data-fit="stack"][data-tribes] td.sg-name > a { max-width:calc(100% - 22px); }
@container (max-width: 339px) {
    #sg-combined-records table[data-fit="stack"] > tbody > tr > td.sg-name:is(:nth-child(2),:nth-child(3)) {
        order:-3; grid-column:1/-1;
    }
}
#sg-combined-records table[data-fit="stack"] td::before { display:block; content:attr(data-caption); color:#72512e; font-weight:normal; font-size:.88em; text-decoration:none; }
#sg-combined-records table[data-fit="stack"] td small { white-space:normal !important; }
#sg-combined-records table[data-fit="stack"] th button[data-filter] { width:20px; }
#sg-combined-records table[data-fit="stack"] th button[data-sort] { padding-right:19px; }
@container sg-mast (max-width: 860px) {
    #sg-combined-records [data-role="signature"] { border:0; padding:0; }
    #sg-combined-records [data-role="header"] { gap:3px 7px; }
    #sg-combined-records [data-role="header"] h2 { font-size:1.2em; }
    #sg-combined-records [data-role="header-actions"] .btn { padding-inline:4px; }
}
@container sg-mast (max-width: 760px) {
    #sg-combined-records [data-role="header-actions"] { flex:1 0 100%; max-width:100%; }
    #sg-combined-records [data-role="world-refresh"] { margin-right:auto; }
    #sg-combined-records [data-role="signature"] { margin-left:auto; }
    #sg-combined-records [data-role="status-line"] > details:first-of-type { margin-left:0; }
    #sg-combined-records [data-role="status-line"] { justify-content:space-between; }
    #sg-combined-records [data-role="freshness"] { padding-left:0; border:0; margin:0; }
}
@container sg-mast (max-width: 495px) {
    #sg-combined-records [data-role="header"] { justify-content:space-between; }
    #sg-combined-records [data-role="header"] h2 { font-size:1.12em; }
    #sg-combined-records [data-role="header-actions"] { display:contents; }
    #sg-combined-records [data-role="signature"] { order:1; margin-left:0; }
    #sg-combined-records [data-role="world-refresh"] { order:1; margin:0 0 0 auto; }
    #sg-combined-records [data-role="header"] .btn { order:3; flex:auto; margin:0 !important; }
    #sg-combined-records [data-role="header"]::before { content:""; order:0; flex-basis:100%; height:0; }
    #sg-combined-records [data-role="header"]::after { content:""; order:2; flex-basis:100%; height:0; }
    #sg-combined-records [data-role="header"] h2 { order:-1; }
    #sg-combined-records [data-role="status-copy"] { flex-basis:100%; }
    #sg-combined-records [data-role="freshness"] { flex:1 0 100%; justify-content:space-between; }
}
@container sg-filters (min-width: 866px) {
    #sg-combined-records [data-role="compare-period"] { width:211px; justify-content:space-between; }
    #sg-combined-records [data-role="compare-period"] select { min-width:0; width:149px; }
    #sg-combined-records [data-role="search-row"] { padding-left:8px; }
    #sg-combined-records [data-field="search"] { margin-left:18px; }
}
@container sg-filters (max-width: 865px) {
    #sg-combined-records [data-role="filter-row"] { grid-template-columns:repeat(2,minmax(0,1fr)); }
    #sg-combined-records [data-role="distance-filter"] { justify-content:flex-start; }
    #sg-combined-records [data-role="pagination"] { flex:1 1 100%; justify-content:space-between; }
}
@container sg-filters (max-width: 600px) {
    #sg-combined-records [data-role="filter-row"] { grid-template-columns:minmax(0,1fr); }
    #sg-combined-records [data-role="search-form"] label:focus-within [data-role="search-results"] { display:none; }
    #sg-combined-records [data-field="search"]:focus { padding-right:4px !important; }
    #sg-combined-records [data-role="tribe-stats"] > span > span { width:101px; }
    #sg-combined-records [data-role="filter-row"] > label,
    #sg-combined-records [data-role="continent-filter"] > label { display:grid; grid-template-columns:104px minmax(0,1fr); }
    #sg-combined-records [data-role="tribe-filter"] > label { width:104px; }
    #sg-combined-records [data-role="filter-row"] select { width:100%; }
    #sg-combined-records [data-role="distance-filter"] > label:first-child { width:104px; }
    #sg-combined-records [data-role="pagination"] { column-gap:3px; }
    #sg-combined-records [data-role="pagination"] .btn { padding-inline:4px; }
    #sg-combined-records [data-role="pagination"] label { gap:2px; }
}
@container sg-filters (max-width: 445px) {
    #sg-combined-records [data-role="search-row"] .btn { flex-shrink:0; }
    #sg-combined-records [data-action="self"] { width:10em; }
    #sg-combined-records [data-role="pagination"] button span { display:none; }
    #sg-combined-records [data-role="pagination"] button { min-width:25px; }
    #sg-combined-records [data-action="previous"]::before { content:"‹"; font-size:15px; }
    #sg-combined-records [data-action="next"]::before { content:"›"; font-size:15px; }
}
#sg-combined-records details[data-role="column-picker"] { display:contents; }
#sg-combined-records [data-role="column-picker"]::details-content { display:contents; }
#sg-combined-records [data-role="column-picker"]:not([open]) > [data-role="column-options"] { display:none; }
#sg-combined-records [data-role="column-picker"] > summary {
    order:5; display:inline-flex; align-items:center; gap:5px; list-style:none; white-space:nowrap;
    padding:3px 6px; color:#5d360f; background:linear-gradient(#fff5d9,#ebcb90);
    border:1px solid #a87a40; border-radius:3px; box-shadow:inset 0 1px #fff9e6; line-height:1.25;
}
#sg-combined-records [data-role="column-picker"] > summary::-webkit-details-marker { display:none; }
#sg-combined-records [data-role="column-picker"] > summary::before {
    content:""; width:11px; height:10px; border:1px solid currentColor;
    background:linear-gradient(currentColor,currentColor) top/100% 2px no-repeat,
        repeating-linear-gradient(to right,transparent 0 3px,currentColor 3px 4px);
}
#sg-combined-records [data-role="column-picker"] > summary span { font-size:90%; font-weight:normal; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="column-picker"] > summary:is(:hover,:focus-visible),
#sg-combined-records [data-role="column-picker"][open] > summary { color:#fff9de; background:#795023; box-shadow:none; }
#sg-combined-records [data-role="column-options"] {
    flex:1 0 100%; box-sizing:border-box; order:7; padding:6px; margin:0;
    border-block:var(--sg-rule); background:#fff5d7; color:#503312;
}
#sg-combined-records [data-role="column-checks"] { display:grid; gap:3px 8px; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); }
#sg-combined-records [data-role="column-checks"] label { display:flex; gap:6px; align-items:center; min-height:23px; cursor:pointer; padding:0 3px; }
#sg-combined-records [data-role="column-checks"] label:hover { background:#f1dbac; }
#sg-combined-records [data-role="column-checks"] label:has(:disabled) { color:#897352; cursor:default; }
#sg-combined-records [data-role="column-footer"] { display:flex; flex-wrap:wrap; gap:5px; align-items:center; margin-top:5px; border-top:var(--sg-rule); padding-top:5px; }
#sg-combined-records [data-role="column-footer"] span { flex:1 1 200px; color:#71451c; font-size:92%; }
@container sg-filters (max-width: 965px) {
    #sg-combined-records [data-role="history-bar"] { gap:4px 8px; }
    #sg-combined-records [data-role="comparison-meta"] { order:6; flex-basis:100%; flex-direction:row; justify-content:space-between; gap:0 12px; flex-wrap:wrap; }
    #sg-combined-records [data-role="comparison-meta"]:not(:has(span:not(:empty))) { display:none; }
}
@container sg-filters (max-width: 775px) {
    #sg-combined-records [data-role="compare-period"],
    #sg-combined-records [data-role="player-toolbar"] label { flex:1 1 45%; }
    #sg-combined-records [data-role="compare-period"] select { flex:1; min-width:0; }
    #sg-combined-records [data-role="favorites-info"] { margin-left:0; margin-right:auto; }
    #sg-combined-records [data-field="gains"] { flex:1; min-width:0; }
}
@container sg-filters (max-width: 580px) {
    #sg-combined-records [data-role="compare-period"],
    #sg-combined-records [data-role="player-toolbar"] label { display:grid; grid-template-columns:104px minmax(0,1fr); gap:4px; flex-basis:100%; }
    #sg-combined-records [data-role="history-bar"] select { width:100%; }
    #sg-combined-records [data-role="column-checks"] { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container sg-filters (max-width: 350px) {
    #sg-combined-records [data-role="column-picker"] > summary span { display:none; }
    #sg-combined-records [data-role="column-picker"] > summary { padding-inline:4px; }
    #sg-combined-records [data-role="history-bar"] { column-gap:4px; }
    #sg-combined-records [data-role="search-row"] { gap:4px !important; }
    #sg-combined-records [data-action="self"] { width:auto; min-width:0; padding-inline:4px; }
    #sg-combined-records [data-role="search-form"] { flex-basis:155px; }
    #sg-combined-records [data-role="search-results"] { display:none; }
    #sg-combined-records [data-field="search"] { padding-right:4px !important; }
    #sg-combined-records [data-role="search-form"] label { flex-basis:100px; }
}
@container sg-daily (max-width: 630px) {
    #sg-combined-records #sg-daily-history table { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:1px; }
    #sg-combined-records #sg-daily-history :is(thead,tbody,tr) { display:contents; }
    #sg-combined-records #sg-daily-history :is(th,td) { text-align:center; padding:3px 1px; }
    #sg-combined-records #sg-daily-history thead th:first-child { display:none; }
    #sg-combined-records #sg-daily-history tbody th:first-child { grid-column:1/-1; padding-left:6px; }
}
@container sg-today (max-width: 575px) {
    #sg-combined-records [data-role="today-heading"] { justify-content:space-between; }
    #sg-combined-records [data-action="refresh-today"] { order:0; }
    #sg-combined-records [data-role="today-heading"] [data-age] { order:1; }
    #sg-combined-records [data-role="today-table"] table { display:grid; grid-template-columns:45% 55%; grid-auto-flow:column; grid-template-rows:repeat(5,auto); }
    #sg-combined-records [data-role="today-table"] :is(thead,tbody,tr) { display:contents; }
    #sg-combined-records [data-role="today-table"] tr :is(td,th):nth-child(n) { width:auto; padding:3px 7px; text-align:left; }
    #sg-combined-records [data-role="today-table"] th { grid-column:1; }
    #sg-combined-records [data-role="today-table"] td { grid-column:2; }
}
`;
        panel.append(style);
    }

    // Widen only our own panel. Negative margins keep its footprint in the
    // native game column unchanged, including when that column is a table cell.
    function fitRankingTable(window,panel) {
        let current,width,labels,toggle,expanded=false,viewport;
        let left=0,right=0,preferred=0;
        function setMargins(before,after){
            if(left===before&&right===after)return;
            left=before;right=after;
            const extra=left+right;
            panel.style.marginLeft=-left+'px';panel.style.marginRight=-right+'px';
            panel.style.width=extra?'calc(100% + '+extra+'px)':'100%';
            panel.toggleAttribute('data-widened',extra>0);
        }
        function widen(wrapper){
            if(!viewport)return;
            if(panel.style.maxWidth)panel.style.maxWidth='';
            const rect=panel.getBoundingClientRect();
            if(!rect.width)return;
            const start=rect.left+left,end=rect.right-right;
            // A fixed-width game layout can itself extend past a zoomed
            // viewport. Keep our table accessible from the start of the page.
            const room=Math.floor(viewport-start-window.scrollX);
            if(room>=240&&room<end-start){
                setMargins(0,0);
                panel.style.maxWidth=(room-8)+'px';
                return;
            }
            // Keep the widest page seen so far to avoid moving the toolbar
            // when paging, filtering or switching to the shorter tribe table.
            const missing=wrapper.scrollWidth-wrapper.clientWidth;
            // Leave room for an extra digit and comparison controls, so a
            // slightly wider score does not shift the panel on every page.
            if(missing>0)preferred=Math.max(preferred,Math.ceil(rect.width+missing)+48);
            if(!preferred||(!left&&!right&&viewport<=end-start+20))return;
            let min=10,max=viewport-10;
            for(let child=panel,host=child.parentElement;host&&host!==window.document.body;child=host,host=host.parentElement){
                // Do not grow through a clipping or scrolling container.
                if(window.getComputedStyle(host).overflowX!=='visible'){
                    const edge=host.getBoundingClientRect().left+host.clientLeft;
                    min=Math.max(min,edge);max=Math.min(max,edge+host.clientWidth);
                }
                // Respect navigation alongside the ranking, even when the
                // rest of the enclosing layout has room to spare.
                for(const sibling of host.children){
                    if(sibling===child)continue;
                    const box=sibling.getBoundingClientRect();
                    // Narrow decorative borders are part of the game frame.
                    if(box.width<32||!box.height||box.top>=rect.bottom||box.bottom<=rect.top)continue;
                    if(box.right<=start)min=Math.max(min,box.right+4);
                    if(box.left>=end)max=Math.min(max,box.left-4);
                }
            }
            const before=Math.max(0,Math.floor(start-min)),after=Math.max(0,Math.floor(max-end));
            const extra=Math.min(before+after,Math.max(0,Math.ceil(preferred-(end-start))));
            const offset=Math.min(before,Math.max(Math.floor(extra/2),extra-after));
            setMargins(offset,extra-offset);
        }
        function labelRows(){
            for(const row of current.tBodies[0].rows){
                if(row.dataset.role==='player-history'||row.dataset.role==='tribe-breakdown')continue;
                for(let i=0;i<row.cells.length;i++)row.cells[i].dataset.caption=labels[i][1];
            }
        }
        function fit(){
            if(!current?.isConnected)return;
            const wrapper=current.parentElement;
            const available=window.document.documentElement.clientWidth;
            if(!wrapper.clientWidth||width===wrapper.clientWidth&&viewport===available)return;
            viewport=available;
            toggle.hidden=true;current.tHead.hidden=false;
            current.removeAttribute('data-fit');
            widen(wrapper);
            width=wrapper.clientWidth;
            if(width>=640){
                if(wrapper.scrollWidth>width)current.dataset.fit='compact';
                if(wrapper.scrollWidth>width)current.dataset.fit='tight';
            }
            if(width<640||wrapper.scrollWidth>width){
                toggle.hidden=false;current.tHead.hidden=!expanded;
                toggle.setAttribute('aria-expanded',String(expanded));
                current.dataset.fit='stack';
                labelRows();
            }
        }
        const observer=window.ResizeObserver&&new window.ResizeObserver(fit);
        return {
            measure(table,headers,button){
                observer?.disconnect();
                current=table;width=0;labels=headers;toggle=button;
                toggle.onclick=()=>{
                    expanded=!expanded;current.tHead.hidden=!expanded;
                    toggle.setAttribute('aria-expanded',String(expanded));
                };
                fit();
                observer?.observe(table.parentElement);
                // The native column can be fixed-width while the window resizes.
                observer?.observe(window.document.documentElement);
            },
            refit(){width=0;fit();},
            rowsChanged(){
                if(!current?.isConnected)return;
                const wrapper=current.parentElement;
                if(current.dataset.fit==='stack'&&wrapper.clientWidth<640){labelRows();return;}
                // New rows can require less space as well as more.
                // A fixed-width game column may also have gained a sidebar.
                if(preferred||current.dataset.fit||wrapper.scrollWidth>width){width=0;fit();}
            },
            close(){observer?.disconnect();current=null;toggle=null;}
        };
    }
