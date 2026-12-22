import assert from 'node:assert/strict';
import {
  fetchWithRetry,
  parseRetryAfterSeconds,
  extractDiagnostics,
} from '../src/lib/server/github-oauth';

async function test(name: string, fn: () => Promise<void> | void) {
  await fn();
  console.log(`✓ ${name}`);
}

await test('parseRetryAfterSeconds handles integers, dates, and invalid headers', () => {
  assert.equal(parseRetryAfterSeconds(null), null);
  assert.equal(parseRetryAfterSeconds(''), null);
  assert.equal(parseRetryAfterSeconds('5'), 5);
  assert.equal(parseRetryAfterSeconds('0'), 0);
  const now = Date.parse('2026-12-22T20:00:00Z');
  assert.equal(parseRetryAfterSeconds('Tue, 22 Dec 2026 20:00:07 GMT', now), 7);
  assert.equal(parseRetryAfterSeconds('Tue, 22 Dec 2026 19:59:50 GMT', now), 0);
  assert.equal(parseRetryAfterSeconds('not-a-date', now), null);
});

await test('retries transient 429 without Retry-After and succeeds on attempt 2', async () => {
  let calls = 0;
  const sleeps: number[] = [];
  const res = await fetchWithRetry(
    'https://github.com/login/oauth/access_token',
    { method: 'POST' },
    {
      fetchImpl: async () => {
        calls++;
        if (calls === 1) return new Response('Too Many Requests', { status: 429 });
        return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 });
      },
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
      randomImpl: () => 0.5,
      baseDelayMs: 900,
    },
  );
  assert.equal(calls, 2);
  assert.equal(res.attempts, 2);
  assert.equal(res.response.status, 200);
  assert.deepEqual(sleeps, [1100]);
});

await test('honors short Retry-After header on 429', async () => {
  let calls = 0;
  const sleeps: number[] = [];
  const res = await fetchWithRetry(
    'https://github.com/login/oauth/access_token',
    { method: 'POST' },
    {
      fetchImpl: async () => {
        calls++;
        if (calls === 1) {
          return new Response('Rate limited', { status: 429, headers: { 'retry-after': '2' } });
        }
        return new Response(JSON.stringify({ access_token: 'ok' }), { status: 200 });
      },
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
    },
  );
  assert.equal(calls, 2);
  assert.deepEqual(sleeps, [2000]);
  assert.equal(res.response.status, 200);
});

await test('stops immediately when Retry-After exceeds maxWaitMs', async () => {
  let calls = 0;
  const sleeps: number[] = [];
  const res = await fetchWithRetry(
    'https://github.com/login/oauth/access_token',
    { method: 'POST' },
    {
      maxWaitMs: 8000,
      fetchImpl: async () => {
        calls++;
        return new Response('Too Many Requests', {
          status: 429,
          headers: { 'retry-after': '60' },
        });
      },
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
    },
  );
  assert.equal(calls, 1);
  assert.equal(res.attempts, 1);
  assert.equal(res.retryAfterSeconds, 60);
  assert.deepEqual(sleeps, []);
});

await test('does not retry HTTP 200 OAuth errors or 4xx client errors', async () => {
  for (const status of [200, 400, 401, 403, 404]) {
    let calls = 0;
    const res = await fetchWithRetry(
      'https://github.com/login/oauth/access_token',
      { method: 'POST' },
      {
        fetchImpl: async () => {
          calls++;
          return new Response(JSON.stringify({ error: 'bad_verification_code' }), { status });
        },
        sleepImpl: async () => {
          throw new Error('should not sleep');
        },
      },
    );
    assert.equal(calls, 1);
    assert.equal(res.response.status, status);
  }
});

await test('exhausts maxAttempts on persistent 429 and surfaces diagnostics', async () => {
  let calls = 0;
  const sleeps: number[] = [];
  const res = await fetchWithRetry(
    'https://github.com/login/oauth/access_token',
    { method: 'POST' },
    {
      maxAttempts: 3,
      fetchImpl: async () => {
        calls++;
        return new Response('Too Many Requests\nfrom edge', {
          status: 429,
          headers: { 'x-github-request-id': 'ABCD:1234' },
        });
      },
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
      randomImpl: () => 0,
      baseDelayMs: 900,
    },
  );
  assert.equal(calls, 3);
  assert.equal(res.attempts, 3);
  assert.deepEqual(sleeps, [900, 1800]);
  const diag = extractDiagnostics(res.response, await res.response.text(), 'ATL');
  assert.equal(diag.status, 429);
  assert.equal(diag.githubRequestId, 'ABCD:1234');
  assert.equal(diag.cfColo, 'ATL');
  assert.equal(diag.bodySnippet, 'Too Many Requests from edge');
});

console.log('\nall passing');
