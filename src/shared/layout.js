    // Scoped to the panel. Keep the game's native palette and button styling.
    function styleRecordsPanel(document,panel) {
        const style=document.createElement('style');
        style.textContent=`
#sg-combined-records { --sg-rule:1px solid #9a6f374d; color:#342310; line-height:1.35; }
#sg-combined-records [hidden] { display:none !important; }
#sg-combined-records [data-role="mast"] { container:sg-mast / inline-size; }
#sg-combined-records [data-role="header"] { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; }
#sg-combined-records [data-role="header"] h2 { font-size:1.42em; line-height:1.2; color:#37230f; padding:0; }
#sg-combined-records [data-role="version"] { color:#745735; }
#sg-combined-records [data-role="page-points"] { padding-left:12px; border-left:var(--sg-rule); font-weight:bold; }
#sg-combined-records [data-role="page-points"] > span { font-weight:normal; }
#sg-combined-records [data-role="settings"] label { display:inline-flex; align-items:center; gap:4px; }
#sg-combined-records [data-role="status-line"],
#sg-combined-records [data-role="today-heading"] { display:flex; align-items:center; gap:3px 12px; flex-wrap:wrap; }
#sg-combined-records [data-role="status-line"] { margin-top:4px; font-size:93%; color:#543b20; }
#sg-combined-records [data-role="status-copy"] { flex:1 1 auto; overflow-wrap:anywhere; min-width:0; }
#sg-combined-records [data-role="snapshot-comparison"]:not(:empty)::before { content:" · "; }
#sg-combined-records details { max-width:100%; min-width:0; }
#sg-combined-records details[open] { order:5; flex:1 0 100%; padding:4px 0; border-top:var(--sg-rule); }
#sg-combined-records summary { cursor:pointer; font-weight:bold; color:#633b17; }
#sg-combined-records summary:hover { text-decoration:underline; }
#sg-combined-records [data-role="personal-today"] { container:sg-today / inline-size; min-width:0; margin:6px 0; padding-top:5px; border-top:var(--sg-rule); }
#sg-combined-records [data-role="today-heading"] { margin-bottom:4px; }
#sg-combined-records [data-role="today-heading"] strong { font-size:1.08em; }
#sg-combined-records [data-role="today-status"] { margin-right:auto; font-size:92%; color:#634925; overflow-wrap:anywhere; }
#sg-combined-records [data-role="personal-today"] table { width:100%; table-layout:fixed; border-spacing:1px; margin:0; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="personal-today"] :is(td,th) { text-align:center; padding:4px; overflow-wrap:anywhere; }
#sg-combined-records [data-role="personal-today"] :is(td,th):first-child { text-align:left; padding-left:8px; width:17%; }
#sg-combined-records [data-role="personal-today"] td { font-weight:bold; }
#sg-combined-records [data-role="personal-today"] td span { font-weight:normal; color:#664521; white-space:nowrap; }
#sg-combined-records [data-role="actions"] { min-width:0; }
#sg-combined-records [data-role="filters"] { container:sg-filters / inline-size; min-width:0; }
#sg-combined-records [data-role="filter-row"] { padding:5px 0; }
#sg-combined-records [data-role="filter-row"] > label { flex:1 1 112px; max-width:210px; }
#sg-combined-records [data-role="filter-row"] > label > span { min-width:3.2em; }
#sg-combined-records [data-role="tribe-filter"] { flex:2 1 211px; }
#sg-combined-records [data-role="continent-filter"] { flex:1 1 174px; }
#sg-combined-records [data-role="distance-filter"] { flex:0 1 auto; }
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
#sg-combined-records [data-role="tools"] { display:flex; flex-wrap:wrap; align-items:center; gap:5px 14px; min-width:0; }
#sg-combined-records [data-role="search-row"] { flex:1 1 310px; }
#sg-combined-records [data-role="search-form"] { flex:1 1 188px; min-width:0; }
#sg-combined-records [data-role="search-form"] label { flex:1 1 90px; }
#sg-combined-records [data-field="search"] { flex:1; min-width:48px; }
#sg-combined-records [data-role="pagination"] { flex:0 1 auto; margin-left:auto; }
#sg-combined-records [data-role="pagination"] :is(form,label) { white-space:nowrap; }
#sg-combined-records [data-role="page-error"]:empty { display:none; }
#sg-combined-records [data-role="ranking-scroll"] { flex:1 0 100%; min-width:0; }
#sg-combined-records [data-role="ranking-table"] { border-spacing:1px; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="ranking-table"] :is(th,td) { padding:3px 4px; vertical-align:middle; }
#sg-combined-records [data-role="ranking-table"] th { text-align:left; line-height:1.18; }
#sg-combined-records [data-role="ranking-table"][data-distance] :is(th,td) { padding-inline:3px; }
#sg-combined-records [data-role="ranking-table"] :is(.sg-numeric,td:not(.sg-name)) { text-align:right; }
#sg-combined-records [data-role="ranking-table"] .sg-name { min-width:4em; max-width:7em; white-space:normal; overflow-wrap:anywhere; }
#sg-combined-records [data-role="ranking-table"] td:nth-child(3).sg-name { min-width:6em; max-width:10em; }
#sg-combined-records [data-role="ranking-table"] [data-record-date] { line-height:1.35; text-underline-offset:2px; }
@container sg-mast (max-width: 545px) {
    #sg-combined-records [data-role="header"] h2 { flex-basis:100%; }
    #sg-combined-records [data-role="page-points"] { border:0; padding:0; }
    #sg-combined-records [data-role="page-points"] span span { display:none; }
    #sg-combined-records [data-role="status-copy"] { flex-basis:100%; }
}
@container sg-filters (max-width: 805px) {
    #sg-combined-records [data-role="filter-row"] > :is(div,label) { flex:1 1 calc(50% - 8px); max-width:none; }
    #sg-combined-records [data-role="pagination"] { flex:1 1 100%; justify-content:space-between; }
}
@container sg-filters (max-width: 532px) {
    #sg-combined-records [data-role="filter-row"] > :is(div,label) { flex-basis:100%; }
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
    #sg-combined-records [data-role="pagination"] button span { display:none; }
    #sg-combined-records [data-role="pagination"] button { min-width:25px; }
    #sg-combined-records [data-action="previous"]::before { content:"‹"; font-size:15px; }
    #sg-combined-records [data-action="next"]::before { content:"›"; font-size:15px; }
}
@container sg-today (max-width: 575px) {
    #sg-combined-records [data-role="today-heading"] { justify-content:space-between; }
    #sg-combined-records [data-role="personal-today"] table { display:grid; grid-template-columns:45% 55%; grid-auto-flow:column; grid-template-rows:repeat(5,auto); }
    #sg-combined-records [data-role="personal-today"] :is(thead,tbody,tr) { display:contents; }
    #sg-combined-records [data-role="personal-today"] tr :is(td,th):nth-child(n) { width:auto; padding:3px 7px; text-align:left; }
    #sg-combined-records [data-role="personal-today"] th { grid-column:1; }
    #sg-combined-records [data-role="personal-today"] td { grid-column:2; }
}
`;
        panel.append(style);
    }
