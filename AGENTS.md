# devgc

Desktop app to find and clean build output: Rust `target/`, Node `node_modules/` and Nix roots.

## General

- Use ASD-STE100 Simplified Technical English: short sentences, active voice, one instruction per sentence. Your audience are senior developers.
- Read `PLAN.md` before you change features. Update it when a decision changes.

## Code

- Idiomatic Rust.
- Idiomatic TSX for NSH (Native Shell).
- `src/ui/` holds generic building blocks. `src/views/` holds the app's parts that use the store.
- Put a helper that only one `{name}.tsx` uses in `{name}.utils.ts` next to it.
- Put all other helpers in `src/utils/`.
- Keep the type of a component's props with that component.
