# Veilgate examples

Small, runnable projects that use the published [Veilgate](https://veilgate-io.github.io/) packages.

| Example | Server | Client |
|---|---|---|
| [quickstart](./quickstart) | Spring Boot (Spring MVC) with `io.github.veilgate-io:veilgate-servlet` | Browser page and Node script with `@veilgate-io/client` |

## quickstart

A Spring Boot server with a few ordinary endpoints (JSON, a file upload, an image, a WebSocket) and a page with a button for each.

- `GET /api/hello` is an ordinary endpoint.
- `POST /api/secret/echo` is tunnel-only: the server refuses it in plaintext.
- The client sends only `/api/secret/**` through the tunnel (`only: ['/api/secret/**']`), so the
  page shows both kinds of request side by side, with the requests that really left the browser.

![The quickstart page after pressing every button: the requests on the wire next to the result each call returned](./quickstart/docs/quickstart.png)

Reading the screenshot, top to bottom:

- **`/api/hello`** is not in `only`, so it leaves the browser as an ordinary request. Path, query and response body are readable on the wire.
- **`/api/secret/echo`** is in `only`. The first call adds one handshake (`POST /pq/open`; it is sealed too, so it shows no field name and no key). The request itself is a single `POST /pq/call` whose body and response are binary records: the path, the card number and the answer are not visible. The calling code still receives plain JSON.
- **The same POST with plain `fetch`** shows the card number on the wire, and the server answers `403` with an empty body.
- **Upload a file** sends a `FormData` with `api.fetch`, the standard `fetch` through the tunnel. The file crosses the network inside one encrypted `POST /pq/call`, and the server's ordinary multipart handler receives it.
- **Download an image** gets bytes back as bytes: the response is a normal `Response`, and its blob is shown as an image.
- **WebSocket** opens `/api/secret/chat` through the tunnel: one outer WebSocket to `/pq/ws` carrying encrypted frames.

### Run it

Needs JDK 21 and Node 20.19 or later.

```sh
# terminal 1: the server on http://localhost:8080
cd quickstart/server
./gradlew bootRun

# terminal 2: the page on http://localhost:5173
cd quickstart/client
npm install
npm run dev
```

Open http://localhost:5173 and press the buttons:

| Button | Requests on the wire | Result |
|---|---|---|
| GET /api/hello (plain) | `GET /api/hello?name=veilgate` | `{ "message": "hello veilgate" }` |
| POST /api/secret/echo (encrypted) | `POST /pq/open` once, then `POST /pq/call` | `{ "received": { "card": "1234-5678" } }` |
| Same POST without the tunnel | `POST /api/secret/echo` | `403`, empty body |
| Upload a file (encrypted) | `POST /pq/call` | `{ "name", "size", "sha256", "note" }` of the file the server received |
| Download an image (encrypted) | `POST /pq/call` | a PNG, shown on the page |
| WebSocket /api/secret/chat (encrypted) | one WebSocket to `/pq/ws`, binary frames | `connected`, then `echo: …` |
| Same WebSocket without the tunnel | `WS /api/secret/chat` | refused |

The HTTP calls and the WebSocket without a browser: `npm run cli`.

### What to look at

- `server/src/main/resources/application.yml`: the whole server setup, a token and the tunnel-only paths.
- `server/src/main/java/example/QuickstartApplication.java`: plain controllers; nothing in them knows about Veilgate.
- `client/main.js`: the client, about ten lines of setup.

The token in this example is a fixed demo value. In a real application it comes from your
configuration, and HTTPS is still required.

To build the server against a local checkout of
[veilgate-java](https://github.com/veilgate-io/veilgate-java) instead of Maven Central:
`./gradlew bootRun -PlocalVeilgate=../../../veilgate-java`.

## License

[Apache License 2.0](./LICENSE)
