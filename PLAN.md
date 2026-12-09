# devgc

A desktop app (Native Shell, Linux first) that finds build output in your dev folders, shows how
much space it takes, and cleans the parts you pick. Built-in kinds: **Rust** (`target/`),
**Node** (`node_modules/`), **Nix roots** (`result` links, direnv devShells). Users add more
kinds in a config file.

Status (2026-12-09): step 0 done (setup, nsh 0.9.0; first `just r` of the template started, result not confirmed). Next: step 1.
No app code yet.

## Why

Build output piles up and no tool cleans it by itself. A Rust `target/` folder often grows to
tens of GB per project. `node_modules/` folders repeat the same packages in every project. Nix
`result` links and direnv devShells keep old builds alive in `/nix/store`. Developers rarely
know how much space this takes, or where.

## Features

### Scan folders

A list of folders. Each has a checkbox; only selected folders are scanned.

| Action | Home (`~`) | Other folders |
|---|---|---|
| Add | always in the list (default) | folder picker |
| Edit path | no | yes (folder picker) |
| Remove | no | yes |
| Select / deselect | yes | yes |

- Removing or deselecting a folder changes only the scan. Nothing on disk is touched.
- **Nested folders:** a folder inside another selected folder is scanned once. A project counts
  in the most specific selected folder only (`~/code`, not also `~`).
- A missing folder stays in the list with a warning until the user removes it.

### Kinds

One checkbox per kind, from the kinds config (see "Kinds in detail"). A kind's `enabled` sets the
default. A deselected kind is not searched for and not shown.

### Scan

- **No automatic scan.** The user presses **Scan**. On the first start: no results, only the
  folders, kinds and **Scan**.
- During a scan: progress (current folder, projects found, size so far). **Scan** changes to
  **Stop**. A stopped scan keeps its results, marked "incomplete".
- The last results are saved with date and time and shown on the next start ("last scan: …").
- A change to folders or kinds marks the results "out of date". It does not start a scan.
- **One walk** for all rule kinds. The walk does not descend into outputs of any kind, `.git/`,
  links, or the **skip list**.
- **Skip list** (default, editable in the config): `~/.cache`, `~/.local/share/Trash`, `~/.cargo`,
  `~/.rustup`, `~/.npm`, `~/.local/share/pnpm`, `~/.bun`, `~/.nix-profile`, `~/.local/state/nix`.
- Folders the walk can't read: skip them, count them, show "N folders not readable" with the list.

### Results

**Totals:** a summary at the top, from the last scan: **All**, then one row per selected kind,
each with size and project count. Click a kind to filter the list. A second number shows what
the selection would free ("Clean frees X"). **Keep** projects count in the totals, not in
"Clean frees X".

**Size bars** (horizontal, stacked):

- One segment per kind, never per project or folder. The order of kinds is fixed everywhere.
- **One gray** for all segments (`bg-muted-foreground`), a gap of about 2 px between them.
- A legend carries the meaning: "Rust 40 GB · Node 8 GB · Nix roots ~3 GB" (sample values).
- **Top bar:** "All", large. **Folder bars:** thin (4–6 px), in each scan folder row; width
  relative to the largest folder. Folder bars add up to the top bar (see "Nested folders").
- "Clean frees X": an outline (`border-foreground`) around that part of the bar.
- With more than 3 kinds, if bars get hard to read: merge small kinds into "Other".

**Sizes:** human-readable, decimal units (1 GB = 1000³ bytes, as GNOME Files). An estimate gets
"~": outputs with hard-linked files (pnpm, bun), and Nix roots. "All" gets "~" if a part has one.

**Project list**, one row per project and kind:

- name and path, kind, restore hint (e.g. "pnpm install")
- size of its outputs
- last build (newest change inside the outputs)
- last commit, uncommitted changes
- **Keep** mark
- sorting and filters, e.g. "not built in 60 days and > 1 GB"

### Clean

- **Default: move to the trash** (NSH `move_to_trash`). Same file system: a rename, fast even for
  large folders, can be undone. Space comes back when the trash is emptied; the app says so.
- **Delete permanently:** an explicit option in the confirmation ("frees space now").
- **A rule's `clean` command** (e.g. `cargo clean`): only for approved rules. Built-in kinds use
  the trash, not commands. Known limit: a custom Cargo `target-dir` is not found.
- **Nix roots:** unlink the roots, then one confirmation for the Nix GC.
- **Reveal** opens a project in the file manager.
- **Keep:** a marked project can't be selected for a clean.
- All rules of "Safety" apply.

