# AGENTS.md

This is the Heme workspace: a FastAPI-inspired HTTP API framework in [Blood](https://blood-lang.org) (`0.0.26`) with compile-time OpenAPI 3.1.0 schemas and Scalar docs.

## Read before a change

- [README.md](README.md): project overview, workspace structure, and benchmark methodology.
- `blood guide`, `blood guide std`, and `blood show <sym>`: Blood is pre-alpha (`0.0.26`), so verify signatures and rules locally instead of relying on memory.

## Where things are

| Path | What |
| --- | --- |
| `src/schema.blood` | Compile-time `@derive(heme.Schema)` deriver (`std.meta`, JSON Schema constraints, `one_of`, `std.FieldPatch<T>`, `Refined` scalar bounds, `Map<str, V>`) |
| `src/validate.blood` | Compile-time `@derive(heme.Validate)` DTO validator (`422` JSON errors, `one_of`, `std.FieldPatch<T>`, `Refined` `where` types, struct `check` / `Validator`) |
| `src/input.blood` | Unified `@derive(heme.Input)` deriver emitting both `impl heme.Schema` and `impl heme.Validate` from a single `@heme.Input(...)` attribute |
| `src/errors.blood` | FastAPI-style `HttpException` (`status`), `HttpErrorDetail`, `.raise()` (`fails { http.Answered }`) |
| `src/openapi.blood` | OpenAPI 3.1.0 generator (`ApiContract`, `auto_bearer_auth`, `Form`, auto `422` `ValidationError`, `SchemaRegistry`, `OperationDoc` deprecation/sunset) |
| `src/contract.blood` | OpenAPI 3.1 contract breaking-change checker (`check_openapi_contract`, `ContractCheck`) |
| `src/scalar.blood` | Scalar UI HTML renderer, UX & privacy options, SRI, CSP (`scalar_csp_for`, `connect_src`), and security headers |
| `src/docs.blood` | Reusable `DocsApp` `http.App` wrapper (`/`, `/docs`, `/openapi.json` + BLAKE3 `ETag`/`304`, `http.CorsConfig`) |
| `src/middleware.blood` | `SecurityHeadersApp` (`strict()` + COOP), `RequestIdApp`, `CorsApp`, `AuthGuardApp`, `CurrentPrincipal`, `HealthApp`/`HealthReadyApp`, `RedirectApp`, `RateLimitApp` (`trust_proxy`, `trusted_proxies`), `RateLimiter`, `TrustedHostApp`, `ApiVersionApp`, `ProcessTimeApp`, `AccessLogApp` (`trace_parent`), `bearer_token`, `real_client_ip`, `is_trusted_proxy` |
| `src/middleware_extra.blood` | `ErrorHandlerApp`, `BodyLimitApp`, `ETagApp` (BLAKE3, `HEAD`), `CacheControlApp`, `CachePolicy`, `CompressApp` (gzip), `CsrfApp` (Fetch Metadata + Bearer exemption), `HmacAuthApp`, `compute_etag`, `etag_matches` |
| `src/multipart.blood` | Binary-safe `Multipart` / `MultipartPart` `multipart/form-data` parser (`422` errors) |
| `src/session.blood` | Server-side `SessionApp`, `SessionStore`, `SessionStoreMemory`, `SessionIdGen`, `CurrentSession`, `SessionCookie` |
| `src/sse.blood` | `SseStream`, `ChunkStream` (NDJSON & binary), `parse_sse_events`, `last_event_id`, `sse_write_json` |
| `src/test_client.blood` | FastAPI-style in-memory `TestClient` and `TestResponse` (cookie jar, Bearer, JSON helpers) |
| `src/*_tests.blood` | Unit, loopback, multipart, session, SSE/chunk, `pkg/verify` property & stateful conformance/liveness/mutation, and Blood VM `@tag("fuzz")` tests |
| `packages/static/` | Standalone `heme_static` workspace member (`StaticFilesApp`, `serve_file`, traversal jail, ETag/304, Range/206/416, `MemFs` tests) |
| `packages/live/` | Standalone `heme_live` workspace member (`SessionIdGenRandom`, `SystemRateLimitClock`, `SystemTimingClock` backed by `std.sys.Random`/`std.sys.Clock`) |
| `scripts/verify.sh` | Full verification gate (`check`, `lint`, `test`, `--release --guard`, `--asan`, `--engine vm --tag fuzz`) |
| `CONTRIBUTING.md` | Contribution policy (fixes-only feature freeze, simplification/removals, PR checklist) |
| `TESTING.md` | Pre-1.0 testing, external dogfooding, full-stack composition, E2E, and API pruning strategy |
| `examples/todos/` | Standalone `heme_todos` workspace member (`TodosApi`, `public/` `/app` UI, `main.blood`, tests) |
| `examples/auth/` | Standalone `heme_auth` workspace member (JWT/Argon2id/OTP/SQLite/RBAC API, `admin/` Admin UI, `seed_main.blood`, tests) |
| `examples/streaming/` | Standalone `heme_streaming` workspace member (SSE `Last-Event-ID`, NDJSON `ChunkStream`, `Multipart` upload, `SessionApp`, `StaticFilesApp` UI, tests) |
| `package.blood`, `workspace.blood` | Library and workspace manifests (`src: "src"`, `members: [".", "examples/*", "packages/*"]`) |
| `blood-lint.json` | Blood Lexicon lint config (`{"lexicon": true}`) |

## Commands

```sh
blood check                         # types, ownership, and effect checks across workspace
blood lint                          # static lint checks
blood test --skip-tag fuzz         # unit, loopback, and pkg/verify property tests
./scripts/verify.sh                 # check, lint, tests, --release --guard, --asan, and VM fuzzing
blood run todos_example.main        # start the Todo API example on :3000
blood run auth_example.seed.main -- all  # seed demo users & admin@example.com
blood run auth_example.main         # start the Auth API example on :8000
blood run streaming_example.main    # start the Streaming, Upload & Session example on :3001
blood build todos_example.main      # compile native release binary
blood build auth_example.main       # compile auth example binary
blood build streaming_example.main  # compile streaming example binary
```

## Rules that are easy to get wrong

- **FastAPI-inspired ergonomics, idiomatic Blood core.** Adopt FastAPI concepts and naming where they fit cleanly, but do not copy Python/FastAPI 1:1 when it weakens Blood's guarantees — prefer algebraic effects/layers (`provide { ... }`) over runtime DI overrides, typed structs/traits (`@derive(...)`, `fails { ... }`) over dynamic untyped bags, and explicit Blood ownership/mutability (`mut`, `move`) plus idiomatic Blood naming (`blood-lint.json`) over hidden magic.
- **Use Blood std primitives and concurrency guarantees.** Use `std.FieldPatch<T>` (`Unchanged`/`Clear`/`Set`) for nullable `PATCH` fields instead of `@http.raw_body` double JSON parsing; prefer typed Blood `enum`s or refined `where` types over stringly-typed `one_of`; keep cross-task state in `shareable service` layers keyed by `std.tasks.job_id()` rather than unkeyed global mutexes; keep `blood lint` at zero findings.
- **Keep `src/` a pure library.** Do not add `fn main()` or require `std.sys.*` host capabilities inside `src/`, so downstream packages can depend on `heme` without extra capability grants.
- **Single source of truth for OpenAPI.** Output DTOs use `@derive(heme.Schema)`, request DTOs use `@derive(heme.Input)` (emitting both `Schema` and `Validate` from one `@heme.Input(...)` attribute, or `@derive(heme.Schema, heme.Validate)` when struct-level `@heme.Validate(check: ...)` is needed), and APIs use `@derive(http.Api)` (`ApiContract`); `///` doc comments feed OpenAPI descriptions. `@derive(heme.Schema)` infers JSON Schema bounds from scalar `where` refined types (`>=`, `>`, `<=`, `<`, `==`), while `@heme.Schema(...)` / `@heme.Input(...)` supply explicit OpenAPI formats/examples/string lengths.
- **Preserve Scalar security headers.** Keep HTML escaping (`escape_html`), paired default CDN + SRI, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and `Content-Security-Policy`.
- **Test both success and failure paths without sockets.** Use `heme.TestClient` (and `http.Call.Loopback` for typed client stubs, or `http.call` for low-level middleware tests in `src/`) for route tests (including `404` and `422` validation paths). Ensure a test fails without the change it covers.
- **Do not hand-edit tool-managed files.** Update dependencies via `blood pkg`, not by manually editing `package.lock` or `.blood/`.
- **Blood syntax reminders.** There are no imports (qualify names like `heme.*`, `http.*`, `std.*`); `let` is already mutable (never write `let mut`); `mut` and `move` belong at both the parameter and non-method call site (method dot calls handle `mut`/`move` receivers automatically, and `view` arguments do not use `move` at call sites); mark internal helpers `priv`.
- **Keep `AGENTS.md` and `README.md` in sync.** Whenever you add, remove, or rename files, public APIs/middlewares, entrypoints, or CLI commands, update `Where things are` / `Commands` in `AGENTS.md` and the feature bullets / `Workspace Structure` tree in `README.md` before finishing.
- **Keep claims factual.** Run `blood check`, `blood lint`, and `blood test` after edits and report only what actually ran and passed.
