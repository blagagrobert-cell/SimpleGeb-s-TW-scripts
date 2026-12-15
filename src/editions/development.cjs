module.exports={
  "output": "scripts/combined-records.js",
  "profile": {
    "maximumConcurrency": 64,
    "minimumDelay": null,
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
    "settingsNamespace": "sg-combined-records:settings:v1",
    "worldRefreshInterval": 3600000
  },
  "modules": [
    "src/development/bootstrap.js",
    "src/development/panel-update.js",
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
    "src/shared/panel.js",
    "src/shared/exports.js",
    "src/entries/development.js"
  ],
  "header": "Script Library review candidate. Standalone ranking reads stay on the game origin.\n * The optional hosted entry resolves a public GitHub release and loads it through jsDelivr.\n * No automatic game actions.\n * Records may have been achieved on different dates; this is not one day's income."
};
