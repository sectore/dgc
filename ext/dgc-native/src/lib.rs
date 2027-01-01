//! The app's Rust, an nshm of its own (`nsh.json` `"dependencies"`): what
//! `App.tsx` imports from `dgc-native`. Their TypeScript declarations are
//! generated from these types into `.nsh/types/dgc-native.d.ts`.
//!
//! Paths cross to TSX in the form the app shows and saves: `~` or `~/…` under
//! the home folder, else absolute.

mod config;
mod nix;
mod platform;
mod scan;
mod trash;

use config::{KindInfo, Rule};
use nsh_core::prelude::*;
use std::fs::{self, File};
use std::io::{self, ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::Ordering::Relaxed;
use std::sync::{Arc, Mutex};
use std::time::{Duration, UNIX_EPOCH};

/// What the nshm exports to TSX, imported from `dgc-native`.
#[native_module("dgc-native")]
fn native(registry: &mut Registry) {
    registry.module::<Folders>();
    registry.module::<Kinds>();
    registry.module::<Nix>();
    registry.class::<Rules>();
}

/// The kinds of build output.
#[module]
pub struct Kinds;

#[module]
impl Kinds {
    /// The rules of `~/.config/dgc/config.toml`. Without that file, writes the defaults there
    /// first. Errors: the file can't be read or written, or has a problem (with its line).
    /// Headless tests get the defaults and touch no file.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn load(sys: System) -> Result<Rules, String> {
        let Some(path) = config_file(&sys) else {
            return config::parse(config::DEFAULTS).map(Rules::new);
        };
        blocking(move || {
            let text = read_or_create(&path).map_err(|e| e.to_string())?;
            config::parse(&text).map(Rules::new)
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

/// The rules of the kinds, as loaded at the start. A scan uses these, so it finds exactly the
/// kinds the app shows; an edit of `config.toml` needs a restart.
#[class]
pub struct Rules {
    rules: Vec<Rule>,
    /// What the running scan shares; `None` before the first scan.
    running: Option<Arc<scan::Shared>>,
}

impl Rules {
    fn new(rules: Vec<Rule>) -> Self {
        Rules {
            rules,
            running: None,
        }
    }
}

#[class]
impl Rules {
    /// The kinds, in file order.
    #[getter]
    pub fn kinds(&self) -> Vec<KindInfo> {
        self.rules.iter().map(KindInfo::from).collect()
    }

    /// The projects in `folder` of all kinds. Calls `onProgress` while it runs, when something
    /// changed. A cancel ends it early.
    /// One scan at a time. Errors: `folder` is not a readable folder.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn scan(
        this: Instance<Self>,
        folder: String,
        #[args(progress)] on_progress: Callback<ScanProgress>,
        sys: System,
    ) -> Result<Scanned, String> {
        let home = home(&sys);
        let nix = nix_paths(&sys);
        // Paths go back in the form of `folder`, so TSX finds each project in its folder: `~/…`
        // under `~`, absolute under an absolute folder (also one under the home folder).
        let shown_home = if folder.starts_with('~') {
            home.clone()
        } else {
            None
        };
        let shared = Arc::new(scan::Shared::default());
        let rules = this.with_mut(|r| {
            r.running = Some(shared.clone());
            r.rules.clone()
        });
        let work = {
            let (shared, shown_home) = (shared.clone(), shown_home.clone());
            blocking(move || {
                let home = home.as_deref();
                let root = expanded(&folder, home);
                let found = scan::scan(&root, &rules, &nix, &shared)
                    .map_err(|e| format!("{folder}: {e}"))?;
                Ok(Scanned::new(found, shown_home.as_deref()))
            })
        };
        // A `Callback` posts only on the engine thread, so this task copies the progress over.
        let mut last = (0, None);
        while !work.is_finished() {
            timer(Duration::from_millis(100)).await;
            let progress = ScanProgress::new(&shared, shown_home.as_deref());
            if progress.projects.is_empty() && (progress.marked, progress.sized) == last {
                continue;
            }
            last = (progress.marked, progress.sized);
            on_progress.post(progress);
        }
        work.await.map_err(|e| e.to_string())? // the blocking task panicked or was cancelled
    }

    /// Ends the running scan early.
    pub fn cancel(&self) {
        if let Some(shared) = &self.running {
            shared.cancel.store(true, Relaxed);
        }
    }

    /// Moves the outputs of `projects` to the trash, one project after the other, each checked
    /// again on the disk right before. `folders`: the selected scan folders. Calls `onResult` after
    /// each project, in order. No cancel: each move is one rename, so a run is short.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn trash(
        this: Instance<Self>,
        projects: Vec<TrashItem>,
        folders: Vec<String>,
        #[args(result)] on_result: Callback<TrashResult>,
        sys: System,
    ) {
        let home = home(&sys);
        let h = home.as_deref();
        let rules = this.with_mut(|r| r.rules.clone());
        let folders: Vec<_> = folders.iter().map(|f| expanded(f, h)).collect();
        let nix = nix_paths(&sys);
        for item in projects {
            let result = match rules.iter().find(|r| r.id == item.kind) {
                None => Err(trash::Failure::Project(format!(
                    "unknown kind `{}`",
                    item.kind
                ))),
                Some(rule) => {
                    let target = trash::Target {
                        path: expanded(&item.path, h),
                        outputs: item.outputs.iter().map(|o| expanded(o, h)).collect(),
                    };
                    let (folders, home) = (folders.clone(), home.clone());
                    trash::trash(target, rule.clone(), folders, home, nix.clone()).await
                }
            };
            // The loop awaits on the engine thread, so it posts each result directly.
            on_result.post(result.into());
        }
    }
}

/// A project to trash, as the scan found it.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct TrashItem {
    /// The folder with the marker.
    pub path: String,
    /// The kind's `id`.
    pub kind: String,
    /// Its output folders.
    pub outputs: Vec<String>,
}

/// What a trash did to one project: `{ state: "removed" }`, `{ state: "failed", reason }` or
/// `{ state: "partial", outputs }`.
#[derive(Debug, Clone, PartialEq, JsObject)]
#[prop(tag = "state")]
pub enum TrashResult {
    /// Its outputs are in the trash.
    Removed,
    /// The project itself failed: no output moved.
    Failed { reason: String },
    /// Some outputs failed. Per output: `null` if it is in the trash, else why not.
    Partial { outputs: Vec<Option<String>> },
}

impl From<Result<(), trash::Failure>> for TrashResult {
    fn from(result: Result<(), trash::Failure>) -> Self {
        match result {
            Ok(()) => TrashResult::Removed,
            Err(trash::Failure::Project(reason)) => TrashResult::Failed { reason },
            Err(trash::Failure::Outputs(outputs)) => TrashResult::Partial { outputs },
        }
    }
}

/// How far a scan is.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct ScanProgress {
    /// The folders with a marker found so far.
    pub marked: usize,
    /// How many of them are sized; `null` while the walk still finds them.
    pub sized: Option<usize>,
    /// The projects complete since the last call.
    pub projects: Vec<ProjectInfo>,
}

