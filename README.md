# devgc — dev garbage collector

A desktop app ([Native Shell](https://nsh.dev/), Linux first) that finds build output in your dev folders,
shows how much space it takes, and cleans the parts you pick:

- **Rust**: `target/` folders
- **Node**: local `node_modules/` folders (npm, pnpm, bun, yarn)
- **Nix roots**: `result` links and direnv devShell roots, which keep builds alive in `/nix/store`

devgc never deletes a file permanently. You can restore everything that it removes from the trash. Only the Nix GC
(`nix-store --gc`, on your press) deletes store paths permanently; Nix builds them again from the project.

## Platforms

devgc runs on **Linux** only for now. NSH also targets macOS and Windows, and ports are welcome as
contributions. All code that depends on the operating system is in one file,
[`ext/devgc-native/src/platform.rs`](ext/devgc-native/src/platform.rs): its first lines list what a port adds.
On another OS, the build stops with a message that points there.

## Kinds

devgc finds the kinds in `~/.config/devgc/config.toml` (or in `$XDG_CONFIG_HOME`). Only the kinds of that file
exist. On the first start, devgc writes its defaults there: **Rust**, **Node**, **Haskell**, **Python**, **direnv**
and **Nix build**.
devgc never writes over a file that is there. Restart devgc after an edit.

```toml
[[kind]]
id      = "python"                                        # a-z, 0-9 and -
name    = "Python"                                        # the label in the app
markers = ["pyproject.toml"]                              # a folder with one of these files is a project
outputs = [{ path = ".venv", contains = "pyvenv.cfg" }]   # folders next to it that a clean moves to the trash
```

- `markers`: file names or globs (`*.cabal`).
- `outputs`: `path` is a name or glob (`result-*`) next to the marker. `contains` (optional) is a file the build tool writes
  into that folder, e.g. `CACHEDIR.TAG`, `pyvenv.cfg`, `CMakeCache.txt`. Use it for a common name such as `build`
  or `env`, so a folder of your own is never cleaned.
- An error in the file (TOML, a missing or unknown field, a bad kind, no kind) gives no kinds. The kinds box shows
  the error with its line.
- To get the defaults of a newer devgc version, delete the file and restart devgc.
- Hidden folders (name starts with `.`) are not scanned. Add one to the scan folders to scan it.
- **Nix roots:** an output may be a link only if Nix lists it as a GC root and it points to a store path in
  `/nix/store` (`result` of `nix build`). A clean moves the link, never the store path. Then **Free** in the title bar
  runs `nix-store --gc` to free the store: the only Nix command devgc runs. Any kind gets this, e.g. your own devenv
  kind.

**For AI agents:** to add a kind, append a `[[kind]]` entry as above, with all four fields. Keep the other entries.

## Settings

devgc saves its settings (appearance, box sizes) when you close it, and the window size while you use it.
All are in one file:

`~/.local/share/io.github.sectore.devgc/storage.json` (or in `$XDG_DATA_HOME`)

To reset all settings, close devgc and delete this file.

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

## Credits

The Nix icon is the snowflake of the [NixOS logo](https://github.com/NixOS/nixos-artwork/tree/master/logo) by Simon
Frankau, revised by Tim Cuthbertson, [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/). devgc uses it without the text, in one color.
