//! The scan of one folder: finds the projects of the rule kinds and the size of their outputs.
//!
//! A project is a folder with a marker, one per kind; its outputs are optional (none: it is
//! clean). The walk does not go into hidden folders, links, other devices or outputs of any kind.
//! An output is a real folder, or a link that Nix lists as a GC root ([`Root`]).
//! A project is in git with a `.git` in its folder or above.
//!
//! Two passes: the walk notes the folders with a marker, then each one is sized. A running scan
//! shares its progress and each sized project ([`Shared`]), and ends early on a cancel.

use crate::config::{Output, Rule};
use crate::nix::Roots;
use crate::platform::{self, NixPaths};
use globset::{Glob, GlobSet, GlobSetBuilder};
use std::collections::{BTreeSet, HashMap, HashSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
use std::time::SystemTime;
use walkdir::{DirEntry, WalkDir};

/// A folder with a marker of one kind.
#[derive(Debug, Clone)]
pub struct Project {
    /// The folder with the marker.
    pub path: PathBuf,
    /// The kind's `id`.
    pub kind: String,
    /// Its output folders, next to the marker; empty if it is clean.
    pub outputs: Vec<OutputDir>,
    /// The sum of its outputs.
    pub size: Size,
    /// Whether a `.git` is in its folder or above.
    pub git: bool,
}

/// An output of a project, with its bytes on disk.
#[derive(Debug, Clone, PartialEq)]
pub struct OutputDir {
    pub path: PathBuf,
    pub bytes: u64,
    pub root: Root,
}

/// What an output is to Nix.
#[derive(Debug, Clone, PartialEq)]
pub enum Root {
    /// A plain folder.
    Not,
    /// A folder that is a GC root or holds one (`.direnv`).
    Holds,
    /// A link that Nix lists as a GC root, to the store path `target`. `target_bytes`: the size
    /// of that path alone; a trash does not free it, a GC may.
    Link { target: PathBuf, target_bytes: u64 },
}

/// What outputs take on disk.
#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub struct Size {
    /// All bytes on disk. A file with several links inside one output counts once.
    pub bytes: u64,
    /// The part in files that other paths link to too (pnpm, bun): a trash frees it only when
    /// the last link goes.
    pub shared: u64,
    /// The newest change inside ("last build").
    pub last_build: Option<SystemTime>,
}

impl Size {
    fn add(&mut self, other: Size) {
        self.bytes += other.bytes;
        self.shared += other.shared;
        self.last_build = self.last_build.max(other.last_build);
    }
}

/// What a running scan shares with the thread that started it.
#[derive(Debug, Default)]
pub struct Shared {
    /// Set to end the scan early; it then finds nothing.
    pub cancel: AtomicBool,
    /// The folders with a marker found so far.
    pub marked: AtomicUsize,
    /// Set when the walk is done and the marked folders are sized.
    pub sizing: AtomicBool,
    /// The marked folders sized so far.
    pub sized: AtomicUsize,
    /// The projects sized since the last [`Shared::take`].
    pub projects: Mutex<Vec<Project>>,
}

impl Shared {
    /// The projects sized since the last call.
    pub fn take(&self) -> Vec<Project> {
        std::mem::take(&mut self.projects.lock().unwrap_or_else(|e| e.into_inner()))
    }

    fn complete(&self, project: &Project) {
        let mut projects = self.projects.lock().unwrap_or_else(|e| e.into_inner());
        projects.push(project.clone());
    }

    fn cancelled(&self) -> bool {
        self.cancel.load(Relaxed)
    }
}

/// What a scan found.
#[derive(Debug, Default)]
pub struct Found {
    pub projects: Vec<Project>,
    /// Folders that could not be read.
    pub unreadable: Vec<PathBuf>,
}

