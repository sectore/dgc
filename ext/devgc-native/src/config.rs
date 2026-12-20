//! The kinds of build output, from the user's `config.toml`. That file is the only source of
//! kinds. Without it, the app writes `defaults.toml` there first.

use globset::{Glob, GlobMatcher};
use nsh_core::prelude::*;
use serde::Deserialize;
use std::collections::HashSet;
use std::ffi::OsStr;
use toml::Spanned;

/// The default kinds: written to `config.toml` when there is none, and used by headless tests.
pub const DEFAULTS: &str = include_str!("../defaults.toml");

/// A kinds file: `[[kind]]` entries.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct File {
    #[serde(default)]
    kind: Vec<Spanned<Rule>>,
}

/// A rule kind: a marker file, with output folders next to it.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rule {
    /// Unique key, `a-z0-9-`.
    pub id: String,
    pub name: String,
    /// File names or globs (`*.cabal`): a folder with one of them is a project.
    pub markers: Vec<String>,
    pub outputs: Vec<Output>,
}

/// An output folder, or a Nix root link.
#[derive(Debug, Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Output {
    /// A name or glob next to the marker, e.g. `target` or `result-*`.
    pub path: Pattern,
    /// Only an output if this file is inside, a file the build tool writes (`CACHEDIR.TAG`).
    pub contains: Option<String>,
    /// Only a link that Nix lists as a GC root (`result`), never a folder.
    #[serde(default)]
    pub link: bool,
}

/// A kind, as the app lists it.
#[derive(Debug, Clone, PartialEq, JsObject)]
pub struct KindInfo {
    /// Its unique key.
    pub id: String,
    /// Its label.
    pub name: String,
}

/// A name or glob of one file or folder: no `/`, not `.` or `..`. Checked when the file is read.
#[derive(Debug, Clone, Deserialize)]
#[serde(try_from = "String")]
pub struct Pattern {
    glob: GlobMatcher,
}

impl Pattern {
    /// Whether `name` matches.
    pub fn matches(&self, name: &OsStr) -> bool {
        self.glob.is_match(name)
    }
}

impl TryFrom<String> for Pattern {
    type Error = String;

    fn try_from(text: String) -> Result<Self, String> {
        name_check(&text).map_err(|e| format!("output `{text}`: {e}"))?;
        let glob = Glob::new(&text)
            .map_err(|e| format!("output `{text}`: {e}"))?
            .compile_matcher();
        Ok(Pattern { glob })
    }
}

impl From<&Rule> for KindInfo {
    fn from(rule: &Rule) -> Self {
        KindInfo {
            id: rule.id.clone(),
            name: rule.name.clone(),
        }
    }
}

/// The kinds of `text`, in file order; else the first problem, with its line.
pub fn parse(text: &str) -> Result<Vec<Rule>, String> {
    let file: File = toml::from_str(text).map_err(|e| match e.span() {
        Some(span) => format!("line {}: {}", line_of(text, span.start), e.message()),
        None => e.message().to_string(),
    })?;
    if file.kind.is_empty() {
        return Err("no `[[kind]]` entry".into());
    }
    let mut seen = HashSet::new();
    file.kind
        .into_iter()
        .map(|entry| {
            let line = line_of(text, entry.span().start);
            let rule = entry.into_inner();
            check(&rule)
                .and_then(|()| {
                    if seen.insert(rule.id.clone()) {
                        Ok(())
                    } else {
                        Err("listed twice".into())
                    }
                })
                .map_err(|e| format!("line {line}: kind `{}`: {e}", rule.id))?;
            Ok(rule)
        })
        .collect()
}

/// The line (from 1) of byte `at` in `text`.
fn line_of(text: &str, at: usize) -> usize {
    text.get(..at).unwrap_or(text).matches('\n').count() + 1
}

