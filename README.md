# DGC - Dev Garbage Collector

Your `target/` and `node_modules/` folders eat your disk? DGC finds them, shows their size and moves
what you pick to the trash.

- **Any stack:** You define what DGC finds and cleans. A few lines in [one config file](#kinds) add any kind of project.
- **Safe:** Everything DGC cleans in your projects goes to the trash, so you can restore it. Files tracked by Git stay.
- **Fast:** A native desktop app built with [NSH](https://nsh.dev/).
- **Nix:** Built-in [cleanup of the Nix store](#nix-store).

![DGC, light theme](screenshots/dgc-light.png)

![DGC, dark theme](screenshots/dgc-dark.png)

# Table of Contents

- [Platforms](#platforms)
  - [Installation](#installation)
- [Kinds](#kinds)
- [Nix store](#nix-store)
- [Settings](#settings)
- [Development](#development)
- [License](#license)

# Platforms

## Linux

### Installation

x86_64 with GTK 4.14 and glibc 2.39 or newer, e.g. Ubuntu 24.04. Downloads are on
[Releases](https://github.com/sectore/dgc/releases).

Ubuntu, Debian:

```sh
sudo apt install ./dgc_*_amd64.deb
```

Remove it with `sudo apt remove dgc`.

Other distributions: install GTK 4 and WebKitGTK 6.0, unpack `dgc-<version>-linux-x86_64.tar.gz` and run `dgc/dgc`.

## macOS

Want macOS support? Jump in at [#43](https://github.com/sectore/dgc/issues/43).

## Windows

Want Windows support? Jump in at [#44](https://github.com/sectore/dgc/issues/44).

# Kinds

A kind says how to recognize a project (`markers`) and what a clean removes from it (`outputs`), e.g. build output or
dependencies.

Kinds live in `~/.config/dgc/config.toml` (or in `$XDG_CONFIG_HOME`). If the file does not exist, DGC
creates it with [these defaults](ext/dgc-native/defaults.toml). They are only a start: change, remove or add kinds as
you like, then restart DGC. It never overwrites your file.

## Format

```toml
[[kind]]
id      = "rust"                                             # a-z, 0-9 and -
name    = "Rust"                                             # label in the app
markers = ["Cargo.toml"]                                     # a folder with one of these is a project
outputs = [{ path = "target", contains = "CACHEDIR.TAG" }]   # what a clean moves to the trash

[[kind]]
id      = "direnv"
name    = "direnv"
markers = [".envrc"]
outputs = [{ path = ".direnv" }]
```

- Required: `id`, `name`, `markers`, `outputs`
- `markers`, `path`: name or glob (`*.cabal`, `result-*`), both in the same folder
- `contains`: optional, a file inside the output (`CACHEDIR.TAG`), protects your own `build` or `env` folders
- Hidden folders: not scanned, unless added as a scan folder
- Nix links: only GC roots into `/nix/store`, moves the link, never the store path
- Invalid file: no kinds, error with line in the app
- Newer defaults: delete the file, restart

**AI agents:** to add a kind, append a `[[kind]]` entry. Keep the other entries.

# Nix store

DGC has `nix-store --gc` built in. It needs no kind in the config file.

- It starts only when you press it: in the menu, or when DGC asks after a clean that moved a Nix output.
- It deletes unused store paths permanently, not to the trash. Nix can build or download them again.

# Settings

DGC saves its settings in one file:

| Platform | Settings file |
|---|---|
| Linux | `~/.local/share/io.github.sectore.dgc/storage.json` (or in `$XDG_DATA_HOME`) |
| macOS | see [Platforms](#platforms) |
| Windows | see [Platforms](#platforms) |

To reset all settings, close DGC and delete this file.

# Development

macOS and Windows: see [Platforms](#platforms) first.

## System packages

Linux (Ubuntu):

```sh
sudo apt install build-essential clang libclang-dev libgtk-4-dev libwebkitgtk-6.0-dev
```

## With Nix

The flake provides `nsh`, Rust and `just`.

```sh
direnv allow   # or: nix develop
just run
```

## Without Nix

Install these too:

- [NSH 0.11.1](https://github.com/longbridge/nsh/releases/tag/v0.11.1)
- [Rust](https://www.rust-lang.org/tools/install): `rustup` picks the version from `rust-toolchain.toml`
- [just](https://just.systems/)
- [Prettier](https://prettier.io/) and [Alejandra](https://github.com/kamadorueda/alejandra), only for `just fmt`

## Commands

```sh
just 
``` 

```hs
Available recipes:
    default

    [dev]
    fmt           # Format Rust, TS and Nix [alias: f]
    fmt-check     # Check formatting of Rust, TS and Nix (CI)
    lint          # Lint Rust (clippy) and type check TSX [alias: l]
    run           # Run in a GTK window (TSX hot reloads, Rust edits rebuild) [alias: r]
    test          # Run the TSX tests and the crate's tests (no path: `nsh test App.tsx` only opens the app) [alias: t]

    [release]
    build         # Bundle and compile the app (.nsh/out) [alias: b]
    package-linux # Package for Linux (.nsh/out/<Name>, .tar.gz, .deb) [alias: pl]
```

# License

[MIT](./LICENSE)
