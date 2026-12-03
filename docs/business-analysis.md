# Business analysis pack

**Author:** 23B070994 (Meruyert Adiletkyzy) — project manager, business and system analyst

Juniper Court is one hotel's own booking site and front-desk tool: a guest finds a free room, books and pays in one step, and staff run rooms, bookings, payments and reviews in one place, with no platform commission.

**Status: built and merged.** 10 of 11 project objectives are fully delivered (testing is partly) and 18 of 19 functional requirements run on the main branch; 208 backend tests pass. Before the defence, three claimed deliverables must still be added to the repository (Docker file, load test, CI) and the December features need website tests.

Contents: [Overview](#overview) · [Delivery status](#delivery-status) · [Stakeholders](#stakeholders) · [User evidence](#user-evidence) · [Requirements](#requirements) · [Priorities](#priorities) · [Process model](#process-model) · [Acceptance criteria](#acceptance-criteria) · [Acceptance tests](#acceptance-tests) · [Decisions log](#decisions-log) · [Risks](#risks-and-risk-decisions) · [Rollout plan](#rollout-plan)

## Overview

**Problem.** A small hotel takes bookings by phone, messengers and a spreadsheet. The same room can be sold twice, guests cannot see free rooms without calling, and the owner counts revenue by hand.

**Scope for Week 15.** A working, demonstrable system for one hotel: search, booking with simulated payment, cancellation, front desk, admin panel, reviews, support chat with an AI assistant, three languages (EN, RU, KK).

**Out of scope.** Real bank payments, more than one hotel, a mobile app, sync with Booking.com.

| Layer | Technology |
| --- | --- |
| Website | React 18 + Vite |
| API | Django 6 + Django REST framework, Django Channels for chat |
| Database | MySQL 8, normalized to 3NF, triggers for business rules |
| AI assistant | Groq API (or Anthropic API), read-only tools over the database |

Requirement IDs (FR-xx, NFR-xx) link the sections together.

## Delivery status

Every feature objective from the project brief is met in code; what remains is test and deployment evidence in the repository, not features.

| # | Objective ([aim-and-objectives.md](aim-and-objectives.md)) | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Normalized MySQL database with rules that refuse wrong data | Done | backend/db/02, 05; DB-10 … DB-27 |
| 2 | Search free rooms; room details, photos, reviews | Done | FR-01, FR-02; UI-01 … UI-08 |
| 3 | Booking, rooms and payment in one transaction | Done | FR-03; DB-25 … DB-27; UI-15 … UI-19 |
| 4 | Each role only its own rights | Done | API-01 … API-03; test_privacy_and_phone |
| 5 | Staff: check-in/out, rooms in repair, support chat, statistics | Done | FR-07, FR-10, FR-16 |
| 6 | Admin: accounts, prices, reviews published only after approval | Done | FR-08, FR-17; test_admin, test_reviews |
| 7 | Account protection: hashing, lock after 5 tries, rate limits, reset by e-mail | Done | NFR-02; UI-27 … UI-42 |
| 8 | EN, RU, KK; dark theme; mobile layout | Done | NFR-04; i18n check: 0 problems |
| 9 | PDF receipt after payment | Done | FR-05; checked by hand |
| 10 | Tests and test reports | Partly | 208 backend, 42 website, 27 database, 5 API tests pass; no website tests for December features; load test not in the repository |
| 11 | AI assistant 24/7 (text or voice) and what guests ask, for the admin | Done | FR-11 … FR-15; test_assistant, test_new_features |

**Success criteria.** No double booking: met (transaction, triggers, DB-25). Staff see every booking and payment in one place: met. A guest books and pays in under 2 minutes: not yet measured; time it at the rehearsal.

### Delivery history

| When | What reached the main branch |
| --- | --- |
| 4 Dec | Nearby places list kept in git (PR #4); AI assistant section in the Django admin menu (PR #3) |
| 3 Dec | Review photos, favourites, voice input, nearby places, 👍/👎 and AI statistics (PR #2); staff statistics and PDF receipts; password reset fix; README and project documents |
| 27 Nov | AI assistant in the chat (PR #1); failed-login notice; staff answer the support chat |
| 26 Nov | English, Russian, Kazakh; support chat, profile photos, review moderation |
| 19–20 Nov | Reviews, availability calendar, dark theme, notifications; login lock |
| 13 Nov | Role-based pages; React site connected to the Django + MySQL backend; password reset; test fixes |
| 6 Nov | Django + MySQL design and plan; real room photos |
| 5 Nov | First prototype (plain JavaScript), then rewritten in React |

### Before the defence

- [ ] Merge the pull request with this pack and the survey file (docs/business-analysis)
- [ ] Commit the Docker file (24B032040) and the load test with its results (24B032041), or remove them from the README team table
- [ ] Add CI that runs the backend tests on every pull request (24B032041)
- [ ] Add website tests for review photos, favourites, the AI chat, receipts and staff statistics (24B032036)
- [ ] Rehearse from a clean clone with the rollout checklist, timing one booking (NFR-01)

## Stakeholders

The hotel owner and the course instructor decide what counts as done; guests and staff decide whether the system is actually used.

| Stakeholder | Interest | Influence | How we engage |
| --- | --- | --- | --- |
| Hotel owner / administrator | No double booking, revenue and occupancy without manual counting, no platform commission, own guest data | High | Admin panel with statistics; risk register and decisions log shared |
| Front-desk staff | All bookings in one place, fast check-in and check-out, close a room for repair, answer chat | Medium | Front desk page and Django admin designed around their daily tasks |
| Guests (local and foreign) | See free rooms and prices, book and pay in under 2 minutes, cancel online, answers in their language | Medium | Customer Development survey; AI assistant ratings; checks in EN, RU, KK |
| Course instructor (Basics of Information Systems) | Working, demonstrable system by Week 15, documentation, test evidence, individual contributions | High | Weekly status checks; tasks with owners in Notion; this pack and test reports |
| Development team (6 students) | Clear requirements and priorities, no rework, fair split of work | Medium | Notion task board, GitHub pull requests, role and access matrix |
| External services (Groq API, e-mail, simulated bank) | Correct API use, keys kept secret | Low | Keys only in `backend/.env`; the site works without the AI key |

**Team roles.** Project manager, business and system analyst: 23B070994. Frontend: 24B031748. Backend: 24B032103. Testing and use cases: 24B032036. Frontend–backend connection and security: 24B032040. Database, load test, CI/CD: 24B032041.

## User evidence

The requirements rest on a Customer Development survey of travellers (Google Forms, 10–12 Nov 2026, 25 respondents) and, since December, on what guests ask the AI assistant inside the product.

| Source | When | What it told us | Requirements it drives |
| --- | --- | --- | --- |
| [Customer Development survey](custdev-survey.xlsx) (Google Forms) | 10–12 Nov 2026 | Travellers' pain points, the channels they book through, payment preferences and what an MVP must include | FR-01–FR-06, NFR-01, NFR-04 |
| Executive summary of the survey | 11 Nov 2026 | Pain points validated; each turned into a requirement with a MoSCoW priority and a KPI | Requirements, Priorities |
| User flow for the MVP | 12 Nov 2026 | Four stages: search → room locked in one transaction → payment (Kaspi QR as the target method) → after booking | FR-02, FR-03, FR-05 |
| [Competitor and SWOT analysis](competitors-and-swot.md) | Nov 2026 | Platforms take a commission and keep the guest relationship; template sites cannot show free rooms | Scope, positioning |
| AI assistant log and 👍/👎 ratings | from 3 Dec 2026 | Live view of what guests ask most (topics, top 10 questions) and which answers fail | FR-14, FR-15 |
| Test reports (Weeks 12–13) | 13 Nov – Dec 2026 | Defects found by role-based testing: personal data leak, weak phone validation, missing business rules | NFR-02, NFR-03, FR-08 |

### Survey results (n = 25)

All answers, the summary and the pain point → requirement mapping: [custdev-survey.xlsx](custdev-survey.xlsx).

Travellers are unhappy with how they book today and want a direct, transparent hotel site: 22 of 25 are interested and 21 would use it.

| Finding | Result | What it means for the system |
| --- | --- | --- |
| How they book today | 16 of 25 (64%) through aggregators (Booking.com, Ostrovok); 7 directly by Instagram/WhatsApp, phone or the hotel site | Aggregators are the habit to beat: our site must be as quick and clear (FR-01, FR-03, NFR-01) |
| Satisfaction with booking today | 2.84 out of 5; 23 of 25 rate it 3 or lower | Room to win with a simpler flow |
| Interest in a direct, transparent platform | 22 of 25 (88%) very or rather interested | Confirms the direct-booking idea |
| Would use the new system | 21 of 25 (84%) definitely or rather; 1 would not | Target adoption for the MVP |
| Local payment (Kaspi QR, Apple Pay) | 18 of 25 (72%) very important, 7 rather important, none unimportant | Strongest gap in the current build: real payment (FR-19) is Won't for this release |
| Instant confirmation and free cancellation | 17 of 25 (68%) very important, 7 rather important | Instant booking with real availability (FR-03, FR-11) and online cancel with refund (FR-05) |
| Typical budget per night | 25,000–45,000 ₸ for 11 of 25 (44%); 45,000–75,000 ₸ for 7 | Price levels for the demo room types |
| Who answered | Almaty 14, Astana 6, Shymkent 2, other cities 3; most aged 26–35 (10) | Local guests first, so RU and KK matter as much as EN (NFR-04) |

**Pain points named most often** (open answers, one per respondent): hidden fees or a higher price than booking directly; waiting hours for a manager to confirm a room; strict or unclear cancellation; fake ratings and outdated photos; missing receipts for business trips; clumsy hotel sites on mobile. Each one maps to a requirement: final price shown before payment (FR-01, FR-03), instant confirmation (FR-03), online cancel (FR-05), verified-stay reviews with photos (FR-08), PDF receipt (FR-05), mobile layout (NFR-04).

**Most wanted feature:** a transparent final price (3 respondents), then e-receipts and online check-in, verified guest photos and reviews, one-click Kaspi payment (2 each).

**How evidence keeps flowing.** The admin's AI assistant section shows topics and answers rated 👎. A topic that keeps failing becomes a new fact in the hotel's list or a new requirement.

## Requirements

19 functional and 8 non-functional requirements; 18 of the 19 functional ones are in the current build.

### Functional requirements

| ID | Requirement | Actor | Status |
| --- | --- | --- | --- |
| FR-01 | Search free rooms by check-in, check-out and number of guests | Visitor | Done |
| FR-02 | View room type details: photos, capacity, price, reviews and rating | Visitor | Done |
| FR-03 | Book one or several rooms and pay in one step; booking, rooms and payment saved in one transaction | Guest | Done |
| FR-04 | Sign up, log in, reset a forgotten password by e-mail | Visitor | Done |
| FR-05 | My account: see upcoming and past bookings, cancel a confirmed booking with refund, download a PDF receipt | Guest | Done |
| FR-06 | Availability calendar: see which dates have free rooms before choosing | Visitor | Done |
| FR-07 | Front desk: all bookings with filters, check in, check out, close or reopen a room | Staff | Done |
| FR-08 | Write one review per completed stay (1–5 stars, comment, up to 3 photos); published only after admin approval | Guest, Admin | Done |
| FR-09 | Save favourite room types with a heart and find them in My account | Guest | Done |
| FR-10 | Live support chat between a guest and the front office | Guest, Staff | Done |
| FR-11 | AI assistant answers hotel questions and picks a free room from real availability | Visitor | Done |
| FR-12 | Ask the AI assistant by voice (EN, RU, KK) | Visitor | Done |
| FR-13 | AI assistant recommends places nearby only from the list the hotel keeps | Visitor, Admin | Done |
| FR-14 | Rate each AI answer 👍 / 👎 | Visitor | Done |
| FR-15 | Admin sees AI statistics: topics, top questions, answers rated 👎 | Admin | Done |
| FR-16 | Staff statistics: revenue, average payment, occupancy, bookings by status | Staff | Done |
| FR-17 | Admin manages accounts and roles, room prices, demo data | Admin | Done |
| FR-18 | Profile: edit name and phone, profile photo, change password | Guest | Done |
| FR-19 | Real online payment (Kaspi QR or bank card) | Guest | Not in build (simulated) |

### Non-functional requirements

| ID | Requirement | Measure | Status |
| --- | --- | --- | --- |
| NFR-01 | Fast booking | A guest books and pays in under 2 minutes | Not measured yet |
| NFR-02 | Account security | Hashed passwords; 5 wrong passwords lock the account for 15 min; rate limits; notice about failed logins | Done |
| NFR-03 | Data integrity | No double booking, no more guests than capacity, no past check-in: refused by the API transaction and by database triggers | Done |
| NFR-04 | Usability | EN, RU, KK; mobile layout without horizontal scrolling; light and dark theme | Done |
| NFR-05 | Privacy | A guest sees only her own data; review photos stripped of GPS; AI log stores no account or IP | Done |
| NFR-06 | Performance | 50–60 users per minute without errors (load test) | Not in the repository (no load test or results committed) |
| NFR-07 | Resilience | Without an AI key the assistant answers 503 and the rest of the site works | Done |
| NFR-08 | Quality | Backend unit tests, UI tests and API checks pass before every merge | Partly: 208 backend tests pass, run by hand; no CI yet |

The role and access matrix (8 functions × Visitor / Guest / Admin, Nov 2026) planned MFA before the admin page. The current Django build protects admin with passwords, the login lock and rate limits; MFA stays a planned control (see Risks).

## Priorities

The booking core is Must; everything that helps guests decide or helps staff work faster is Should or Could; real payment is Won't for this release.

| Priority | Requirements | Why |
| --- | --- | --- |
| Must | FR-01, FR-02, FR-03, FR-04, FR-05, FR-07, FR-17, NFR-02, NFR-03 | Without them a guest cannot book safely and the hotel cannot run the front desk; double booking is the problem the project exists to remove |
| Should | FR-06, FR-08, FR-10, FR-11, FR-16, FR-18, NFR-01, NFR-04, NFR-05 | Survey pain points: guests want to see availability and others' experience before paying; staff need statistics; foreign guests need EN |
| Could | FR-09, FR-12, FR-13, FR-14, FR-15, NFR-06, NFR-07, NFR-08 | Raise conversion and show where the assistant fails, but the hotel works without them |
| Won't (this release) | FR-19 real payment, MFA for admin, multi-hotel, Booking.com sync | Need a bank contract or more time than Week 15 allows; recorded as next steps |

**Rule for new requests.** A new idea enters as Could unless it fixes a defect in a Must, or user evidence (survey, 👎 answers) shows it blocks booking. The analyst decides with the team at the weekly status check.

## Process model

**As-is (before the system).** The guest phones or messages the hotel; the administrator checks a paper or Excel list, confirms by message and takes payment on arrival. Nothing stops the same room being promised twice, and nobody sees free rooms or revenue at a glance.

**To-be (the system).** The guest books online; the system re-checks the rooms inside the payment transaction, so a booking either fully exists or does not exist at all.

```mermaid
flowchart LR
    subgraph Guest
        A[Search dates] --> B[Pick rooms] --> C[Log in / sign up] --> D[Pay]
    end
    subgraph System
        S[Show free rooms]
        Q{Still free<br/>and paid?<br/><i>one transaction</i>}
        OK[[Save booking HB-xxxx]]
        R[Roll back: nothing saved]
    end
    subgraph FD [Front desk]
        CI[Check in] --> CO[Check out]
    end
    A --> S --> B
    D --> Q
    Q -- yes --> OK -- arrival day --> CI
    Q -- no --> R -- choose other rooms --> B
    CO -. stay completed: guest can review .-> B
```

If another guest takes the room or the bank declines the card between search and payment, everything rolls back and the guest picks again; staff only ever see bookings that are paid.

**Supporting processes.**

1. Cancellation: a guest cancels a Confirmed booking before check-in; the payment becomes Refunded.
2. Review: after check-out the stay appears under Rate your stays; the review (and its photos) waits as Pending until an admin publishes or hides it.
3. Support: a question goes to the AI assistant first; anything it cannot answer goes to the Support tab, where staff reply live.
4. Room repair: staff close a room; it disappears from search until reopened.

## Acceptance criteria

A requirement is accepted when every scenario below holds on the demo data in all three languages.

| Req. | Given | When | Then |
| --- | --- | --- | --- |
| FR-01 | Dates in the future, check-out after check-in, 1–10 guests | The visitor searches | Only room types with at least one free, open room are offered, with free count and total price |
| FR-01 | Check-in in the past or check-out not after check-in | The visitor searches | A field error is shown; no results |
| FR-03 | A logged-in guest picked rooms that are free | She pays with a valid card | One booking HB-xxxx with its rooms and a Paid payment is saved and shown |
| FR-03 | Another guest booked the same room a moment earlier | She pays | Nothing is saved, the message names the taken room, she can pick again |
| FR-03 | The bank declines the card | She pays | Nothing is saved; no room is blocked without payment |
| FR-04 | An account with that e-mail exists | The visitor asks for a reset | The same answer is shown as for an unknown e-mail; the link works once, for 1 hour |
| FR-05 | A Confirmed booking before check-in | The guest cancels it | Status Cancelled, payment Refunded, the room is free again |
| FR-07 | A Confirmed booking for today | Staff press Check in, later Check out | Status moves Confirmed → CheckedIn → Completed; no other order is accepted |
| FR-08 | A Completed stay not yet reviewed | The guest submits 1–5 stars, a comment and up to 3 photos | The review is Pending and not public until an admin publishes it; a 4th photo is refused |
| FR-08 | No completed stay in that room | The guest tries to review | Refused: review only after a finished stay |
| FR-09 | A visitor hearted 2 room types | She logs in | Both appear in My account → Favourites, also on her other devices |
| FR-11 | Free rooms exist for the dates | A guest asks: 2 people, 10–13 Dec, need a desk | The answer names a free matching type with price per night and total, plus a Book button |
| FR-12 | Chrome, Edge or Safari, microphone allowed | The guest speaks a question | The words appear in the box in the site's language; nothing is sent until she presses Send |
| FR-13 | The hotel listed places nearby | A guest asks where to eat | Only listed places are named, with walking time; with no match the assistant says it does not know |
| FR-14 / FR-15 | A guest rated an answer 👎 | The admin opens AI assistant statistics | The answer and its question appear under answers rated 👎; no account or IP is shown |
| NFR-02 | 5 wrong passwords in a row | A 6th login attempt | The account is locked for 15 minutes; the owner sees a notice after the next login |
| NFR-05 | Guest A is logged in | She requests guest or payment lists | She gets only her own rows; a visitor gets none |

## Acceptance tests

All automated suites pass on the current main branch; the December features are covered by backend tests and a manual browser check, but not yet by website (UI) tests.

| Suite | Tests | Result | Where |
| --- | --- | --- | --- |
| Backend unit and API tests (Django) | 208 | 208 pass | `backend/booking/test_*.py` |
| Website tests (Playwright) | 42 (UI-01 … UI-42) | 42 pass (Week 13) | `testing/run-ui-tests.cjs` |
| Database tests (MySQL) | 27 (DB-01 … DB-27) | 27 pass | `testing/database-tests.sql` |
| API checks (curl) | 5 (API-01 … API-05) | 5 pass | `testing/api-checks.sh` |

### Traceability: requirement → test

| Req. | Automated tests | Status |
| --- | --- | --- |
| FR-01 | UI-01 … UI-05, UI-07, UI-08; DB-09; assistant search tests | Pass |
| FR-02 | UI-06; review list and rating summary tests | Pass |
| FR-03 | UI-15 … UI-19; DB-25 … DB-27; booking transaction tests | Pass |
| FR-04 | UI-09 … UI-14; password reset and login lock tests | Pass |
| FR-05 | UI-20, UI-21; cancel and refund tests; PDF receipt checked by hand | Pass (receipt manual) |
| FR-06 | Availability calendar checked by hand | Manual only |
| FR-07 | UI-22 … UI-25 | Pass |
| FR-08 | test_reviews (moderation, one review per stay); test_new_features: photo upload, 3-photo limit, back to Pending, files deleted | Pass |
| FR-09 | test_new_features: save, remove, private to the owner | Pass |
| FR-10 | test_chat, test_chat_socket | Pass |
| FR-11 | test_assistant (fake model, real availability) | Pass |
| FR-12 | Chrome, RU and EN, checked by hand | Manual only |
| FR-13 | test_new_features: only listed and active places; export / load of the list | Pass |
| FR-14, FR-15 | test_new_features: signed rating token, admin-only statistics, no account or IP stored, topic classifier | Pass |
| FR-16 | Staff statistics checked by hand with demo data | Manual only |
| FR-17 | UI-26; test_admin | Pass |
| FR-18 | test_photos (profile photo); test_frontend_api: profile and password change | Pass |
| NFR-02 | UI-27 … UI-42; test_login_lock, test_security_notice | Pass |
| NFR-05 | API-01 … API-03; test_privacy_and_phone | Pass |

**Gap to close before the defence.** Four requirements are checked only by hand (FR-06, FR-12, FR-16 and the receipt in FR-05), and the website suite has no tests for review photos, favourites or the AI chat. A load test (NFR-06) and CI (NFR-08) are listed in the README but are not in the repository.

## Decisions log

The decisions that shape the system, newest first; each names what was rejected so the reason stays visible.

| Decision | Why | Rejected alternative |
| --- | --- | --- |
| Keep the nearby places list in git (`backend/db/nearby_places.json`, export / load commands) | Every team member and the demo machine get the same list with one command | Each person types the places by hand |
| Keep the browser-made PDF receipt (pdfmake) and drop a second, server-made voucher | One clear button per booking; the receipt already covers EN, RU, KK | Two PDF buttons doing almost the same |
| AI log stores only question, answer and topic; rating uses a signed token | Admin learns what is asked without seeing who asked | Store account and IP with each question |
| Review photos are moderated like text, re-encoded, EXIF/GPS removed, max 3 | Stops spam and leaking a guest's location | Publish photos at once |
| Voice input via the browser's speech recognition | Free, no audio reaches our server, works in Chrome, Edge, Safari | Send audio to a paid speech API |
| Assistant names nearby places only from the hotel's own list | A language model invents cafes and bus numbers; the hotel answers for what it recommends | Let the model answer from general knowledge |
| AI assistant on the Groq free plan, read-only tools over the database | Costs nothing for the course; real availability; it cannot book or see guest data | Paid model; giving the model booking rights |
| Lock an account for 15 min after 5 wrong passwords | Blocks password guessing without a support process | CAPTCHA (needs a third-party service) |
| Reviews only after a completed stay and only after admin approval | Verified stays, no fake or rude reviews on the site | Open reviews for anyone |
| Backend on Django + MySQL with triggers for business rules | One framework for API, admin panel and chat; the database itself refuses double booking | Node.js + PostgreSQL prototype from early November |
| Target payment Kaspi QR; simulated in this release | Survey: local payment preference; a real bank contract is out of course scope | Only card payment |
| Three roles: guest, staff, admin, each with its own pages | Least privilege; matches the role and access matrix | One admin role for all hotel staff |
| Save booking, rooms and payment in one transaction | A room is never taken without payment and never sold twice | Save the booking first, payment later |
| Prioritise with MoSCoW | Fixed Week 15 deadline: protect the booking core first | Build features in the order they come |

## Risks and risk decisions

With the system built, the risks left are about the defence: deliverables named in the README but missing from the repository, and a demo that fails on the day.

| ID | Risk | Likelihood | Impact | Decision | Response | Owner | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-13 | The README lists a Docker file, a load test and CI/CD, but none is in the repository; reviewers find a gap | High | High | Mitigate | Commit them with results, or correct the README team table, before the defence | 24B032040, 24B032041 | Open |
| R-11 | Demo fails on the defence day (wrong port, old server still running, missing AI key, scripts not run) | Medium | High | Mitigate | Rehearse from a clean clone with the rollout checklist; screenshots as a fallback | PM / analyst | Open |
| R-14 | December features break without anyone noticing (no website tests for them) | Medium | Medium | Mitigate | Add website tests; until then, run the smoke check before every demo | Testing | Open |
| R-02 | A commit breaks main (as e6a0326 broke password reset) | Medium | High | Mitigate | Changes only through pull requests (PR #1 … #4 so far); backend tests run by hand before merge; CI still missing | 24B032041 | Open |
| R-03 | The AI assistant gives a wrong or invented answer | Medium | Medium | Mitigate | Read-only tools, facts only from the database and the hotel's lists (17 nearby places), 👎 answers reviewed weekly | PM / analyst | Mitigated |
| R-05 | Account takeover, especially an admin account | Low | High | Mitigate now, MFA later | Hashed passwords, lock after 5 tries, rate limits, failed-login notice; MFA for admin after Week 15 | Security | Accepted for this release |
| R-07 | Personal data typed into the AI chat is kept too long | Medium | Medium | Mitigate | No account or IP stored; `prune_assistant_log --days 180` monthly | Backend | Mitigated |
| R-04 | Groq free-plan limit or outage | Medium | Low | Accept | Assistant answers 503, Support tab still works; Anthropic key as a fallback | PM / analyst | Accepted |
| R-12 | Payment is simulated, so a real hotel cannot go live (72% of surveyed travellers call local payment very important) | High | Medium | Accept (scope) | Won't for this release; Kaspi QR is the first item after Week 15 | PM / analyst | Accepted |
| R-01 | A machine runs new code without the new SQL scripts (error 500) | — | High | Mitigate | Run order in README; all scripts safe to re-run; ran cleanly on a second machine on 3 Dec | PM / analyst | Closed |
| R-06 | Personal data seen by the wrong user | — | High | Mitigate | Role checks on every API; API-01 … 03 and privacy tests in every run | Testing | Closed |
| R-08 | Abusive or private photos in reviews | — | Medium | Mitigate | Admin approval before publishing; EXIF/GPS removed; 3 photos max | Admin | Closed |
| R-09 | Double booking under simultaneous payments | — | High | Avoid | Rooms locked inside one transaction; database triggers refuse overlaps | Backend | Closed |
| R-10 | Frontend and backend not integrated by Week 15 | — | High | Avoid | Single Django API used by the React site | Frontend | Closed |

## Rollout plan

A release goes out only when all automated tests pass and the checklist below works on a clean machine; if anything fails, main is reverted to the last good commit.

**Release status.** Every feature is on the main branch (last commit 35533cf, 4 Dec). The release was run on a second machine (MacBook, MySQL 8) on 3–4 Dec: scripts 07–15, admin groups, login, AI assistant and nearby places all worked after the steps below.

**Release steps**

1. Merge through a pull request; the backend test suite (208 tests) and the i18n check pass.
2. Update the code: `git pull`.
3. Database: run the SQL scripts in order, 02 → 04 … 15 (all except 02 are safe to re-run), then `python manage.py migrate` and `python manage.py setup_admin_groups`.
4. Data: `seed_demo` and `seed_roles` for a demo machine only; `load_nearby_places` everywhere.
5. Settings: `backend/.env` holds the MySQL user and password and `GROQ_API_KEY`; never committed.
6. Start: `python manage.py runserver` (port 8000 must be free) and `npm install` + `npm run dev` (port 5173).
7. Smoke check (below), then tell the team in the chat that the release is live.

**Smoke check (10 minutes, go / no-go)**

- [ ] Visitor searches 10–13 Dec and sees free rooms in EN, RU, KK
- [ ] Guest books and pays; booking appears in My account with a PDF receipt
- [ ] Staff log in without errors, check the booking in and out
- [ ] Guest writes a review with a photo; admin publishes it
- [ ] AI assistant answers a room question and a nearby-places question; 👎 appears in admin statistics
- [ ] A wrong password 5 times locks the account

**Rollback.** Revert the merge commit on main (`git revert`) and restart both servers. The new SQL scripts only add tables and columns, so the previous code keeps working on the newer database; no data is lost.

**After release.** Each week: read the answers rated 👎 and add missing facts; run `prune_assistant_log --days 180` monthly; log finished work in the Notion task board.

**After Week 15 (backlog, in order).**

1. Real payment with Kaspi QR (FR-19): the strongest survey demand.
2. MFA for admin and staff accounts (R-05).
3. CI on every pull request and website tests for the December features (R-02, R-14).
4. Flexible check-in hours and day-use stays, asked for in the survey.
