# devgc — dev garbage collector

A desktop app ([Native Shell](https://nsh.dev/), Linux first) that finds build output in your dev folders,
shows how much space it takes, and cleans the parts you pick:

- **Rust**: `target/` folders
- **Node**: local `node_modules/` folders (npm, pnpm, bun, yarn)
- **Nix roots**: `result` links and direnv devShell roots, which keep builds alive in `/nix/store`

## Platforms

devgc is built and tested on **Linux** first. NSH also targets macOS and Windows, and the code
keeps platform-specific parts small and separate. Ports to other platforms are welcome as
contributions.

Plan and open decisions: [`PLAN.md`](PLAN.md).

## Development

Tools come from the Nix flake (`nsh`, Rust, `just`). The C compiler, GTK, WebKitGTK and clang come from
the system's package manager (e.g. `build-essential clang libclang-dev libgtk-4-dev libwebkitgtk-6.0-dev`
with apt; libclang builds QuickJS's bindings). The flake expects an FHS distribution, not NixOS. Developed and tested on Ubuntu.

```sh
direnv allow   # once per folder: loads the devShell
just           # lists the commands
```

| Command | Alias | Group | What it does |
|---|---|---|---|
| `just run` | `just r` | dev | run in a GTK window (TSX hot reloads, Rust edits rebuild) |
| `just test` | `just t` | dev | TSX tests and the crate's tests |
| `just lint` | `just l` | dev | clippy and TSX type check |
| `just fmt` | `just f` | dev | format Rust and Nix |
| `just fmt-check` | | dev | check formatting (used by CI) |
| `just build` | `just b` | release | bundle and compile the app (`.nsh/out`) |
| `just package` | `just p` | release | package for Linux (`.nsh/out/<Name>`, `.tar.gz`) |

CI (`.github/workflows/ci.yml`) runs `fmt-check`, `lint`, `test` and `build` in the same Nix
dev shell, and caches the Rust builds (saved on `main`, restored on pull requests).
