module.exports={
  "output": "scripts/library/combined-records.js",
  "profile": {
    "maximumConcurrency": 64,
    "minimumDelay": 25,
    "defaultDelay": 50,
    "defaultConcurrency": 32,
    "delayOptions": [
      300,
      100,
      50,
      25
    ],
    "concurrencyOptions": [
      64,
      32,
      18,
      6,
      3
    ],
    "settingsNamespace": "sg-combined-records:library-settings:v1",
    "worldRefreshInterval": 3600000
  },
  "modules": [
    "src/library/panel-controls.js",
    "src/shared/profile.js",
    "src/shared/core.js",
    "src/shared/parser.js",
    "src/shared/requests.js",
    "src/shared/ranking.js",
    "src/shared/cache.js",
    "src/shared/today.js",
    "src/shared/continents.js",
    "src/shared/points.js",
    "src/shared/defeated.js",
    "src/shared/details.js",
    "src/shared/layout.js",
    "src/shared/sort.js",
    "src/shared/columns.js",
    "src/shared/world-refresh.js",
    "src/shared/diagnostics.js",
    "src/shared/refresh-report.js",
    "src/shared/updates.js",
    "src/shared/personal-history.js",
    "src/shared/daily-performance.js",
    "src/shared/player-chart-controls.js",
    "src/shared/player-history.js",
    "src/shared/player-details.js",
    "src/shared/favorites.js",
    "src/shared/player-comparison.js",
    "src/shared/player-tools.js",
    "src/shared/tribe-performance.js",
    "src/shared/tribe-view.js",
    "src/shared/panel.js",
    "src/shared/exports.js",
    "src/entries/library.js"
  ],
  "header": "UNAPPROVED Script Library acceptance candidate.\n * Configurable review profile: default 50 ms/32 requests; minimum 25 ms/maximum 64; not approved limits.\n * Same-origin ranking reads only. Today reads require an explicit button press."
};
