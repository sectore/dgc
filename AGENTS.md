# DGC

Desktop app to find and clean build output and dependencies: Rust `target/`, Node `node_modules/` and Nix roots.

## General

- Use ASD-STE100 Simplified Technical English: short sentences, active voice, one instruction per sentence. Your audience are senior developers.
- Take the simple path: as little code and as few dependencies as possible.
- Put each hard rule of how the app behaves into `RULES.md`. Update it in the same PR as the change.

## Code

- Order a file: imports, types (props last), constants, helpers, main function.
- Model a state as a discriminated union (a Rust `enum`), not as several booleans.
- Parse data from outside (storage, Rust, files) at the border.
- Avoid `as` casts: narrow with a type guard or a better type. Only a parser may cast.

### Rust

- Idiomatic Rust.

### TSX

- Idiomatic TSX for NSH (Native Shell).
- Use `type`, not `interface`.
- `src/components/` holds general components that any part uses. They take plain props, never the store. `src/views/` holds view-specific UI that uses the store.
- Keep a helper in the file that uses it. If two or more files use it, put it in `src/utils.ts`. Do the same for types or a constant, in `src/model.ts`.
- Put a test next to its code: `{name}.test.ts` for `{name}.tsx`, `src/utils.test.ts` for `src/utils.ts`.
- Keep the type of a component's props with that component.
- Take control sizes and looks from `src/components/look.ts`. Do not write them again as literal classes.
- Derive a value with `computed`. Do not copy it into a second signal.
- No side effects on import. Only `src/app.tsx` connects the parts.
- Imports go one way: app → views → store → model. A lower layer never imports a higher one. This stops circular imports.

## Commits and pull requests

- Keep commit messages and PR descriptions as short as possible. One line per commit: `type(scope): what`.
- A PR description is key points as bullets, grouped (UI, Fixes, Refactor). No full sentences.
- Do not repeat what the code shows.
- Always squash merge. The squash message is the PR title plus the PR description. After the merge, delete the remote branch.
