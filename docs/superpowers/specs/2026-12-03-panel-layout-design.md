# Grouped panel layout

Approved layout-only change: retain the existing Tribal Wars styling, controls, calculations, request behaviour and preferences while organizing the interface by task.

Header: title/version and development Update remain together; primary Load/Refresh, busy-only Cancel and Close align to the right. One compact status/snapshot line sits underneath. A collapsed Settings disclosure holds village-count inclusion, request interval and maximum requests. Keep existing record information in an accessible disclosure.

Today: show the existing personal table with its Refresh today and comparison context below the header/status, above ranking filters. Keep this DOM section stable through table renders.

Filters: group View, tribe/member and continent selection on a dedicated row, then Search/Go/Clear and Go to yourself on a second row. Hide player-only filters in Tribes as before. Keep continent Load available when membership is missing; move its refresh, timestamp and explanatory copy into a compact Map data disclosure once data is ready. Make failure/cancellation/unsaved notices visible even with that disclosure closed. No hover-only information.

Results: display filter/comparison descriptions before a dedicated pagination row, immediately followed by the ranking table. Retain all page-size/jump/tie/rank/change behaviour. Keep search focus/caret and disclosure states during re-renders. Use wrapping groups with consistent gaps so narrower screens do not require scrolling the toolbar; allow horizontal scrolling within the ranking table area.

User spacing clarification: verify wide/narrow and open/closed disclosure states. Hide empty feedback/timestamp elements so they cannot reserve flex gaps or block margins. Use explicit compact paragraph margins instead of browser/theme defaults, and avoid stacking old inline margins with new flex gaps. Preserve visible loading/error/update feedback.

Non-goals: no network request changes, schema migrations, default changes, feature removals, new dependencies or redesign of data columns. Preserve development bootstrap/update protocols and Library isolation. Both standalone builds remain readable; live approval state is unchanged.
