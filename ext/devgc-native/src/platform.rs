//! Everything that differs per operating system. devgc runs on Linux only for now.
//!
//! To port devgc to another OS, add its version of each item here, behind `#[cfg(...)]`:
//!
//! - `config_path`: where `config.toml` is (Windows: `%APPDATA%`; macOS can keep `~/.config`).
//! - `is_hidden`: a folder the scan leaves out (macOS: also `~/Library`; Windows: the hidden
//!   attribute, e.g. `AppData`).
//! - `device`, `file_id`: file identity (Windows: volume serial and file index).
//! - `disk_bytes`, `is_shared`: space on disk and hard links.
//!
//! The rest of the crate is the same on every OS. Later steps add more items here (the trash,
//! Nix roots), each with a line in this list.

#[cfg(not(target_os = "linux"))]
compile_error!(
    "devgc runs on Linux only for now: to port it, see ext/devgc-native/src/platform.rs"
);

use std::ffi::OsStr;
use std::fs::Metadata;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};

/// `$XDG_CONFIG_HOME/devgc/config.toml`, else `~/.config/devgc/config.toml`.
pub fn config_path(home: Option<&Path>) -> Option<PathBuf> {
    let base = std::env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| home.map(|h| h.join(".config")))?;
    Some(base.join("devgc").join("config.toml"))
}

/// Whether the scan leaves out a folder of this name: it starts with `.`.
pub fn is_hidden(name: &OsStr) -> bool {
    name.as_encoded_bytes().starts_with(b".")
}

/// The file system a file is on.
pub fn device(meta: &Metadata) -> u64 {
    meta.dev()
}

/// A file's identity: its device and inode.
pub fn file_id(meta: &Metadata) -> (u64, u64) {
    (meta.dev(), meta.ino())
}

/// The space a file takes on disk, as `du` counts it (512-byte blocks).
pub fn disk_bytes(meta: &Metadata) -> u64 {
    meta.blocks() * 512
}

/// Whether other paths link to this file too (a hard link). A folder always has several links.
pub fn is_shared(meta: &Metadata) -> bool {
    !meta.is_dir() && meta.nlink() > 1
}
