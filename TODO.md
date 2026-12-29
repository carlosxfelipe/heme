# TODO

Prioritized release, validation, and upstream Blood dependency notes:

## P0 — Initial Release (`v0.1.0`)

1. **Publish a Git release tag (`v0.1.0`) for `blood pkg add` version pinning**
   - **Current state:** `blood pkg add github:carlosxfelipe/heme --branch main` works against `main`, while shorthand version pinning (`blood pkg add github:carlosxfelipe/heme@v0.1.0`) requires a pushed Git tag matching `package.blood` (`version: "0.1.0"`).
   - **Action:** Commit and push local changes, run `git tag v0.1.0 && git push --tags`, update the primary install command in `README.md` to `blood pkg add github:carlosxfelipe/heme@v0.1.0`, and remove this item.

## P1 — Pre-1.0 Validation

2. **Validate an external consumer app via `blood pkg add`**
   - Verify `blood new` + `blood pkg add` from outside the `heme` workspace (`grants` UX, no `priv` leakage, real routes/DTOs) once Blood's package manager workflow stabilizes.

## P2 — Upstream Blood Notes (Blocked on `pkg/http` / `std.meta`)

3. **First-class streaming return types (`SseStream` / `ChunkStream`)**
   - Currently handlers in `examples/streaming/streaming.blood` must return `-> () fails { http.Answered }` and fail with `stream.to_response()`. Revisit if `@derive(http.Api)` gains `IntoResponse` / streaming return support.

4. **Declarative `multipart/form-data` extraction**
   - Currently upload handlers must bind `@http.headers(content_type: "Content-Type")` + `@http.raw_body(body)` and call `heme.Multipart.parse(...)`. Revisit if `pkg/http` adds `@http.multipart(...)` or `UploadFile` binding.

5. **Revisit `@derive(heme.Input)` as Blood `std.meta` / `Refined` types mature**
   - `@derive(heme.Input)` (`src/input.blood`) is a Blood `0.0.26` shorthand emitting `impl heme.Schema` + `impl heme.Validate` from one `@heme.Input(...)` attribute set (note: `Input` is a marker trigger, structs using `@heme.Validate(check: ...)` fall back to `@derive(heme.Schema, heme.Validate)`, `std.meta.Refined.rule` is empty `""` for method-call `where` predicates like `self.len() >= 3u64`, and `std.json` fails on the first invalid field). Revisit toward Blood `1.x` if `Refined.rule` preserves full expressions or traits can share field attributes.
