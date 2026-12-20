//! The remover: the one module that removes anything. All other code only reads.
//!
//! Right before the outputs of a project go to the trash, [`check`] proves again on the disk that
//! each one is build output. An output that fails its check stays. Never a permanent delete: every
//! clean can be undone from the trash. [`clean`] has the only `move_to_trash` call of devgc, and
//! it trashes only the paths that `check` returned. A Nix root link moves itself, never its
//! target; the store frees its target only on the user's next GC.

use crate::config::Rule;
use crate::nix::Roots;
use crate::platform::NixPaths;
use crate::{platform, scan};
use globset::GlobSet;
use nsh_core::prelude::*;
use std::ffi::OsStr;
use std::fs;
use std::io::{self, ErrorKind};
use std::path::{Component, Path, PathBuf};
use std::process::Command;
use walkdir::WalkDir;

/// A project to clean.
#[derive(Debug, Clone)]
pub struct Target {
    /// The folder with the marker.
    pub path: PathBuf,
    /// Its output folders, as the scan found them.
    pub outputs: Vec<PathBuf>,
}

/// Why the clean of a project failed.
#[derive(Debug, PartialEq)]
pub enum Failure {
    /// The project itself: no output moved.
    Project(String),
    /// Per output: `None` if it is in the trash, else why not.
    Outputs(Vec<Option<String>>),
}

/// Checks `target` again, then moves each output that passed to the trash, one after the other.
/// A failed output does not stop the others. `folders`: the selected scan folders. `nix`: where
/// the GC roots are, read again here.
pub async fn clean(
    target: Target,
    rule: Rule,
    folders: Vec<PathBuf>,
    home: Option<PathBuf>,
    nix: NixPaths,
) -> Result<(), Failure> {
    let checked = blocking(move || {
        let roots = Roots::read(&nix);
        check(&target, &rule, &folders, home.as_deref(), &roots)
    })
    .await
    .map_err(|e| Failure::Project(e.to_string()))??; // the blocking task panicked or was cancelled
    let mut errors = Vec::with_capacity(checked.len());
    for output in checked {
        errors.push(match output {
            Ok(path) => move_to_trash(path).await.err().map(|e| e.to_string()),
            Err(reason) => Some(reason),
        });
    }
    outcome(errors)
}

/// `Ok` if each output is in the trash.
fn outcome(errors: Vec<Option<String>>) -> Result<(), Failure> {
    if errors.iter().all(Option::is_none) {
        Ok(())
    } else {
        Err(Failure::Outputs(errors))
    }
}

/// Each output of `target`, if it is build output of `rule` on the disk now (the scan's checks
/// again, and Git tracks no file inside), else why not. `folders`: the selected scan folders.
/// `roots`: the Nix GC roots, read right before.
pub fn check(
    target: &Target,
    rule: &Rule,
    folders: &[PathBuf],
    home: Option<&Path>,
    roots: &Roots,
) -> Result<Vec<Result<PathBuf, String>>, Failure> {
    if target.outputs.is_empty() {
        return Err(Failure::Project("no outputs".into()));
    }
    let markers = scan::markers(rule).map_err(|e| Failure::Project(e.to_string()))?;
    let project = fs::symlink_metadata(&target.path).map_err(|e| Failure::Project(reason(e)))?;
    let place = Place {
        project: &target.path,
        device: platform::device(&project),
        folders,
        home,
        roots,
    };
    Ok(target
        .outputs
        .iter()
        .map(|output| check_output(output, rule, &markers, &place).map(|()| output.clone()))
        .collect())
}

/// Where an output must be.
struct Place<'a> {
    project: &'a Path,
    /// The project's file system.
    device: u64,
    folders: &'a [PathBuf],
    home: Option<&'a Path>,
    roots: &'a Roots,
}