/// The projects in `root` of all `rules`. The walk goes into no output. `nix`: where the GC roots
/// are, read once at the start. A cancel (`shared.cancel`) ends it early, with what it found so
/// far. Errors: `root` is not a readable folder.
pub fn scan(root: &Path, rules: &[Rule], nix: &NixPaths, shared: &Shared) -> io::Result<Found> {
    let meta = fs::metadata(root)?;
    if !meta.is_dir() {
        return Err(io::ErrorKind::NotADirectory.into());
    }
    fs::read_dir(root)?;
    let device = platform::device(&meta);
    let roots = Roots::read(nix);
    let markers = rules
        .iter()
        .map(markers)
        .collect::<Result<Vec<_>, _>>()
        .map_err(io::Error::other)?;
    let mut found = Found::default();

    // Pass 1: the folders with a marker, as (folder, kind). Sorted: the results come in path order.
    let mut marked = BTreeSet::new();
    // `WalkDir` does not follow links by default.
    let walk = WalkDir::new(root)
        .same_file_system(true)
        .into_iter()
        .filter_entry(|e| e.depth() == 0 || !e.file_type().is_dir() || enter(e, rules));
    for entry in walk {
        if shared.cancelled() {
            return Ok(found);
        }
        match entry {
            Ok(e) if !e.file_type().is_dir() => {
                let dir = e.path().parent().unwrap_or(root);
                for (k, set) in markers.iter().enumerate() {
                    if set.is_match(e.file_name()) && marked.insert((dir.to_path_buf(), k)) {
                        shared.marked.fetch_add(1, Relaxed);
                    }
                }
            }
            Ok(_) => {}
            Err(e) => found.unreadable.extend(e.path().map(Path::to_path_buf)),
        }
    }

    // Pass 2: each marked folder is a project, with its outputs sized.
    shared.sizing.store(true, Relaxed);
    let mut git = HashMap::new();
    for (dir, k) in marked {
        let rule = &rules[k];
        let mut outputs: Vec<OutputDir> = Vec::new();
        let mut size = Size::default();
        for output in &rule.outputs {
            for (path, link) in outputs_in(&dir, output, device, &roots) {
                // Two patterns may match one name.
                if outputs.iter().any(|o| o.path == path) {
                    continue;
                }
                let (measured, root) = if link {
                    let target = fs::read_link(&path).unwrap_or_default();
                    // The store is no scan folder: what it can't read is not reported.
                    let target_bytes = measure(&target, &mut Vec::new(), &shared.cancel).bytes;
                    let root = Root::Link {
                        target,
                        target_bytes,
                    };
                    (link_size(&path), root)
                } else {
                    let root = if roots.within(&path) {
                        Root::Holds
                    } else {
                        Root::Not
                    };
                    (measure(&path, &mut found.unreadable, &shared.cancel), root)
                };
                size.add(measured);
                outputs.push(OutputDir {
                    path,
                    bytes: measured.bytes,
                    root,
                });
            }
        }
        if shared.cancelled() {
            return Ok(found);
        }
        shared.sized.fetch_add(1, Relaxed);
        let project = Project {
            git: in_git(&dir, &mut git),
            path: dir,
            kind: rule.id.clone(),
            outputs,
            size,
        };
        shared.complete(&project);
        found.projects.push(project);
    }
    Ok(found)
}

/// The markers of `rule` as one glob set.
pub(crate) fn markers(rule: &Rule) -> Result<GlobSet, globset::Error> {
    let mut set = GlobSetBuilder::new();
    for marker in &rule.markers {
        set.add(Glob::new(marker)?);
    }
    set.build()
}

/// Whether `dir` or a folder above it has a `.git`: a folder, or a file in a worktree or a
/// submodule. `known` keeps the answer of each folder asked, so projects in one repo share it.
fn in_git(dir: &Path, known: &mut HashMap<PathBuf, bool>) -> bool {
    if let Some(&git) = known.get(dir) {
        return git;
    }
    let git = fs::symlink_metadata(dir.join(".git")).is_ok()
        || dir.parent().is_some_and(|parent| in_git(parent, known));
    known.insert(dir.to_path_buf(), git);
    git
}

/// Whether the walk goes into the folder `e`: not hidden, not an output of any kind
/// (with or without a marker next to it).
fn enter(e: &DirEntry, rules: &[Rule]) -> bool {
    let name = e.file_name();
    let is_output = rules
        .iter()
        .flat_map(|rule| &rule.outputs)
        .any(|output| output.path.matches(name) && holds(e.path(), output));
    !platform::is_hidden(name) && !is_output
}

/// The entries of `dir` that are outputs of `output`, sorted: a real folder on `device` with its
/// `contains` file, or a link that Nix lists as a root (only without `contains`). `true`: a link.
fn outputs_in(dir: &Path, output: &Output, device: u64, roots: &Roots) -> Vec<(PathBuf, bool)> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut found: Vec<_> = entries
        .flatten()
        .filter(|e| output.path.matches(&e.file_name()))
        .filter_map(|e| {
            let path = e.path();
            let meta = fs::symlink_metadata(&path).ok()?;
            let link = meta.is_symlink();
            let ok = if link {
                output.contains.is_none() && roots.is_link(&path)
            } else {
                meta.is_dir() && platform::device(&meta) == device && holds(&path, output)
            };
            ok.then_some((path, link))
        })
        .collect();
    found.sort();
    found
}

