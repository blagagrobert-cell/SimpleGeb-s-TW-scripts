module.exports={
  "output": "scripts/library/combined-records.js",
  "profile": {
    "maximumConcurrency": 3,
    "minimumDelay": 300,
    "defaultDelay": 300,
    "defaultConcurrency": 3,
    "delayOptions": [
      1000,
      500,
      300
    ],
    "concurrencyOptions": [
      3,
      2,
      1
    ],
    "settingsNamespace": "sg-combined-records:library-settings:v1",
    "automaticToday": false,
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
    "src/shared/world-refresh.js",
    "src/shared/panel.js",
    "src/shared/exports.js",
    "src/entries/library.js"
  ],
  "header": "UNAPPROVED Script Library acceptance candidate.\n * Proposed review bounds: 300 ms minimum, three requests maximum; not approved limits.\n * Same-origin ranking reads only. Today reads require an explicit button press."
};