### Look

Simple, shadcn-like: black and white, light and dark theme, color only with a meaning.

- NSH's default theme (shadcn `neutral`). Theme tokens only, no literal colors.
- Color only for: `destructive` (red) on **Clean** and its confirmation; a `warning` token for a
  missing folder, an incomplete or out-of-date scan, unreadable folders.
- Own small `src/ui/` components on top of `nsh/base` (see "NSH notes").

## Safety

Goal: never remove anything the user did not want removed. This covers mistakes (a typo in a
rule, a bug) and rules from others. Several independent layers: one failing layer must not be
enough to remove the wrong thing. Every other part of the app follows this section.

1. **Rules are checked before use.**
   - Format checks: see "Rule kind schema".
   - Rules from the user's file need approval, like `direnv allow`: the app shows a new or
     changed rule and asks. It stores a hash per approved rule; a change asks again. Built-in
     rules are trusted.
   - The config file must be owned by the user and not writable by group or others (as `ssh`
     checks). Else the app does not read it and says why.
2. **Proof that an output is build output** (at scan time):
   - a real directory, not a link; links are never followed
   - on the same file system as its project (same device ID)
   - inside its project and a selected scan folder; never a scan folder, `~`, `/`, or a
     system path
   - its marker exists; its `require` file exists if set (Rust: `CACHEDIR.TAG`)
   - Git tracks no file inside it
   - changed in the last 10 minutes: shown with a warning "may be building", not selected
     by default
3. **One remover, checks again.**
   - One module does all removing (trash, delete, `clean` command, unlink a Nix root). All other
     code only reads.
   - Right before removing, it repeats layer 2 and compares device and inode with the scan.
     Any change: skip the item and report it.
   - Delete without following links (`std::fs::remove_dir_all`, link-safe since the
     CVE-2022-21658 fix).
   - Nix roots: unlink only a link into `/nix/store` that Nix lists as a root. Never call
     `nix-store --delete`.
4. **Undo by default:** trash first. `clean` commands run without a shell (argv only), in the
   project folder.
5. **The user decides each time.**
   - Nothing is removed automatically: no schedule, no "clean after scan", no CLI mode that
     skips the confirmation.
   - The confirmation lists every path with size and method (trash, delete, command).
   - A log records every removal: time, path, size, kind, method, rule hash.
6. **Tests attack the remover.** In temporary folders, each must end with nothing removed:
   - a linked output, and a link inside an output
   - a directory swapped between scan and clean
   - a mount point inside an output
   - a Git-tracked file inside an output
   - a path with `..`, a missing marker, a missing `require` file
   - an unapproved rule, a config file writable by others

## Kinds in detail

Two levels. For the user they look the same: a checkbox, a bar segment, list entries,
**Clean**, a config entry.

1. **Rule kinds (config):** "a marker file, with output folders next to it". One generic
   implementation. Covers almost all languages.
2. **Code kinds (Rust `trait Kind`):** data that is not a folder next to a marker. First: Nix
   roots. Later maybe Docker or global caches. A new code kind is a pull request; no runtime
   plugins.

### Config file

- **TOML**, at `~/.config/devgc/kinds.toml` (fits dotfiles / Home Manager).
- Built-in kinds are TOML too, compiled into the app. The user file overrides them by `id`,
  switches them off (`enabled = false`), adds new ones, and can change the skip list
  (`[scan] skip = [...]`).
- The app reloads the file when it changes. Invalid rules are skipped and shown as errors with
  the line.
- A JSON Schema generated from the Rust structs (`schemars`) gives editor checks (taplo) and lets
  AI tools write correct rules.
- **Documentation is the README only** (no docs site): what devgc does, safety in short, install,
  `just` commands, the rule format with one example per built-in kind, a link to the JSON Schema.
  This is what makes devgc ready for AI: a clear format, a schema, examples.

### Rule kind schema

| Field | Type | Required | Meaning |
|---|---|---|---|
| `id` | string (`a-z0-9-`) | yes | unique key; overrides a built-in kind with the same `id` |
| `name` | string | yes | label in the UI |
| `markers` | list of strings (names or globs, e.g. `*.cabal`) | yes | a folder with one of these is a project |
| `outputs` | list of output entries | yes | what can be cleaned |
| `enabled` | bool, default `true` | no | default state of the checkbox |
| `clean` | list of strings (command and arguments) | no | run instead of trash/delete |
| `restore` | list of `{ file, hint }` | no | first entry whose `file` exists gives the hint, e.g. `{ file = "pnpm-lock.yaml", hint = "pnpm install" }` |

