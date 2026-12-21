//! Nix GC roots: links that keep store paths alive. This module runs no Nix command and reads no
//! Nix database. It reads only the folder of automatic roots, one link step per entry. Wrong paths
//! give no roots: then a link is never an output, and a folder that holds roots is a plain one.
//! Nix lists a root by its physical path (links in its folders resolved), so a path is compared so.

use crate::platform::NixPaths;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

/// The automatic GC roots, as read at one moment.
#[derive(Debug)]
pub struct Roots {
    store: PathBuf,
    /// Where each root is: the location of a `result` link, of a `.direnv/flake-profile-*`.
    set: HashSet<PathBuf>,
}

impl Roots {
    /// The roots of `paths.roots`: each entry links to a root's location. A missing or unreadable
    /// folder gives none.
    pub fn read(paths: &NixPaths) -> Roots {
        let set = fs::read_dir(&paths.roots)
            .into_iter()
            .flatten()
            .flatten()
            .filter_map(|e| fs::read_link(e.path()).ok())
            .collect();
        Roots {
            store: paths.store.clone(),
            set,
        }
    }

    /// Whether `path` is a link that may be an output: Nix lists it as a root, and it links to a
    /// store path (`/nix/store/<hash>-<name>`). Read one step, no further.
    pub fn is_link(&self, path: &Path) -> bool {
        physical(path).is_some_and(|p| self.set.contains(&p))
            && fs::read_link(path).is_ok_and(|target| target.parent() == Some(self.store.as_path()))
    }

    /// Whether `path` is a root or holds one.
    pub fn within(&self, path: &Path) -> bool {
        physical(path).is_some_and(|p| self.set.iter().any(|root| root.starts_with(&p)))
    }
}

/// `path` with the links in its folders resolved, its last part kept as it is.
fn physical(path: &Path) -> Option<PathBuf> {
    Some(
        fs::canonicalize(path.parent()?)
            .ok()?
            .join(path.file_name()?),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::symlink;

    #[test]
    fn a_root_is_a_listed_link_into_the_store() {
        let tmp = tempfile::tempdir().unwrap();
        // Physical, as Nix lists roots.
        let root = fs::canonicalize(tmp.path()).unwrap();
        let at = |rel: &str| root.join(rel);
        let paths = NixPaths {
            store: at("store"),
            roots: at("roots"),
        };
        for dir in ["store/abc-pkg", "roots", "p/.direnv", "elsewhere"] {
            fs::create_dir_all(at(dir)).unwrap();
        }
        symlink(at("store/abc-pkg"), at("p/result")).unwrap();
        symlink(at("store/abc-pkg"), at("p/.direnv/flake-profile")).unwrap();
        symlink(at("store/abc-pkg"), at("p/unlisted")).unwrap();
        symlink(at("elsewhere"), at("p/out")).unwrap();
        symlink(at("store/../elsewhere"), at("p/dots")).unwrap();
        symlink(at("store"), at("p/whole")).unwrap();
        symlink(at("p"), at("alias")).unwrap();
        for (i, rel) in [
            "p/result",
            "p/.direnv/flake-profile",
            "p/out",
            "p/dots",
            "p/whole",
        ]
        .iter()
        .enumerate()
        {
            symlink(at(rel), at(&format!("roots/{i}"))).unwrap();
        }
        let roots = Roots::read(&paths);
        assert!(roots.is_link(&at("p/result")));
        assert!(!roots.is_link(&at("p/unlisted")));
        assert!(!roots.is_link(&at("p/out")));
        assert!(!roots.is_link(&at("p/dots")));
        assert!(!roots.is_link(&at("p/whole")));
        // Through a link to its folder, as a home folder may be.
        assert!(roots.is_link(&at("alias/result")));
        assert!(roots.within(&at("alias/.direnv")));
        assert!(roots.within(&at("p/.direnv")));
        assert!(roots.within(&at("p/result")));
        assert!(!roots.within(&at("p/unlisted")));
    }

    #[test]
    fn a_missing_roots_folder_gives_no_roots() {
        let tmp = tempfile::tempdir().unwrap();
        let paths = NixPaths {
            store: tmp.path().join("store"),
            roots: tmp.path().join("gone"),
        };
        assert!(Roots::read(&paths).set.is_empty());
    }
}
