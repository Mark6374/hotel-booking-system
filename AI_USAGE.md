# AI usage

We used AI tools only for some tasks. All code from AI was read, run and tested by the team member before it was committed.
Rule for the team: never paste passwords, API keys or real guest data into an AI tool.

## AI tools used while building the project

| Member (ID) | AI tool | Task | What the AI gave | What we checked or changed |
|---|---|---|---|---|
| 24B031748 | Claude Code | Password reset stopped working after a refactor (commit `108669e`) | Found that a deleted view was still used in `urls.py` and that the `password_reset` rate limit was missing in settings; proposed the fix and a change to the test | Read the diff, ran `manage.py check` and the backend tests; the test was made to send the e-mail at once instead of in a background thread, so it does not fail by chance |
| 24B031748 | Claude Code | Staff statistics tab and PDF receipt (commit `e9a784b`) | Code for the statistics, the SVG charts, the PDF receipt (pdfmake) and the translations | Decided what the page and the receipt must show; checked in the browser with demo data (paid and refunded bookings, light and dark theme, three languages); checked that the PDF font shows Russian and Kazakh letters |
| 23B070994 | Claude Code | Review photos, favourite rooms, AI assistant extras (commit `d4cac4a`) | Backend and frontend code for review photos (re-encoded, without EXIF/GPS), favourites, voice input, nearby places, answer rating and admin statistics; SQL files 12–15 | Added backend tests (`test_new_features.py`); photos go through the same moderation as review text; the assistant log stores no account or IP. The first topic classifier matched "парк" inside "парковка" and "еда" inside "среда": changed the patterns to whole words and added test cases. Deleting a guest failed because Django tried to cascade into the new tables: set `on_delete=DO_NOTHING`, the database itself deletes the rows |
| 23B070994 | Claude Code | New models were missing from the Django admin menu (commit `43476d1`) | Found that the custom admin site lists models only from a fixed `SECTIONS` list; proposed a new "AI assistant" section and an "Other" fallback | Checked on my Mac in the Django admin that *Nearby places* and *Assistant answers* appear |
| 23B070994 | Claude Code | Nearby places list kept in git (commit `ffae964`) | `export_nearby_places` / `load_nearby_places` commands and `backend/db/nearby_places.json` | I entered the 17 places myself in the admin panel and checked their names, walking times and distances; exported them to `nearby_places.json` and uploaded the file (commit `35533cf`); a round-trip test (export, then load) was added |
| 23B070994 | Claude | Business analysis pack and project documents (PR #5, #6) | Drafts of requirements, priorities, acceptance criteria, risks and traceability tables from my notes, the README and the code | The survey answers are real (25 respondents, my Google Form); I checked every number against the xlsx and every requirement against the running system, removed claims we cannot prove, and decided priorities and wording myself |
| 23B070994 | Claude Code | `seed/load_demo_data.sh` | One script that runs the SQL files and the seed commands in the right order | Ran it on an empty database: all scripts and seed commands finished, the site and both admin panels opened with the demo data |
| 24B032036 | Claude | Promo codes and discounts (week 14): `booking/promo.py`, `db/16_promo_codes.sql`, checkout field, receipt lines, admin tab | Decided the rules (7+ nights 10 %, code percent, max 50 %, one use per guest); the database tests found a wrong FOREIGN KEY rule in the first SQL version, which was fixed |

Each team member adds their own rows to this table, from their own GitHub account.

## AI inside the product

The support chat has an AI assistant (commit `f7a15f5`, see [backend/AI_ASSISTANT.md](backend/AI_ASSISTANT.md)).
It uses the Groq API (or the Anthropic API). The key is read from `backend/.env` (`GROQ_API_KEY`) and is never stored in the repository; without a key the assistant answers 503 and the chat with staff still works.
