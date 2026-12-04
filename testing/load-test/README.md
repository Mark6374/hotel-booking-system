# Load test (50–60 users per minute)

Requirement: the system must handle 50–60 new users per minute.
`load_test.py` sends 60 guests per minute (one guest every second). Each guest
opens the room types, the room list and the ratings, like the real website.

## Run it

1. Start the system: `docker compose up --build` (from the project root, see README), or the local
   setup without Docker (backend on http://localhost:8000, website on http://localhost:5173).
2. Run the test (no packages to install):
   ```bash
   python testing/load-test/load_test.py --base-url http://localhost:5173 --users-per-minute 60 --minutes 2
   ```
   `5173` goes through nginx like a real visitor. Use `--base-url http://localhost:8000` to test only Django.
   Try `--users-per-minute 50` as well.
3. The result is printed and saved as `results-<date>.md`. Copy the numbers into the test report.

The test **passes** when at most 1 % of requests fail and the 95th-percentile response time is under 1 second.

## k6 version
`k6 run -e BASE_URL=http://localhost:5173 -e RATE=60 testing/load-test/k6-load-test.js` (needs [k6](https://k6.io) installed).

## Notes
- Login is limited by the server to 20 requests per minute (`auth` throttle), so the test only reads public pages.
- Run the real test on your own computer and keep your own `results-*.md` as evidence.
