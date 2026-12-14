//! The app's Rust, an nshm of its own (`nsh.json` `"dependencies"`): what
//! `App.tsx` imports from `devgc-native`. Their TypeScript declarations are
//! generated from these types into `.nsh/types/devgc-native.d.ts`.
//!
//! Paths cross to TSX in the form the app shows and saves: `~` or `~/…` under
//! the home folder, else absolute.

mod config;
mod platform;

use config::KindInfo;
use nsh_core::file_dialog::OpenDialog;
use nsh_core::prelude::*;
use std::fs::{self, File};
use std::io::{self, ErrorKind, Write};
use std::path::{Path, PathBuf};

/// What the nshm exports to TSX, imported from `devgc-native`.
#[native_module("devgc-native")]
fn native(registry: &mut Registry) {
    registry.module::<Folders>();
    registry.module::<Kinds>();
}

/// The kinds of build output.
#[module]
pub struct Kinds;

#[module]
impl Kinds {
    /// The kinds of `~/.config/devgc/config.toml`. Without that file, writes the defaults there
    /// first. Errors: the file can't be read or written, or has a problem (with its line).
    /// Headless tests (no app data folder) get the defaults and touch no file.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn load(sys: System) -> Result<Vec<KindInfo>, String> {
        let Some(path) = config_file(&sys) else {
            return config::parse(config::DEFAULTS);
        };
        blocking(move || {
            let text = read_or_create(&path).map_err(|e| e.to_string())?;
            config::parse(&text)
        })
        .await
        .map_err(|e| e.to_string())? // the blocking task panicked or was cancelled
    }

    /// Where `config.toml` is; `null` in headless tests.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub fn path(sys: System) -> Option<ConfigPath> {
        config_file(&sys).map(|path| ConfigPath {
            shown: shown(&path, home(&sys).as_deref()),
            full: path.display().to_string(),
        })
    }
}

/// Where `config.toml` is.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct ConfigPath {
    /// As the app shows it: `~/…` under the home folder.
    pub shown: String,
    /// Absolute, to paste anywhere.
    pub full: String,
}

/// The scan folders on disk.
#[module]
pub struct Folders;

#[module]
impl Folders {
    /// Asks the user for a folder: its path, or `null` when cancelled.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn pick(sys: System) -> Result<Option<String>, String> {
        let home = home(&sys);
        let dialog = OpenDialog::folders()
            .title("Add folder")
            .button_label("Add");
        let picked = pick_paths(dialog).await?;
        Ok(picked
            .and_then(|paths| paths.into_iter().next())
            .map(|path| shown(&path, home.as_deref())))
    }

    /// The paths of `folders` that are not a folder now (e.g. an unmounted drive).
    pub async fn missing(folders: Vec<String>, sys: System) -> Result<Vec<String>, String> {
        let home = home(&sys);
        blocking(move || {
            folders
                .into_iter()
                .filter(|f| !expanded(f, home.as_deref()).is_dir())
                .collect()
        })
        .await
        .map_err(|e| e.to_string()) // the blocking task panicked or was cancelled
    }

    /// `folder` as an absolute path, to paste anywhere.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub fn full(folder: String, sys: System) -> String {
        expanded(&folder, home(&sys).as_deref())
            .display()
            .to_string()
    }
}

fn home(sys: &System) -> Option<PathBuf> {
    sys.paths.home_dir.clone()
}

/// Where `config.toml` is; `None` in headless tests (no app data folder) or without a home folder.
fn config_file(sys: &System) -> Option<PathBuf> {
    sys.data_dir.as_ref()?;
    platform::config_path(home(sys).as_deref())
}

/// The text of `config.toml` at `path`. Without a file there, writes the defaults first. Never
/// writes over anything: `create_new` fails on a file or a (broken) link.
fn read_or_create(path: &Path) -> io::Result<String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    match File::create_new(path) {
        Ok(mut file) => {
            file.write_all(config::DEFAULTS.as_bytes())?;
            Ok(config::DEFAULTS.into())
        }
        Err(e) if e.kind() == ErrorKind::AlreadyExists => fs::read_to_string(path),
        Err(e) => Err(e),
    }
}

/// `path` as the app shows it: `~/…` under `home`.
fn shown(path: &Path, home: Option<&Path>) -> String {
    match home.and_then(|h| path.strip_prefix(h).ok()) {
        Some(rest) if rest.as_os_str().is_empty() => "~".into(),
        Some(rest) => format!("~/{}", rest.display()),
        None => path.display().to_string(),
    }
}

/// A shown path on disk. Without a home folder, `~` stays as it is and is not found.
fn expanded(path: &str, home: Option<&Path>) -> PathBuf {
    match (path.strip_prefix('~'), home) {
        (Some(""), Some(home)) => home.to_path_buf(),
        (Some(rest), Some(home)) if rest.starts_with('/') => home.join(&rest[1..]),
        _ => PathBuf::from(path),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn home() -> Option<&'static Path> {
        Some(Path::new("/home/u"))
    }

    #[test]
    fn shown_uses_tilde_under_home() {
        assert_eq!(shown(Path::new("/home/u"), home()), "~");
        assert_eq!(shown(Path::new("/home/u/code/a"), home()), "~/code/a");
        assert_eq!(shown(Path::new("/home/user2"), home()), "/home/user2");
        assert_eq!(shown(Path::new("/mnt/src"), home()), "/mnt/src");
        assert_eq!(shown(Path::new("/home/u/code"), None), "/home/u/code");
    }

    #[test]
    fn read_or_create_writes_the_defaults_once() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("devgc/config.toml");
        assert_eq!(read_or_create(&path).unwrap(), config::DEFAULTS);
        fs::write(&path, "own").unwrap();
        assert_eq!(read_or_create(&path).unwrap(), "own");
    }

    #[test]
    fn read_or_create_never_writes_over_a_broken_link() {
        let tmp = tempfile::tempdir().unwrap();
        let path = tmp.path().join("config.toml");
        std::os::unix::fs::symlink(tmp.path().join("gone"), &path).unwrap();
        assert!(read_or_create(&path).is_err());
        assert!(!tmp.path().join("gone").exists());
    }

    #[test]
    fn expanded_reverses_shown() {
        assert_eq!(expanded("~", home()), PathBuf::from("/home/u"));
        assert_eq!(
            expanded("~/code/a", home()),
            PathBuf::from("/home/u/code/a")
        );
        assert_eq!(expanded("~user/x", home()), PathBuf::from("~user/x"));
        assert_eq!(expanded("/mnt/src", home()), PathBuf::from("/mnt/src"));
        assert_eq!(expanded("~/code", None), PathBuf::from("~/code"));
    }
}
