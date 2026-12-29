# Testing & API Validation Strategy (Pre-1.0)

While Blood is pre-`1.x` and Heme is still evolving its public API ergonomics, internal unit tests alone (`src/*_tests.blood`) are not enough to validate real-world developer experience. Because internal tests live inside `namespace heme`, they have visibility into `priv` helpers and test middlewares mostly in isolation rather than under full-stack composition.

This document tracks testing and dogfooding practices to validate Heme from the outside in, without adding production bloat or unnecessary middlewares.

## Goals

- Prove that **external consumers** can install and use `heme` cleanly via `blood pkg add` with minimal capability friction.
- Catch **layer ordering and header interaction bugs** across middlewares composed together.
- Keep example frontends aligned with backend JSON contracts.
- Use `blood lint --dead` periodically to prune unused or overly speculative abstractions before `1.0`.

## Planned Improvements

1. **External consumer project (`blood pkg add`)**
   - Maintain a small standalone Blood app outside the `heme` workspace that depends on `heme` via `blood pkg add` rather than workspace path membership.
   - Verify capability `grants` UX in `package.blood`, confirm no `priv` leakage is needed to build real routes/DTOs, and validate `blood new` onboarding friction from scratch.

2. **Full-stack composed middleware integration test**
   - Add an integration test suite (outside `namespace heme`, e.g. under `examples/` or a companion workspace package) that wires the full middleware stack together in one `provide { ... }` block:
     `TrustedHostApp` + `RateLimitApp` (`trusted_proxies`) + `ApiVersionApp` (`Deprecation`/`Sunset`) + `CacheControlApp` + `ETagApp` + `CompressApp` + `CsrfApp` + `ErrorHandlerApp` + `SecurityHeadersApp` + `RequestIdApp`.
   - Exercise interacting behaviors that isolated unit tests miss: `ETag` + `CompressApp` + `CacheControlApp` on `GET`/`HEAD`/SSE responses, middleware ordering across `200`/`404`/`405`/`422`, and documented recommended layering order.

3. **Dogfood public utilities in existing examples**
   - Rather than adding a fourth large example, fold currently test-only public APIs into realistic flows inside [`examples/todos`](examples/todos), [`examples/auth`](examples/auth), and [`examples/streaming`](examples/streaming) where appropriate (e.g. `HttpException`, `HealthReadyApp` `/healthz` + `/readyz`, `CacheControlApp`, `ETagApp`, `ApiVersionApp`, `Multipart.from_request`).
   - Keep examples serving as verified reference architectures for how middlewares compose in practice.

4. **On-demand browser E2E smoke checks for example UIs**
   - Keep [`scripts/verify.sh`](scripts/verify.sh) fast and socket-free for everyday checks, and add an optional headless browser script (e.g. Playwright) run before releases/tags.
   - Cover [`examples/auth/admin/admin.js`](examples/auth/admin/admin.js) (login, user list/filters, create/edit user, `VALIDATION_ERROR` feedback, activity badges), [`examples/todos/public/app.js`](examples/todos/public/app.js), and [`examples/streaming/public/app.js`](examples/streaming/public/app.js) so backend JSON contract edits (like enum casing or error shapes) cannot silently drift from frontend expectations.

5. **Periodic API pruning via `blood lint --dead`**
   - Run `blood lint --dead` with all example entrypoints after real-app dogfooding cycles and inspect the `only tests use it` report:
     ```sh
     blood lint --dead \
       --entry todos_example.main \
       --entry auth_example.main \
       --entry auth_example.seed.main \
       --entry streaming_example.main
     ```
   - Treat test helpers (`TestClient`, `CurrentPrincipalFixed`, `check_openapi_contract`) as expected test-only utilities, and question any feature middleware/helper that neither examples nor external apps naturally adopt — simplify or remove it before `1.0`.

6. **Post-stabilization benchmark refresh (deferred)**
   - Re-measure binary size, idle/post-load RSS, and HTTP keep-alive throughput/latency in [`README.md`](README.md) once the Blood toolchain approaches `1.x` and Heme's middleware surface stabilizes.