Output entry:

| Field | Type | Required | Meaning |
|---|---|---|---|
| `path` | string, relative | yes | folder next to the marker, e.g. `target`, `.venv` |
| `require` | string, relative to `path` | no | only if this file exists inside, e.g. `CACHEDIR.TAG` |
| `anywhere` | bool, default `false` | no | also match deeper in the project, e.g. `__pycache__` |

Format checks: `path` relative, no `..`, not `.`, not empty, not a marker or a source folder
(`src`, `lib`, ...); unknown fields are errors. Not expressible, on purpose: data outside the
project, sizes other than "sum a folder", logic. Those need a code kind.

### Rules for all rule kinds

- **Project:** the outermost folder with a marker **and** an output. Outputs of nested markers
  (Cargo or npm workspace members) are added to it. A marker without outputs (e.g. a
  `package.json` with no `node_modules/`) is not a project and swallows nothing.
- **Sizes are hard-link aware:** links are not followed; a file with more than one hard link
  (`nlink > 1`) counts as shared. The size shows "~X frees" next to the full size. Matters for
  pnpm (links into `~/.local/share/pnpm/store`) and bun (hard links from `~/.bun/install/cache`);
  their folders free almost nothing until the store is pruned.
- **Global stores and caches** (pnpm store, bun cache, npm cache, Cargo registry) are ignored:
  not shown, not pruned.

### Built-in rule kinds

```toml
[[kind]]
id      = "rust"
name    = "Rust"
markers = ["Cargo.toml"]
outputs = [{ path = "target", require = "CACHEDIR.TAG" }]
restore = [{ file = "Cargo.toml", hint = "cargo build" }]

[[kind]]
id      = "node"
name    = "Node"
markers = ["package.json"]
outputs = [{ path = "node_modules" }]
restore = [
  { file = "pnpm-lock.yaml",    hint = "pnpm install" },
  { file = "bun.lock",          hint = "bun install" },
  { file = "bun.lockb",         hint = "bun install" },
  { file = "yarn.lock",         hint = "yarn install" },
  { file = "package-lock.json", hint = "npm ci" },
]

[[kind]]
id      = "python"                    # step 6
name    = "Python"
markers = ["pyproject.toml", "setup.py", "requirements.txt"]
outputs = [
  { path = ".venv", require = "pyvenv.cfg" },
  { path = ".tox" },
  { path = "__pycache__", anywhere = true },
]
restore = [{ file = "uv.lock", hint = "uv sync" }]
```

Haskell (step 6): markers `*.cabal`, `cabal.project`, `stack.yaml`; outputs `dist-newstyle`,
`.stack-work`. Go keeps its build output in global caches: nothing to add for now.

### Code kind: Nix roots

A Nix build lives in `/nix/store`. A `result` link or a direnv folder is a **GC root**: it holds
no data, it only keeps store paths alive. Cleaning = remove the root, then run the Nix GC.

```toml
[[kind]]
id      = "nix-roots"
type    = "nix-roots"          # code kind; rule kinds have no `type`
include = ["result", "direnv"]
gc      = "ask"                # after removing roots: ask | never
```

- **Find:** read `/nix/var/nix/gcroots/auto/` (one link per root, pointing to its location; no
  `nix` command, no walk; also finds roots of devenv, lorri, ...). Keep roots inside selected
  scan folders. A root belongs to the folder that holds `result` or `.direnv/`, so a Rust
  project with a flake shows two entries.
- **Kinds of roots:**

  | Root | Example | Clean |
  |---|---|---|
  | `nix build` output | `result`, `result-*` | unlink |
  | direnv devShell | `.direnv/flake-profile-*`, `.direnv/flake-inputs/*` | unlink, with a warning: the next `cd` evaluates (and may download) the shell again |
  | stale (link gone) | an `auto/` entry pointing to `/tmp/...` | show as "stale"; Nix drops it on the next GC |
  | profile generations | `~/.local/state/nix/profiles/home-manager-<n>-link` | show only; use `home-manager expire-generations` / `nix-collect-garbage --delete-older-than` |

- **Size:** always an estimate ("~"); roots share most store paths (glibc, toolchains). Method
  is open (see "Open questions").
