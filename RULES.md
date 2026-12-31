# Rules

How the app behaves.

## Folders

| Action                   | Rule                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add                      | Any folder, also inside or around a listed folder. A listed folder: a toast, no add. No scan. A folder inside a scanned folder gets its state.     |
| Select, deselect, remove | No scan. The app uses its results. A press on a row toggles its checkbox, also in the kinds list. Not while a scan runs, not for a missing folder. |
| Select all               | All selected: deselects all. Else: selects all. Also for the kinds. Folders: not while a scan runs; a missing folder keeps its state.              |
| Full scan                | Walks only the top selected folders. One walk sets the state of all listed folders inside it.                                                      |
| Scan one folder          | Walks only that folder, also inside a selected parent. Replaces its projects. Other results stay.                                                  |
| Cancel                   | All folders of the walk go back to not scanned.                                                                                                    |
| Missing folder           | Not scanned until it is found again.                                                                                                               |
| Count                    | A project counts in the deepest selected folder that holds it.                                                                                     |

Parent `~/a`, nested `~/a/b`:

| `~/a` | `~/a/b` | A full scan walks | Projects in `~/a/b` count in |
| ----- | ------- | ----------------- | ---------------------------- |
| on    | on      | `~/a` only        | `~/a/b`                      |
| on    | off     | `~/a`             | `~/a`                        |
| off   | on      | `~/a/b`           | `~/a/b`                      |
| off   | off     | nothing           | not shown                    |

## Scan

| Topic  | Rule                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------- |
| Run    | One scan at a time. It finds all kinds, also deselected kinds.                                                      |
| Cancel | The scan finds nothing.                                                                                             |
| Skip   | Hidden folders (`.name`), links, other disks, the inside of outputs. A hidden scan folder or output is not skipped. |
| Config | A change needs a restart.                                                                                           |
| Size   | Space on disk (as `du`), in decimal units (1 GB = 1000³ B). A file with more links in one output counts once.       |
| Shared | A file linked from outside (pnpm, bun) counts in full. A trash frees it only when its last link goes.               |
| Nix    | A link is an output only if Nix lists it as a GC root and it points to a store path. Paths compare with the links in their folders resolved, as Nix lists them. Size: the link itself. |

## Project list

| Term       | Rule                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Empty      | A project without outputs. A trash takes the moved folders and their size from a project: with all moved, it is empty too.   |
| Tree       | An outermost project and the projects inside it.                                                                                           |
| Compact    | One row per tree.                                                                                                                          |
| Split      | One row per project with output. The empty projects of a tree: one row at its outermost folder, without kinds that have a row in the tree. |
| Hide empty | Removes empty projects from their rows, as the kind filter does. A row without projects is hidden.                                         |
| Count      | By tree, in both views. Only trees with something to clean, also in the totals.                                                            |
| Selection  | A filter keeps the selection. A hidden project is not trashed and not counted. A row with nothing to clean is not selectable.            |
| Totals     | All projects of the selected folders and kinds. Search and filters do not change them; only their selected part follows the list.        |
| Select all | Selects or deselects only the rows in the list. Hidden projects keep their state.                                                         |
| Row press  | A press anywhere on a row toggles it. A button in the row takes its own press.                                                             |
| Partly     | A row or the list with only some of its visible projects selected. A press on its checkbox, or on the row, deselects them.                 |
| Git        | A project is in git with a `.git` (folder or file) in its folder or above. A row is in git if one of its projects is.                     |

| Filter      | Rule                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------ |
| All         | Per project. A row keeps only its projects that pass; it shows, sums and trashes only those. A row without any is hidden. |
| Hide empty  | Projects with outputs only.                                                                |
| Last build  | Older than N days or years (1 year = 365 days). A project without a date counts as the oldest. |
| Cleanable   | At least N MB or GB (decimal units).                                                       |
| Saved       | All filters and their units, on exit. Clear filters keeps the units.                       |
| Search      | Before the filters: name or path holds the text, case ignored. Not saved.                  |
| Search keys | Ctrl+F focuses. Escape clears.                                                             |

| Sort           | Rule                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------- |
| All columns    | Empty rows last, in both directions.                                                                       |
| Column title   | A press: ascending, then descending, then off. Off: largest first.                                         |
| Kinds in a row | A to Z.                                                                                                    |
| Kind column    | By the number of kinds, in the sort direction. Same number: kind names A to Z, in both directions.         |
| Git column     | Ascending: in git first. Same state: largest first, in both directions.                                    |
| Selection      | As the git column, by the rows selected at the press. A checkbox press, also in the header, does not sort. |

Kind column, ascending: `Node` · `Rust` · `Node, Rust` · `Python, Rust`.
Descending: `Node, Rust` · `Python, Rust` · `Node` · `Rust`.

### Example

A tree: Rust 2 GB (outermost), Python 0 B and Haskell 0 B inside it.

| View    | Hide empty off                       | Hide empty on |
| ------- | ------------------------------------ | ------------- |
| Compact | Rust, Python, Haskell · 2 GB         | Rust · 2 GB   |
| Split   | Rust · 2 GB<br>Python, Haskell · 0 B | Rust · 2 GB   |

Other trees:

| Tree                       | View    | Hide empty off               | Hide empty on |
| -------------------------- | ------- | ---------------------------- | ------------- |
| Rust 2 GB, Python 2 GB     | Compact | Rust, Python · 4 GB          | same          |
|                            | Split   | Rust · 2 GB<br>Python · 2 GB | same          |
| Rust 0 B, Python 0 B       | both    | Rust, Python · 0 B           | no row        |
| Rust 2 GB, Rust member 0 B | Split   | Rust · 2 GB                  | same          |

## Trash

| Step   | Rule                                                                                                                                                                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pick   | The selected projects in the list: all of them, or those of one row. No confirmation.                                                                                                                      |
| Run    | One project after the other. No cancel. While it runs: no scan, no change of the selection.                                                                                                               |
| Move   | To the trash only. Never a permanent delete.                                                                                                                                                               |
| Check  | Each output again, right before its move: a folder, or a link that Nix lists as a root to a store path (roots read again), inside a selected scan folder, on the disk of its project, with its marker next to it, no file tracked by Git, no other disk mounted inside. |
| Fail   | The output stays. The other outputs of its project still move.                                                                                                                                             |
| Nix    | A link moves itself, never its store path. The trash runs no Nix command. |
| Result | A moved folder leaves its project with its size. A project with all folders moved leaves the selection; a failed one stays selected. A row: partial if some folders moved and some failed; failed if none moved. Kept until the next scan. |

## Nix GC

| Topic   | Rule |
| ------- | ---- |
| Command | `nix-store --gc`, no flags, only on a press. The only Nix command DGC runs. Found in `PATH`, then in `/run/current-system/sw/bin`, `/nix/var/nix/profiles/default/bin`, `~/.nix-profile/bin`. Not found: an error. |
| Undo    | None: the GC deletes store paths for good. Nix builds them again from the project. |
| Ask     | After a trash that moved a Nix output (a root link, or a folder that holds roots), with no failure and the ask setting on: a toast asks to run the GC. Skip, a time out or another toast: no GC. Not while a GC runs. |
| Setting | The ask setting, not chosen yet: on if `nix-store` is found at start. A choice is saved; then no check at start. |
| Run     | From the ask toast or the menu, the menu with no confirmation. One GC at a time. A trash or a scan may run during it. No cancel. |
| Size    | No store path is sized. Sizes, sorts, filters and totals count only what the trash moves. |
