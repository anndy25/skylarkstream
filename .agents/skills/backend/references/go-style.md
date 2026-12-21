# Go naming and coding standards

Use idiomatic Go and the repository's Go version (`go 1.25.0` in `backend/go.mod`). Run `gofmt` on every changed Go file.

## File, folder, and package names

- Use short, lowercase directory and package names; avoid hyphens, underscores, and mixed capitalization in package names.
- Use concise lowercase Go filenames. Use underscores to separate words when helpful (`stream_handler.go`); name tests with the required `_test.go` suffix.
- Match a package name to its directory and responsibility. Avoid generic package names such as `util`, `common`, or `helpers`.
- Do not use `index.go` as a special entry point; Go packages are formed from all source files in a directory.

## Variables, functions, types, and constants

- Use `camelCase` for local variables and unexported identifiers; use `PascalCase` only for identifiers intentionally exported from a package.
- Prefer short, descriptive names scoped to their use. Use conventional receiver names (short and consistent), not `this` or `self`.
- Follow Go initialism casing: `HTTPServer`, `RTSPURL`, `WebSocket`, `userID`, and `jsonPayload`; do not spell initialisms as `Http`, `Rtsp`, or `Id`.
- Keep package and identifier names from stuttering, for example use `stream.Session`, not `stream.StreamSession`.
- Name sentinel errors `Err...`; use typed errors only when callers need structured inspection or behavior.
- Use `const` for fixed values. Do not use all-caps or underscore-separated constant names.

## Coding practices

- Handle errors explicitly. Add context with `%w` when wrapping errors; do not discard errors or panic for expected runtime failures.
- Pass `context.Context` as the first parameter for operations that can block or be cancelled. Propagate cancellation to network and subprocess work.
- Keep interfaces small and define them at the consuming boundary when they enable substitution or testing. Avoid interfaces with a single implementation unless there is a concrete benefit.
- Keep concurrency ownership clear. Protect shared state with synchronization, avoid goroutine leaks, and ensure every goroutine has a termination path.
- Avoid hidden work in `init`, mutable package globals, and unnecessary abstractions. Prefer explicit constructors and dependency wiring.
- Document exported declarations when their behavior is not self-evident. Keep comments factual and maintainable.
- Use standard library packages where practical; do not add dependencies for trivial helpers.