- **GC:** after unlinking, `nix-store --gc` (or `nix store gc`) with its own confirmation. It
  deletes **all** dead store paths, not only those of the removed roots; the confirmation says
  so. Works as the normal user through the Nix daemon.
- Manual check of roots:
  `nix-store --gc --print-roots | egrep -v "^(/nix/var|/run/\w+-system|\{memory|/proc)"`

### `trait Kind`

Covers: find items, size per item (exact or estimate), remove items, an optional follow-up
action after a clean (Nix: GC). Built in step 3 with all of this, so step 7 needs no redesign.

## Data and files

| What | Where | Format |
|---|---|---|
| Kinds, skip list | `~/.config/devgc/kinds.toml` (user) + built-in | TOML |
| Scan folders, selections, Keep marks, rule approvals, last scan | app data folder (`sys.data_dir`) | SQLite |
| Removal log | app data folder | SQLite table or text file |

## Implementation

- **TSX** (`App.tsx`, `src/`): everything you see. `src/ui/` holds the app's own components.
- **Rust** (`ext/devgc-native`, `#[native_module]`): config and rules, scan, sizes, Git state
  (`gix` or `git`), the remover, SQLite.
- Long work as `async fn` with `blocking(...)`; unwrap its `JoinError` too.
- Data folder from a `sys: System` parameter (`sys.data_dir`), read before `blocking(...)`.
- **Linux only for now**, open for other platforms: keep platform-specific code in one small
  module (default paths, file identity, trash, Nix store location) so a port touches only that.
  See "Future features", "Other platforms".

### NSH notes (v0.9.0 docs: `tailwind.md`, `rust.md`, `design-guides.md`)

- Tailwind 4 classes in TSX (`class="flex-row gap-2 p-4"`), with `dark:` and `active:`.
- Theme tokens are shadcn/ui's (`background`, `foreground`, `muted-foreground`, `destructive`,
  `border`, `radius`, ...): classes (`bg-card`, `text-muted-foreground/70`) or `token("name")`.
  Light and dark switch by themselves.
- Own theme: `"theme": "theme.json"` in `nsh.json`, shadcn `cssVars` format, applied over the
  default. Own tokens (e.g. `"warning"`) become classes (`text-warning`).
- No styled components ship with NSH; `nsh/base` gives behavior only.
- Unknown classes or tokens fail the build.

### NSH APIs to check in 0.9.0

Checked in 0.8.1 only. Check in `~/.cargo/registry/src/*/nsh-core-0.9.0/` before the step that
needs them:

- `pick_paths(OpenDialog::folders())` (step 2): needs xdg-desktop-portal on Linux.
- `move_to_trash(path)`, `reveal_path(path)` (step 5).
- Home folder (step 2): `std::env::home_dir()` / `$HOME`, or `System::paths`.
- Progress from Rust to TSX (step 3): a `Callback` argument or a returned `Signal`
  (`rust.md`, "Extending a Rust app with TSX").
- Whether `data_dir()` works in module functions now (it panicked in 0.8.1).

Docs for development: a local NSH checkout at the release tag (`git show v0.9.0:website/...`),
and the crate source in `~/.cargo/registry/src/*/nsh-core-0.9.0/` for exact APIs. Optional:
NSH's MCP server (`https://mcp.nsh.dev`, `website/docs/mcp.md`) and
`npx skills add longbridge/nsh` (coding and design guides as agent skills).

## Build steps

Each step ends with an app that runs. The user builds and checks it (`just r`, `just t`,
`just l`) before the next step starts.

0. **Setup** (done): flake with nsh 0.9.0, `nsh init` (mixed template), `justfile`, rename to
   `devgc`.
1. **UI skeleton:** replace the template's example code. Layout: scan folders, kinds, **Scan**,
   totals with bars, project list. `src/ui/` components (Button, Checkbox, list row, size bar)
   with theme tokens. Static sample data.
2. **Settings:** SQLite in the data folder. Scan folder list (add, edit, remove, select,
   deselect; home fixed). Kind checkboxes. Values survive a restart.
3. **Scan engine, Rust as the first rule kind:** `trait Kind`, TOML rules (built-in + user
   file, checks, approval), one walk, skip list, hard-link aware sizes, "Safety" layer 2.
   **Scan** / **Stop**, progress, results in the list, last scan saved, "out of date".
4. **Totals and bars:** "All" and folder bars, legend, nested folders counted once, filter by kind.
5. **Clean:** the remover ("Safety" layers 3–6) and its attack tests first. Then selection,
   confirmation, trash or delete, log, **Reveal**.