impl ScanProgress {
    fn new(shared: &scan::Shared, home: Option<&Path>) -> Self {
        ScanProgress {
            marked: shared.marked.load(Relaxed),
            sized: shared
                .sizing
                .load(Relaxed)
                .then(|| shared.sized.load(Relaxed)),
            projects: shared
                .take()
                .into_iter()
                .map(|p| ProjectInfo::new(p, home))
                .collect(),
        }
    }
}

/// What a scan of one folder found.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct Scanned {
    pub projects: Vec<ProjectInfo>,
    /// Folders that could not be read.
    pub unreadable: Vec<String>,
}

impl Scanned {
    fn new(found: scan::Found, home: Option<&Path>) -> Self {
        let projects = found
            .projects
            .into_iter()
            .map(|p| ProjectInfo::new(p, home))
            .collect();
        let unreadable = found.unreadable.iter().map(|f| shown(f, home)).collect();
        Scanned {
            projects,
            unreadable,
        }
    }
}

/// A project of one kind.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct ProjectInfo {
    /// The folder with the marker.
    pub path: String,
    /// The kind's `id`.
    pub kind: String,
    /// Its output folders, next to the marker; empty if it is clean.
    pub outputs: Vec<OutputInfo>,
    /// All bytes of the outputs on disk.
    pub bytes: u64,
    /// The part of `bytes` in files that other paths link to too: a trash frees it only when the
    /// last link goes (pnpm, bun).
    pub shared: u64,
    /// The newest change inside the outputs, in ms since 1970.
    pub last_build: Option<u64>,
    /// Whether a `.git` is in its folder or above.
    pub git: bool,
}

/// An output of a project.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct OutputInfo {
    pub path: String,
    /// All bytes on disk.
    pub bytes: u64,
    pub root: Root,
}

