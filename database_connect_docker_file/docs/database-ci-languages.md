# Database connection, Docker, CI/CD, languages (24B032041)

## 1. Database connection (SQL)
- The site uses **MySQL 8** (`backend/hotel_api/settings.py`, driver PyMySQL). SQLite is only for tests/demo (`USE_SQLITE=1`).
- Settings come from environment variables: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` (see `backend/.env.example`).
- SQL scripts in `backend/db/` must run in order `02` → `09` (02 creates the database `hotel_booking`).
- **Check the connection:** `cd backend && python manage.py check_db` – prints engine, host, row counts of the 6 main tables, exit code 1 on any problem.
- **MySQL in Docker, one command:** `docker compose -f docker-compose.mysql.yml up --build` (runs the SQL scripts automatically on first start; `down -v` resets the data).

## 2. CI/CD (`.github/workflows/ci.yml`)
Runs on every push and pull request to `main`:
| Job | What it does |
|---|---|
| backend-tests | installs Python 3.13 + requirements, runs `python manage.py test booking` (SQLite) |
| mysql-schema | starts a MySQL 8 service, loads `backend/db/02…09`, runs `check_db` |
| frontend-build | `npm ci`, `npm run build`, builds the frontend Docker image |
| backend-build | builds the backend Docker image (only after the tests pass) |

## 3. Load test
See `load-test/README.md`: 50–60 guests per minute, report saved as markdown.

## 4. Languages
English, Russian, Kazakh. Dictionaries are in `src/i18n.js`; `LanguageSwitcher` (EN | RU | KZ) is in the header; the choice is saved in the browser.
Translated now: header/menu, theme button, loading and connection messages, footer. To translate a page: `const { t } = useLang();` and use `t('key')`, then add the key to all three languages.
