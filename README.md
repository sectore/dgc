<p align="center">
  <img src="src/components/icons/logo.svg" width="96" alt="dgc logo"><br><br>
  <strong>DGC</strong><br>
  DEV GARBAGE COLLECTOR
</p>

A native desktop app, built with [NSH](https://nsh.dev/), that frees disk space in your dev projects.

You always decide: folders to scan, which kinds of projects, what goes to the trash.

`nix-store --gc` support is built in.

**Safety first:** DGC never permanently deletes anything from a project. You can restore it all from the trash.

The one exception: `nix-store --gc` permanently deletes all unused store paths. Nix can build or download them
again when needed, but the command never runs without your agreement.

# Table of Contents

- [Platforms](#platforms)
  - [Installation](#installation)
- [Kinds](#kinds)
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

A kind says how to recognize a project (`markers`) and what a clean removes from it (`outputs`).

Kinds live in `~/.config/dgc/config.toml` (or in `$XDG_CONFIG_HOME`). DGC writes its defaults there on the
first start and never overwrites the file. Add or change kinds as you like, then restart DGC.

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

- All four fields are required.
- `markers`, `path`: names or globs (`*.cabal`, `result-*`). `path` is next to the marker.
- `contains` (optional): a file the build tool writes into the output, e.g. `CACHEDIR.TAG`. Use it for common
  names (`build`, `env`), so your own folders stay.
- Invalid file: no kinds. The app shows the error and its line.
- Newer defaults: delete the file and restart.
- Hidden folders are not scanned. To scan one, add it as a scan folder.
- Nix roots: a link output counts only if Nix lists it as a GC root into `/nix/store`. A clean moves the link,
  never the store path.

**AI agents:** to add a kind, append a `[[kind]]` entry. Keep the other entries.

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
