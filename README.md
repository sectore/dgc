# DGC - Dev Garbage Collector

DGC scans the folders you choose and finds dev garbage by your own rules. You decide what to clean.

## Highlights

- **Any stack:** You define what DGC finds and cleans by setting rules in [one config file](#kinds) for any kind of project.
- **Safe:** Cleaned files go to the trash, so you can still restore them if needed. Git-tracked files stay.
- **Fast:** Native desktop app built with [NSH](https://nsh.dev/).
- **Nix support:** Built-in [Nix store cleanup](#nix-store).

# Preview

## Light theme

![DGC, light theme](screenshots/dgc-light.png)

## Dark theme

![DGC, dark theme](screenshots/dgc-dark.png)

# Platforms

## Linux

### Installation

Requires x86_64, GTK 4.14+ and glibc 2.39+ (e.g. Ubuntu 24.04). Get it from
[Releases](https://github.com/sectore/dgc/releases).

#### Ubuntu, Debian

```sh
sudo apt install ./dgc_*_amd64.deb
```

Remove: `sudo apt remove dgc`.

#### Other distributions

1. Install GTK 4 and WebKitGTK 6.0.
2. Unpack `dgc-<version>-linux-x86_64.tar.gz`.
3. Run `dgc/dgc`.

## macOS

Not supported yet. Contribute at [#43](https://github.com/sectore/dgc/issues/43).

## Windows

Not supported yet. Contribute at [#44](https://github.com/sectore/dgc/issues/44).

# Kinds

A kind defines a project (`markers`) and what to clean in it (`outputs`), e.g. build output or dependencies.

Config file: `~/.config/dgc/config.toml` (or in `$XDG_CONFIG_HOME`).

- Missing file: DGC creates it with [these defaults](ext/dgc-native/defaults.toml).
- Change, add or remove kinds. Then restart DGC.
- DGC never overwrites your file.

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
- `markers`, `path`: name or glob (`*.cabal`, `result-*`) in the project folder
- `contains`: optional file inside the output (`CACHEDIR.TAG`). Protects your own `build` or `env` folders.
- Hidden folders: not scanned. To scan one, add it as a scan folder.
- Nix links: only GC roots into `/nix/store`. DGC moves the link, never the store path.
- Invalid file: no kinds. The app shows the error and line.
- New defaults: delete the file, restart. This removes your changes.

**AI agents:** to add a kind, append a `[[kind]]` entry. Keep the other entries.

# Nix store

Built in: `nix-store --gc`. No kind needed.

- Runs only on your command: from the menu, or when you confirm after a clean of a Nix output.
- Deletes unused store paths permanently. No trash. Nix can build or download them again.

# Settings

| Platform | Settings file |
|---|---|
| Linux | `~/.local/share/io.github.sectore.dgc/storage.json` (or in `$XDG_DATA_HOME`) |
| macOS | open, contribute at [#43](https://github.com/sectore/dgc/issues/43) |
| Windows | open, contribute at [#44](https://github.com/sectore/dgc/issues/44) |

Reset: close DGC, delete the file.

# Development

macOS and Windows: see [Platforms](#platforms) first.

## System packages

Required with and without Nix. Ubuntu:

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

Also install:

- [NSH 0.11.1](https://github.com/longbridge/nsh/releases/tag/v0.11.1)
- [Rust](https://www.rust-lang.org/tools/install): `rustup` picks the version from `rust-toolchain.toml`
- [just](https://just.systems/)
- [Prettier](https://prettier.io/) and [Alejandra](https://github.com/kamadorueda/alejandra), only for `just fmt`

## Commands

```sh
just   # list all recipes
```

# License

[MIT](./LICENSE)
