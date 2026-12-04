// Same scenario as load_test.py, for the k6 tool (https://k6.io).
//   k6 run load-test/k6-load-test.js
//   k6 run -e BASE_URL=http://localhost:5173 -e RATE=50 load-test/k6-load-test.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:8000';
const RATE = Number(__ENV.RATE || 60); // new guests per minute (50-60 in our requirement)

export const options = {
  scenarios: {
    guests: {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1m',
      duration: __ENV.DURATION || '2m',
      preAllocatedVUs: 20,
      maxVUs: 100,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],     // fewer than 1 % errors
    http_req_duration: ['p(95)<1000'],  // 95 % of requests under 1 s
  },
};

export default function () {
  for (const path of ['/api/room-types/', '/api/rooms/', '/api/reviews/summary/']) {
    const res = http.get(BASE + path);
    check(res, { [path + ' is 200']: (r) => r.status === 200 });
    sleep(1);
  }
}
