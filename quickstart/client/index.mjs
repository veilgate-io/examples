import { VeilgateTunnel } from '@veilgate-io/client';

const SERVER = process.env.SERVER ?? 'http://localhost:8080';
const TOKEN = process.env.VEILGATE_TOKEN ?? 'quickstart-token-change-me';

const api = new VeilgateTunnel({
  baseUrl: `${SERVER}/pq`,   // where the server answers /hello and /call
  getToken: () => TOKEN,     // the same token as the server
  only: ['/api/secret/**'],  // only these paths go through the tunnel
  plainBaseUrl: SERVER,      // where the other requests go
});

// 1. Not in `only`: an ordinary request.
console.log('GET  /api/hello        ->', await api.get('/api/hello?name=veilgate'));

// 2. In `only`: encrypted.
console.log('POST /api/secret/echo  ->', await api.post('/api/secret/echo', { card: '1234' }));

// 3. The same path without the tunnel is refused by the server.
const plain = await fetch(`${SERVER}/api/secret/echo`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ card: '1234' }),
});
console.log('plain POST, no tunnel  ->', plain.status, await plain.text());
