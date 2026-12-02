# Previous snapshot comparison

Keep the current and previous valid complete snapshot per world and village-count mode. Rotate them in the same IndexedDB transaction only after successful full traversal. Preserve schema compatibility with existing caches; discard malformed previous data without hiding valid current data. Never retain credentials, game-context URLs, Today values or nested history.

Compare player IDs and independently aggregated tribe IDs across complete snapshots. Resource delta is current minus previous total. Rank movement is previous global competition rank minus current rank: positive means improvement. Ties, new entries, membership changes and negative changes are valid. New entries show New; missing baselines and previews show no invented changes. Filters and pages do not rebase ranks or comparisons. Show the previous snapshot time and explain tribe roster changes.

Render compact deltas inside existing rank/total cells, preserving table columns and default total ordering. Restore comparisons from cache after reopening. Cache failures may compare with the known same-mode in-memory complete snapshot while keeping unsaved status explicit. Do not mix full/resource-only baselines, or rotate on failed/aborted transactions.

Cache and UI implementation are separated with an independent reviewer. Run narrow history, comparison and affected cache/UI checks; publish v0.9.7 through the existing validated immutable channel, monitor final-head checks, and do not merge.

The user's additional request adds opt-in caps 32/64 and intervals 50/25 ms. Preserve defaults 18/100 and helper defaults 3/300. Increase the hard ceiling to 64 and use a bounded per-category window for larger caps, while preserving all behavior at caps up to 18. Verify actual held-body capacity, selected spacing, serial-equal complete output and cancellation/failure drainage; persist the new options without triggering requests.
