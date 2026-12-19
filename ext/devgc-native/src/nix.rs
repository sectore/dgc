//! Nix GC roots: links that keep store paths alive. devgc runs no Nix command and reads no Nix
//! database. It reads only the folder of automatic roots, one link step per entry. Wrong paths
//! give no roots: then a link is never an output, and a folder that holds roots is a plain one.

use crate::platform::NixPaths;
use std::collections::HashSet;
use std::fs;
use std::path::{Component, Path, PathBuf};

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

    /// Whether `path` is a link that may be an output: Nix lists it as a root, and it links into
    /// the store. Read one step, no further.
    pub fn is_link(&self, path: &Path) -> bool {
        self.set.contains(path)
            && fs::read_link(path).is_ok_and(|target| {
                target.starts_with(&self.store)
                    && !target.components().any(|c| c == Component::ParentDir)
            })
    }

    /// Whether `path` is a root or holds one.
    pub fn within(&self, path: &Path) -> bool {
        self.set.iter().any(|root| root.starts_with(path))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::symlink;

    #[test]
    fn a_root_is_a_listed_link_into_the_store() {
        let tmp = tempfile::tempdir().unwrap();
        let at = |rel: &str| tmp.path().join(rel);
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
        for (i, rel) in ["p/result", "p/.direnv/flake-profile", "p/out", "p/dots"]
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
