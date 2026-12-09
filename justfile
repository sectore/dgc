# devgc: TSX UI (App.tsx) with Rust scanning/cleaning (ext/devgc-native)

crate := "ext/devgc-native"

default:
    @just --list

alias r := run
# Run in a GTK window (TSX hot reloads, Rust edits rebuild)
[group('dev')]
run:
    nsh run -v App.tsx

alias b := build
# Bundle and compile the app (.nsh/out)
[group('release')]
build:
    nsh build App.tsx

alias p := package
# Package for Linux (.nsh/out/<Name>, .tar.gz)
[group('release')]
package:
    nsh package App.tsx --target linux

alias t := test
# Run the TSX tests and the crate's tests
[group('dev')]
test:
    nsh test App.tsx
    cd {{crate}} && cargo test

alias f := fmt
# Format Rust and Nix
[group('dev')]
fmt:
    cd {{crate}} && cargo fmt
    alejandra flake.nix

alias l := lint
# Lint Rust (clippy) and type check TSX
[group('dev')]
lint:
    cd {{crate}} && cargo clippy --all-targets -- -D warnings
    nsh check App.tsx
