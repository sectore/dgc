//! The app's Rust, an nshm of its own (`nsh.json` `"dependencies"`): what
//! `App.tsx` imports from `devgc-native`. Their TypeScript declarations are
//! generated from these types into `.nsh/types/devgc-native.d.ts`.
//!
//! Paths cross to TSX in the form the app shows and saves: `~` or `~/…` under
//! the home folder, else absolute.

use nsh_core::file_dialog::OpenDialog;
use nsh_core::prelude::*;
use std::path::{Path, PathBuf};

/// What the nshm exports to TSX, imported from `devgc-native`.
#[native_module("devgc-native")]
fn native(registry: &mut Registry) {
    registry.module::<Folders>();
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
}

fn home(sys: &System) -> Option<PathBuf> {
    sys.paths.home_dir.clone()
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
