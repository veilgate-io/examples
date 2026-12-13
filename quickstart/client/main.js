import { VeilgateTunnel } from '@veilgate-io/client';

// Demo only: a real app gets the token from its own sign-in flow or build configuration.
const TOKEN = 'quickstart-token-change-me';

const api = new VeilgateTunnel({
  baseUrl: '/pq',          // where the server answers /hello and /call
  getToken: () => TOKEN,   // the same token as the server
  only: ['/api/secret/**'],  // only these paths go through the tunnel; the rest are ordinary requests
});

// Show what really leaves the browser: every request URL the page sends.
const realFetch = window.fetch;
const sent = [];
window.fetch = (url, init = {}) => {
  sent.push(`${init.method ?? 'GET'} ${String(url)}`);
  return realFetch(url, init);
};

const out = document.querySelector('#out');
const log = (label, value) => {
  out.textContent = `${label}\n${JSON.stringify(value, null, 2)}\n\n${out.textContent}`;
};
const run = (label, fn) => async () => {
  sent.length = 0;
  let result;
  try { result = await fn(); } catch (e) { result = `failed: ${e.message ?? e}`; }
  log(label, { 'requests on the wire': [...sent], result });
};

document.querySelector('#hello').onclick = run('api.get /api/hello  (not in `only`: sent as it is)', () =>
  api.get(`/api/hello?name=${encodeURIComponent(document.querySelector('#name').value)}`));

document.querySelector('#secret').onclick = run('api.post /api/secret/echo  (in `only`: encrypted)', () =>
  api.post('/api/secret/echo', { card: document.querySelector('#card').value }));

document.querySelector('#plain').onclick = run('fetch POST /api/secret/echo  (no tunnel: refused)', async () => {
  const res = await fetch('/api/secret/echo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ card: document.querySelector('#card').value }),
  });
  return { status: res.status, body: await res.json() };
});
