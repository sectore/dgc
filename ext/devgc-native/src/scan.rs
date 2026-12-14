//! The scan of one folder: finds the projects of the rule kinds and the size of their outputs.
//!
//! A project is the outermost folder of its kind with a marker and an output. The outputs of
//! nested markers (workspace members) are added to it. The walk does not go into hidden folders,
//! links, other devices, outputs of any kind, or the excluded folders.
//!
//! Two passes: the walk notes the folders with a marker, then each one with outputs becomes a
//! project or joins the project around it. A running scan shares its progress and each complete
//! project ([`Shared`]), and ends early on a cancel.

use crate::config::{Output, Rule};
use crate::platform;
use globset::{Glob, GlobSet, GlobSetBuilder};
use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed};
use std::time::SystemTime;
use walkdir::{DirEntry, WalkDir};

/// A project of one kind.
#[derive(Debug, Clone)]
pub struct Project {
    /// The folder with the marker.
    pub path: PathBuf,
    /// The kind's `id`.
    pub kind: String,
    /// Its output folders, with those of nested members.
    pub outputs: Vec<PathBuf>,
    pub size: Size,
}

/// What outputs take on disk.
#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub struct Size {
    /// All bytes on disk. A file with several links inside one output counts once.
    pub bytes: u64,
    /// The part in files that other paths link to too (pnpm, bun): a clean frees it only when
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
    /// The projects complete since the last [`Shared::take`].
    pub projects: Mutex<Vec<Project>>,
}

