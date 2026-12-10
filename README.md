# Hotel Booking System (Juniper Court Hotel)

| | |
|---|---|
| **Lecture** | Friday 13:00–16:00 |
| **Group** | 10 – Hotel Booking System |
| **Team** | 10 |
| **Project** | Hotel Booking System |

## Team

| Student ID | GitHub username | My contribution |
|---|---|---|
| 24B031748 | [Mark6374](https://github.com/Mark6374) | Frontend (React): all pages, roles (guest / staff / admin), login, themes, notifications, reviews and moderation, support chat on the site, staff statistics, PDF receipts; connected the site to the Django API |
| 24B032103 | [wwsqpor](https://github.com/wwsqpor) | Backend: data normalization, registration and authorization, room comments, technical support chat, password reset logic |
| 23B070994 | [m-adiletkyzy](https://github.com/m-adiletkyzy) | IT project manager, system and business analyst, AI-assisted development: Customer Development survey (25 answers), user flow, requirements and business analysis pack, project documents in `docs/`, price calendar; AI assistant in the support chat (PR #1) with voice input, nearby places, answer rating and admin statistics; review photos and favourite rooms (PR #2–#4); `seed/` script |
| 24B032036 | [CodeBySaltanat](https://github.com/CodeBySaltanat) | Testing and use cases: backend and frontend test reports, limited login attempts, failed-login notice, promo codes and discounts (`booking/promo.py`, `db/16_promo_codes.sql`, 25 tests) |
| 24B032040 | [Khydyr](https://github.com/Kydyr-pp2)| Frontend–backend connection and security, password reset, hotel map, Docker file |
| 24B032041 | [ilyas](https://github.com/iliyastabyngalyyev)| Database connection (SQL), load test (50–60 users per minute), languages, CI/CD |

## What the system does

A website for one hotel. Visitors search free rooms for their dates, book several rooms and pay in one step.
The booking, its rooms and the payment are saved in **one database transaction**, so a room is never taken without payment and two guests cannot book the same room for the same night.

- **Guest:** search rooms, room details and photos, book and pay, see and cancel own bookings, download a PDF receipt, write room reviews with up to 3 photos, save favourite rooms, profile with photo, support chat with an AI assistant (also by voice).
- **Staff:** all bookings and rooms, check-in and check-out, close a room for repair, answer the support chat, statistics tab (revenue, occupancy, bookings by status).
- **Admin:** everything staff can + accounts and roles, review moderation (a review and its photos are published only after approval), room prices, demo data reset, AI assistant statistics (topics, frequent questions, answers rated thumbs down), list of places near the hotel for the assistant. A Django admin panel is also available.
- Security: hashed passwords, 5 wrong passwords lock the account for 15 minutes, rate limits, notice about failed login attempts, password reset by e-mail.

## Tech stack

React 18 + Vite (frontend) · Django 6 + Django REST framework (backend) · MySQL 8 (database) · Django Channels (chat WebSocket) · pdfmake (receipts)

## How to run

**With Docker (one command, nothing else to install):**

```bash
cp .env.example .env              # put any password in DB_PASSWORD (demo passwords are already filled in)
docker compose up --build         # http://localhost:5173 , Django admin: http://localhost:5173/admin/
```

The first start creates the MySQL database, runs the migrations and loads the demo data. `docker compose down -v` deletes the data.

**Without Docker.** Requirements: Node.js 18+, Python 3.12+, MySQL 8.0.16+ (8.4 recommended).

```bash
# Fastest way: database + demo data in one command (see seed/README.md)
cp backend/.env.example backend/.env && pip install -r backend/requirements.txt
bash seed/load_demo_data.sh       # then start the backend (step 2, last line) and the frontend (step 3)

# 1. Database
mysql -u root -p < backend/db/02_normalized_schema.sql      # creates hotel_booking
for f in backend/db/0[4-9]_*.sql backend/db/1[0-9]_*.sql; do mysql -u root -p hotel_booking < "$f"; done

# 2. Backend  (http://127.0.0.1:8000)
cd backend
cp .env.example .env              # your MySQL user / password; the demo passwords are already filled in
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo        # demo guests, rooms, bookings, payments
python manage.py seed_roles       # demo staff and admin accounts
python manage.py runserver

# 3. Frontend  (http://localhost:5173), in a second terminal from the project root
npm install
npm run dev                       # Vite forwards /api and /ws to the backend
```

Demo accounts are created by the seed commands; their e-mails are listed in [seed/README.md](seed/README.md). Their passwords are not in the code: they come from `DEMO_GUEST_PASSWORD`, `DEMO_STAFF_PASSWORD` and `DEMO_ADMIN_PASSWORD` in `.env` (demo values in `.env.example`; the login page lists the demo accounts).

Django admin uses its own users: `cd backend && python manage.py createsuperuser` (in Docker: `docker compose exec backend python manage.py createsuperuser`).

### Settings and secrets

- No password, API key or secret key is written in the code or committed. Everything secret comes from environment variables.
- `.env` and `backend/.env` are in `.gitignore` (and `.dockerignore`). The templates `.env.example` (Docker) and `backend/.env.example` (without Docker) list every variable; copy one to `.env`.
- `DB_PASSWORD` – MySQL; `GROQ_API_KEY` – AI assistant (optional); `DEMO_*_PASSWORD` – passwords of the demo accounts made by the seed; `DJANGO_SECRET_KEY` – required in production (`DJANGO_DEBUG=0`). For local development a random key is made once in `backend/.dev-secret-key` (git-ignored).
- CI uses random passwords for every run; Docker gets the values from `.env`.

**Tests**

| What | Command |
|---|---|
| Backend (no MySQL needed) | `cd backend && USE_SQLITE=1 DB_NAME=x DB_USER=x DB_HOST=x DB_PORT=1 python manage.py test booking` |
| Database connection and tables | `cd backend && python manage.py check_db` |
| Website (UI) | `npm install --no-save playwright` → `npx playwright install chromium` → `node testing/run-ui-tests.cjs` (backend and website running) |
| Load test (50–60 users per minute) | `python testing/load-test/load_test.py --base-url http://localhost:5173` |
| CI | every push to `main` runs the backend tests, the MySQL schema, the frontend build and the Docker start ([.github/workflows/ci.yml](.github/workflows/ci.yml)) |

## Demo components

| Component | Status | Where |
|---|---|---|
| 5+ functions | ✅ Done | room search, booking with payment, cancellation, check-in/out, reviews with photos, favourites, support chat with AI assistant, statistics, PDF receipt |
| Multi-language | ✅ Done | English, Russian, Kazakh — switch in the header (`src/i18n/`) |
| Search | ✅ Done | free rooms by dates and guests (home page); search in staff and admin tables |
| Admin panel | ✅ Done | Admin page (users, reviews, chat, prices, data) and Django admin (`backend/ADMIN.md`) |

## Repository

| Folder / file | What is inside |
|---|---|
| `src/` | React frontend |
| `backend/` | Django API, SQL scripts (`backend/db/`), API docs (`*.md`) |
| `seed/` | one-command demo data: `load_demo_data.sh` and the list of demo logins |
| `backend/booking/management/commands/` | seed commands (`seed_demo`, `seed_roles`, `load_nearby_places`) |
| `docs/` | aim and objectives, competitors and SWOT, use-case and ER diagrams, business analysis pack, Customer Development survey |
| `testing/` | test cases, test reports, UI tests, load test (`testing/load-test/`) |
| `docker/`, `docker-compose.yml` | Docker images, nginx, MySQL start script |
| `.github/workflows/ci.yml` | CI: tests, database, build and Docker on every push |
| `.env.example`, `backend/.env.example` | settings templates for Docker and for the local backend (copy to `.env`, never commit `.env`) |
| `AI_USAGE.md` | how we used AI tools |