6. **More rule kinds:** Node, Python, Haskell (TOML). README examples, JSON Schema.
7. **Nix roots, the first code kind:** roots from `gcroots/auto`, size estimate, unlink, GC.
8. **Project details:** last build, Git state, **Keep**, sorting, filters.
9. **Package:** real app `id` (now `com.example.devgc`), `nsh package`, desktop entry.

## Future features (optional, discuss before building)

Findings from the v0.9.0 docs (`git show v0.9.0:<path>` in a local NSH checkout).

- **TUI** (`website/docs/tui.md`): the same app runs in a terminal, drawn with ratatui; same
  core, components and native modules. `nsh run App.tsx --target tui`;
  `nsh package --target tui` builds a terminal binary with our Rust crate (`.nsh/out/<Name>/`).
  `idiom()` / `platform.idiom` is `"terminal"`, desktop behavior applies, the app menu becomes a
  menu bar on the top row (F10). Uses the terminal's colors. Use: devgc over SSH on build
  servers. Needs the TUI dev host component (`nsh component`; the Nix store copy of `nsh` is
  read-only, see learnings). Keep the step 1 layout simple enough for a character grid.
- **Themes** (`website/docs/tailwind.md` "Theme tokens", `website/modules/nsh.md` `setTheme`):
  `setTheme(theme)` switches the theme at run time, same shadcn `cssVars` format as
  `nsh.json` `"theme"`; `setTheme(null)` restores the built-in one. Idea:
  `~/.config/devgc/theme.json` (export from ui.shadcn.com/themes or tweakcn). Invalid values
  throw a `TypeError`; the old theme stays.
- **Notifications** (`website/modules/nsh.md` "Notifications"): `Notifications.show`,
  `.permission`, `.on`, `.closeAll`. Needs the `notifications` capability in `nsh.json`
  (`sandbox-and-capabilities.md`). Use: "scan done: 48 GB in 9 projects" (sample values).
- **AI interface** (not an NSH feature): read-only `devgc scan --json` (kinds, scan results,
  rule check). Coding agents run commands, so no MCP server; add one later only if users ask
  (e.g. for chat apps without a shell). Never a remove action ("Safety", layer 5). Not checked:
  how a packaged app reads its command-line arguments (the TUI docs say the binary "leaves the
  command line to the app").
- **Updates** (`website/docs/app-updates.md`, `website/modules/nsh-updater.md`): a packaged app
  updates itself from GitHub Releases or an own host, with signed manifests and verified
  downloads (`nsh keygen`, `nsh publish`, see `cli.md`).
- **Other platforms** (`website/docs/platforms.md`, `macos.md`, `windows.md`, `packaging.md`):
  NSH packages for macOS and Windows too (`nsh package --target macos|windows`). Our
  platform-specific parts:
  - default paths: config and data folder (XDG / `~/Library/Application Support` /
    `%APPDATA%`), skip list (e.g. `~/Library/Caches`, `%LOCALAPPDATA%`), pnpm store location
  - file identity and hard links: device + inode on Unix; volume serial + file index on Windows
  - "Safety" layer 2 checks: mount points, system paths per OS
  - trash: `move_to_trash` works on all three (macOS also returns the new location)
  - Nix roots: Linux and macOS only; no Nix on Windows
  - folder picker: needs xdg-desktop-portal on Linux only
  Needs a machine per OS to build and test (`nsh package` builds on the OS it targets).
- **Tray** (`website/modules/nsh-desktop.md` "Tray"): `Tray.set({ icon, tooltip, title, menu,
  onClick })`, one per app. Linux: StatusNotifierItem. `title` (e.g. "48 GB") shows next to the
  icon on GNOME with the AppIndicator extension. Ubuntu's GNOME enables it by
  default (`ubuntu-appindicators@ubuntu.com`); Plasma and Waybar show the icon
  only. Not tried yet. Only useful with scans on a schedule (removing stays manual).

## Open questions

- Other platforms: build and release them from the start, or leave them to contributors?

- Nix: how to estimate a root's size? Closure size labelled "up to" (`nix path-info -S`), what
  only this root keeps alive, or the real total from `nix-store --gc --print-dead` after
  unlinking.
- Show the trash content that came from devgc, with an "empty" action?

## Name

`devgc` (2026-12-09, was `clean-rusty`). "gc" is Nix's term for the same job (`nix store gc`,
`nix-collect-garbage`): free build output that nothing needs any more.
