# DGC: TSX UI (App.tsx) with Rust scanning/cleaning (ext/dgc-native)

crate := "ext/dgc-native"

# Verbose nsh in every recipe (also in CI, which runs these recipes): all log lines, Cargo's
# full output and the hosts' own, as they come. Same as `nsh -v`.
export NSH_VERBOSE := "1"

default:
    @just --list

alias r := run
# Run in a GTK window (TSX hot reloads, Rust edits rebuild)
[group('dev')]
run:
    nsh run App.tsx

alias b := build
# Bundle and compile the app (.nsh/out)
[group('release')]
build:
    nsh build App.tsx

alias pl := package-linux
# Package for Linux (.nsh/out/<Name>, .tar.gz, .deb)
[group('release')]
package-linux:
    nsh package App.tsx --target linux --format deb

alias t := test
# Run the TSX tests and the crate's tests (no path: `nsh test App.tsx` only opens the app)
[group('dev')]
test:
    nsh test

alias f := fmt
# Format Rust, TS and Nix
[group('dev')]
fmt:
    cd {{crate}} && cargo fmt
    prettier --write "src/**/*.{ts,tsx}" App.tsx App.test.tsx
    alejandra flake.nix

# Check formatting of Rust, TS and Nix (CI)
[group('dev')]
fmt-check:
    cd {{crate}} && cargo fmt --check
    prettier --check "src/**/*.{ts,tsx}" App.tsx App.test.tsx
    alejandra --check flake.nix

alias l := lint
# Lint Rust (clippy) and type check TSX
[group('dev')]
lint:
    cd {{crate}} && cargo clippy --all-targets -- -D warnings
    nsh check App.tsx