impl Shared {
    /// The projects complete since the last call.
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

/// The projects in `root` of the kinds `selected` (ids), not inside `exclude`. `rules` are all
/// rules: the walk goes into no output of any of them. A cancel (`shared.cancel`) ends it early, with what it found so far.
/// Errors: `root` is not a readable folder.
pub fn scan(
    root: &Path,
    exclude: &[PathBuf],
    rules: &[Rule],
    selected: &[String],
    shared: &Shared,
) -> io::Result<Found> {
    let meta = fs::metadata(root)?;
    if !meta.is_dir() {
        return Err(io::ErrorKind::NotADirectory.into());
    }
    fs::read_dir(root)?;
    let device = platform::device(&meta);
    let markers = rules
        .iter()
        .map(|rule| markers(rule, selected))
        .collect::<Result<Vec<_>, _>>()
        .map_err(io::Error::other)?;
    let mut found = Found::default();

    // Pass 1: the folders with a marker, as (folder, kind). Sorted: a folder comes right before
    // the folders inside it.
    let mut marked = BTreeSet::new();
    // `WalkDir` does not follow links by default.
    let walk = WalkDir::new(root)
        .same_file_system(true)
        .into_iter()
        .filter_entry(|e| e.depth() == 0 || !e.file_type().is_dir() || enter(e, rules, exclude));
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

    // Pass 2: a marked folder with outputs is a project, or part of the open project of its kind.
    // In sorted order, the folders inside a project come right after it: an open project that
    // a folder is not inside is complete.
    shared.sizing.store(true, Relaxed);
    let mut open: Vec<Option<usize>> = vec![None; rules.len()];
    for (dir, k) in marked {
        for slot in &mut open {
            if let Some(i) = slot.take_if(|i| !dir.starts_with(&found.projects[*i].path)) {
                shared.complete(&found.projects[i]);
            }
        }
        let rule = &rules[k];
        let outputs: Vec<_> = rule
            .outputs
            .iter()
            .filter_map(|output| output_in(&dir, output, device))
            .collect();
        let mut size = Size::default();
        for output in &outputs {
            size.add(measure(output, &mut found.unreadable, &shared.cancel));
        }
        if shared.cancelled() {
            return Ok(found);
        }
        shared.sized.fetch_add(1, Relaxed);
        if outputs.is_empty() {
            continue;
        }
        match open[k] {
            Some(i) => {
                let project = &mut found.projects[i];
                project.outputs.extend(outputs);
                project.size.add(size);
            }
            None => {
                open[k] = Some(found.projects.len());
                found.projects.push(Project {
                    path: dir,
                    kind: rule.id.clone(),
                    outputs,
                    size,
                });
            }
        }
    }
    for i in open.into_iter().flatten() {
        shared.complete(&found.projects[i]);
    }
    Ok(found)
}

/// The markers of `rule` as one glob set; none if `rule` is not `selected`.
fn markers(rule: &Rule, selected: &[String]) -> Result<GlobSet, globset::Error> {
    let mut set = GlobSetBuilder::new();
    if selected.contains(&rule.id) {
        for marker in &rule.markers {
            set.add(Glob::new(marker)?);
        }
    }
    set.build()
}

/// Whether the walk goes into the folder `e`: not hidden, not excluded, not an output of any kind
/// (with or without a marker next to it).
fn enter(e: &DirEntry, rules: &[Rule], exclude: &[PathBuf]) -> bool {
    let name = e.file_name();
    let is_output = rules
        .iter()
        .flat_map(|rule| &rule.outputs)
        .any(|output| name == output.path.as_str() && holds(e.path(), output));
    !platform::is_hidden(name) && !exclude.iter().any(|x| x == e.path()) && !is_output
}

/// The folder of `output` in `dir`, if it is one: a real folder on `device`, with its `contains`
/// file.
fn output_in(dir: &Path, output: &Output, device: u64) -> Option<PathBuf> {
    let path = dir.join(&output.path);
    let meta = fs::symlink_metadata(&path).ok()?;
    (meta.is_dir() && platform::device(&meta) == device && holds(&path, output)).then_some(path)
}

/// Whether `dir` has the `contains` file of `output` (if it sets one).
fn holds(dir: &Path, output: &Output) -> bool {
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

    /// A scan of `root` with the default kinds, all selected.
    fn scanned(root: &Path, exclude: &[PathBuf]) -> Found {
        let rules = config::parse(config::DEFAULTS).unwrap();
        let ids: Vec<_> = rules.iter().map(|r| r.id.clone()).collect();
        scan(root, exclude, &rules, &ids, &Shared::default()).unwrap()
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
    fn a_marker_with_an_output_is_a_project() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/Cargo.toml");
        put(tmp.path(), "a/target/CACHEDIR.TAG");
        put(tmp.path(), "a/target/debug/bin");
        let found = scanned(tmp.path(), &[]);
        assert_eq!(listed(tmp.path(), &found), [pair("a", "rust")]);
        let size = found.projects[0].size;
        assert!(size.bytes >= 2 * 8192, "{size:?}");
        assert_eq!(size.shared, 0);
        assert!(size.last_build.is_some());
    }

    #[test]
    fn no_project_without_an_output_or_its_contains_file() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "b/Cargo.toml");
        put(tmp.path(), "b/target/debug/bin");
        assert!(scanned(tmp.path(), &[]).projects.is_empty());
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
        assert!(scanned(tmp.path(), &[]).projects.is_empty());
    }

    #[test]
    fn hidden_folders_are_left_out_but_hidden_outputs_count() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), ".hidden/a/package.json");
        put(tmp.path(), ".hidden/a/node_modules/x");
        put(tmp.path(), "py/pyproject.toml");
        put(tmp.path(), "py/.venv/pyvenv.cfg");
        let found = scanned(tmp.path(), &[]);
        assert_eq!(listed(tmp.path(), &found), [pair("py", "python")]);
    }

    #[test]
    fn the_walk_does_not_go_into_outputs() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/dep/package.json");
        put(tmp.path(), "a/node_modules/dep/node_modules/x");
        // A stray output, with no marker next to it.
        put(tmp.path(), "b/node_modules/dep/package.json");
        put(tmp.path(), "b/node_modules/dep/node_modules/x");
        let found = scanned(tmp.path(), &[]);
        assert_eq!(listed(tmp.path(), &found), [pair("a", "node")]);
        assert_eq!(found.projects[0].outputs.len(), 1);
    }

    #[test]
    fn the_outputs_of_a_deselected_kind_are_left_out_too() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/dep/Cargo.toml");
        put(tmp.path(), "a/node_modules/dep/target/CACHEDIR.TAG");
        let rules = config::parse(config::DEFAULTS).unwrap();
        let found = scan(
            tmp.path(),
            &[],
            &rules,
            &["rust".into()],
            &Shared::default(),
        )
        .unwrap();
        assert!(found.projects.is_empty());
    }

    #[test]
    fn nested_members_add_their_outputs_to_the_outer_project() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "w/Cargo.toml");
        put(tmp.path(), "w/target/CACHEDIR.TAG");
        put(tmp.path(), "w/crates/m/Cargo.toml");
        put(tmp.path(), "w/crates/m/target/CACHEDIR.TAG");
        // A Node project inside counts on its own: another kind.
        put(tmp.path(), "w/web/package.json");
        put(tmp.path(), "w/web/node_modules/x");
        let found = scanned(tmp.path(), &[]);
        assert_eq!(
            listed(tmp.path(), &found),
            [pair("w", "rust"), pair("w/web", "node")]
        );
        let rust = found.projects.iter().find(|p| p.kind == "rust").unwrap();
        assert_eq!(rust.outputs.len(), 2);
    }

    #[test]
    fn an_excluded_folder_is_left_out() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "code/a/package.json");
        put(tmp.path(), "code/a/node_modules/x");
        let found = scanned(tmp.path(), &[tmp.path().join("code")]);
        assert!(found.projects.is_empty());
    }

    #[test]
    fn a_hard_link_counts_once_and_as_shared() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/x");
        let size = || scanned(tmp.path(), &[]).projects[0].size;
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
        let found = scanned(tmp.path(), &[]);
        fs::set_permissions(&locked, fs::Permissions::from_mode(0o755)).unwrap();
        assert_eq!(found.unreadable, [locked]);
    }

    #[test]
    fn a_missing_scan_folder_is_an_error() {
        let tmp = tempfile::tempdir().unwrap();
        let rules = config::parse(config::DEFAULTS).unwrap();
        let shared = Shared::default();
        assert!(scan(&tmp.path().join("gone"), &[], &rules, &[], &shared).is_err());
    }

    #[test]
    fn a_cancelled_scan_stops_early() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "a/package.json");
        put(tmp.path(), "a/node_modules/x");
        let rules = config::parse(config::DEFAULTS).unwrap();
        let shared = Shared::default();
        shared.cancel.store(true, Relaxed);
        let found = scan(tmp.path(), &[], &rules, &["node".into()], &shared).unwrap();
        assert!(found.projects.is_empty());
        assert!(shared.take().is_empty());
    }

    #[test]
    fn each_project_is_shared_once_complete_with_its_members() {
        let tmp = tempfile::tempdir().unwrap();
        put(tmp.path(), "w/Cargo.toml");
        put(tmp.path(), "w/target/CACHEDIR.TAG");
        put(tmp.path(), "w/crates/m/Cargo.toml");
        put(tmp.path(), "w/crates/m/target/CACHEDIR.TAG");
        put(tmp.path(), "x/Cargo.toml");
        put(tmp.path(), "x/target/CACHEDIR.TAG");
        // Marked, but no output: sized, not a project.
        put(tmp.path(), "y/Cargo.toml");
        let rules = config::parse(config::DEFAULTS).unwrap();
        let shared = Shared::default();
        let found = scan(tmp.path(), &[], &rules, &["rust".into()], &shared).unwrap();
        let complete = shared.take();
        let paths: Vec<_> = complete.iter().map(|p| p.path.clone()).collect();
        assert_eq!(paths, [tmp.path().join("w"), tmp.path().join("x")]);
        assert_eq!(complete[0].outputs.len(), 2);
        assert_eq!(found.projects.len(), 2);
        assert_eq!(shared.marked.load(Relaxed), 4);
        assert_eq!(shared.sized.load(Relaxed), 4);
    }
}
