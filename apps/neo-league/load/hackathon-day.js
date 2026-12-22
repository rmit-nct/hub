// k6 script: 200 people on Hackathon Day (R6 load target, Phase 5).
// Started by `bun scripts/load.ts`, which prepares the accounts and cookies.
import { check, sleep } from 'k6';
import http from 'k6/http';

const BASE = __ENV.BASE_URL;
const people = JSON.parse(open(__ENV.PEOPLE_FILE));

const steady = (vus, exec) => ({
  executor: 'constant-vus',
  vus,
  duration: '35s',
  exec,
});

export const options = {
  scenarios: {
    // Everyone clicks around at their own pace.
    teams: steady(160, 'team'),
    judges: steady(5, 'judge'),
    admins: steady(3, 'admin'),
    display: steady(2, 'display'),
    visitors: steady(30, 'visitor'),
    // A checkpoint closes: every team page reloads within the same second.
    checkpoint_closes: {
      executor: 'per-vu-iterations',
      vus: 160,
      iterations: 1,
      startTime: '37s',
      maxDuration: '25s',
      exec: 'reload',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
    'http_req_duration{scenario:teams}': ['p(95)<2000'],
    'http_req_duration{scenario:judges}': ['p(95)<2000'],
    'http_req_duration{scenario:admins}': ['p(95)<2000'],
    'http_req_duration{scenario:display}': ['p(95)<2000'],
    'http_req_duration{scenario:visitors}': ['p(95)<2000'],
    'http_req_duration{scenario:checkpoint_closes}': ['p(95)<5000'],
  },
  summaryTrendStats: ['avg', 'med', 'p(95)', 'max'],
};

function get(path, cookie, text) {
  const res = http.get(`${BASE}${path}`, {
    headers: cookie ? { cookie } : {},
    redirects: 0,
    tags: { name: path.startsWith('/display') ? '/display' : path },
  });
  check(res, {
    [`${path.split('/')[1]} shows the page`]: (r) =>
      r.status === 200 && r.body.includes(text),
  });
}

const pick = (list) => list[__VU % list.length];
const pause = () => sleep(4 + Math.random() * 8);

export function team() {
  const { cookie } = pick(people.captains);
  sleep(Math.random() * 6);
  get('/team', cookie, 'Load ');
  pause();
  get('/submissions', cookie, 'Submissions');
  pause();
  get('/scores', cookie, 'Scores');
  pause();
}

export function judge() {
  get('/judge', pick(people.judges).cookie, 'To score');
  sleep(3);
}

export function admin() {
  get('/admin/leaderboard', people.admin.cookie, 'Leaderboard');
  sleep(3);
  get('/admin/hackathon', people.admin.cookie, 'Checkpoints');
  sleep(3);
}

export function display() {
  get(`/display/${people.display}`, null, 'Load ');
  sleep(2);
}

export function visitor() {
  sleep(Math.random() * 5);
  get('/sign-in', null, 'Sign in');
  pause();
}

export function reload() {
  sleep(Math.random());
  get('/submissions', pick(people.captains).cookie, 'Submissions');
}
