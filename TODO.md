# TODO

Future ergonomic improvements to revisit as the Blood ecosystem (`pkg/http` and `@derive(http.Api)`) matures, keeping Heme's declarative FastAPI-style syntax instead of falling back to manual routing or raw handler boilerplate:

1. **First-class streaming return types (`SseStream` / `ChunkStream`)**
   - **Current workaround:** Handlers returning SSE or NDJSON/binary streams (see `examples/streaming/streaming.blood`) must declare `-> () fails { http.Answered }` and short-circuit with `fail http.Answered { answer: stream.to_response() }`, because `@derive(http.Api)` currently serializes normal return values as JSON or plain text.
   - **Target ergonomics:** Support returning `SseStream`, `ChunkStream`, or custom `http.Response` / `IntoResponse` values directly from `@derive(http.Api)` methods (similar to FastAPI's `StreamingResponse`) while keeping automatic OpenAPI documentation.

2. **Declarative `multipart/form-data` / file upload extraction**
   - **Current workaround:** Endpoints accepting file uploads (see `examples/streaming/streaming.blood` and `src/multipart.blood`) must bind `@http.headers(content_type: "Content-Type")` + `@http.raw_body(body)` and invoke `heme.Multipart.parse(content_type, body)?` manually inside the handler.
   - **Target ergonomics:** Revisit once `pkg/http` (`@derive(http.Api)`) supports a declarative multipart/file attribute (e.g. `@http.multipart(...)` or typed `UploadFile` / `Multipart` parameter binding) with automatic OpenAPI `multipart/form-data` schema generation, matching FastAPI's `File(...)` / `Form(...)` ergonomics.

3. **Publish a Git release tag (`v0.1.0`) for `blood pkg add` version pinning**
   - **Current state:** `blood pkg add github:carlosxfelipe/heme --branch main` works against `main`, while shorthand version pinning (`blood pkg add github:carlosxfelipe/heme@v0.1.0`) requires a pushed Git tag matching `package.blood` (`version: "0.1.0"`).
   - **Reminder:** Commit and push local changes, run `git tag v0.1.0 && git push --tags` when ready for the initial release, and update the primary install command in `README.md` to `blood pkg add github:carlosxfelipe/heme@v0.1.0`.
