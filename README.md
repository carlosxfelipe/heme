<div align="center">
	<img src="logo.svg" width="90px" alt="Heme">
</div>

<h1 align="center">Heme</h1>

<div align="center">

[![Blood 0.0.26](https://img.shields.io/badge/Blood-0.0.26-C4122F?style=flat&labelColor=16090C)](https://blood-lang.org)
[![License](https://img.shields.io/badge/license-MIT-C4122F?style=flat&labelColor=16090C)](LICENSE)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-C4122F?style=flat&labelColor=16090C)](#run-the-example)
[![Scalar Docs](https://img.shields.io/badge/Docs-Scalar-C4122F?style=flat&labelColor=16090C)](#run-the-example)
[![Early alpha](https://img.shields.io/badge/status-early_alpha-C4122F?style=flat&labelColor=16090C)](#license)

</div>

FastAPI-inspired HTTP API framework in the **[Blood](https://blood-lang.org)** programming language (`v0.0.26`), featuring:

- **Declarative typed routes** via `@derive(http.Api)`
- **Zero-duplication OpenAPI 3.1.0 schemas & contract checks** via compile-time `@derive(heme.Schema)` (constraints, `nullable` `Option<T>`, `date`, `Map<str, V>`, `Form`, auto `422` `ValidationError`), deprecation metadata (`sunset`, `replacement`), and `check_openapi_contract` breaking-change detection
- **Compile-time DTO validation & HTTP errors** via `@derive(heme.Validate)` (`min_len`, `max_len`, `min`, `max`, `email`, `url`, `uuid`, `date`, `one_of`, `nested`, struct-level `check: my_fn` via `Validator`, `422` JSON) and FastAPI-style `HttpException` / `raise_http`
- **Composable HTTP middlewares** via `http.App` layers (`SecurityHeadersApp`, `RequestIdApp`, `CorsApp`, `AuthGuardApp`, `ScopedAuthGuardApp`, `CurrentPrincipal`, `HealthApp`/`HealthReadyApp`, `RateLimitApp` with CIDR `trusted_proxies`, `TrustedHostApp`, `ApiVersionApp` with `Deprecation`/`Sunset`/`Link`, `ProcessTimeApp`, `AccessLogApp`, `ErrorHandlerApp`, `BodyLimitApp`, `ETagApp`, `CacheControlApp`/`CachePolicy`, `CompressApp`, `CsrfApp` with Fetch Metadata & Bearer exemption, `HmacAuthApp`, `SessionApp`, `bearer_token`, `real_client_ip`) and OpenAPI `bearerAuth` (`auto_bearer_auth`, `OperationDoc.secured`)
- **Binary-safe `Multipart` uploads & `StaticFilesApp`** via `Multipart.parse` / `Multipart.from_request` (`422` validation) and the optional `heme_static` package (`packages/static`) with traversal jail, `ETag`/`304`, and `Range` `206`/`416`
- **Streaming & Server-Sent Events (SSE)** via `SseStream`, `ChunkStream` (NDJSON & binary), `parse_sse_events`, `last_event_id`, `sse_write_json`, and `OperationDoc.sse` (`text/event-stream` in OpenAPI 3.1)
- **Scalar API Reference & `TestClient`** at `/docs` with `ETag`/`304` on `/openapi.json`, SRI, privacy defaults (`telemetry: false`, disabled agent/MCP), strict CSP (`connect_src`), security headers, plus FastAPI-style in-memory `TestClient` (cookie jar, Bearer, JSON helpers)
- **Todo List CRUD example** in [examples/todos](examples/todos) with in-memory `Shared<Mutex<...>>` store and `Call.Loopback` tests
- **Auth & RBAC API example** in [examples/auth](examples/auth) with HS256 JWT rotation & SQLite revocation blacklist, Argon2id + legacy `pbkdf2_sha256` migration, 6-digit OTP reset, Admin RBAC + Django-styled `/admin` (`admin/`), and Scalar docs

## Installation (New Project)

Requires **Blood 0.0.26+**. Add Heme to a brand-new Blood project without bringing any of the repository's `examples/` along (`blood pkg add` fetches only the root `heme` library in `src/`):

```sh
blood new my_api
cd my_api
blood pkg add github:carlosxfelipe/heme --branch main
blood check
blood test
```

On the first `blood pkg add` run, Blood will print the transitive `http` capability `grants` to approve in `package.blood` (then re-run `blood pkg add`). Once a release tag is published, `@v0.1.0` can be used in place of `--branch main`.

<details>
<summary><strong>Required <code>grants</code> in <code>package.blood</code></strong></summary>

```blood
Package {
    name: "my_api"
    version: "0.1.0"
    entry: "my_api.main"
    grants: [
        Grant { via: ["heme", "http"], caps: [.Clock, .Fs, .Net, .Process, .Random, .Scheduler] }
        Grant { via: ["heme", "http", "schedule"], caps: [.Clock] }
        Grant { via: ["heme", "http", "tls"], caps: [.Fs] }
        Grant { via: ["heme", "http", "tls.io"], caps: [.Fs, .Net] }
    ]
}
```

</details>

### Minimal Quickstart

Replace `main.blood` in your new project and run `blood check && blood test`:

```blood
namespace my_api

@derive(std.Json, heme.Schema)
pub struct HelloResponse {
    pub message: str
}

@derive(http.Api)
pub service HelloApi {
    @http.get(path: "/")
    fn hello() -> HelloResponse
}

pub layer HelloApiImpl: HelloApi {
    fn hello() -> HelloResponse {
        HelloResponse { message: "Hello from Heme!" }
    }
}

pub fn main() fails { std.sys.IoError, http.RouteConflict } {
    provide { std.sys.Host } {
        provide {
            HelloApiImpl,
            HelloApi.Http.App,
            heme.ErrorHandlerApp(heme.ErrorHandlerConfig {}),
        } {
            let listener = http.listen(3000u16)?
            defer { std.sys.Net.close(move listener) ?? () }
            let signals = std.sys.Signals.open([.Int, .Term])?
            defer signals.close() ?? ()
            http.serve_on_signals(listener, signals, http.ServeOptions {}, { _ => .Continue })?
        }
    }
}

test "hello loopback" {
    let res = provide { HelloApiImpl, HelloApi.Http.App, http.Call.Loopback } {
        let client = HelloApi.Http.Client { base: "http://local" }
        client.hello()?
    }
    assert res.message == "Hello from Heme!"
}
```

## Workspace Structure

```text
heme/
├── workspace.blood              # Workspace manifest (core library + packages/* + examples/*)
├── package.blood                # `heme` library manifest (src: "src")
├── blood-lint.json              # Blood Lexicon lint rules (`{"lexicon": true}`)
├── src/                         # Core framework (`namespace heme`)
│   ├── schema.blood             # @derive(Schema) compile-time JSON Schema generator
│   ├── schema_tests.blood
│   ├── validate.blood           # @derive(Validate) compile-time DTO validator (422 JSON)
│   ├── validate_tests.blood
│   ├── errors.blood             # FastAPI-style HttpException, HttpErrorDetail, raise_http
│   ├── openapi.blood            # OpenAPI 3.1.0 spec builder (ApiContract + bearerAuth + SchemaRegistry)
│   ├── contract.blood           # OpenAPI 3.1 contract breaking-change checker (`check_openapi_contract`)
│   ├── contract_tests.blood
│   ├── scalar.blood             # Scalar UI HTML renderer, SRI, CSP, security headers
│   ├── scalar_tests.blood
│   ├── docs.blood               # Reusable DocsApp middleware (Scalar UI, BLAKE3 ETag/304, CORS)
│   ├── middleware.blood         # SecurityHeaders, RequestId, Cors, AuthGuard, ScopedAuthGuard, RateLimiter/CIDR, TrustedHost, ApiVersion, Timing/Log
│   ├── middleware_extra.blood   # ErrorHandler, BodyLimit, ETag, CacheControl, Compress (gzip), Csrf, HmacAuth
│   ├── multipart.blood          # Binary-safe multipart/form-data parser
│   ├── multipart_tests.blood
│   ├── session.blood            # Server-side SessionApp, SessionStore, CurrentSession, SessionCookie
│   ├── session_tests.blood
│   ├── sse.blood                # SseStream, ChunkStream, parse_sse_events, last_event_id, sse_write_json
│   ├── test_client.blood        # FastAPI-style in-memory TestClient & TestResponse
│   ├── test_client_tests.blood
│   ├── middleware_tests.blood   # Unit and loopback tests for middlewares, HttpException, OpenAPI
│   ├── middleware_extra_tests.blood
│   ├── sse_tests.blood
│   └── verify_tests.blood       # pkg/verify property, stateful conformance/security matrix, and VM fuzz tests
├── packages/
│   └── static/                  # `heme_static` package (`StaticFilesApp`, traversal jail, ETag/304, Range 206/416)
├── scripts/
│   └── verify.sh                # Full verification gate (check, lint, test, --guard, --asan, fuzz)
└── examples/
    ├── todos/                   # Todo List CRUD & /app UI example (`heme_todos`, port 3000)
    ├── auth/                    # JWT, Argon2id, OTP reset, seed CLI, Admin RBAC & /admin UI example (`heme_auth`, port 8000)
    └── streaming/               # SSE, NDJSON ChunkStream, Multipart upload, SessionApp & StaticFilesApp demo (`heme_streaming`, port 3001)
```

## Run the Examples

### Todos API (`examples/todos`)

```sh
cd heme
blood run todos_example.main
```

Then open:
- Todos UI: `http://127.0.0.1:3000/` (redirects to `/app`)
- Scalar UI: `http://127.0.0.1:3000/docs`
- OpenAPI 3.1 JSON: `http://127.0.0.1:3000/openapi.json`

### Auth & RBAC API (`examples/auth`)

```sh
cd heme
# Optional: seed demo users & admin@example.com (password: password123)
blood run auth_example.seed.main -- all
# Or via the main entrypoint/binary:
# blood run auth_example.main -- seed [all|users|superuser|set-superuser]

blood run auth_example.main
```

Then open:
- Admin Panel: `http://127.0.0.1:8000/` (redirects to `/admin`)
- Scalar UI: `http://127.0.0.1:8000/api/v1/docs`
- OpenAPI 3.1 JSON: `http://127.0.0.1:8000/api/v1/openapi.json`

<p align="center">
  <img src="preview/admin-users.png" alt="Heme Auth Admin Panel — Users list" width="49%">
  <img src="preview/admin-user-detail.png" alt="Heme Auth Admin Panel — User detail" width="49%">
</p>

### Streaming, Uploads & Sessions API (`examples/streaming`)

```sh
cd heme
blood run streaming_example.main
```

Then open:
- Static Demo UI: `http://127.0.0.1:3001/` (redirects to `/app`)
- Scalar UI: `http://127.0.0.1:3001/docs`
- OpenAPI 3.1 JSON: `http://127.0.0.1:3001/openapi.json`

<p align="center">
  <img src="preview/streaming-app.png" alt="Heme Streaming, Multipart Upload & Session Demo" width="98%">
</p>

> **Pre-alpha notice:** Blood `0.0.26` (`std.crypto` and `pkg/jwt`) is pre-alpha and unaudited; use `examples/auth` for learning, prototyping, and framework testing rather than un-audited production deployments.

## Check, Lint, Test & Build

```sh
./scripts/verify.sh
# Or run individual gates:
blood check
blood lint
blood test --skip-tag fuzz
blood test --release --guard --skip-tag fuzz
blood test --asan --skip-tag fuzz
blood test --engine vm --tag fuzz --fuzz 40
blood build todos_example.main -o ./heme-todos
blood build auth_example.main -o ./heme-auth
blood build streaming_example.main -o ./heme-streaming
```

## Benchmarks (Heme vs. Golang)

Local HTTP/1.1 keep-alive benchmarks comparing compiled **Heme** (`Blood 0.0.23`) binaries against equivalent **Golang** (`go1.27.4`) binaries on the same machine (`Intel Core i3-10110U @ 2.10GHz`, 4 threads, Linux `x86_64`, `DisableCompression: true`, `1s` warmup + `5s` measured per endpoint, `0` failed requests).

### 1. Todos API (In-Memory CRUD)

Compiled **Heme** Todo binary vs. **Golang** (`net/http` + `chi` + struct validation), running an equivalent middleware stack (CORS + routing + JSON serialization/validation + in-memory mutex store, with no request logging or compression) at `16` concurrent keep-alive connections:

#### Binary Size & Memory (RSS)

| Metric | Heme (Blood) | Golang (`net/http` + `chi`) |
| --- | ---: | ---: |
| Compiled binary size | **954 KB** | 15 MB |
| Idle RSS memory | **2.6 MB** (`2,632 KB`) | 11.8 MB (`12,080 KB`) |
| Post-load RSS memory | **16.2 MB** (`16,564 KB`) | 38.2 MB (`39,100 KB`) |

#### Throughput & Latency

| Endpoint | Stack | Req/s | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `GET /todos` | **Heme (Blood)** | **58,937** | **0.268** | **0.223** | **0.575** | **1.124** |
| `GET /todos` | Golang | 37,138 | 0.427 | 0.332 | 1.058 | 2.143 |
| `GET /todos/1` | **Heme (Blood)** | **59,468** | **0.266** | **0.221** | **0.568** | **1.126** |
| `GET /todos/1` | Golang | 36,435 | 0.435 | 0.337 | 1.098 | 2.154 |
| `POST /todos` | **Heme (Blood)** | **58,882** | **0.267** | **0.218** | **0.616** | **1.160** |
| `POST /todos` | Golang | 33,655 | 0.470 | 0.353 | 1.213 | 2.425 |

### 2. Auth & RBAC API (JWT HS256 + Argon2id + SQLite)

Compiled **Heme** Auth binary (`bsqlite` + `pkg/jwt` + `std.crypto.argon2id`) vs. **Golang** (`net/http` + `chi` + `huma` + `modernc.org/sqlite` + `golang-jwt` + `golang.org/x/crypto/argon2`), both using identical middleware layers (Request ID, security headers, CORS, Bearer JWT auth guard) and Argon2id `64 MiB, t=3, p=2` backed by an on-disk SQLite database. Tested with `16` concurrent connections (`4` concurrent connections for Argon2id `POST /api/v1/auth/login`):

#### Binary Size & Memory (RSS)

| Metric | Heme (Blood) | Golang (`chi` + `huma` + `sqlite`) |
| --- | ---: | ---: |
| Compiled binary size | **6.5 MB** | 21.9 MB |
| Idle RSS memory | **2.1 MB** (`2,112 KB`) | 16.8 MB (`17,220 KB`) |
| Post-load RSS memory | **2.1 MB** (`2,112 KB`) | 538.5 MB (`551,468 KB`) |

#### Throughput & Latency

| Endpoint | Stack | Conc | Req/s | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `GET /api/health` | **Heme (Blood)** | 16 | **56,150** | **0.283** | **0.235** | **0.586** | **1.114** |
| `GET /api/health` | Golang | 16 | 39,587 | 0.402 | 0.310 | 1.021 | 2.015 |
| `POST /api/v1/token/verify` | **Heme (Blood)** | 16 | **39,966** | **0.398** | **0.348** | **0.749** | **1.139** |
| `POST /api/v1/token/verify` | Golang | 16 | 22,300 | 0.713 | 0.593 | 1.711 | 2.691 |
| `GET /api/v1/auth/me` | **Heme (Blood)** | 16 | 5,745 | 2.781 | 2.573 | **4.952** | **5.514** |
| `GET /api/v1/auth/me` | Golang | 16 | **7,779** | **2.053** | **1.586** | 5.279 | 7.838 |
| `POST /api/v1/auth/login` | **Heme (Blood)** | 4 | 6.8 | 568.701 | 464.662 | 939.977 | 950.456 |
| `POST /api/v1/auth/login` | Golang | 4 | **15.4** | **259.801** | **253.768** | **304.066** | **314.107** |

- **HTTP / JSON / JWT overhead:** Heme delivered **+42% to +79% higher throughput** with ~2x lower p99 tail latency on `/api/health` and `/api/v1/token/verify`.
- **Authenticated SQLite read (`/api/v1/auth/me`):** Golang achieved higher mean throughput (`7,779` vs. `5,745 req/s`), while Heme kept lower p95/p99 tail latency (`5.5 ms` vs. `7.8 ms` p99).
- **Argon2id login (`/api/v1/auth/login`):** Golang led (`15.4` vs. `6.8 req/s`) thanks to `golang.org/x/crypto/argon2` assembly routines vs. Blood's pure pre-alpha `std.crypto.argon2id`.
- **Memory footprint:** Without a tracing GC, Heme stayed at **2.1 MB RSS** after returning temporary `64 MiB` Argon2id buffers to the OS, whereas Golang's GC retained **538.5 MB RSS** after the same login spike.

## Related Work & Acknowledgements

I started **Heme** independently alongside other HTTP frameworks emerging in the Blood ecosystem:

- [**Plasma**](https://github.com/hlix-ai/plasma): standalone `caps: []` FastAPI-inspired framework with explicit routing, Axum-style extractors, custom HTTP/1.1 & WebSocket server, and Cloudflare Workers Wasm support. Adapted from Plasma: `ErrorHandlerApp`, `BodyLimitApp`, `CompressApp`, BLAKE3 `ETagApp`, `CsrfApp`, `HmacAuthApp`, OpenAPI 3.1 `nullable` refinements, and `pkg/verify` + VM fuzzing checks.
- [**Vein**](https://github.com/psnwd/vein): Gin-style framework built on `pkg/http` with `Engine`/`Context`, templates, WebSocket clustering, and TLS/HTTP/2 transports. Adapted from Vein: CIDR `trusted_proxies` (`real_client_ip`), `TrustedHostApp`, `CacheControlApp`, `ApiVersionApp`, and `check_openapi_contract`.
- [**Artery**](https://github.com/DavideCarvalho/artery): Batteries-included Adonis/Laravel-style framework monorepo for Blood. Adapted from Artery: Scalar privacy/CSP hardening, Fetch Metadata & Bearer-exempt `CsrfApp`, `COOP` in `SecurityHeadersConfig.strict()`, `one_of` & struct `check` validators in `Validate`, and cookie-persisting `TestClient`.

## License

[MIT](LICENSE)

Heme is an independent project. It is not affiliated with, made or endorsed by Anomaly, who make Blood.