/// The size of a link itself, and when it was made.
fn link_size(path: &Path) -> Size {
    fs::symlink_metadata(path)
        .map(|meta| Size {
            bytes: platform::disk_bytes(&meta),
            shared: 0,
            last_build: meta.modified().ok(),
        })
        .unwrap_or_default()
}

/// Whether `dir` has the `contains` file of `output` (if it sets one).
pub(crate) fn holds(dir: &Path, output: &Output) -> bool {
    output
        .contains
        .as_ref()
        .is_none_or(|file| fs::symlink_metadata(dir.join(file)).is_ok_and(|meta| meta.is_file()))
}

/// The size of `dir` and all in it, on its device only. Links are counted, never followed.
/// Folders it can't read go to `unreadable`. Ends early on `cancel`.
fn measure(dir: &Path, unreadable: &mut Vec<PathBuf>, cancel: &AtomicBool) -> Size {
    let mut size = Size::default();
    let mut seen = HashSet::new();
    // `WalkDir` does not follow links by default.
    for entry in WalkDir::new(dir).same_file_system(true) {
        if cancel.load(Relaxed) {
            break;
        }
        let meta = match entry.and_then(|e| e.metadata()) {
            Ok(meta) => meta,
            Err(e) => {
                unreadable.extend(e.path().map(Path::to_path_buf));
                continue;
            }
        };
        let shared = platform::is_shared(&meta);
        // A second link to a file inside this output adds nothing.
        if shared && !seen.insert(platform::file_id(&meta)) {
            continue;
        }
        let bytes = platform::disk_bytes(&meta);
        size.bytes += bytes;
        if shared {
            size.shared += bytes;
        }
        size.last_build = size.last_build.max(meta.modified().ok());
    }
    size
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config;
    use std::os::unix::fs::{PermissionsExt, symlink};

    /// A file of 8 KB at `rel` in `root`, with its folders.
    fn put(root: &Path, rel: &str) {
        let path = root.join(rel);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, [b'x'; 8192]).unwrap();
    }

    /// Nix paths in `root`, hidden so the walk leaves them out. Never the real ones.
    fn nix_in(root: &Path) -> NixPaths {
        NixPaths {
            store: root.join(".store"),
            roots: root.join(".roots"),
        }
    }

    /// A scan of `root` with the default kinds.
    fn scanned(root: &Path) -> Found {
        let rules = config::parse(config::DEFAULTS).unwrap();
        scan(root, &rules, &nix_in(root), &Shared::default()).unwrap()
    }

    /// The projects as (path in `root`, kind), sorted.
    fn listed(root: &Path, found: &Found) -> Vec<(String, String)> {
        let mut list: Vec<_> = found
            .projects
            .iter()
            .map(|p| {
                let path = p.path.strip_prefix(root).unwrap();
                (path.display().to_string(), p.kind.clone())
            })
            .collect();
        list.sort();
        list
    }

    fn pair(path: &str, kind: &str) -> (String, String) {
        (path.into(), kind.into())
    }

    #[test]
    fn a_git_folder_or_file_counts_for_the_folder_and_all_inside() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "repo/.git/HEAD");
        put(tmp.path(), "worktree/.git");
        fs::create_dir_all(tmp.path().join("repo/crates/m")).unwrap();
        fs::create_dir_all(tmp.path().join("plain/sub/.git")).unwrap();
        // The temp folder may be inside a repo: start the answers there with "no".
        let mut known = HashMap::from([(tmp.path().to_path_buf(), false)]);
        let mut git = |rel: &str| in_git(&tmp.path().join(rel), &mut known);
        assert!(git("repo"));
        assert!(git("repo/crates/m"));
        assert!(git("worktree"));
        assert!(git("plain/sub"));
        // A `.git` below does not count.
        assert!(!git("plain"));
    }

    #[test]
    fn a_marker_with_an_output_is_a_project() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/Cargo.toml");
        put(tmp.path(), "a/target/CACHEDIR.TAG");
        put(tmp.path(), "a/target/debug/bin");
        let found = scanned(tmp.path());
        assert_eq!(listed(tmp.path(), &found), [pair("a", "rust")]);
        let size = found.projects[0].size;
        assert!(size.bytes >= 2 * 8192, "{size:?}");
        assert_eq!(size.shared, 0);
        assert!(size.last_build.is_some());
    }

    #[test]
    fn each_output_has_its_size_and_the_project_their_sum() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/cabal.project");
        put(tmp.path(), "a/dist-newstyle/x");
        put(tmp.path(), "a/.stack-work/x");
        put(tmp.path(), "a/.stack-work/y");
        let found = scanned(tmp.path());
        let p = &found.projects[0];
        let [dist, stack] = &p.outputs[..] else {
            panic!("{:?}", p.outputs)
        };
        assert!(dist.path.ends_with("dist-newstyle"));
        assert!(stack.bytes > dist.bytes, "{stack:?} {dist:?}");
        assert_eq!(dist.bytes + stack.bytes, p.size.bytes);
    }

    #[test]
    fn a_marker_without_an_output_or_its_contains_file_is_a_clean_project() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "b/Cargo.toml");
        put(tmp.path(), "b/target/debug/bin");
        let found = scanned(tmp.path());
        assert_eq!(
            listed(tmp.path(), &found),
            [pair("a", "node"), pair("b", "rust")]
        );
        for p in &found.projects {
            assert!(p.outputs.is_empty());
            assert_eq!(p.size, Size::default());
        }
    }

    #[test]
    fn a_linked_output_is_no_output() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "elsewhere/x");
        symlink(
            tmp.path().join("elsewhere"),
            tmp.path().join("a/node_modules"),
        )
        .unwrap();
        let found = scanned(tmp.path());
        assert_eq!(listed(tmp.path(), &found), [pair("a", "node")]);
        assert!(found.projects[0].outputs.is_empty());
    }

    #[test]
    fn a_glob_output_matches_each_name() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "p/flake.nix");
        put(tmp.path(), "p/result-a/x");
        put(tmp.path(), "p/results/x");
        let found = scanned(tmp.path());
        let p = &found.projects[0];
        let paths: Vec<_> = p.outputs.iter().map(|o| o.path.clone()).collect();
        assert_eq!(paths, [tmp.path().join("p/result-a")]);
        assert_eq!(p.outputs[0].root, Root::Not);
    }

    #[test]
    fn a_nix_root_link_is_an_output_with_its_target_size() {
        let tmp = tempfile::tempdir().unwrap();
        // Physical, as Nix lists roots.
        let root = fs::canonicalize(tmp.path()).unwrap();
        let at = |rel: &str| root.join(rel);
        put(&root, ".store/abc-pkg/bin/x");
        put(&root, "p/flake.nix");
        put(&root, "p/.envrc");
        put(&root, "p/.direnv/x");
        fs::create_dir_all(at(".roots")).unwrap();
        symlink(at(".store/abc-pkg"), at("p/result")).unwrap();
        symlink(at(".store/abc-pkg"), at("p/.direnv/flake-profile")).unwrap();
        // Into the store, but no root.
        symlink(at(".store/abc-pkg"), at("p/result-dev")).unwrap();
        symlink(at("p/result"), at(".roots/1")).unwrap();
        symlink(at("p/.direnv/flake-profile"), at(".roots/2")).unwrap();
        let found = scanned(&root);
        let outputs = |kind: &str| {
            let p = found.projects.iter().find(|p| p.kind == kind).unwrap();
            p.outputs.clone()
        };
        let [result] = &outputs("nix-build")[..] else {
            panic!("{:?}", outputs("nix-build"))
        };
        assert_eq!(result.path, at("p/result"));
        assert!(result.bytes < 8192, "{result:?}");
        let Root::Link {
            target,
            target_bytes,
        } = &result.root
        else {
            panic!("{result:?}")
        };
        assert_eq!(target, &at(".store/abc-pkg"));
        assert!(*target_bytes >= 8192, "{result:?}");
        let [direnv] = &outputs("direnv")[..] else {
            panic!("{:?}", outputs("direnv"))
        };
        assert_eq!(direnv.root, Root::Holds);
    }

    #[test]
    fn hidden_folders_are_left_out_but_hidden_outputs_count() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), ".hidden/a/package.json");
        put(tmp.path(), ".hidden/a/node_modules/x");
        put(tmp.path(), "py/pyproject.toml");
        put(tmp.path(), "py/.venv/pyvenv.cfg");
        let found = scanned(tmp.path());
        assert_eq!(listed(tmp.path(), &found), [pair("py", "python")]);
    }

    #[test]
    fn the_walk_does_not_go_into_outputs() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/dep/package.json");
        put(tmp.path(), "a/node_modules/dep/node_modules/x");
        // Another kind inside an output.
        put(tmp.path(), "a/node_modules/dep/Cargo.toml");
        put(tmp.path(), "a/node_modules/dep/target/CACHEDIR.TAG");
        // A stray output, with no marker next to it.
        put(tmp.path(), "b/node_modules/dep/package.json");
        put(tmp.path(), "b/node_modules/dep/node_modules/x");
        let found = scanned(tmp.path());
        assert_eq!(listed(tmp.path(), &found), [pair("a", "node")]);
        assert_eq!(found.projects[0].outputs.len(), 1);
    }

    #[test]
    fn each_folder_with_a_marker_is_a_project_of_its_own() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "w/Cargo.toml");
        put(tmp.path(), "w/target/CACHEDIR.TAG");
        put(tmp.path(), "w/crates/m/Cargo.toml");
        put(tmp.path(), "w/crates/m/target/CACHEDIR.TAG");
        put(tmp.path(), "w/web/package.json");
        put(tmp.path(), "w/web/node_modules/x");
        let found = scanned(tmp.path());
        assert_eq!(
            listed(tmp.path(), &found),
            [
                pair("w", "rust"),
                pair("w/crates/m", "rust"),
                pair("w/web", "node")
            ]
        );
        for p in &found.projects {
            assert_eq!(p.outputs.len(), 1);
        }
    }

    #[test]
    fn a_hard_link_counts_once_and_as_shared() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/x");
        let size = || scanned(tmp.path()).projects[0].size;
        let alone = size();
        fs::hard_link(
            tmp.path().join("a/node_modules/x"),
            tmp.path().join("a/node_modules/y"),
        )
        .unwrap();
        let linked = size();
        assert_eq!(linked.bytes, alone.bytes);
        assert_eq!(alone.shared, 0);
        assert!(linked.shared >= 8192, "{linked:?}");
    }

    #[test]
    fn an_unreadable_folder_is_counted() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "locked/x");
        let locked = tmp.path().join("locked");
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o000)).unwrap();
        let found = scanned(tmp.path());
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(found.unreadable, [locked]);
    }

    #[test]
    fn a_missing_scan_folder_is_an_error() {
        let tmp = tempfile::tempdir().unwrap();
        let rules = config::parse(config::DEFAULTS).unwrap();
        let shared = Shared::default();
        let gone = tmp.path().join("gone");
        assert!(scan(&gone, &rules, &nix_in(tmp.path()), &shared).is_err());
    }

    #[test]
    fn a_cancelled_scan_stops_early() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/x");
        let rules = config::parse(config::DEFAULTS).unwrap();
        let shared = Shared::default();
        shared.cancel.store(true, Relaxed);
        let found = scan(tmp.path(), &rules, &nix_in(tmp.path()), &shared).unwrap();
        assert!(found.projects.is_empty());
        assert!(shared.take().is_empty());
    }

    #[test]
    fn each_project_is_shared_once_sized_in_path_order() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "w/Cargo.toml");
        put(tmp.path(), "w/target/CACHEDIR.TAG");
        put(tmp.path(), "w/crates/m/Cargo.toml");
        put(tmp.path(), "w/crates/m/target/CACHEDIR.TAG");
        put(tmp.path(), "x/Cargo.toml");
        put(tmp.path(), "x/target/CACHEDIR.TAG");
        // Marked, but no output: a clean project.
        put(tmp.path(), "y/Cargo.toml");
        let rules = config::parse(config::DEFAULTS).unwrap();
        let shared = Shared::default();
        let found = scan(tmp.path(), &rules, &nix_in(tmp.path()), &shared).unwrap();
        let sized = shared.take();
        let paths: Vec<_> = sized.iter().map(|p| p.path.clone()).collect();
        let expected = ["w", "w/crates/m", "x", "y"].map(|p| tmp.path().join(p));
        assert_eq!(paths, expected);
        assert!(shared.take().is_empty());
        assert_eq!(found.projects.len(), 4);
        assert_eq!(shared.marked.load(Relaxed), 4);
        assert_eq!(shared.sized.load(Relaxed), 4);
    }
}
