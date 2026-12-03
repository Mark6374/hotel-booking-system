# AI assistant in the chat widget

The chat button now has two tabs: **AI assistant** (works without login) and **Support** (live chat with the front office, as before).

The assistant answers guest questions about the hotel (address, rooms, prices, cancellation and booking rules)
and picks a room for a request like *"We are two, 10–13 December, we need a work desk"*, using the real bookings in MySQL.

## Setup

```
pip install -r requirements.txt          # adds the groq and anthropic packages
```

In `backend/.env` – **one** of the two keys:

```
GROQ_API_KEY=gsk_...                      # Groq, free plan: console.groq.com -> API Keys
# ANTHROPIC_API_KEY=sk-ant-...            # or Claude (paid): console.anthropic.com
# ASSISTANT_PROVIDER=groq                 # optional, when both keys are set
# ASSISTANT_MODEL=openai/gpt-oss-120b     # optional; e.g. llama-3.3-70b-versatile on Groq, claude-haiku-5-5 on Claude
```

Without a key the endpoint answers `503` and the widget says the assistant is unavailable; the rest of the site works.

**Groq free plan limits** are per account (see console.groq.com -> Settings -> Limits), roughly 30 requests and
8,000 tokens per minute. One guest question takes 2–3 model calls of about 1,000 tokens each, so a few questions per
minute work; more return 429 and the widget shows "not available right now" – wait a minute.

## How it works (`booking/assistant.py`)

```
guest question ──► POST /api/assistant/ ──► model (Groq/Claude) ──► tool call ──► Django ORM (MySQL) ──► tool result ──► model ──► answer
                                       get_hotel_info / list_room_types / search_rooms / get_nearby_places
```

* **The model only understands the question and writes the answer.** Every fact comes from the tools:
  * `get_hotel_info` – `HOTEL_FACTS` in `assistant.py` (address, front desk, cancellation policy, booking rules). **Edit hotel facts there**;
  * `list_room_types` – `room_type` + `room` tables;
  * `search_rooms(check_in, check_out, guests, features)` – free rooms per type for the dates. It uses the same overlap
    rule as `CreateBookingView`: a room is taken if an active booking (`Confirmed` / `CheckedIn`) has
    `check_in < our check_out` and `check_out > our check_in`; rooms in `Maintenance` are never offered.
    `features` (e.g. `["desk"]`) are matched against the room type description.
* **Read-only and private.** The tools return counts and prices only – no guest names, no room numbers that are taken.
  The assistant cannot book or cancel; the guest presses **Book** under the answer, which fills in the booking form
  (dates, guests, one room of that type) and continues with the normal, transactional booking.
* **Stateless.** The browser keeps the conversation and sends the last 20 messages with each question; nothing is stored.
* **Limits.** 20 questions per minute per IP (`assistant` throttle in settings), 1000 characters per message, at most 5 tool rounds per answer.

## API

`POST /api/assistant/` (no login needed)

```json
{"messages": [{"role": "user", "content": "Мы вдвоём, 10-13 декабря, нужен рабочий стол"}]}
```

```json
{
  "reply": "Deluxe with a work desk is free: $90 per night, $270 for 3 nights.",
  "suggestions": [{"room_type_id": 2, "type_name": "Deluxe", "check_in": "2026-12-14", "check_out": "2026-12-17",
                   "guests": 2, "nights": 3, "price_per_night": "90.00", "total": "270.00", "free_rooms": 2}]
}
```

`suggestions` are the free room types that fit all guests and have every requested feature (from the last search).
Errors: `400` bad input, `429` too many questions, `502` the model did not answer, `503` no API key.

## Places near the hotel (`booking/nearby.py`, table `nearby_place`, `db/15_nearby_places.sql`)

Questions like *"Where can I eat nearby?"*, *"How do I get to the metro?"*, *"Какие достопримечательности рядом?"*
are answered with the tool **`get_nearby_places(category)`**. It returns only the places the **hotel** listed:
name, category (cafe, restaurant, transport, attraction, park, shop, pharmacy, bank, other), description, address,
walking minutes, distance. The model is told to name nothing that is not in the list; when the list has nothing
suitable it says so and suggests the front desk.

Staff edit the list in the **Django admin → Nearby places** (groups *Front desk* and *Managers*; run
`python manage.py setup_admin_groups` again). Untick *is active* to hide a closed place.

**The list is kept in git** as `backend/db/nearby_places.json`, so every computer has the same places:

```bash
python manage.py export_nearby_places   # after editing places in the admin: database -> file, then commit the file
python manage.py load_nearby_places     # on any other computer after git pull: file -> database
python manage.py load_nearby_places --replace   # also delete places that are not in the file
```
Loading twice is safe: a place with the same name is updated, never added twice. `seed_demo` loads this file when
the table is empty (or a few demo places if the file does not exist yet).

## Statistics and 👍 / 👎 (`booking/assistant_stats.py`, table `assistant_answer`, `db/14_assistant_stats.sql`)

* Every answered question is saved with the answer, a **topic** (availability, prices, cancellation, booking,
  checkin, location, neighborhood, rooms, hotel, other – from the tools the model used and key words in Russian,
  Kazakh and English), the language and the tools used. **No account and no IP address** are stored.
* The answer comes back with `answer_id` and a signed `feedback_token`. Under every answer the guest can press
  👍 / 👎: `POST /api/assistant/feedback/ {"answer_id", "token", "rating": "up" | "down" | "none"}` (no login,
  60 per hour per IP, the token works for 7 days and only for that answer).
* **React admin → AI assistant** (`GET /api/admin/assistant-stats/?days=7|30|90|0`, admin only): number of questions,
  share of 👍 / 👎, topics, the 10 most frequent questions (the same question in different spelling is counted
  once), questions per day, and the answers rated 👎 with the question – that is where a fact is missing.
  The full log is also in the Django admin → *Assistant answers* (read only).
* Old rows: `python manage.py prune_assistant_log --days 180` (e.g. once a month).
* If the table does not exist yet, the assistant still answers; only the statistics are skipped.

## Voice input

The microphone button next to the message box uses the browser's own speech recognition (Web Speech API:
Chrome, Edge, Safari; language = the language of the site, ru-RU / kk-KZ / en-US). The words appear in the box
while the guest speaks; she checks them and presses *Send*. Where the browser has no speech recognition
(Firefox) the button is hidden. Nothing is sent to our server except the final text. The page must be opened over
HTTPS (or localhost) for the browser to allow the microphone.

## Tests

```
USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking.test_assistant booking.test_new_features
```

The model is replaced by a fake that calls the tools, so the tests need no key and no internet.
