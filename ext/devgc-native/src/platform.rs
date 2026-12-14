//! Everything that differs per operating system. devgc runs on Linux only for now.
//!
//! To port devgc to another OS, add its version of each item here, behind `#[cfg(...)]`:
//!
//! - `config_path`: where `config.toml` is (Windows: `%APPDATA%`; macOS can keep `~/.config`).
//!
//! The rest of the crate is the same on every OS. Later steps add more items here (skip list,
//! file identity, sizes on disk, the trash, Nix roots), each with a line in this list.

#[cfg(not(target_os = "linux"))]
compile_error!(
    "devgc runs on Linux only for now: to port it, see ext/devgc-native/src/platform.rs"
);

use std::path::{Path, PathBuf};

/// `$XDG_CONFIG_HOME/devgc/config.toml`, else `~/.config/devgc/config.toml`.
pub fn config_path(home: Option<&Path>) -> Option<PathBuf> {
    let base = std::env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| home.map(|h| h.join(".config")))?;
    Some(base.join("devgc").join("config.toml"))
}
