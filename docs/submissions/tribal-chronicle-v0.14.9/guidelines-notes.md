# In-game guidelines observed on 3 December 2026

The project recorded the [Beta Script Library Rules](https://zz1.tribalwars.works/game.php?screen=workshop_author) under Settings → Community Scripts Author → Script Library Rules. These notes summarize that earlier reading. No new in-game session was used to prepare v0.14.9.

- Players must initiate requests. The observed one-action-per-click rule specifies some renaming exceptions. The script reads categories in native order. The first page may use the same single short-page recheck as later pages. Confirm the adjacent end check for contradictory pagination. The Full confirmation includes a possible Quick Refresh for a matching saved roster if the ranking is incomplete. Ask reviewers whether using the six public exports this way within the original hourly collection is permitted. Reviewers still need to decide whether the batched reads, ranking and Today retries, one retry per interrupted public export and single short-page recheck per category are permitted.
- World-data collection is limited to once an hour. The observed rules also restrict excessive requests, third-party services, automatic account reactions and cookies. The current candidate preserves committed starts across failures and upgrades. Please clarify how the hour applies when a collection fails after some world data has arrived. Ask reviewers about authenticated same-origin reads, local storage and personal Today requests.
- Other restrictions cover gameplay automation, rally-point interactions, Premium replication and exchange interaction, alarms, tampering and interference with bot checks.
- Submissions need readable source, a meaningful description, official hosting, in-game configuration, any Premium dependency declaration and review of security, performance and applicable market rules. Updates require review.
- The author must review the full licence and verify the rights to grant it before accepting. There is no recorded acceptance or submission for this version.

The review covers the private 31-day personal log, saved public readings, local favorites, stored public rosters and affiliated village positions. Display preferences add a Today collapse flag and hidden column names in localStorage. They hold no scores or identifiers and initiate no requests.

Check the current in-game wording before testing or submitting. The fixed 300 ms spacing and three-request limit are proposed safeguards. Please confirm whether the one-hour rule also covers manually refreshing personal scores from the first ranking pages.
