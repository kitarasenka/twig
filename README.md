# 🌱 Twig

**A desktop Git client with a built-in MCP server.** You work with the graph,
line-level staging, rebase and Undo. Claude Code, Codex or Cursor connect to the
same repositories over MCP. They see your selection, can narrow a diff to the files
they need and can propose a commit for you to approve in 🌱 Twig.

**Current version: 0.27.0.** Released 2026-12-21; see [CHANGELOG.md](CHANGELOG.md).
macOS, Windows and Linux · [Website](https://kitarasenka.github.io/twig/) ·
[Download](https://github.com/kitarasenka/twig/releases/latest) · [MCP docs](docs/mcp.md)

<picture>
  <source media="(prefers-color-scheme: light)" srcset="site/assets/shots/workspace-light.webp">
  <img src="site/assets/shots/workspace.webp" alt="The 🌱 Twig workspace on the demo sandbox: refs on the left, the commit graph in the center with the Uncommitted changes strip on top and two color-marked commits, and the open commit with its green mark and note on the right.">
</picture>

[![A 44-second real run: select a commit in 🌱 Twig, Claude Code explains it over MCP, proposes a commit, you press Commit, and Undo takes it back.](site/assets/video/twig-demo-play.webp)](https://kitarasenka.github.io/twig/how-it-works.html#demo)

**Watch the 44-second demo:** a real run of 🌱 Twig with Claude Code over MCP: the agent sees the commit you selected, proposes a commit, you press Commit, and Undo takes it back.

## Why 🌱 Twig

An agent can see the commit or file you selected in 🌱 Twig, read just the changes
it needs, and ask you to review a commit before you push. You can follow each
request in the console.

### How many tokens does that save?

Twig used fewer tokens than compact Git in **19 of 28 tasks** with the tools
already loaded. Most of the savings came from selecting relevant lines or
grouping repeated information. These are totals by task type on pinned revisions
of Twig and Ghost Garden. Each count includes the request and response.

| Task | Cases | Git | Compact Git | Twig | Twig vs compact Git |
| --- | ---: | ---: | ---: | ---: | ---: |
| Summarize changed files | 4 | 1,485 | 898 | 683 | −215 (−23.9%) |
| Find changes with code excerpts | 5 | 222,289 | 13,329 | 11,375 | −1,954 (−14.7%) |
| Find commits without excerpts | 5 | 10,510 | 835 | 984 | +149 (+17.8%) |
| Attribute lines to commits | 3 | 23,404 | 1,659 | 1,419 | −240 (−14.5%) |
| Read one selected folder | 3 | 9,516 | 9,485 | 9,733 | +248 (+2.6%) |
| Read all changes for a commit message | 4 | 67,854 | 66,656 | 66,127 | −529 (−0.8%) |
| Review a complete commit | 4 | 69,061 | 68,829 | 67,715 | −1,114 (−1.6%) |
| **All tasks with tools loaded** | **28** | **404,119** | **161,691** | **158,036** | **−3,655 (−2.3%)** |
| **All tasks with one setup** | **28** | **404,119** | **161,691** | **159,353** | **−2,338 (−1.4%)** |

The last row models one session with each task run once. It adds 1,317 tokens
for six read schemas and the shared instructions. The same setup would outweigh
the savings on any single task here compared with compact Git. Large unfiltered
patches account for much of the gap with ordinary Git.

- `list_changes` puts status and line counts next to each path. Use `paths` and
  `excludePaths` to narrow the review. For one 28-file change, reading just
  `main/mcp/` took 7,048 tokens in Twig versus 26,461 for all patches. Compact Git
  took 6,832 for that same folder.
- `search_history` keeps excerpts around matches. Looking up `undo.perform` took
  5,972 tokens with excerpts and 309 with `diffs: false`. If the commit list is
  enough, a short `git log` took 266.
- `get_blame` groups adjacent lines by commit and prints each subject once.
  The compact Git comparison also groups lines and fetches subjects in a batch.

Measured locally on 21 December 2026 with `o200k_base`.
[Compare all 28 tasks and first requests](https://kitarasenka.github.io/twig/mcp.html#tokens)
· [Method and commands](docs/mcp.md#measuring-token-use) · [Data](site/mcp-benchmark.json)

### Checking edits over a session

Start with `list_changes({"outline":true})` for a grouped overview, then read
selected hunks using the snapshot ID. Pass the latest ID as `since` after each
edit. For a full initial patch use `{"diffs":true,"snapshot":true}`.

| 12 scripted steps | Git rereads all | Git knows the file | Git has a prior copy | Twig including setup |
| --- | ---: | ---: | ---: | ---: |
| Read all changes, check ten edits, final status | 266,585 | 46,280 | 26,226 | 25,983 |
| Review a commit and the worktree, check six edits, final status | 151,263 | 17,534 | 3,452 | 6,617 |

The last Git column assumes a previous copy is available at no token cost.
In the review it used fewer tokens than Twig. Git's overview gives statistics
while Twig also lists symbols and numbered hunks. These are two example
workflows. [Profiles and snapshot limits](docs/mcp.md#incremental-review)
· [Replay the measurements](docs/mcp.md#multi-step-sessions)

As a Git client, 🌱 Twig keeps you in charge:

- **Nothing hidden.** Every Git command it runs, for you or for the agent, is in the
  console with its exact argv, folder, output, exit code and time.
- **Undo for Git.** Commit, merge, cherry-pick, checkout, stash, even discarded changes
  (copied into Git first). What can't be undone says why.
- **Checks before commit and push:** tests, branch and message rules, a secret scan,
  without hand-written hooks.
- **Local, no account, no telemetry.** The MCP server is off until you turn it on, then
  listens on a private local socket with no network port.

## For the agent: 9 MCP tools

| Tool | Gives the agent |
| --- | --- |
| `get_workspace_context` | branch, upstream, an operation in progress, file counts, the other connected repositories |
| `list_changes` | changed files and line counts, optional patches, `paths` and `excludePaths` filters |
| `get_commit` | message, parents and patches for all or selected files against the first parent |
| `search_history` | matching code (`-S`, `-G`) or just the commits with `diffs: false`, plus message and author search |
| `get_blame` | runs of lines per commit, each commit's subject once |
| `get_ui_context` | what is open in 🌱 Twig: commit, range, file |
| `propose_commit`, `new_version` | a dialog in 🌱 Twig with the files, the message, a version bump and a tag; you commit, push or cancel |
| `await_commit` | your answer, if you take longer than ~45 s |

Turn it on with **MCP** in the toolbar and copy the ready command for Claude Code, Codex
or Cursor. The bridge runs on 🌱 Twig's own executable, so no Node.js is needed. Tools
read the repository of the agent's working folder, or the one open in 🌱 Twig. Lock files
and huge files arrive as one line with the `git` command that reads them; a file is never
cut in the middle. More: [docs/mcp.md](docs/mcp.md).

## For you: the Git client

- **History:** a virtualized graph that names every branch and tag; search by message,
  hash, author, path or code (`-S`, `-G`); blame, "blame before this change" and reverse
  blame; file history across renames; any file in full as a commit left it or as it
  was just before, the lines that commit touched lit; reflog with lost commits marked
  and recoverable.
  When the checked-out branch is not the top row (behind its remote or another
  branch), a dashed line on the left leads down to its commit.
- **Changes:** stage files, hunks or single lines; lists by path or as a folder tree,
  filtered by name or file type, and with a filter on, Stage/Unstage take only what is
  shown; discard with Undo; amend, co-authors, `.gitignore` from the menu.
- **Diffs:** numbered on both sides, intra-line and word modes, syntax highlighting;
  images side by side, swipe, onion skin or difference, with the changed areas boxed.
- **Rewriting history:** a context menu with everything that applies; interactive
  rebase by drag; squash a selection; reword; a three-way conflict editor; drag a branch
  onto another to merge, rebase, cherry-pick or push, with the exact commands shown first.
- **Tools:** 🌱 BugHunter (guided `git bisect`), color marks and notes on commits (local
  only), worktrees, submodules, signed commits, patches, Git LFS, tags, maintenance,
  opt-in background fetch.
- **Automations:** trigger → conditions → actions around commit, push, merge and more,
  for operations run in 🌱 Twig; pipelines from the repository don't run until you
  review them.
- **Everyday:** picks up commits made in a terminal by itself (no polling), a demo
  sandbox that is a real repository, dark and light themes, full keyboard control
  with every shortcut reassignable in Settings and working in any keyboard layout.
- **Languages:** English, Русский, Українська, Беларуская, Deutsch, Español, Français,
  简体中文, 日本語 — the system language by default, switchable in Settings. Git's own
  words (branch, commit, merge, stash…), commands and paths stay as Git writes them.

## Screenshots

| | |
| --- | --- |
| ![Uncommitted changes: main is one commit behind origin/main, so a dashed line runs from the top row down to main; the strip over the graph says 1 staged, 3 changed, 1 untracked, and the right panel lists them as a folder tree with a plus or minus on each file.](site/assets/shots/uncommitted.webp) | ![The AI agents (MCP) window over the demo sandbox: MCP server On and listening, what the agent gets, three connection steps and the Claude Code command with Copy.](site/assets/shots/mcp.webp) |
| **Uncommitted changes:** as a tree or filtered by type; the dashed line shows which branch they are on. | **MCP:** turn it on and copy the command for your agent. |
| ![A merge stopped on app/App.jsx: the conflict editor with Ours, Base and Theirs columns, lines picked from both sides, and the result that will be written to disk.](site/assets/shots/conflict.webp) | ![An automation pipeline blocking a commit to main: Commit blocked, 0 passed, 1 failed, with Fix and retry, Run again and Bypass once.](site/assets/shots/automations-blocked.webp) |
| **Conflict editor:** pick lines from each side in the order you choose. | **Automations:** a pre-commit pipeline stops a direct commit to `main`. |
| ![BugHunter testing a commit in the middle of the range, with about two more tests to go and Bug absent / Bug present / Cannot test · Skip.](site/assets/shots/bughunter.webp) | ![Blame of app/App.jsx grouped by commit, with the selected line's commit and its diff of this file on the right.](site/assets/shots/blame.webp) |
| **BugHunter:** a guided `git bisect`. | **Blame:** who changed a line, and the version before that change. |
| ![File history of app/App.jsx: every commit that touched it, and the numbered diff of the selected one with intra-line highlights.](site/assets/shots/file-history.webp) | ![The console expanded on My: a typed git log --oneline --graph with its cwd, timing and output, and the read-only input line below.](site/assets/shots/console.webp) |
| **File history:** per-commit diffs of one file, following renames. | **Console:** every command exactly as it ran. |

## Install

[Download](https://github.com/kitarasenka/twig/releases/latest) for macOS (Apple Silicon
or Intel, signed and notarized), Windows x64, Debian / Ubuntu, or any Linux as an
AppImage. Git must be installed. Updates arrive in the app and are checked against the
release's SHA-256. Gentoo: community ebuilds
[`dev-vcs/twig-bin`](https://github.com/vitaly-zdanevich/gentoo-overlay/tree/main/dev-vcs/twig-bin) (prebuilt)
and [`dev-vcs/twig`](https://github.com/vitaly-zdanevich/gentoo-overlay/tree/main/dev-vcs/twig) (from source)
in [Vitaly Zdanevich's overlay](https://github.com/vitaly-zdanevich/gentoo-overlay#add-the-overlay)
(amd64, glibc); the overlay is community-maintained and may lag behind the latest release:

```sh
eselect repository add vitaly-zdanevich-overlay git https://github.com/vitaly-zdanevich/gentoo-overlay.git
emaint sync -r vitaly-zdanevich-overlay
emerge -a twig-bin
```

## Develop

Node 20.19+ and npm:

```sh
npm ci
npm run dev          # Vite + Electron, live reload
npm test             # ESLint and Node checks, many against real Git
npm run test:smoke   # real Electron sessions; needs a desktop session
```

Running, checks, packaging, releases, macOS signing and the landing site:
[docs/development.md](docs/development.md). `PROMPT.md` is the specification,
`CLAUDE.md` the handoff state.

## Security

- The renderer is sandboxed and context-isolated. Git runs only through one logged
  `spawn` executor, never a shell; user automations are the only other process runner,
  also without a shell, logged, with a timeout.
- The console input accepts read-only Git only. Line staging sends line indices and the
  diff's digest, never patch text; commit messages reach Git on stdin.
- MCP is off by default. Turned on, it listens in a folder only your account can open
  (a named pipe on Windows), with no network port, and serves only your connected
  repositories. Reads run with `GIT_OPTIONAL_LOCKS=0`; a commit by the agent needs your
  click.
- Network: Git itself, the update check (at launch and daily in the installed app; it
  can be turned off) and background fetch if you enable it. No telemetry. An installer
  is accepted only from this repository's release with matching size and SHA-256, and on
  macOS also with our Developer ID signature.

## License

Copyright (c) 2026 Kiryl Tarasenka.

🌱 Twig is distributed under the Functional Source License, Version 1.1, with an
Apache 2.0 future license (`FSL-1.1-ALv2`); see [LICENSE.md](LICENSE.md). You
may use, modify and redistribute it for any purpose that is not a competing
commercial product or service, and every version becomes Apache 2.0 two years
after it is made available.

That license applies to the commit that introduced it and everything published
after it. Releases up to and including 0.8.5 were published with no license file
and no grant of any kind; [NOTICE.md](NOTICE.md) spells this out. Contributions
are accepted under the [CLA](CLA.md).