/// What an output is to Nix: `{ is: "not" }`, a plain folder; `{ is: "holds" }`, a folder that is a
/// GC root or holds one (`.direnv`); `{ is: "link" }`, a root link to a store path.
#[derive(Debug, Clone, PartialEq, JsObject)]
#[prop(tag = "is")]
pub enum Root {
    Not,
    Holds,
    Link,
}

impl From<scan::Root> for Root {
    fn from(root: scan::Root) -> Self {
        match root {
            scan::Root::Not => Root::Not,
            scan::Root::Holds => Root::Holds,
            scan::Root::Link => Root::Link,
        }
    }
}

impl ProjectInfo {
    fn new(p: scan::Project, home: Option<&Path>) -> Self {
        ProjectInfo {
            path: shown(&p.path, home),
            kind: p.kind,
            outputs: p
                .outputs
                .into_iter()
                .map(|o| OutputInfo {
                    path: shown(&o.path, home),
                    bytes: o.bytes,
                    root: o.root.into(),
                })
                .collect(),
            bytes: p.size.bytes,
            shared: p.size.shared,
            last_build: p
                .size
                .last_build
                .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                .and_then(|d| u64::try_from(d.as_millis()).ok()),
            git: p.git,
        }
    }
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
        let picked = file_dialog()
            .title("Add folder")
            .button_label("Add")
            .open_folder()
            .await?;
        Ok(picked.map(|path| shown(&path, home.as_deref())))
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

    /// Opens the folder `path` in the file manager. Errors: it is not found, or no app opens it.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn open(path: String, sys: System) -> Result<(), String> {
        open_path(expanded(&path, home(&sys).as_deref())).await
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

/// The Nix store.
#[module]
pub struct Nix;

#[module]
impl Nix {
    /// Whether `nix-store` is found: the GC can run. Headless tests: never.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub fn found(sys: System) -> bool {
        nix_store(&sys).is_some()
    }

    /// Runs `nix-store --gc` to its end. Calls `onLine` with its newest output line while it runs.
    /// Returns Nix's last line. Errors: Nix's last line, or `nix-store` not found. Headless tests
    /// never run it.
    ///
    /// # Rust
    ///
    /// `sys` is filled in by the call, not passed from TSX.
    pub async fn gc(
        #[args(line)] on_line: Callback<String>,
        sys: System,
    ) -> Result<String, String> {
        let program = nix_store(&sys).ok_or("nix-store not found")?;
        let latest = Arc::new(Mutex::new(String::new()));
        let work = {
            let latest = latest.clone();
            blocking(move || nix::gc::run(nix::gc::command(&program), &latest))
        };
        // A `Callback` posts only on the engine thread, so this task copies the line over.
        let mut last = String::new();
        while !work.is_finished() {
            timer(Duration::from_millis(50)).await;
            let line = latest.lock().map(|l| l.clone()).unwrap_or_default();
            if line != last {
                on_line.post(line.clone());
                last = line;
            }
        }
        work.await.map_err(|e| e.to_string())? // the blocking task panicked or was cancelled
    }
}

/// The data folder of the real app; `None` in headless tests: theirs is in the temp directory.
fn real_data_dir(sys: &System) -> Option<&Path> {
    sys.data_dir
        .as_deref()
        .filter(|dir| !dir.starts_with(std::env::temp_dir()))
}

/// Where `nix-store` is; `None` in headless tests, so they never run it.
fn nix_store(sys: &System) -> Option<PathBuf> {
    real_data_dir(sys)?;
    nix::gc::find(std::env::var_os("PATH").as_deref(), home(sys).as_deref())
}

fn home(sys: &System) -> Option<PathBuf> {
    sys.paths.home_dir.clone()
}

/// Where `config.toml` is; `None` in headless tests or without a home folder.
fn config_file(sys: &System) -> Option<PathBuf> {
    real_data_dir(sys)?;
    platform::config_path(home(sys).as_deref())
}

/// Where Nix keeps its store and GC roots. Headless tests get empty paths,
/// so they find no roots and never read the machine's.
fn nix_paths(sys: &System) -> platform::NixPaths {
    match real_data_dir(sys) {
        Some(_) => platform::nix_paths(),
        None => platform::NixPaths {
            store: PathBuf::new(),
            roots: PathBuf::new(),
        },
    }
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
        let path = tmp.path().join("dgc/config.toml");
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
