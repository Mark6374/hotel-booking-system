#!/usr/bin/env python3
"""Load test for the hotel API - no extra packages needed (Python 3.8+).

Simulates guests arriving at a steady rate (default 60 new guests per minute).
Every guest does a short browsing session like the real site:
    1. GET /api/room-types/        (home / booking page)
    2. GET /api/rooms/             (room list)
    3. GET /api/reviews/summary/   (ratings)
with a small "thinking" pause between the requests.

Usage:
    python load_test.py                                   # 60 users/min for 2 minutes
    python load_test.py --users-per-minute 50 --minutes 5
    python load_test.py --base-url http://localhost:5173  # through nginx (Docker)

Results are printed and saved to load-test/results-<time>.md (put it in the report).
Exit code 1 if more than 1% of requests failed or p95 is above --max-p95 (seconds).
"""
import argparse
import json
import statistics
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime

PATHS = ['/api/room-types/', '/api/rooms/', '/api/reviews/summary/']

lock = threading.Lock()
timings = []      # seconds, successful requests
errors = []       # (path, reason)
by_path = {p: [] for p in PATHS}


def hit(base, path, timeout):
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(base + path, timeout=timeout) as resp:
            resp.read()
            ok = 200 <= resp.status < 300
            reason = 'HTTP %s' % resp.status
    except urllib.error.HTTPError as exc:
        ok, reason = False, 'HTTP %s' % exc.code
    except Exception as exc:  # timeout, connection refused ...
        ok, reason = False, type(exc).__name__
    elapsed = time.perf_counter() - start
    with lock:
        if ok:
            timings.append(elapsed)
            by_path[path].append(elapsed)
        else:
            errors.append((path, reason))


def guest_session(base, timeout, think):
    for path in PATHS:
        hit(base, path, timeout)
        time.sleep(think)


def pct(values, p):
    if not values:
        return 0.0
    values = sorted(values)
    return values[min(len(values) - 1, int(round(p / 100 * (len(values) - 1))))]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--base-url', default='http://localhost:8000')
    ap.add_argument('--users-per-minute', type=float, default=60)
    ap.add_argument('--minutes', type=float, default=2)
    ap.add_argument('--think-time', type=float, default=1.0, help='pause between requests of one guest (s)')
    ap.add_argument('--timeout', type=float, default=10)
    ap.add_argument('--max-p95', type=float, default=1.0, help='fail if p95 is slower than this (s)')
    args = ap.parse_args()

    base = args.base_url.rstrip('/')
    total_users = int(args.users_per_minute * args.minutes)
    gap = 60.0 / args.users_per_minute
    print('Target %s | %g users/min for %g min = %d guests' % (base, args.users_per_minute, args.minutes, total_users))

    started = time.perf_counter()
    threads = []
    for i in range(total_users):
        t = threading.Thread(target=guest_session, args=(base, args.timeout, args.think_time), daemon=True)
        t.start()
        threads.append(t)
        time.sleep(gap)
    for t in threads:
        t.join()
    duration = time.perf_counter() - started

    total = len(timings) + len(errors)
    fail_rate = len(errors) / total * 100 if total else 100.0
    p95 = pct(timings, 95)

    lines = [
        '# Load test result',
        '',
        '- Date: %s' % datetime.now().strftime('%Y-%m-%d %H:%M'),
        '- Target: `%s`' % base,
        '- Load: %g new guests per minute for %g minutes (%d guests, %d requests)' % (args.users_per_minute, args.minutes, total_users, total),
        '- Duration: %.0f s' % duration,
        '',
        '| Endpoint | Requests OK | Avg (ms) | p95 (ms) | Max (ms) |',
        '|---|---|---|---|---|',
    ]
    for p in PATHS:
        v = by_path[p]
        if v:
            lines.append('| `%s` | %d | %.0f | %.0f | %.0f |' % (p, len(v), statistics.mean(v) * 1000, pct(v, 95) * 1000, max(v) * 1000))
        else:
            lines.append('| `%s` | 0 | - | - | - |' % p)
    lines += [
        '',
        '- **All requests:** %d ok, %d failed (%.2f %%)' % (len(timings), len(errors), fail_rate),
        '- **Average:** %.0f ms | **p95:** %.0f ms | **max:** %.0f ms' % (
            (statistics.mean(timings) * 1000) if timings else 0, p95 * 1000, (max(timings) * 1000) if timings else 0),
        '- **Throughput:** %.1f requests/s' % (total / duration if duration else 0),
    ]
    if errors:
        counts = {}
        for path, reason in errors:
            counts[(path, reason)] = counts.get((path, reason), 0) + 1
        lines.append('- **Errors:** ' + json.dumps({'%s %s' % k: v for k, v in counts.items()}))
    passed = fail_rate <= 1.0 and p95 <= args.max_p95
    lines.append('- **Verdict:** %s (limits: errors <= 1 %%, p95 <= %g s)' % ('PASS' if passed else 'FAIL', args.max_p95))

    report = '\n'.join(lines) + '\n'
    print('\n' + report)
    name = 'results-%s.md' % datetime.now().strftime('%Y%m%d-%H%M%S')
    with open(name, 'w', encoding='utf-8') as fh:
        fh.write(report)
    print('Saved to', name)
    sys.exit(0 if passed else 1)


if __name__ == '__main__':
    main()
