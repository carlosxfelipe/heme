# Contributing to Heme

Thank you for your interest in **Heme**!

Heme is currently in an **early-alpha stabilization phase** built on pre-alpha Blood (`0.0.26`). Before expanding the framework further, every existing module, middleware, and example needs to be thoroughly battle-tested.

## Scope Policy (Fixes Only — Feature Freeze)

- **New features are closed for now.** Pull requests introducing new features, middlewares, endpoints, or speculative abstractions will not be accepted until everything already in the repository has been exhaustively tested and validated in real-world usage.
- **Accepted PRs:**
  - Bug fixes and security/correctness hardening (with tests that fail without the fix).
  - Expanded test coverage (edge cases, failure paths, composed middleware stacks, fuzz/property checks — see [`TESTING.md`](TESTING.md)).
  - Documentation accuracy and example fixes.
  - Code simplification, consolidation of overlapping APIs, and removal of dead code.
- **Possible feature removals:** Some features or middlewares currently present in the codebase may be simplified or removed altogether if real-world testing shows they add complexity without clear practical value.

If you are unsure whether a change fits within this policy (especially larger cleanups or removals), please open an issue to discuss it before writing code.

## Pull Request Checklist

1. **Follow workspace conventions:** Read [`AGENTS.md`](AGENTS.md) before making changes:
   - Keep `src/` a pure library (no `fn main()` and no `std.sys.*` host capability requirements).
   - Prefer idiomatic Blood (`blood-lint.json` `{"lexicon": true}`, `std.FieldPatch<T>`, typed `enum`s / refined `where` types, algebraic effects/layers).
   - Keep [`README.md`](README.md) and [`AGENTS.md`](AGENTS.md) in sync if files, docs, or CLI commands change.
2. **Test without live sockets:** Cover both success and failure paths (`404`, `422`, auth/RBAC errors, edge cases) using `heme.TestClient`, `http.Call.Loopback`, or `std.sys.MemFs`.
3. **Run the full verification gate:**
   ```sh
   ./scripts/verify.sh
   blood lint --dead \
     --entry todos_example.main \
     --entry auth_example.main \
     --entry auth_example.seed.main \
     --entry streaming_example.main
   ```
   All checks (`blood check`, `blood lint` with `0` findings, `blood lint --dead`, tests, `--release --guard`, `--asan`, and VM fuzz targets) must pass with no skipped assertions.

For testing priorities, see [`TESTING.md`](TESTING.md). Future ergonomic ideas waiting on upstream Blood / `pkg/http` improvements are tracked in [`TODO.md`](TODO.md).
