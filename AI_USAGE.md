# AI usage

We used AI tools only for some tasks. All code from AI was read, run and tested by the team member before it was committed.
Rule for the team: never paste passwords, API keys or real guest data into an AI tool.

## AI tools used while building the project

| Member (ID) | AI tool | Task | What the AI gave | What we checked or changed |
|---|---|---|---|---|
| 24B031748 | Claude Code | Password reset stopped working after a refactor (commit `108669e`) | Found that a deleted view was still used in `urls.py` and that the `password_reset` rate limit was missing in settings; proposed the fix and a change to the test | Read the diff, ran `manage.py check` and the backend tests; the test was made to send the e-mail at once instead of in a background thread, so it does not fail by chance |
| 24B031748 | Claude Code | Staff statistics tab and PDF receipt (commit `e9a784b`) | Code for the statistics, the SVG charts, the PDF receipt (pdfmake) and the translations | Decided what the page and the receipt must show; checked in the browser with demo data (paid and refunded bookings, light and dark theme, three languages); checked that the PDF font shows Russian and Kazakh letters |
| 23B070994 | Claude Code | Review photos, favourite rooms, AI assistant extras (commit `d4cac4a`) | Backend and frontend code for review photos (re-encoded, without EXIF/GPS), favourites, voice input, nearby places, answer rating and admin statistics; SQL files 12–15 | Added backend tests (`test_new_features.py`); photos go through the same moderation as review text; the assistant log stores no account or IP |

Each team member adds their own rows to this table, from their own GitHub account.

## AI inside the product

The support chat has an AI assistant (commit `f7a15f5`, see [backend/AI_ASSISTANT.md](backend/AI_ASSISTANT.md)).
It uses the Groq API (or the Anthropic API). The key is read from `backend/.env` (`GROQ_API_KEY`) and is never stored in the repository; without a key the assistant answers 503 and the chat with staff still works.
