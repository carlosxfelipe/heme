<div align="center">
	<img src="logo.svg" width="90px" alt="Heme">
</div>

<h1 align="center">Heme</h1>

<div align="center">

[![Blood 0.0.23](https://img.shields.io/badge/Blood-0.0.23-C4122F?style=flat&labelColor=16090C)](https://blood-lang.org)
[![License](https://img.shields.io/badge/license-MIT-C4122F?style=flat&labelColor=16090C)](LICENSE)
[![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1-C4122F?style=flat&labelColor=16090C)](#run-the-example)
[![Scalar Docs](https://img.shields.io/badge/Docs-Scalar-C4122F?style=flat&labelColor=16090C)](#run-the-example)
[![Early alpha](https://img.shields.io/badge/status-early_alpha-C4122F?style=flat&labelColor=16090C)](#license)

</div>

FastAPI-inspired HTTP API framework in the **[Blood](https://blood-lang.org)** programming language (`v0.0.23`), featuring:

- **Declarative typed routes** via `@derive(http.Api)`
- **Zero-duplication OpenAPI 3.1.0 schemas** via compile-time `@derive(heme.Schema)`
- **Compile-time DTO validation** via `@derive(heme.Validate)` (`min_len`, `max_len`, `min`, `max`, `email`, `url`, `uuid`, `nested`, `422` JSON responses)
- **Composable HTTP middlewares** via `http.App` layers (`SecurityHeadersApp`, `RequestIdApp`, `AuthGuard` / `AuthGuardApp`, `bearer_token`) and OpenAPI `bearerAuth` (`bearer_auth`, `OperationDoc.secured`)
- **Scalar API Reference** at `/docs` with SRI, CSP, and security headers
- **Todo List CRUD example** in [examples/todos](examples/todos) with in-memory `Shared<Mutex<...>>` store and `Call.Loopback` tests
- **Auth & RBAC API example** in [examples/auth](examples/auth) with HS256 JWT rotation & SQLite revocation blacklist, Argon2id + legacy `pbkdf2_sha256` migration, 6-digit OTP reset, Admin RBAC, and Scalar docs

## Workspace Structure

```text
heme/
├── workspace.blood              # Workspace manifest (core library + examples/*)
├── package.blood                # `heme` library manifest (src: "src")
├── src/                         # Core framework (`namespace heme`)
│   ├── schema.blood             # @derive(Schema) compile-time JSON Schema generator
│   ├── schema_tests.blood
│   ├── validate.blood           # @derive(Validate) compile-time DTO validator (422 JSON)
│   ├── validate_tests.blood
│   ├── openapi.blood            # OpenAPI 3.1.0 spec builder (ApiContract + bearerAuth + SchemaRegistry)
│   ├── scalar.blood             # Scalar UI HTML renderer, SRI, CSP, security headers
│   ├── scalar_tests.blood
│   ├── docs.blood               # Reusable DocsApp middleware wrapping any http.App
│   └── middleware.blood         # SecurityHeadersApp, RequestIdApp, AuthGuard/AuthGuardApp, bearer_token
└── examples/
    ├── todos/                   # Todo List CRUD example (`heme_todos`, port 3000)
    └── auth/                    # JWT, Argon2id, OTP reset & Admin RBAC example (`heme_auth`, port 8000)
```

## Run the Examples

### Todos API (`examples/todos`)

```sh
cd heme
blood run todos_example.main
```

Then open:
- Scalar UI: `http://127.0.0.1:3000/` (redirects to `/docs`)
- OpenAPI 3.1 JSON: `http://127.0.0.1:3000/openapi.json`

### Auth & RBAC API (`examples/auth`)

```sh
cd heme
blood run auth_example.main
```

Then open:
- Scalar UI: `http://127.0.0.1:8000/api/v1/docs`
- OpenAPI 3.1 JSON: `http://127.0.0.1:8000/api/v1/openapi.json`

> **Pre-alpha notice:** Blood `0.0.23` (`std.crypto` and `pkg/jwt`) is pre-alpha and unaudited; use `examples/auth` for learning, prototyping, and framework testing rather than un-audited production deployments.

## Check, Lint, Test & Build

```sh
blood check
blood lint
blood test
blood build todos_example.main -o ./heme-todos
blood build auth_example.main -o ./heme-auth
```

## Benchmark (Heme vs. Golang)

Local HTTP/1.1 keep-alive benchmark comparing the compiled **Heme** (`Blood 0.0.23`) Todo API binary against an equivalent **Golang** (`go1.27.4`, `net/http` + `chi` + struct validation) Todo API binary on the same machine (`Intel Core i3-10110U @ 2.10GHz`, 4 threads, Linux `x86_64`).

Both servers ran an equivalent middleware stack (CORS + routing + JSON serialization/validation + in-memory mutex store, with no request logging or response compression). Each endpoint ran sequentially with `16` concurrent keep-alive connections (`1s` warmup + `5s` measured, `DisableCompression: true`, `0` failed requests):

### Binary Size & Memory (RSS)

| Metric | Heme (Blood) | Golang (`net/http` + `chi`) |
| --- | ---: | ---: |
| Compiled binary size | **954 KB** | 15 MB |
| Idle RSS memory | **2.6 MB** (`2,632 KB`) | 11.8 MB (`12,080 KB`) |
| Post-load RSS memory | **16.2 MB** (`16,564 KB`) | 38.2 MB (`39,100 KB`) |

### Throughput & Latency

| Endpoint | Stack | Req/s | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `GET /todos` | **Heme (Blood)** | **58,937** | **0.268** | **0.223** | **0.575** | **1.124** |
| `GET /todos` | Golang | 37,138 | 0.427 | 0.332 | 1.058 | 2.143 |
| `GET /todos/1` | **Heme (Blood)** | **59,468** | **0.266** | **0.221** | **0.568** | **1.126** |
| `GET /todos/1` | Golang | 36,435 | 0.435 | 0.337 | 1.098 | 2.154 |
| `POST /todos` | **Heme (Blood)** | **58,882** | **0.267** | **0.218** | **0.616** | **1.160** |
| `POST /todos` | Golang | 33,655 | 0.470 | 0.353 | 1.213 | 2.425 |

## License

[MIT](LICENSE)

Heme is an independent project. It is not affiliated with, made or endorsed by Anomaly, who make Blood.

