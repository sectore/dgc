//! The Nix GC, `nix-store --gc`: the one Nix command devgc runs, on the user's press. Plain, no
//! flags: Nix's own roots, temp roots and lock apply. Its output is plain lines, no input.

use std::ffi::OsStr;
use std::io::{BufRead, BufReader, Read};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;

const PROGRAM: &str = "nix-store";

/// `nix-store`: in `path_env` (`PATH`), then where the installers put it.
pub fn find(path_env: Option<&OsStr>, home: Option<&Path>) -> Option<PathBuf> {
    first_in(places(path_env, home))
}

/// The folders to look in, in order. A desktop start often has a short `PATH`.
fn places(path_env: Option<&OsStr>, home: Option<&Path>) -> Vec<PathBuf> {
    let fixed = [
        Some(PathBuf::from("/run/current-system/sw/bin")), // NixOS
        Some(PathBuf::from("/nix/var/nix/profiles/default/bin")), // multi-user, Determinate
        home.map(|h| h.join(".nix-profile/bin")),          // single-user
    ];
    path_env
        .into_iter()
        .flat_map(std::env::split_paths)
        .chain(fixed.into_iter().flatten())
        .collect()
}

/// The first `nix-store` file in `dirs`.
fn first_in(dirs: Vec<PathBuf>) -> Option<PathBuf> {
    dirs.into_iter()
        .map(|dir| dir.join(PROGRAM))
        .find(|p| p.is_file())
}

/// The GC command of `program` (a `nix-store`).
pub fn command(program: &Path) -> Command {
    let mut command = Command::new(program);
    command.arg("--gc");
    command
}

/// Runs `command` to its end. `latest` holds the newest output line, from stdout or stderr, as it
/// comes. Nix prints its progress (`deleting …`) and errors on stderr, its result on stdout; the
/// two streams have no common order. Ok: the last stdout line (Nix's result); Err: the last stderr
/// line, or why it did not start. Each falls back to the other stream.
pub fn run(mut command: Command, latest: &Mutex<String>) -> Result<String, String> {
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("{}: {e}", command.get_program().display()))?;
    let (out, err) = (child.stdout.take(), child.stderr.take());
    let (out, err) = thread::scope(|s| {
        let out = s.spawn(|| read_lines(out, latest));
        let err = s.spawn(|| read_lines(err, latest));
        (
            out.join().unwrap_or_default(),
            err.join().unwrap_or_default(),
        )
    });
    let status = child.wait().map_err(|e| e.to_string())?;
    if status.success() {
        Ok(out.or(err).unwrap_or_default())
    } else {
        Err(err
            .or(out)
            .unwrap_or_else(|| format!("{PROGRAM} --gc: {status}")))
    }
}

/// Puts each non-empty line of `stream` into `latest`. Returns the last one.
fn read_lines(stream: Option<impl Read>, latest: &Mutex<String>) -> Option<String> {
    let mut last = None;
    for line in BufReader::new(stream?).lines().map_while(Result::ok) {
        let line = line.trim_end();
        if line.is_empty() {
            continue;
        }
        if let Ok(mut l) = latest.lock() {
            line.clone_into(&mut l);
        }
        last = Some(line.to_owned());
    }
    last
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    /// A fake `nix-store` file in `dir`. Never run: a file written while another test starts a
    /// process can't be run ("Text file busy").
    fn fake(dir: &Path) -> PathBuf {
        let path = dir.join(PROGRAM);
        fs::write(&path, "").unwrap();
        path
    }

    /// A GC that runs the shell `script` in place of `nix-store`.
    fn script(script: &str) -> Command {
        let mut command = Command::new("sh");
        command.arg("-c").arg(script);
        command
    }

    #[test]
    fn looks_in_path_then_in_the_installers_places() {
        let places = places(Some(OsStr::new("/a:/b")), Some(Path::new("/h")));
        let expected = [
            "/a",
            "/b",
            "/run/current-system/sw/bin",
            "/nix/var/nix/profiles/default/bin",
            "/h/.nix-profile/bin",
        ];
        assert_eq!(places, expected.map(PathBuf::from));
    }

    #[test]
    fn takes_the_first_folder_that_has_it() {
        let tmp = tempfile::tempdir().unwrap();
        let [none, one, two] = ["none", "one", "two"].map(|d| tmp.path().join(d));
        for dir in [&none, &one, &two] {
            fs::create_dir_all(dir).unwrap();
        }
        fake(&two);
        let first = fake(&one);
        assert_eq!(first_in(vec![none.clone(), one, two]), Some(first));
        assert_eq!(first_in(vec![none]), None);
    }

    #[test]
    fn success_gives_the_last_line() {
        let gc = script(
            "echo \"deleting '/nix/store/abc-x'\" >&2; echo '2 store paths deleted, 1.50 MiB freed'",
        );
        assert_eq!(
            run(gc, &Mutex::new(String::new())),
            Ok("2 store paths deleted, 1.50 MiB freed".into())
        );
        let late_note = script("echo '0 store paths deleted, 0.00 MiB freed'; echo 'note: x' >&2");
        assert_eq!(
            run(late_note, &Mutex::new(String::new())),
            Ok("0 store paths deleted, 0.00 MiB freed".into())
        );
    }

    #[test]
    fn failure_gives_the_last_line_or_the_status() {
        let failed = script("echo 'error: no access' >&2; exit 1");
        assert_eq!(
            run(failed, &Mutex::new(String::new())),
            Err("error: no access".into())
        );
        assert!(run(script("exit 3"), &Mutex::new(String::new())).is_err());
        let tmp = tempfile::tempdir().unwrap();
        let gone = command(&tmp.path().join("gone"));
        assert!(run(gone, &Mutex::new(String::new())).is_err());
    }
}
