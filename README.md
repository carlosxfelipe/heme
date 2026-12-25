# Heme

FastAPI-inspired HTTP API framework in **Blood** (`v0.0.23`), featuring:

- **Declarative typed routes** with `@derive(http.Api)` (`todos.blood`)
- **Zero-duplication OpenAPI 3.1.0 schemas** via compile-time `@derive(Schema)` (`schema.blood` + `openapi.blood`)
- **Scalar API Reference** at `/docs` with SRI, CSP, and security headers (`scalar.blood` + `docs.blood`)
- **Todo List CRUD** (`GET/POST /todos`, `GET/PUT/PATCH/DELETE /todos/{id}`) with in-memory `Shared<Mutex<...>>` store and `TestClient` / `Call.Loopback` tests

## Run

```sh
cd heme
blood run
```

Then open:
- Scalar UI: `http://127.0.0.1:3000/` (redirects to `/docs`)
- OpenAPI 3.1 JSON: `http://127.0.0.1:3000/openapi.json`

## Check, Lint, Test & Build

```sh
blood check
blood lint
blood test
blood build heme.main -o ./heme
```

## Structure

- [schema.blood](schema.blood) — Compile-time `@derive(Schema)` macro (`std.meta`) emitting JSON Schemas from structs, enums, `Option<T>`, `Vec<T>`, defaults, and `///` doc comments
- [openapi.blood](openapi.blood) — OpenAPI 3.1.0 builder combining `http.ApiContract` with `SchemaRegistry`
- [scalar.blood](scalar.blood) — Scalar UI renderer (`ScalarTheme`, `ScalarLayout`, SRI, CSP, security headers)
- [docs.blood](docs.blood) — Reusable `DocsApp` middleware layer wrapping any `http.App`
- [todos.blood](todos.blood) — Todo list service, DTOs, `TodosInMemory` store, and `todos_openapi_json()`
- [main.blood](main.blood) — HTTP server entrypoint on port `3000` with graceful signal handling
- [schema_tests.blood](schema_tests.blood), [scalar_tests.blood](scalar_tests.blood), [openapi_tests.blood](openapi_tests.blood), [todos_tests.blood](todos_tests.blood) — Unit and zero-socket integration tests
