# Database connection, Docker, CI/CD, languages (24B032041)

## 1. Database connection (SQL)
- The site uses **MySQL 8** (`backend/hotel_api/settings.py`, driver PyMySQL). SQLite is only for tests/demo (`USE_SQLITE=1`).
- Settings come from environment variables: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` (see `backend/.env.example`).
- SQL scripts in `backend/db/` must run in order: `02` (creates the database `hotel_booking`), then `04`, `05`, … `16`. `01` and `03` are only for migrating the old unnormalized database. `bash seed/load_demo_data.sh` does all of it.
- **Check the connection:** `cd backend && python manage.py check_db` – prints engine, host, row counts of the 6 main tables, exit code 1 on any problem.
- **Whole system in Docker, one command:** `cp .env.example .env` (set `DB_PASSWORD`), then `docker compose up --build` → http://localhost:5173. MySQL runs the SQL scripts on the first start (`docker/mysql-init.sh`), the backend runs the migrations and loads the demo data (`docker/backend-start.sh`); `docker compose down -v` resets the data.

## 2. CI/CD (`.github/workflows/ci.yml`)
Runs on every push and pull request to `main`:
| Job | What it does |
|---|---|
| backend-tests | installs Python 3.13 + requirements, runs `manage.py check` and `manage.py test booking` (SQLite) |
| mysql-database | starts a MySQL 8 service, runs `seed/load_demo_data.sh` (all SQL files + demo data), then `check_db` |
| frontend | `npm ci`, translation check (`scripts/check-i18n.mjs`), `npm run build` |
| docker | after the tests pass: builds both images, starts the whole system with `docker compose` and checks that the site, the API and the Django admin answer |

## 3. Load test
See [testing/load-test/README.md](../testing/load-test/README.md): 50–60 guests per minute, report saved as markdown.

## 4. Languages
English, Russian, Kazakh. Dictionaries are in `src/i18n/` (`en.js`, `ru.js`, `kk.js`); the EN | RU | KZ switch is in the header and the choice is saved in the browser.
All pages are translated. To add a text: `t('key')` in the page, then the key in all three files; `node scripts/check-i18n.mjs` finds a missing key.
