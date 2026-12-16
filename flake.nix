{
  description = "devgc (NSH app) devShell";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
    rust-overlay = {
      url = "github:oxalica/rust-overlay";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs = {
    nixpkgs,
    flake-utils,
    rust-overlay,
    ...
  }:
    flake-utils.lib.eachSystem ["x86_64-linux"] (system: let
      pkgs = import nixpkgs {
        inherit system;
        overlays = [(import rust-overlay)];
      };

      # Rust for apps with Rust in them (crates in `ext/`, a Rust nshm, a whole app in Rust):
      # `nsh` builds their runner with Cargo.
      toolchain = pkgs.rust-bin.fromRustupToolchainFile ./rust-toolchain.toml;

      # Prebuilt NSH release: CLI + Linux runtime (GTK host and release runner).
      # Left unpatched on purpose: it runs with the system's glibc, GTK 4, WebKitGTK and GPU drivers.
      nsh = pkgs.stdenvNoCC.mkDerivation rec {
        pname = "nsh";
        version = "0.10.0";
        src = pkgs.fetchurl {
          url = "https://github.com/longbridge/nsh/releases/download/v${version}/nsh-linux-x86_64.tar.gz";
          hash = "sha256-488CYpuj78eB92pgopt6hdicX7pwDcho80YTb5h+fwE=";
        };
        sourceRoot = "nsh";
        dontConfigure = true;
        dontBuild = true;
        dontFixup = true; # no strip / patchelf
        installPhase = ''
          # The CLI finds its runtimes next to bin/nsh, so keep the layout whole.
          mkdir -p $out
          cp -r . $out/
        '';
      };
    in {
      formatter = pkgs.alejandra;

      # Nix provides only `nsh` and Rust. GTK, WebKitGTK, pkg-config, the C compiler and the GPU
      # drivers are the system's (e.g. apt), so the binaries load the system's libraries.
      # (NoCC: Nix's stdenv adds no compiler of its own; the toolchain still brings one, see below.)
      devShells.default = pkgs.mkShellNoCC {
        packages = [nsh toolchain pkgs.alejandra pkgs.prettier pkgs.just];
        # rust-overlay's toolchain brings Nix's gcc wrapper (and glibc headers) onto PATH; it can't see
        # /usr/lib, where the system's GTK and WebKitGTK live. Link and compile C with the system's tools instead.
        # (CC/CXX/AR are set in shellHook: the gcc wrapper's setup hook would overwrite them here.)
        CARGO_TARGET_X86_64_UNKNOWN_LINUX_GNU_LINKER = "/usr/bin/cc";
        # A terminal wrapped with nixGL (or similar) can export Nix's libraries, GIO modules and Mesa drivers.
        # The system's GTK would load them, and with them Nix's glibc; the system's EGL/Vulkan loaders fail on them.
        shellHook = ''
          unset LD_LIBRARY_PATH GIO_EXTRA_MODULES GDK_PIXBUF_MODULE_FILE \
            __EGL_VENDOR_LIBRARY_FILENAMES LIBGL_DRIVERS_PATH LIBVA_DRIVERS_PATH GBM_BACKENDS_PATH \
            VK_ICD_FILENAMES VK_LAYER_PATH
          export CC=/usr/bin/cc CXX=/usr/bin/c++ AR=/usr/bin/ar
          # One target dir for nsh's builds (it honors CARGO_TARGET_DIR) and for `cargo test`/`clippy`
          # in ext/: dependencies compile once, one folder to cache in CI. From the repo root, so it
          # also holds when the shell starts in a subfolder.
          export CARGO_TARGET_DIR="$(git rev-parse --show-toplevel 2>/dev/null || pwd)/target"
        '';
      };
    });
}
