# Rules

How the app behaves.

## Folders

| Action                   | Rule                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add                      | Any folder, also inside or around a listed folder. A listed folder: a toast, no add. No scan. A folder inside a scanned folder gets its state.     |
| Select, deselect, remove | No scan. The app uses its results. A press on a row toggles its checkbox, also in the kinds list. Not while a scan runs, not for a missing folder. |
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
| Shared | A file linked from outside (pnpm, bun) counts in full. A clean frees it only when its last link goes.               |

## Project list

| Term       | Rule                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Empty      | A project at 0 B. A clean takes the moved folders and their size from a project: with all moved, it is empty too.                          |
| Tree       | An outermost project and the projects inside it.                                                                                           |
| Compact    | One row per tree.                                                                                                                          |
| Split      | One row per project with output. The empty projects of a tree: one row at its outermost folder, without kinds that have a row in the tree. |
| Hide empty | Removes empty projects from their rows, as the kind filter does. A row without projects is hidden.                                         |
| Count      | By tree, in both views.                                                                                                                    |
| Selection  | A filter keeps the selection. A hidden project is not cleaned and not counted. Nothing to clean: a check mark, no checkbox.                |
| Select all | Selects exactly the rows in the list. Deselect all clears the whole selection, hidden projects too.                                       |
| Git        | A project is in git with a `.git` (folder or file) in its folder or above. A row shows a check if one of its projects is in git.          |

| Filter      | Rule                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------ |
| Hide empty  | Per project (see above).                                                                   |
| Last build  | Per row, after hide empty: older than N days or years (1 year = 365 days). A row without a date counts as the oldest. |
| Cleanable   | Per row, after hide empty: at least N MB or GB (decimal units).                            |
| Preset      | Pressed while the number is its value.                                                     |
| Saved       | All filters and their units, on exit. Clear filters keeps the units.                       |
| Funnel      | A dot while a filter is set. Same for the search icon and a search text.                   |
| Search      | Before the filters: name or path holds the text, case ignored. Not saved.                  |
| Search keys | Ctrl+F opens. Escape clears, then closes. Closing keeps the text.                          |
| All hidden  | All matched rows empty: "Nothing to clean". Else: "No match", with a button that clears search and filters. |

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

## Clean

| Step   | Rule                                                                                                                                                                                                       |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose | Each folder has a checkbox, all checked at open. The row's box: checked if one of its folders is; a press sets all. Only checked folders move. |
| Move   | To the trash only. Never a permanent delete.                                                                                                                                                               |
| Check  | Each output again, right before its move: a folder (no link), inside a selected scan folder, on the disk of its project, with its marker next to it, no file tracked by Git, no other disk mounted inside. |
| Fail   | The output stays. The other outputs of its project still move.                                                                                                                                             |
| Cancel | Stops before the next project. Cleaned projects stay in the trash.                                                                                                                                         |
| Report | Each output: in the trash, failed with its reason, or unchecked (dimmed). A row: a check if all its outputs are in the trash; a warning if some moved and some failed; an error if one failed and none moved.            |