fn check_output(
    output: &Path,
    rule: &Rule,
    markers: &GlobSet,
    place: &Place,
) -> Result<(), String> {
    let plain = output.is_absolute()
        && !output
            .components()
            .any(|c| matches!(c, Component::ParentDir | Component::CurDir));
    if !plain {
        return Err("not a plain absolute path".into());
    }
    if output == place.project || !output.starts_with(place.project) {
        return Err("not inside its project".into());
    }
    let (Some(dir), Some(name)) = (output.parent(), output.file_name()) else {
        return Err("the home folder or `/`".into());
    };
    if Some(output) == place.home {
        return Err("the home folder or `/`".into());
    }
    // An output may be a listed folder too: it must be inside another one.
    if !place
        .folders
        .iter()
        .any(|f| output != f && output.starts_with(f))
    {
        return Err("not inside a selected scan folder".into());
    }
    let spec = rule
        .outputs
        .iter()
        .find(|o| o.path.matches(name))
        .ok_or("not an output of its kind")?;
    let meta = fs::symlink_metadata(output).map_err(reason)?;
    // A link only as a Nix root: the trash moves the link, never its target.
    let link = meta.is_symlink();
    if spec.link {
        if !link || !place.roots.is_link(output) {
            return Err("not a Nix root link".into());
        }
    } else if link {
        return Err("a link".into());
    } else if !meta.is_dir() {
        return Err("not a folder".into());
    }
    if platform::device(&meta) != place.device {
        return Err("on another file system".into());
    }
    if !has_marker(dir, markers) {
        return Err("no marker next to it".into());
    }
    if link {
        // Git runs in its folder, never in the store.
        return untracked(dir, Some(name));
    }
    if !scan::holds(output, spec) {
        let file = spec.contains.as_deref().unwrap_or_default();
        return Err(format!("no `{file}` inside"));
    }
    one_device(output, place.device)?;
    untracked(output, None)
}

/// Whether `dir` has a file that is a marker.
fn has_marker(dir: &Path, markers: &GlobSet) -> bool {
    fs::read_dir(dir).is_ok_and(|entries| {
        entries
            .flatten()
            .any(|e| markers.is_match(e.file_name()) && e.file_type().is_ok_and(|t| !t.is_dir()))
    })
}

/// Nothing inside `output` is on another file system: a mount point inside would go to the trash
/// with it. Links are not followed. A part it can't read fails too.
fn one_device(output: &Path, device: u64) -> Result<(), String> {
    for entry in WalkDir::new(output) {
        let entry = entry.map_err(|e| e.to_string())?;
        let meta = entry.metadata().map_err(|e| e.to_string())?;
        if platform::device(&meta) != device {
            return Err(format!("holds a mount point: {}", entry.path().display()));
        }
    }
    Ok(())
}

/// Git tracks no file inside `dir`; with `name`, only `dir/name` and what is inside it counts.
/// Outside a repository, or without Git, nothing is tracked.
fn untracked(dir: &Path, name: Option<&OsStr>) -> Result<(), String> {
    let run = Command::new("git")
        .arg("-C")
        .arg(dir)
        .args(["ls-files", "-z", "--"])
        .args(name)
        // A name is a name, not a pattern.
        .env("GIT_LITERAL_PATHSPECS", "1")
        .env_remove("GIT_DIR")
        .env_remove("GIT_WORK_TREE")
        // Git's messages in English: one tells "not a repository".
        .env("LC_ALL", "C")
        .output();
    let out = match run {
        Ok(out) => out,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(format!("git: {e}")),
    };
    if !out.status.success() {
        let stderr = String::from_utf8_lossy(&out.stderr);
        return if stderr.contains("not a git repository") {
            Ok(())
        } else {
            Err(format!("git: {}", stderr.trim()))
        };
    }
    if out.stdout.is_empty() {
        Ok(())
    } else {
        Err("Git tracks files inside".into())
    }
}

fn reason(e: io::Error) -> String {
    if e.kind() == ErrorKind::NotFound {
        "not found".into()
    } else {
        e.to_string()
    }
}

/// Each test ends with nothing removed, except the happy paths. The trash is a stand-in: a rename
/// into the test's folder. A mount point inside an output needs root to set up: no test.
#[cfg(test)]
mod tests {
    use super::*;
    use crate::config;
    use std::os::unix::fs::symlink;

    fn kind(id: &str) -> Rule {
        let rules = config::parse(config::DEFAULTS).unwrap();
        rules.into_iter().find(|r| r.id == id).unwrap()
    }

    /// The Nix paths in `root`, never the real ones.
    fn nix_in(root: &Path) -> NixPaths {
        NixPaths {
            store: root.join("store"),
            roots: root.join("roots"),
        }
    }

    /// A guard: a test writes, moves and deletes only in the temporary folder.
    fn in_temp(path: &Path) {
        let temp = std::env::temp_dir();
        assert!(
            path.starts_with(&temp),
            "{} is outside {}",
            path.display(),
            temp.display()
        );
    }

