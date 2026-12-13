import { VeilgateTunnel } from '@veilgate-io/client';

// Demo only: a real app gets the token from its own sign-in flow or build configuration.
const TOKEN = 'quickstart-token-change-me';

const api = new VeilgateTunnel({
  baseUrl: '/pq',            // where the server answers /hello and /call
  getToken: () => TOKEN,     // the same token as the server
  only: ['/api/secret/**'],  // only these paths go through the tunnel; the rest are ordinary requests
});

// ---------------------------------------------------------------------------------------------
// Everything below is for display: it records what really leaves and enters the browser, the same
// bytes the Network tab shows, so the page can print them next to each result.
// ---------------------------------------------------------------------------------------------

const realFetch = window.fetch.bind(window);
let wire = [];

const preview = (bytes, type) => {
  if (!bytes || bytes.length === 0) return '(empty)';
  if (/json|text/.test(type ?? '')) {
    const text = new TextDecoder().decode(bytes);
    return text.length > 150 ? `${text.slice(0, 150)} …   (${bytes.length} bytes)` : text;
  }
  const hex = [...bytes.slice(0, 48)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
  return `${hex}${bytes.length > 48 ? ' …' : ''}   (${bytes.length} bytes, binary)`;
};
const toBytes = (body) =>
  body == null ? null : typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body.buffer ?? body);

window.fetch = async (url, init = {}) => {
  const headers = new Headers(init.headers ?? {});
  const entry = {
    request: `${init.method ?? 'GET'} ${String(url)}`,
    sent: preview(toBytes(init.body), headers.get('content-type') ?? (typeof init.body === 'string' ? 'text' : '')),
  };
  wire.push(entry);
  const res = await realFetch(url, init);
  const type = res.headers.get('content-type') ?? '';
  entry.status = res.status;
  entry.received = preview(new Uint8Array(await res.clone().arrayBuffer()), type);
  return res;
};

const out = document.querySelector('#out');
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function show(title, result) {
  const rows = wire.map((w) => `
    <div class="req">
      <div class="line"><b>${esc(w.request)}</b><span>${w.status}</span></div>
      <div class="kv"><i>sent</i><code>${esc(w.sent)}</code></div>
      <div class="kv"><i>received</i><code>${esc(w.received)}</code></div>
    </div>`).join('');
  const card = document.createElement('section');
  card.innerHTML = `
    <h2>${esc(title)}</h2>
    <div class="cols">
      <div><h3>On the wire</h3>${rows}</div>
      <div><h3>What your code gets</h3><pre>${esc(JSON.stringify(result, null, 2))}</pre></div>
    </div>`;
  out.prepend(card);
}

const run = (title, fn) => async () => {
  wire = [];
  let result;
  try { result = await fn(); } catch (e) { result = `failed: ${e.message ?? e}`; }
  show(title, result);
};

const value = (id) => document.querySelector(id).value;

document.querySelector('#hello').onclick = run('api.get("/api/hello")  ·  not in `only`, sent as it is', () =>
  api.get(`/api/hello?name=${encodeURIComponent(value('#name'))}`));

document.querySelector('#secret').onclick = run('api.post("/api/secret/echo")  ·  in `only`, encrypted', () =>
  api.post('/api/secret/echo', { card: value('#card') }));

document.querySelector('#plain').onclick = run('fetch("/api/secret/echo")  ·  no tunnel, refused by the server', async () => {
  const res = await fetch('/api/secret/echo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ card: value('#card') }),
  });
  return { status: res.status, body: await res.json() };
});
