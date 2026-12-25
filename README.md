# Heme

FastAPI-inspired HTTP API framework in **Blood** (`v0.0.23`), featuring:

- **Declarative typed routes** via `@derive(http.Api)`
- **Zero-duplication OpenAPI 3.1.0 schemas** via compile-time `@derive(heme.Schema)`
- **Scalar API Reference** at `/docs` with SRI, CSP, and security headers
- **Todo List CRUD example** in [examples/todos](examples/todos) with in-memory `Shared<Mutex<...>>` store and `Call.Loopback` tests

## Workspace Structure

```text
heme/
├── workspace.blood              # Workspace manifest (core library + examples/*)
├── package.blood                # `heme` library manifest (src: "src")
├── src/                         # Core framework (`namespace heme`)
│   ├── schema.blood             # @derive(Schema) compile-time JSON Schema generator
│   ├── schema_tests.blood
│   ├── openapi.blood            # OpenAPI 3.1.0 spec builder (ApiContract + SchemaRegistry)
│   ├── scalar.blood             # Scalar UI HTML renderer, SRI, CSP, security headers
│   ├── scalar_tests.blood
│   └── docs.blood               # Reusable DocsApp middleware wrapping any http.App
└── examples/
    └── todos/                   # Standalone example package (`heme_todos`)
        ├── package.blood
        ├── todos.blood          # TodosApi service, DTOs, TodosInMemory, todos_openapi_json()
        ├── main.blood           # Server entrypoint on port 3000
        ├── openapi_tests.blood
        └── todos_tests.blood
```

## Run the Example

```sh
cd heme
blood run todos_example.main
```

Then open:
- Scalar UI: `http://127.0.0.1:3000/` (redirects to `/docs`)
- OpenAPI 3.1 JSON: `http://127.0.0.1:3000/openapi.json`

## Check, Lint, Test & Build

```sh
blood check
blood lint
blood test
blood build todos_example.main -o ./heme-todos
```
