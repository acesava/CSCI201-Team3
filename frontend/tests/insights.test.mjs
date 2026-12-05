import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createContext, SourceTextModule } from 'node:vm';

// Run the real Vite modules with a fake browser and fetch, without adding dependencies.
async function service(fetch, token = 'test-token') {
  let storedToken = token;
  const session = new Map([['expenseDraft', 'test-draft']]);
  const context = createContext({
    fetch, AbortSignal, Date, Error,
    localStorage: {
      getItem: () => storedToken,
      setItem: (key, value) => { storedToken = value; },
      removeItem: () => { storedToken = null; }
    },
    sessionStorage: { removeItem: key => session.delete(key) }
  });
  const modules = {};
  for (const name of ['api', 'auth', 'insights']) {
    modules[name] = new SourceTextModule(await readFile(new URL(`../src/services/${name}.js`, import.meta.url), 'utf8'), {
      context,
      initializeImportMeta(meta) { meta.env = { VITE_API_BASE_URL: 'https://test.invalid' }; }
    });
    await modules[name].link(specifier => modules[specifier.replace('./', '')]);
    await modules[name].evaluate();
  }
  return {
    getMonthlyInsights: modules.insights.namespace.getMonthlyInsights,
    getSpendingForecast: modules.insights.namespace.getSpendingForecast,
    token: () => storedToken,
    hasExpenseDraft: () => session.has('expenseDraft')
  };
}

test('requests the last completed month with the authenticated session', async () => {
  const body = { month: '2026-11', available: true, stats: { total: '15.00' }, summary: 'Fake Gemini summary.' };
  const api = await service(async (url, options) => {
    assert.equal(url, 'https://test.invalid/summaries/monthly?month=previous');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(options.method, 'GET');
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json(body);
  });
  assert.deepEqual(await api.getMonthlyInsights(), body);
});

test('fetches the forecast for the authenticated user and preserves decimal strings', async () => {
  const body = { month: '2026-12', available: true, spentToDate: '120.00', estimatedTotal: '295.00' };
  const api = await service(async (url, options) => {
    assert.equal(url, 'https://test.invalid/summaries/forecast');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    return Response.json(body);
  });
  assert.deepEqual(await api.getSpendingForecast(), body);
});

test('does not request private data without a token', async () => {
  const api = await service(() => assert.fail('No request should be sent'), null);
  await assert.rejects(api.getMonthlyInsights(), error => error.status === 401);
  await assert.rejects(api.getSpendingForecast(), error => error.status === 401);
});

test('clears an expired session after a 401', async () => {
  const api = await service(async () => Response.json({ error: 'Session expired' }, { status: 401 }));
  await assert.rejects(api.getMonthlyInsights(), error => error.status === 401);
  assert.equal(api.token(), null);
  assert.equal(api.hasExpenseDraft(), false);
});

test('handles an API Gateway 429 with Retry-After even without JSON', async () => {
  const api = await service(async () => new Response('Too many requests', { status: 429, headers: { 'retry-after': '12' } }));
  await assert.rejects(api.getMonthlyInsights(), error => error.status === 429 && error.message.includes('Wait 12 seconds'));
  assert.equal(api.token(), 'test-token');
});

test('handles a backend outage without exposing raw HTML', async () => {
  const api = await service(async () => new Response('<html>Internal gateway error</html>', { status: 503 }));
  await assert.rejects(api.getMonthlyInsights(), error => error.status === 503 && !error.message.includes('<html>'));
});

test('shows timeouts and network failures as retryable errors', async () => {
  for (const name of ['TimeoutError', 'TypeError']) {
    const api = await service(async () => { const error = new Error('fake transport failure'); error.name = name; throw error; });
    await assert.rejects(api.getMonthlyInsights(), error => error.message.includes(name === 'TimeoutError' ? 'timed out' : 'Could not reach'));
    assert.equal(api.token(), 'test-token');
  }
});

test('keeps empty-month and Gemini-unavailable responses available to the card', async () => {
  for (const body of [
    { month: '2026-11', available: false, message: 'No expenses recorded yet.' },
    { month: '2026-11', available: false, stats: { total: '15.00' }, message: 'The AI summary is temporarily unavailable.' }
  ]) {
    const api = await service(async () => Response.json(body));
    assert.deepEqual(await api.getMonthlyInsights(), body);
  }
});