    /// A file at `rel` in `root`, with its folders.
    fn put(root: &Path, rel: &str) {
        let path = root.join(rel);
        in_temp(&path);
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, "x").unwrap();
    }

    /// A Rust project `a` in `root`, with its `target`.
    fn project(root: &Path) -> Target {
        put(root, "a/Cargo.toml");
        put(root, "a/target/CACHEDIR.TAG");
        put(root, "a/target/debug/bin");
        Target {
            path: root.join("a"),
            outputs: vec![root.join("a/target")],
        }
    }

    /// `check`, then the stand-in trash: it takes only what `check` gave.
    fn cleaned(root: &Path, target: &Target, folders: &[PathBuf]) -> Result<(), Failure> {
        cleaned_as(root, &kind("rust"), target, folders)
    }

    fn cleaned_as(
        root: &Path,
        rule: &Rule,
        target: &Target,
        folders: &[PathBuf],
    ) -> Result<(), Failure> {
        let roots = Roots::read(&nix_in(root));
        let checked = check(target, rule, folders, None, &roots)?;
        in_temp(root);
        let trash = root.join("trash");
        let mut errors = Vec::new();
        for (i, output) in checked.into_iter().enumerate() {
            errors.push(match output {
                Ok(path) => {
                    in_temp(&path);
                    fs::create_dir_all(&trash).unwrap();
                    fs::rename(path, trash.join(i.to_string())).unwrap();
                    None
                }
                Err(reason) => Some(reason),
            });
        }
        outcome(errors)
    }

    /// All paths in `root`, sorted.
    fn files(root: &Path) -> Vec<PathBuf> {
        let mut list: Vec<_> = WalkDir::new(root)
            .into_iter()
            .map(|e| e.unwrap().into_path())
            .collect();
        list.sort();
        list
    }

    /// Sets up project `a` in a scan folder, lets `change` break it, then asserts that the clean
    /// fails at its one output and every file stays. Returns the reason.
    fn refused(change: impl FnOnce(&Path, &mut Target, &mut Vec<PathBuf>)) -> String {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        in_temp(root);
        let mut target = project(root);
        let mut folders = vec![root.to_path_buf()];
        change(root, &mut target, &mut folders);
        let before = files(root);
        let failure = cleaned(root, &target, &folders).unwrap_err();
        assert_eq!(files(root), before);
        match failure {
            Failure::Outputs(errors) => match &errors[..] {
                [Some(reason)] => reason.clone(),
                _ => panic!("{errors:?}"),
            },
            Failure::Project(reason) => panic!("project: {reason}"),
        }
    }

    #[test]
    fn a_checked_output_goes_to_the_trash() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let target = project(root);
        // The output is a listed folder too, inside another one.
        let folders = [root.to_path_buf(), root.join("a/target")];
        cleaned(root, &target, &folders).unwrap();
        assert!(!root.join("a/target").exists());
        assert!(root.join("a/Cargo.toml").exists());
    }

    #[test]
    fn a_failed_output_does_not_stop_the_others() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let mut target = project(root);
        put(root, "a/src/main.rs");
        target.outputs.insert(0, root.join("a/src"));
        let failure = cleaned(root, &target, &[root.to_path_buf()]).unwrap_err();
        let errors = vec![Some("not an output of its kind".into()), None];
        assert_eq!(failure, Failure::Outputs(errors));
        assert!(root.join("a/src/main.rs").exists());
        assert!(!root.join("a/target").exists());
    }

    #[test]
    fn a_link_inside_an_output_moves_but_its_target_stays() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path();
        let target = project(root);
        put(root, "keep/x");
        symlink(root.join("keep"), root.join("a/target/link")).unwrap();
        cleaned(root, &target, &[root.to_path_buf()]).unwrap();
        assert!(root.join("keep/x").exists());
    }

    #[test]
    fn a_linked_output_is_refused() {
        let reason = refused(|root, _, _| {
            fs::rename(root.join("a/target"), root.join("elsewhere")).unwrap();
            symlink(root.join("elsewhere"), root.join("a/target")).unwrap();
        });
        assert_eq!(reason, "a link");
    }

    /// The temporary folder, physical as Nix lists roots.
    fn physical(tmp: &tempfile::TempDir) -> PathBuf {
        fs::canonicalize(tmp.path()).unwrap()
    }

    /// A Nix project `n` in `root` with a `result` link into the stand-in store. `listed`: Nix
    /// lists the link as a root.
    fn nix_project(root: &Path, listed: bool) -> Target {
        put(root, "n/flake.nix");
        put(root, "store/abc-pkg/bin/x");
        put(root, "elsewhere/x");
        fs::create_dir_all(root.join("roots")).unwrap();
        symlink(root.join("store/abc-pkg"), root.join("n/result")).unwrap();
        if listed {
            symlink(root.join("n/result"), root.join("roots/1")).unwrap();
        }
        Target {
            path: root.join("n"),
            outputs: vec![root.join("n/result")],
        }
    }

    /// Cleans the `result` link of `nix_project` as `nix-build`; fails at it, and every file stays.
    fn nix_refused(root: &Path, target: &Target) {
        let before = files(root);
        let failure = cleaned_as(root, &kind("nix-build"), target, &[root.to_path_buf()]);
        let reason = Some("not a Nix root link".into());
        assert_eq!(failure, Err(Failure::Outputs(vec![reason])));
        assert_eq!(files(root), before);
    }

    #[test]
    fn a_nix_root_link_goes_to_the_trash_but_its_target_stays() {
        let tmp = tempfile::tempdir().unwrap();
        let root = &physical(&tmp);
        let target = nix_project(root, true);
        cleaned_as(
            root,
            &kind("nix-build"),
            &target,
            std::slice::from_ref(root),
        )
        .unwrap();
        assert!(fs::symlink_metadata(root.join("n/result")).is_err());
        assert!(root.join("store/abc-pkg/bin/x").exists());
    }

    #[test]
    fn a_link_into_the_store_that_nix_does_not_list_is_refused() {
        let tmp = tempfile::tempdir().unwrap();
        let root = &physical(&tmp);
        let target = nix_project(root, false);
        nix_refused(root, &target);
    }

    #[test]
    fn a_listed_link_out_of_the_store_is_refused() {
        let tmp = tempfile::tempdir().unwrap();
        let root = &physical(&tmp);
        let target = nix_project(root, true);
        fs::remove_file(root.join("n/result")).unwrap();
        symlink(root.join("elsewhere"), root.join("n/result")).unwrap();
        nix_refused(root, &target);
    }

    #[test]
    fn a_git_tracked_file_inside_is_refused() {
        let reason = refused(|root, _, _| {
            let git = |args: &[&str]| {
                let ok = Command::new("git")
                    .arg("-C")
                    .arg(root.join("a"))
                    .args(args)
                    .status()
                    .unwrap()
                    .success();
                assert!(ok);
            };
            git(&["init", "-q"]);
            git(&["add", "-f", "target/debug/bin"]);
        });
        assert_eq!(reason, "Git tracks files inside");
    }

    #[test]
    fn a_path_with_dots_is_refused() {
        let reason = refused(|root, target, _| target.outputs = vec![root.join("a/../a/target")]);
        assert_eq!(reason, "not a plain absolute path");
    }

    #[test]
    fn a_missing_marker_or_contains_file_is_refused() {
        let reason = refused(|root, _, _| fs::remove_file(root.join("a/Cargo.toml")).unwrap());
        assert_eq!(reason, "no marker next to it");
        let reason =
            refused(|root, _, _| fs::remove_file(root.join("a/target/CACHEDIR.TAG")).unwrap());
        assert_eq!(reason, "no `CACHEDIR.TAG` inside");
    }

    #[test]
    fn a_missing_output_is_not_found() {
        let reason = refused(|root, _, _| fs::remove_dir_all(root.join("a/target")).unwrap());
        assert_eq!(reason, "not found");
    }

    #[test]
    fn an_output_outside_the_scan_folders_or_not_of_its_kind_is_refused() {
        let reason = refused(|root, _, folders| *folders = vec![root.join("b")]);
        assert_eq!(reason, "not inside a selected scan folder");
        let reason = refused(|root, _, folders| *folders = vec![root.join("a/target")]);
        assert_eq!(reason, "not inside a selected scan folder");
        let reason = refused(|root, target, _| {
            put(root, "a/src/main.rs");
            target.outputs = vec![root.join("a/src")];
        });
        assert_eq!(reason, "not an output of its kind");
    }
}
