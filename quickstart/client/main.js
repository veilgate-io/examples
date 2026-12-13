import { VeilgateTunnel } from '@veilgate-io/client';

// Demo only: a real app gets the token from its own sign-in flow or build configuration.
const TOKEN = 'quickstart-token-change-me';

const api = new VeilgateTunnel({
  baseUrl: '/pq',            // where the server answers /open, /call and /ws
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
    sent: init.body instanceof FormData ? '(a form, sent by the browser as it is)'
      : preview(toBytes(init.body), headers.get('content-type') ?? (typeof init.body === 'string' ? 'text' : '')),
  };
  wire.push(entry);
  const res = await realFetch(url, init);
  const type = res.headers.get('content-type') ?? '';
  entry.status = res.status;
  entry.received = preview(new Uint8Array(await res.clone().arrayBuffer()), type);
  return res;
};

// The same for WebSockets: every frame that leaves or enters the browser on the outer connection.
const RealWebSocket = window.WebSocket;
class RecordingWebSocket extends RealWebSocket {
  constructor(url, protocols) {
    super(url, protocols);
    const path = new URL(url).pathname;
    this.addEventListener('message', (event) => {
      const text = typeof event.data === 'string';
      wire.push({ request: `WS ${path}`, status: 'frame in', received: preview(toBytes(event.data), text ? 'text' : '') });
    });
    this.addEventListener('close', (event) => wire.push({ request: `WS ${path}`, status: `closed ${event.code}` }));
  }
  send(data) {
    const path = new URL(this.url).pathname;
    wire.push({ request: `WS ${path}`, status: 'frame out', sent: preview(toBytes(data), typeof data === 'string' ? 'text' : '') });
    super.send(data);
  }
}
window.WebSocket = RecordingWebSocket;   // the tunnel opens its outer connection with the global WebSocket

/** Opens a socket, sends one message, and resolves with what the calling code saw. */
const exchange = (socket, message) => new Promise((resolve) => {
  const seen = [];
  const finish = () => { clearTimeout(timer); resolve(seen); };
  const timer = setTimeout(() => { seen.push('timeout'); socket.close(); finish(); }, 5000);
  socket.onopen = () => { seen.push('open'); socket.send(message); };
  socket.onmessage = (event) => {
    seen.push(`message: ${event.data}`);
    if (String(event.data).startsWith('echo')) socket.close(1000, 'done');
  };
  socket.onerror = () => seen.push('error');
  socket.onclose = (event) => { seen.push(`close ${event.code}`); finish(); };
});

const out = document.querySelector('#out');
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

function show(title, result) {
  const rows = wire.map((w) => `
    <div class="req">
      <div class="line"><b>${esc(w.request)}</b><span>${w.status}</span></div>
      ${w.sent === undefined ? '' : `<div class="kv"><i>sent</i><code>${esc(w.sent)}</code></div>`}
      ${w.received === undefined ? '' : `<div class="kv"><i>received</i><code>${esc(w.received)}</code></div>`}
    </div>`).join('');
  const card = document.createElement('section');
  card.innerHTML = `
    <h2>${esc(title)}</h2>
    <div class="cols">
      <div><h3>On the wire</h3>${rows}</div>
      <div><h3>What your code gets</h3><pre>${esc(JSON.stringify(result, null, 2))}</pre>${result?.image ? `<img src="${result.image}" alt="the downloaded image">` : ''}</div>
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
  return { status: res.status, body: await res.text() };   // 403 with an empty body: the server does not say why
});

// api.fetch is the standard fetch, through the tunnel: FormData in, Response out. Existing code
// keeps its fetch and axios calls as they are after one api.install() (see the README).
document.querySelector('#upload').onclick = run('api.fetch("/api/secret/upload", { body: FormData })  ·  the file is encrypted', async () => {
  const file = document.querySelector('#file').files[0] ?? new File(['no file chosen, so this text was sent instead'], 'note.txt', { type: 'text/plain' });
  const form = new FormData();
  form.append('file', file);
  form.append('note', 'sent as multipart/form-data');
  const res = await api.fetch('/api/secret/upload', { method: 'POST', body: form });
  return { status: res.status, body: await res.json() };
});

document.querySelector('#download').onclick = run('api.fetch("/api/secret/image")  ·  bytes come back as bytes', async () => {
  const res = await api.fetch('/api/secret/image');
  const blob = await res.blob();
  return { status: res.status, type: blob.type, size: blob.size, image: URL.createObjectURL(blob) };
});

document.querySelector('#ws').onclick = run('api.webSocket("/api/secret/chat")  ·  path and messages encrypted', () =>
  exchange(api.webSocket('/api/secret/chat'), value('#msg')));

document.querySelector('#wsplain').onclick = run('new WebSocket("/api/secret/chat")  ·  no tunnel, refused by the server', () =>
  exchange(new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/secret/chat`), value('#msg')));