/// The format checks of "Rule kind schema". The user knows their projects: no more than that.
fn check(rule: &Rule) -> Result<(), String> {
    let id_ok = !rule.id.is_empty()
        && rule
            .id
            .chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-');
    if !id_ok {
        return Err("`id`: use a-z, 0-9 and `-` only".into());
    }
    if rule.name.trim().is_empty() {
        return Err("`name` is empty".into());
    }
    if rule.markers.is_empty() {
        return Err("`markers` is empty".into());
    }
    for marker in &rule.markers {
        name_check(marker).map_err(|e| format!("marker `{marker}`: {e}"))?;
        Glob::new(marker).map_err(|e| format!("marker `{marker}`: {e}"))?;
    }
    if rule.outputs.is_empty() {
        return Err("`outputs` is empty".into());
    }
    for output in &rule.outputs {
        if let Some(file) = &output.contains {
            if output.link {
                return Err(format!("contains `{file}`: not with `link`"));
            }
            relative_check(file).map_err(|e| format!("contains `{file}`: {e}"))?;
        }
    }
    Ok(())
}

/// One file or folder name: not empty, not `.` or `..`, no `/`.
fn name_check(name: &str) -> Result<(), &'static str> {
    match name {
        "" => Err("empty"),
        "." | ".." => Err("not a name"),
        _ if name.contains(['/', '\\', '\0']) => Err("a name, not a path"),
        _ => Ok(()),
    }
}

/// A relative path down into a folder: names joined by `/`.
fn relative_check(path: &str) -> Result<(), &'static str> {
    if path.starts_with('/') {
        return Err("not relative");
    }
    path.split('/').try_for_each(name_check)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// One `[[kind]]` entry of 5 lines.
    fn kind(id: &str, markers: &str, outputs: &str) -> String {
        format!(
            "[[kind]]\nid = \"{id}\"\nname = \"X\"\nmarkers = [{markers}]\noutputs = [{outputs}]\n"
        )
    }

    /// A kind with one marker and the output `output`.
    fn with_output(output: &str) -> String {
        kind("x", "\"x.toml\"", output)
    }

    #[test]
    fn the_defaults_parse() {
        let ids: Vec<_> = parse(DEFAULTS).unwrap().into_iter().map(|k| k.id).collect();
        assert_eq!(
            ids,
            ["rust", "node", "haskell", "python", "direnv", "nix-build"]
        );
    }

    #[test]
    fn an_output_path_may_be_a_glob() {
        let rules = parse(&with_output("{ path = \"result-*\" }")).unwrap();
        let path = &rules[0].outputs[0].path;
        assert!(path.matches(OsStr::new("result-dev")));
        assert!(!path.matches(OsStr::new("results")));
    }

    #[test]
    fn a_contains_path_may_go_down() {
        assert!(parse(&with_output("{ path = \"out\", contains = \"a/TAG\" }")).is_ok());
    }

    /// Each case: a broken file, and a part of its error.
    #[test]
    fn a_broken_file_gives_its_first_problem() {
        let good = with_output("{ path = \"out\" }");
        let cases = [
            // TOML and structure (serde)
            ("x =".to_string(), "line 1:"),
            ("".to_string(), "no `[[kind]]` entry"),
            ("[[kind]]\nid = \"x\"\n".to_string(), "missing field"),
            ("[scan]\n".to_string(), "unknown field `scan`"),
            (good.replace("name", "label"), "unknown field `label`"),
            // kinds
            (
                kind("Py", "\"x.toml\"", "{ path = \"out\" }"),
                "line 1: kind `Py`: `id`",
            ),
            (format!("{good}{good}"), "line 6: kind `x`: listed twice"),
            (good.replace("\"X\"", "\" \""), "`name` is empty"),
            (kind("x", "", "{ path = \"out\" }"), "`markers` is empty"),
            (kind("x", "\"a/b\"", "{ path = \"out\" }"), "marker `a/b`"),
            (kind("x", "\"a[\"", "{ path = \"out\" }"), "marker `a[`"),
            (kind("x", "\"x.toml\"", ""), "`outputs` is empty"),
            (with_output("{ path = \"..\" }"), "output `..`"),
            (with_output("{ path = \"a/b\" }"), "output `a/b`"),
            (with_output("{ path = \"a[\" }"), "output `a[`"),
            (
                with_output("{ path = \"out\", contains = \"../x\" }"),
                "contains `../x`",
            ),
            (
                with_output("{ path = \"out\", contains = \"/x\" }"),
                "contains `/x`",
            ),
            (
                with_output("{ path = \"out\", contains = \"x\", link = true }"),
                "not with `link`",
            ),
        ];
        for (text, want) in cases {
            let error = parse(&text).unwrap_err();
            assert!(error.contains(want), "{text:?}: {error}");
        }
    }
}
