import { memo, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, AlignLeft, ArrowLeft, ArrowRight, Boxes, Bug, FileInput, FolderGit2, GitBranch, HardDrive, History, PanelLeftClose, PanelLeftOpen, PanelRightOpen, RefreshCw, Search, X, Globe, Tag, Workflow, Wrench } from 'lucide-react';
import { StashBox } from '../../ui/stash-icons.js';
import Button from '../../ui/Button.jsx';
import OperationNote, { NoteRegion } from '../../ui/OperationNote.jsx';
import Menu from '../../ui/Menu.jsx';
import CommitPanel from '../commit/CommitPanel.jsx';
import Splitter from '../../ui/Splitter.jsx';
import { PANEL_DEFAULT, SIDEBAR_SIZE, FILE_HISTORY_PANEL_SIZE } from '../../ui/panel-width.js';
import CommitGraph, { UNCOMMITTED } from './CommitGraph.jsx';
import { WorktreeRefIcon, worktreeRefTitle } from './worktree-ref.jsx';
import { branchWorktrees, isWorktreeSelection, selectedFolder, worktreeSelection } from './worktree-lanes.js';
import { useGraphWorktrees } from './useGraphWorktrees.js';
import { folderLabel } from '../tools/folder-label.js';
import WorktreePanel from '../worktree/WorktreePanel.jsx';
import { conflictCount, summarizeStatus } from '../worktree/worktree-summary.js';
import { pruneConflictDrafts, unsavedConflicts } from '../conflicts/conflict-drafts.js';
import { discardDialog } from '../worktree/discard-dialog.js';
import { SEARCH_MODE_OPTIONS, searchEmpty, searchSummary } from './search-modes.js';
const OperationBanner = lazyScreen(() => import('../ops/OperationBanner.jsx'));
import BisectBanner from '../ops/BisectBanner.jsx';
import RefsScreen, { UpstreamDialog } from '../refs/RefsScreen.jsx';
import { pushRefCommand, splitRemoteRef } from '../refs/remote-ref.js';
import StashScreen from '../stash/StashScreen.jsx';
import ExecutionPanel from '../automations/ExecutionPanel.jsx';
import { eventLabel, eventPhase } from '../automations/event-labels.js';
import PatchDialog from '../ops/PatchDialog.jsx';
import { exportOrder } from '../ops/patch-view.js';
import { ConfirmDialog, MessageDialog, NameDialog } from '../ops/dialogs.jsx';
import { buildCommitMenu, buildMultiCommitMenu } from '../ops/commit-menu.js';
import { checkoutChoice } from '../ops/checkout-choice.js';
import { isMenuKey, matchesShortcut } from '../../app/shortcuts.js';
import { buildRefMenu, buildSectionMenu } from '../refs/ref-menu.js';
import { buildRefTree, folderKey, forgetRevealed, isOpen, revealedKeys, sectionKey, selectedRefNames } from '../refs/ref-tree-open.js';
import { absolutePath, buildFileMenu } from '../diff/file-menu.js';
import ImageDiff from '../diff/ImageDiff.jsx';
import { imageType } from '../../../../main/git/image-types.js';
import { buildRewordPlan } from '../ops/reword-plan.js';
import { buildSquashPlan } from '../ops/squash-plan.js';
import { createLaneLayout } from './layout.js';
import { orderRefs } from './ref-lines.js';
import { bisectMarkMap } from './bisect-marks.js';
import useGitDrag, { refEndpoint } from './useGitDrag.js';
import DropDialog from './DropDialog.jsx';
import DiffLines, { FileViewSwitch } from '../diff/DiffLines.jsx';
import { dropActions, endpointLabel, sameEndpoint } from '../../../../main/git/drop-plan.js';
import { buildUiContext } from './ui-context-report.js';
import lazyScreen from '../../ui/lazy-screen.jsx';
import useMediaQuery from '../../ui/useMediaQuery.js';
import { failureText, formatDateTime, t, tn, tr } from '../../i18n/i18n.js';
import { tx } from '../../i18n/rich.js';
import { failureNote } from '../../app/failure-note.js';
import { finishFirst, stepNote } from '../../../../main/git/operation-words.js';

// Opened rarely: loaded the first time they are shown, not with the window.
const ConflictEditor = lazyScreen(() => import('../conflicts/ConflictEditor.jsx'));
const ReflogScreen = lazyScreen(() => import('../reflog/ReflogScreen.jsx'));
// The staging screen opens from Open staging: out of the main bundle, which sits at Vite's 500 KB line.
const WorktreeScreen = lazyScreen(() => import('../worktree/WorktreeScreen.jsx'));
const LeaveDetachedDialog = lazyScreen(() => import('../ops/LeaveDetachedDialog.jsx'));
const WorktreesScreen = lazyScreen(() => import('../tools/WorktreesScreen.jsx'));
const WorktreeActions = lazyScreen(() => import('../tools/WorktreeActions.jsx'));
const WorktreeDetail = lazyScreen(() => import('../tools/WorktreeDetail.jsx'));
const SubmodulesScreen = lazyScreen(() => import('../tools/SubmodulesScreen.jsx'));
const MaintenanceScreen = lazyScreen(() => import('../tools/MaintenanceScreen.jsx'));
const WorktreeDialog = lazyScreen(() => import('../tools/WorktreeDialog.jsx'));
const AutomationsScreen = lazyScreen(() => import('../automations/AutomationsScreen.jsx'));
const RebaseDialog = lazyScreen(() => import('../rebase/RebaseDialog.jsx'));
const BlameView = lazyScreen(() => import('../blame/BlameView.jsx'));
const BlameDetail = lazyScreen(() => import('../blame/BlameDetail.jsx'));
const FileView = lazyScreen(() => import('../diff/FileView.jsx'));

const NOOP = () => {};
const NARROW_WINDOW = '(max-width: 899px)';
const NO_STASHES = [];
// A reload reads back as many rows as were loaded, so the view keeps its place —
// up to this many (eight pages); a history scrolled deeper than that is rare.
const KEEP_ROWS = 2000;
/** Commits per history page the graph asks for while scrolling. */
const PAGE_SIZE = 250;
/** A jump to a commit far down, and a reload restoring the rows that were shown,
 * read bigger pages: main streams the history, so a page costs what it holds. */
const JUMP_PAGE_SIZE = 2000;
const IDLE = { kind: 'none', step: null, total: null, branch: null, conflicts: [], resolved: false, onto: null, incoming: null, incomingName: null, resolvedFiles: [] };
const NO_BISECT = { active: false, terms: { bad: 'bad', good: 'good' }, start: null, bad: null, goods: [],
  skipped: [], marked: [], expected: null, remaining: null, steps: null, done: false, firstBad: null };
/** The four centre-pane screens that replace the graph instead of selecting a commit. */
const SCREENS = ['worktree', 'branches', 'stashes', 'reflog', 'worktrees', 'submodules', 'maintenance', 'automations'];
/** Values of `selected` that are not a commit oid and so have no commit to read. */
const isCommitSelection = value => Boolean(value) && !SCREENS.includes(value) && value !== UNCOMMITTED && !isWorktreeSelection(value);
// What `selected` holds when it is not a commit: a reload keeps it, a drag leaves it.
const holdsView = value => SCREENS.includes(value) || value === UNCOMMITTED || isWorktreeSelection(value);
const NO_KEYS = new Set();
/** Right-click and the menu keys on one element, opening at the pointer or under the element. */
function contextMenuProps(open, keydown) {
  return {
    onContextMenu: event => { event.preventDefault(); event.stopPropagation(); open(event.clientX, event.clientY); },
    onKeyDown: event => {
      if (!isMenuKey(event)) { keydown?.(event); return; }
      event.preventDefault();
      const box = event.currentTarget.getBoundingClientRect();
      open(box.left + 24, box.bottom);
    }
  };
}

/** One ref in the sidebar, on its own so that moving through the graph draws only the refs it selects. */
const RefLeaf = memo(function RefLeaf({ item, label, picked, current, worktree, drag, handlers }) {
  const bound = drag.bind(refEndpoint(item));
  // F2 (by default) renames a local branch, the way it renames a file in a file manager.
  const keydown = event => {
    if (item.type === 'local' && matchesShortcut(event, 'rename')) { event.preventDefault(); handlers.rename(item); return; }
    bound.onKeyDown?.(event);
  };
  return <button {...bound} {...contextMenuProps((x, y) => handlers.menu(item, x, y), keydown)} className={`real-branch ${current ? 'current-branch' : ''} ${picked ? 'selected-ref' : ''} ${drag.className(refEndpoint(item))}`}
    aria-current={picked ? 'true' : undefined}
    title={item.name.startsWith('-') ? t('This name looks like a command-line option') : worktree ? `${item.fullName} · ${worktreeRefTitle(worktree)}` : item.type === 'tag' ? t`${item.fullName} · Drag onto a target · Right-click for actions` : t`${item.fullName} · Double-click to check out · Drag onto a target · Right-click for actions`}
    onClick={() => handlers.select(item)} onDoubleClick={() => handlers.checkout([item])}>
    {item.type === 'remote' ? <Globe /> : item.type === 'tag' ? <Tag /> : worktree ? <WorktreeRefIcon card={worktree} /> : <GitBranch />}<span>{label}</span>{item.name.startsWith('-') && <AlertTriangle role="img" aria-label={t('This name looks like a command-line option')} />}{(item.ahead > 0 || item.behind > 0) && <small>↑{item.ahead} ↓{item.behind}</small>}</button>;
});

const BranchTree = memo(function BranchTree({ node, type, path = '', tree, handlers, drag, headBranch, worktrees }) {
  return <>{[...node.folders].map(([name, child]) => {
    const key = folderKey(type, path + name);
    const open = tree.isOpen(key);
    // A closed folder renders nothing inside: a long remote list stays cheap.
    return <details className="branch-folder" key={name} open={open}><summary onClick={event => { event.preventDefault(); tree.toggle(key, !open); }}>{name}</summary>
      {open && <BranchTree node={child} type={type} path={`${path}${name}/`} tree={tree} handlers={handlers} drag={drag} headBranch={headBranch} worktrees={worktrees} />}</details>;
  })}
    {node.leaves.map(({ ref, label }) => <RefLeaf key={ref.fullName} item={ref} label={label} picked={tree.selected.has(ref.fullName)}
      current={ref.type === 'local' && ref.name === headBranch} worktree={ref.type === 'local' ? worktrees.get(ref.name) : undefined} drag={drag} handlers={handlers} />)}</>;
});

/**
 * An image file opens in the image viewer instead of "Binary file changed":
 * a binary change, or an untracked image, which has no Git diff at all but
 * whose file on disk is there to look at.
 */
const showsImage = diff => Boolean(diff.source && imageType(diff.file) && (diff.binary || diff.source.kind === 'untracked'));

// In the centre a diff stands in for the history, so it offers the way back to it;
// in the file-history side panel it only closes.
function Diff({ diff, repositoryId, onBack, onClose, onCommit, onBlame, view, onConsole, detailButton }) {
  // A binary file has no text to show whole; an image has its own viewer.
  const textual = !diff.error && !diff.binary && !showsImage(diff);
  const full = view.full && textual && Boolean(diff.source);
  return <section className="diff-view" aria-label={t('File diff')}><header className="panel-heading">
    {onBack && <Button icon={ArrowLeft} onClick={onBack}>{t('Back to history')}</Button>}
    <code>{diff.file}</code>
    {diff.section && <span className="pill">{diff.section === 'staged' ? t('Staged') : diff.section === 'untracked' ? t('Untracked') : t('Not staged')}</span>}
    {diff.worktree && <span className="pill">{folderLabel(diff.worktree)}</span>}
    <div className="diff-heading-actions">
      {textual && !diff.worktree && <FileViewSwitch full={view.full} onFull={view.setFull} />}
      {onBlame && <Button icon={AlignLeft} onClick={onBlame}>{t('Blame')}</Button>}
      {onClose && <Button icon={X} aria-label={t('Close diff')} onClick={onClose} />}
      {detailButton}
    </div></header>
    {onCommit && <div className="file-history-diff-heading"><button type="button" className="commit-hash-link" title={t('Go to commit')} onClick={onCommit}><code>{diff.oid.slice(0, 8)}</code><ArrowRight aria-hidden="true" /></button><Button icon={GitBranch} onClick={onCommit}>{t('Go to commit')}</Button></div>}
    {diff.loading ? <div className="loading-shell" aria-label={t('Loading diff')}><div className="skeleton" /></div> : diff.error ? <p role="alert" className="empty-inline">{tr(diff.error)}</p> : showsImage(diff) ? <ImageDiff repositoryId={repositoryId} file={diff.file} source={diff.source} />
      : full ? <FileView repositoryId={repositoryId} file={diff.file} source={diff.source} patch={diff.patch} withChanges={view.withChanges} onWithChanges={view.setWithChanges} onConsole={onConsole} />
      : diff.note ? <p className="empty-inline">{tr(diff.note)}</p> : diff.binary ? <p className="empty-inline">{t('Binary file changed. A text diff is unavailable.')}</p> : diff.patch ? <DiffLines patch={diff.patch} path={diff.file} /> : <p className="empty-inline">{t('No changes for this file in this comparison.')}</p>}
  </section>;
}

function FileHistory({ data, selected, onSelect, onBack, onConsole, detailButton }) {
  return <section className="diff-view file-history" aria-label={t('File history')}>
    <header className="panel-heading"><Button icon={ArrowLeft} onClick={onBack}>{t('Back to history')}</Button>
      <span>{t('HISTORY')} <code>{data.path}</code>{data.commits ? <small> · {data.commits.length}</small> : null}</span>
      {detailButton && <div className="diff-heading-actions">{detailButton}</div>}</header>
    {data.loading ? <div className="loading-shell" aria-label={t('Loading file history')}><div className="skeleton" /></div>
      : data.error ? <p role="alert" className="empty-inline">{data.error} <button onClick={onConsole}>{t('Show output')}</button></p>
      : !data.commits.length ? <p className="empty-inline">{t('Git has no recorded history for this file.')}</p>
        : <ul className="file-history-list">
          {data.commits.map(commit => <li key={commit.oid}>
            <button className="file-history-entry" aria-pressed={selected === commit.oid} onClick={() => onSelect(commit)} title={commit.subject}>
              <code>{commit.oid.slice(0, 8)}</code>
              <span className="file-history-subject">{commit.subject || t('(no subject)')}</span>
              <span className="file-history-meta">{commit.author.name} · {formatDateTime(commit.committedAt, { year: 'numeric', month: '2-digit', day: '2-digit' })}</span>
            </button>
          </li>)}
        </ul>}
  </section>;
}

/** "3 of 5 Git LFS files are still pointers here, like a.bin." — the counts in bold. */
function lfsPointers(lfs) {
  const count = <strong>{t`${lfs.missing} of ${lfs.files}`}</strong>;
  const path = lfs.missingPaths[0];
  if (lfs.files === 1) {
    return path ? tx('{count} Git LFS file is still a pointer here, like {path}.', { count, path })
      : tx('{count} Git LFS file is still a pointer here.', { count });
  }
  if (lfs.missing === 1) {
    return path ? tx('{count} Git LFS files are still a pointer here, like {path}.', { count, path })
      : tx('{count} Git LFS files are still a pointer here.', { count });
  }
  return path ? tx('{count} Git LFS files are still pointers here, like {path}.', { count, path })
    : tx('{count} Git LFS files are still pointers here.', { count });
}

function HistoryWorkspace({ repository, active, platform, editor, filterRef, onConsole, onRepositoryChanged, onOpenWorkspace, onWorkspace, referencesRevision = 0, commitColors = 'lanes', toolbarSlot, toolsSlot, refreshSlot, toolbarBusyReason, revealHead = 0, branchRequest = 0, refreshRequest = 0 }) {
  const [data, setData] = useState(() => ({ commits: [], lanes: [], refs: [], nextSkip: 0, width: 1, oids: new Set() }));
  const dataRef = useRef(data);
  const layout = useRef(createLaneLayout());
  const generation = useRef(0);
  const busy = useRef(false);
  // When history last reloaded, so a disk change 🌱 Twig caused itself does not
  // bounce straight back as an "external change" reload.
  const lastReload = useRef(0);
  // When the newest finished reload started reading the refs: a change on disk
  // before that is already on screen, one after it is not.
  const lastRefsRead = useRef(0);
  const reloading = useRef(null);
  // How many rows the reload in progress is restoring. A reload that replaces
  // it mid-way keeps that goal: otherwise two overlapping refreshes would
  // shrink the view to whatever the first had read back so far.
  const restoreTarget = useRef(0);
  const refreshBusy = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [selection, setSelection] = useState([]);
  const [range, setRange] = useState(null);
  const [commitState, setCommitState] = useState({ commit: null, loading: false, error: '' });
  const [detail, setDetail] = useState(true);
  const [width, setWidth] = useState(PANEL_DEFAULT);
  const [fileHistoryWidth, setFileHistoryWidth] = useState(FILE_HISTORY_PANEL_SIZE.defaultWidth);
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_SIZE.defaultWidth);
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState('');
  // The ref clicked in the sidebar or on a graph badge, so that only it — not
  // every ref on its commit — is the selected one; and folders toggled by hand.
  const [pickedRef, setPickedRef] = useState(null);
  const [treeOpen, setTreeOpen] = useState(() => new Map());
  // Folders the previous selection opened, kept while the person clicks
  // around the sidebar: closing one would move the tree under the pointer
  // (a double-click would land on another row). A selection made in the
  // graph lets them close.
  const [treeKept, setTreeKept] = useState(NO_KEYS);
  const sectionsRef = useRef(null);
  const pickRef = useCallback(ref => setPickedRef({ fullName: ref.fullName, target: ref.target }), []);
  const [search, setSearch] = useState(null);
  // Where the search looks: messages (and hashes) by default, or the author,
  // a changed path, or the code itself through Git's pickaxe (-S / -G).
  const [searchMode, setSearchMode] = useState('message');
  const [diff, setDiff] = useState(null);
  // Changes or the full file, and which version of the file: kept while one
  // file after another is opened, in the centre, file history and blame alike.
  const [fullFile, setFullFile] = useState(false);
  const [withChanges, setWithChanges] = useState(true);
  const fileView = useMemo(() => ({ full: fullFile, setFull: setFullFile, withChanges, setWithChanges }), [fullFile, withChanges]);
  // The open diff, read by the staging handlers: they are asynchronous, so a
  // closure over `diff` would re-read whatever was open when the click landed.
  const diffRef = useRef(null);
  const [staging, setStaging] = useState(false);
  const [stagingError, setStagingError] = useState('');
  useEffect(() => { diffRef.current = diff; }, [diff]);
  const [fileHistory, setFileHistory] = useState(null);
  const [blame, setBlame] = useState(null);
  const [blameSel, setBlameSel] = useState(null);
  const [fileMenu, setFileMenu] = useState(null);
  const [refMenu, setRefMenu] = useState(null);
  const [worktreeMenu, setWorktreeMenu] = useState(null);
  const [worktreeTools, setWorktreeTools] = useState(false);
  const [operation, setOperation] = useState(IDLE);
  const [bisect, setBisect] = useState(NO_BISECT);
  const [operationReady, setOperationReady] = useState(false);
  const [stashes, setStashes] = useState([]);
  const [remotes, setRemotes] = useState([]);
  const [marks, setMarks] = useState({});
  // Git LFS, read with the refs: whether the repository uses it, and which of
  // its files are still pointers in the working tree.
  const [lfs, setLfs] = useState(null);
  const [lfsPulling, setLfsPulling] = useState(false);
  const [menu, setMenu] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [conflict, setConflict] = useState(null);
  // Files with edits in the conflict editor that are not saved yet, for the banner.
  const [unsaved, setUnsaved] = useState(() => unsavedConflicts(repository.id));
  const readUnsaved = useCallback(() => setUnsaved(current => {
    const next = unsavedConflicts(repository.id);
    return next.size === current.size && [...next].every(file => current.has(file)) ? current : next;
  }), [repository.id]);
  const [note, setNote] = useState('');
  const [working, setWorking] = useState(false);
  const [execution, setExecution] = useState(null);
  const [automationRefresh, setAutomationRefresh] = useState(0);
  const gateResolver = useRef(null);
  // A run the person cancelled, or that a newer one replaced, has no say any more.
  const executionRun = useRef(0);
  const [dropMenu, setDropMenu] = useState(null);
  const [dropDialog, setDropDialog] = useState(null);
  const [dropRunning, setDropRunning] = useState(false);
  const drag = useGitDrag({ active: active && !working && !toolbarBusyReason && !dropDialog, revision: data.refs,
    onStart: () => {
      setWorktreeMenu(null); setMenu(null); setFileMenu(null); setRefMenu(null); setSelection([]);
      if (!conflict) {
        setDiff(null); setFileHistory(null); diffRequest.current++;
        setSelected(value => holdsView(value) ? data.commits[0]?.oid || null : value);
      }
    },
    onDrop: (source, target, x, y) => { setWorktreeMenu(null); setMenu(null); setDropMenu({ source, target, x, y }); } });
  useEffect(() => { if (!drag.state) setDropMenu(null); }, [drag.state]);
  const diffRequest = useRef(0);
  const jumpRequest = useRef(0);
  // A jump asks the graph to show its commit even when it is already the
  // selected one (scrolled away from) — a change of selection alone would not.
  const [reveal, setReveal] = useState(null);
  const selectionAnchor = useRef(null);
  const indexMap = useMemo(() => new Map(data.commits.map((commit, index) => [commit.oid, index])), [data.commits]);
  const selectionSet = useMemo(() => new Set(selection), [selection]);
  // Which loaded commits the current branch tip can reach: the cheap, in-memory
  // half of "are these commits on this branch?" that the Squash item needs
  // before it offers itself. The authoritative check is a `git log` run when
  // the item is chosen, exactly as rewording an older commit does.
  const headAncestors = useMemo(() => {
    const seen = new Set();
    const start = repository.status?.branch?.oid;
    if (!start || indexMap.get(start) === undefined) return seen;
    const stack = [start];
    while (stack.length) {
      const oid = stack.pop();
      if (seen.has(oid)) continue;
      seen.add(oid);
      const commit = data.commits[indexMap.get(oid)];
      if (commit) for (const parent of commit.parents) if (!seen.has(parent)) stack.push(parent);
    }
    return seen;
  }, [repository.status?.branch?.oid, data.commits, indexMap]);
  // BugHunter's answers, drawn on the commits they were given for.
  const bisectMarks = useMemo(() => bisectMarkMap(bisect), [bisect]);
  const checkedOut = repository.status?.branch?.name || null;
  const refMap = useMemo(() => {
    const result = new Map();
    for (const ref of data.refs) result.set(ref.target, [...result.get(ref.target) || [], ref]);
    for (const [target, refs] of result) result.set(target, orderRefs(refs, checkedOut));
    return result;
  }, [data.refs, checkedOut]);

  // Reads the next page into `target`: `dataRef` while the graph scrolls, a
  // reload's own buffer while it restores. The oids already read are kept with
  // the pages rather than rebuilt from every loaded commit on every page (that
  // was O(history) per page). `false` when a newer generation took over.
  const fetchPage = useCallback(async (target, lanes, limit, epoch) => {
    const page = await window.twig.getHistoryPage(repository.id, target.current.nextSkip, limit);
    if (epoch !== generation.current) return false;
    const previous = target.current;
    if (page.commits.some(commit => previous.oids.has(commit.oid))) throw new Error(t('History changed while loading. Refresh to reload it.'));
    for (const commit of page.commits) previous.oids.add(commit.oid);
    const laid = lanes.current.append(page.commits);
    target.current = { ...previous, commits: previous.commits.concat(page.commits), lanes: previous.lanes.concat(laid), nextSkip: page.nextSkip, width: lanes.current.width };
    return true;
  }, [repository.id]);
  const readPage = useCallback(async (limit = PAGE_SIZE) => {
    busy.current = true; setLoading(true);
    const epoch = generation.current;
    try {
      if (!await fetchPage(dataRef, layout, limit, epoch)) return false;
      setData(dataRef.current);
      setSelected(value => value || dataRef.current.commits[0]?.oid || null);
      return true;
    } catch (failure) {
      if (epoch === generation.current) setError(failureText(failure, t('Could not load history.')));
      return false;
    } finally { if (epoch === generation.current) { busy.current = false; setLoading(false); } }
  }, [fetchPage]);
  // The page being read, so that a jump arriving while the graph's own scroll
  // is loading one waits for it instead of giving up. It is shared only within
  // its own generation: a page a reload has made stale answers `false`, and a
  // reload that waited on it published an empty history and never cleared
  // `loading` (the graph stuck on its skeleton with Refresh disabled).
  const paging = useRef(null);
  // `limit` only when a caller asks for more at once; the graph's button and
  // scroll call it with an event or nothing.
  const loadMore = useCallback(limit => {
    const pending = paging.current;
    if (pending && pending.epoch === generation.current) return pending.run;
    if (busy.current || dataRef.current.nextSkip === null) return Promise.resolve(false);
    const run = readPage(Number.isInteger(limit) ? limit : PAGE_SIZE);
    const entry = { run, epoch: generation.current };
    paging.current = entry;
    void run.finally(() => { if (paging.current === entry) paging.current = null; });
    return run;
  }, [readPage]);

  // `keepView: true` is for refreshes the user did not ask for (the git-directory
  // watcher, regaining focus): they must not close what is open on screen. The
  // commit panel, diff and file history address their content by oid and path
  // and re-read it themselves, so leaving them mounted is safe even if the
  // commit they show has just been rewritten away — they report that, and the
  // graph simply stops highlighting a row. Our own actions still reload the
  // plain way, because after a checkout or a rebase the old selection is stale
  // on purpose. `select` is the commit to show once history is back — a
  // checkout passes the commit it moved to, so the graph moves the selection
  // there instead of to the newest commit.
  //
  // Either way the history stays where it is on screen: the new pages are read
  // into a buffer of the reload's own and replace the old ones in one step,
  // once at least as many rows as before are in. Until then the rows on screen
  // stay the ones the menus and clicks act on — the old data was cleared up
  // front, and a right-click during a reload opened nothing — and a list that
  // shrank to its first page for a moment no longer throws the view upwards.
  const reload = useCallback(({ keepView = false, select = null } = {}) => {
    // Kept so `jump` can wait for it: a click that lands mid-reload (the
    // BugHunter banner's "Show test commit" right after a step, a sidebar
    // branch right after a checkout) would otherwise find history empty and
    // busy, and silently do nothing.
    const run = (async () => {
      lastReload.current = Date.now();
      const epoch = ++generation.current;
      const shown = Math.min(Math.max(dataRef.current.commits.length, restoreTarget.current), KEEP_ROWS);
      restoreTarget.current = shown;
      // Reloading history must not throw the user out of the working tree
      // screen: staging refreshes history, and the screen lives in `selected`.
      // `busy` stays up until the swap: the graph's own scroll must not append
      // a page of the new history to the old rows.
      busy.current = true; setLoading(true); setError('');
      if (!keepView) {
        setSelected(current => select || (holdsView(current) ? current : null));
        setSelection([]); setRange(null); setDiff(null); setFileHistory(null); diffRequest.current++;
      }
      const readAt = Date.now();
      try {
        const [refs, stashList, remoteList, markMap, lfsStatus] = await Promise.all([
          window.twig.getRefs(repository.id),
          window.twig.stashList(repository.id).catch(() => []),
          window.twig.getRemotes(repository.id).catch(() => []),
          window.twig.listMarks(repository.id).catch(() => ({})),
          window.twig.getLfsStatus(repository.id).catch(() => null)
        ]);
        if (generation.current !== epoch) return;
        lastRefsRead.current = readAt;
        setLfs(lfsStatus);
        setStashes(stashList);
        setRemotes(remoteList);
        setMarks(markMap);
        const buffer = { current: { commits: [], lanes: [], refs, nextSkip: 0, width: 1, oids: new Set() } };
        const lanes = { current: createLaneLayout(refs) };
        const missing = () => buffer.current.commits.length < shown || (select && !buffer.current.oids.has(select));
        let failure = null;
        // As many rows as were shown in as few pages as main allows, then (for a
        // commit further down) big pages until it is in.
        const size = () => {
          const left = shown - buffer.current.commits.length;
          return left > 0 ? Math.min(JUMP_PAGE_SIZE, Math.max(PAGE_SIZE, left)) : select ? JUMP_PAGE_SIZE : PAGE_SIZE;
        };
        do {
          try { if (!await fetchPage(buffer, lanes, size(), epoch)) return; }
          catch (error) { failure = error; break; }
        } while (buffer.current.nextSkip !== null && missing());
        if (generation.current !== epoch) return;
        dataRef.current = buffer.current; // a failed first page still shows the fresh refs
        layout.current = lanes.current;
        setData(dataRef.current);
        setSelected(value => value || dataRef.current.commits[0]?.oid || null);
        if (failure) setError(failureText(failure, t('Could not load history.')));
        lastReload.current = Date.now();
      } catch {
        if (generation.current === epoch) setError(t('Could not load repository references.'));
      } finally {
        // Whatever the pages did, the reload that is still current ends the loading state.
        if (generation.current === epoch) { busy.current = false; setLoading(false); restoreTarget.current = 0; }
      }
    })();
    reloading.current = run;
    void run.finally(() => { if (reloading.current === run) reloading.current = null; });
    return run;
  }, [repository.id, fetchPage]);
  const refreshOperation = useCallback(async () => {
    setOperationReady(false);
    let verified = true;
    try {
      setOperation(await window.twig.getOperationState(repository.id));
    } catch { setOperation(IDLE); verified = false; }
    try {
      setBisect(await window.twig.getBisectState(repository.id));
    } catch { setBisect(NO_BISECT); verified = false; }
    setOperationReady(verified);
  }, [repository.id]);
  useEffect(() => {
    void reload();
    void refreshOperation();
    const tokens = [generation, jumpRequest, diffRequest];
    return () => { for (const token of tokens) token.current++; };
  }, [reload, refreshOperation, referencesRevision]);

  useEffect(() => { refreshBusy.current = working || dropRunning || Boolean(execution) || Boolean(conflict) || Boolean(drag.state); },
    [working, dropRunning, execution, conflict, drag.state]);
  // Pick up work done to this repository from outside 🌱 Twig — a commit,
  // checkout, fetch, merge or stash run in a terminal. `main` watches the git
  // directory and sends an event with the time of the change; regaining focus
  // after a real absence is a backstop for changes the watch cannot see (a
  // bare `git add`, an unsupported platform).
  //
  // A change is never dropped: while an operation or a reload of ours runs it
  // waits, and afterwards it reloads unless a reload already read the refs
  // after it — which is how the echo of our own actions is told apart. (Every
  // change within a second of a reload used to be dropped as such an echo, a
  // terminal commit or a fetch landing just then included.)
  useEffect(() => {
    if (!active) return undefined;
    let timer = null;
    let alive = true;
    let blurredAt = 0;
    let wanted = null; // the newest outside change (a time) or 'focus', waiting for a reload
    const run = () => {
      timer = null;
      if (!alive || wanted === null) return;
      if (refreshBusy.current || reloading.current) { schedule(); return; }
      const seen = wanted === 'focus' ? Date.now() - lastReload.current < 1200 : wanted < lastRefsRead.current;
      wanted = null;
      if (seen) return;
      void reload({ keepView: true });
      void refreshOperation();
      onRepositoryChanged?.();
    };
    function schedule() { if (timer) clearTimeout(timer); timer = setTimeout(run, 350); }
    const onBlur = () => { blurredAt = Date.now(); };
    const onFocus = () => { if (Date.now() - blurredAt > 1500) { if (wanted === null) wanted = 'focus'; schedule(); } };
    const unsubscribe = window.twig.onRepositoryChange
      ? window.twig.onRepositoryChange(update => {
        if (update.cwd !== repository.path && update.cwd !== repository.id) return;
        const at = typeof update.changedAt === 'number' ? update.changedAt : Date.now();
        wanted = typeof wanted === 'number' ? Math.max(wanted, at) : at;
        schedule();
      })
      : () => {};
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      unsubscribe();
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [active, repository.path, repository.id, reload, refreshOperation, onRepositoryChanged]);

  // One search box drives both panes: the sidebar keeps filtering refs by name
  // (below), and a query of two or more characters also searches every commit
  // message and hash across all refs through `git log --grep`, collapsing the
  // graph to the matches. Debounced so a fast typist runs one search, not ten.
  const searchQuery = filter.trim();
  useEffect(() => {
    if (searchQuery.length < 2) { setSearch(null); return; }
    let alive = true;
    const same = current => current?.query === searchQuery && current?.mode === searchMode;
    setSearch(current => ({ query: searchQuery, mode: searchMode, commits: same(current) ? current.commits : [],
      lanes: same(current) ? current.lanes : [], truncated: false, loading: true, error: '', invalid: '' }));
    const timer = setTimeout(async () => {
      try {
        const result = await window.twig.searchHistory(repository.id, searchQuery, searchMode);
        // A newer keystroke cancelled this search in main; its own answer is on the way.
        if (!alive || result.cancelled) return;
        setSearch({ query: searchQuery, mode: searchMode, commits: result.commits, truncated: result.truncated, loading: false, error: '',
          invalid: result.invalid || '', lanes: result.commits.map(commit => ({ oid: commit.oid, lane: 0, color: 0, segments: [] })) });
      } catch {
        if (alive) setSearch({ query: searchQuery, mode: searchMode, commits: [], lanes: [], truncated: false, loading: false, invalid: '', error: t('Could not search this repository’s history.') });
      }
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [searchQuery, searchMode, repository.id, referencesRevision]);
  const searchIndexMap = useMemo(() => new Map((search?.commits || []).map((commit, index) => [commit.oid, index])), [search]);

  /**
   * Runs one history-mutating command. A non-zero exit is not assumed to be a
   * failure: main answers with the operation state that followed, and a merge
   * that stopped on a conflict is reported as a conflict, not as an error.
   */
  const perform = useCallback(async (run, success, { select = null } = {}) => {
    setWorking(true); setNote('');
    try {
      const result = await run();
      // Not every command reports an operation state: a stash action or a push
      // of one ref cannot start a merge, so they leave the banner alone rather
      // than claiming the repository is now idle.
      const state = result.state || null;
      if (state) setOperation(state);
      // A command that stopped mid-operation did not fail — it did exactly what
      // Git does with divergent work. The banner below says so in full, so
      // there is no note to add and no reason to throw the console open; that
      // is reserved for a command that genuinely could not run.
      // What Git said comes with it (`reason`): a lock, who you are, a hook, a key — in words, with the way out.
      if (!result.ok && (!state || state.kind === 'none')) setNote(failureNote(result, t('The operation did not finish.'), { repositoryId: repository.id }));
      if (state && state.conflicts.length === 0) setConflict(null);
      await reload({ select: result.ok ? select : null });
      // Success is reported once the graph shows it: "Branch deleted" next to
      // a badge that is still there read as a failure for a moment.
      if (result.ok) setNote(success);
      onRepositoryChanged?.();
      return result;
    } catch (failure) {
      setNote(failureNote(failure, t('The operation failed.'), { repositoryId: repository.id }));
      await refreshOperation();
      return null;
    } finally { setWorking(false); }
  }, [reload, refreshOperation, onRepositoryChanged, repository.id]);

  /**
   * `git lfs pull`: downloads the LFS content of checked-out files in place of
   * their pointers. No ref moves, so nothing enters the Undo chain; it reaches
   * the network, so it can be cancelled.
   */
  const pullLfs = useCallback(async () => {
    setLfsPulling(true); setNote('');
    try {
      const result = await window.twig.pullLfs(repository.id);
      if (result.ok) setNote(t('Git LFS files downloaded.'));
      else { setNote({ text: tr(result.message), failed: !result.cancelled }); }
    } catch (failure) { setNote({ text: failureText(failure, t('git lfs pull failed.')), failed: true }); }
    finally {
      setLfsPulling(false);
      setLfs(await window.twig.getLfsStatus(repository.id).catch(() => null));
      onRepositoryChanged?.();
    }
  }, [repository.id, onRepositoryChanged]);

  /**
   * Bisect answers with the marks Git left behind, not with an operation state,
   * so it refreshes its own banner. Every step moves HEAD, which is why the
   * history is reloaded with it.
   */
  const performBisect = useCallback(async (step, oid = null) => {
    setWorking(true); setNote('');
    try {
      const result = await window.twig.runBisect(repository.id, step, oid);
      setBisect(result.bisect);
      if (!result.ok) { setNote({ text: tr(result.message) || t('BugHunter did not finish.'), failed: true }); }
      await reload();
      // As with every action: the note once the graph shows the new test commit.
      if (result.ok) setNote(step === 'start' ? t('🌱 BugHunter (bisect) started.') : step === 'reset' ? t('BugHunter ended.') : t`Revision marked ${step}.`);
      onRepositoryChanged?.();
    } catch (failure) {
      setNote({ text: failureText(failure, t('BugHunter failed.')), failed: true });
      await refreshOperation();
    } finally { setWorking(false); }
  }, [repository.id, reload, refreshOperation, onRepositoryChanged]);

  /**
   * Runs the automation pipelines bound to a Git event. For a `pre-*` event the
   * caller awaits this before touching Git: it resolves `true` when the
   * operation may proceed (nothing matched, everything passed, or the user chose
   * to bypass) and `false` when a pipeline blocked it. A `post-*` event is fired
   * and forgotten. An engine error never hard-blocks Git — it is surfaced in the
   * console and the operation continues.
   */
  const fireAutomation = useCallback(async (event, options, onDone) => {
    const phase = eventPhase(event);
    const run = ++executionRun.current;
    setExecution({ event, label: eventLabel(event), phase, steps: [], result: null, blocked: false, bypassed: false, options });
    try {
      const result = await window.twig.runAutomation(repository.id, event, options);
      setAutomationRefresh(value => value + 1);
      if (run !== executionRun.current) return;
      if (phase === 'post' || result.ran === false) { setExecution(null); onDone(true); return; }
      setExecution(current => current && { ...current, steps: result.steps, result: result.blocked ? 'blocked' : result.ok ? 'passed' : 'failed', blocked: result.blocked });
      if (result.blocked) return; // wait for a button
      setTimeout(() => { if (run === executionRun.current) { setExecution(null); onDone(true); } }, result.ok ? 900 : 1600);
    } catch {
      if (run !== executionRun.current) return;
      setExecution(null); setNote({ text: t('The automations could not run; the operation went ahead.'), failed: true }); onDone(true);
    }
  }, [repository.id]);

  const runAutomation = useCallback((event, options = {}) => new Promise(resolve => {
    gateResolver.current = resolve;
    void fireAutomation(event, options, proceed => { gateResolver.current = null; resolve(proceed); });
  }), [fireAutomation]);

  /** Wraps a history mutation with a pre-gate and a post-hook. */
  const performGated = useCallback(async (pre, post, run, success, options) => {
    if (pre && !(await runAutomation(pre, {}))) return null;
    const result = await perform(run, success, options);
    if (post && result?.ok !== false) void window.twig.runAutomation(repository.id, post, {}).then(() => setAutomationRefresh(value => value + 1)).catch(() => {});
    return result;
  }, [runAutomation, perform, repository.id]);

  const resolveGate = useCallback((proceed, bypass = false) => {
    const resolve = gateResolver.current;
    gateResolver.current = null;
    const current = execution;
    executionRun.current++;
    setExecution(null);
    if (bypass && current?.event) void window.twig.runAutomation(repository.id, current.event, { ...current.options, bypass: true }).then(() => setAutomationRefresh(value => value + 1)).catch(() => {});
    resolve?.(proceed || bypass);
  }, [execution, repository.id]);

  /** Stopping checks that are still running: the process ends, and a pre-gate holds its Git action back. */
  const cancelGate = useCallback(() => {
    void window.twig.cancelAutomation(repository.id).catch(() => {});
    setNote(execution?.phase === 'pre' ? t('The checks were stopped, so the Git action did not run.') : t('The checks were stopped.'));
    resolveGate(false);
  }, [execution, repository.id, resolveGate]);

  const rerunGate = useCallback(() => {
    if (!execution) return;
    void fireAutomation(execution.event, execution.options, proceed => {
      const resolve = gateResolver.current;
      gateResolver.current = null;
      resolve?.(proceed);
    });
  }, [execution, fireAutomation]);

  // Local commit marks never run Git and never touch history, so they update
  // their own state without a reload.
  const applyMark = useCallback(async (oid, color, noteText) => {
    try { setMarks(await window.twig.setMark(repository.id, oid, color, noteText)); }
    catch { setNote({ text: t('Could not save the mark.'), failed: true }); }
  }, [repository.id]);
  const removeMark = useCallback(async (oid) => {
    try { setMarks(await window.twig.clearMark(repository.id, oid)); }
    catch { setNote({ text: t('Could not remove the mark.'), failed: true }); }
  }, [repository.id]);

  const headBranch = repository.status?.branch?.name || null;
  const headOid = repository.status?.branch?.oid || null;
  // Moves whenever any local branch does — an agent committing in its worktree — so the Worktrees board reads again.
  const branchTips = useMemo(() => data.refs.filter(ref => ref.type === 'local').map(ref => ref.target).join(), [data.refs]);
  const dirty = (repository.status?.entries || []).some(entry => entry.kind === 'ordinary' || entry.kind === 'renamed');

  function openMenu(oid, x, y) {
    setWorktreeMenu(null); setRefMenu(null); setFileMenu(null);
    const commit = dataRef.current.commits.find(item => item.oid === oid) || search?.commits.find(item => item.oid === oid);
    if (!commit) return;
    // Right-clicking a commit that is part of a multi-selection keeps that
    // selection and offers the actions that act on all of it; right-clicking
    // anything else falls back to selecting just that commit.
    if (selectionSet.has(oid) && selection.length >= 2) {
      const commits = dataRef.current.commits.filter(item => selectionSet.has(item.oid));
      setMenu({ commit, x, y, multi: commits, onBranch: commits.every(item => headAncestors.has(item.oid)),
        someOnBranch: commits.some(item => headAncestors.has(item.oid)) });
    } else {
      choose(oid);
      setMenu({ commit, x, y, multi: null });
    }
  }

  function commitHandlers(commit) {
    const short = commit.oid.slice(0, 7);
    const target = headBranch || 'HEAD';
    return {
      createBranch: () => setDialog({
        type: 'name', title: t`Create a branch at ${short}`, label: t('Branch name'), placeholder: 'feature/short-description',
        confirmLabel: t('Create branch'), extra: t('Check it out straight away'),
        onConfirm: ({ name, checked }) => { const create = () => perform(() => window.twig.createBranch(repository.id, name, commit.oid, checked), t`Branch ${name} created.`, { select: commit.oid }); if (checked) void leavingDetached(create); else void create(); }
      }),
      createTag: () => setDialog({
        type: 'name', title: t`Create a tag at ${short}`, label: t('Tag name'), placeholder: 'v1.0.0',
        confirmLabel: t('Create tag'), withMessage: true,
        onConfirm: ({ name, message }) => perform(() => window.twig.createTag(repository.id, name, commit.oid, message), t`Tag ${name} created.`)
      }),
      checkoutBranch: name => confirmIfDirty({
        title: t`Check out ${name}`, command: ['checkout', name, '--'],
        consequence: t('Your uncommitted changes stay in the working tree, and Git will refuse the checkout if they conflict with that branch.'),
        confirmLabel: t('Check out'),
        run: () => performGated(null, 'post-checkout', () => window.twig.checkoutRef(repository.id, name, false), t`Checked out ${name}.`,
          { select: data.refs.find(ref => ref.type === 'local' && ref.name === name)?.target || null })
      }),
      checkoutCommit: () => confirmIfDirty({
        title: t`Check out ${short}`, command: ['checkout', '--detach', commit.oid, '--'],
        consequence: t('HEAD will be detached: new commits will belong to no branch until you create one.'),
        confirmLabel: t('Check out'),
        run: () => performGated(null, 'post-checkout', () => window.twig.checkoutRef(repository.id, commit.oid, true), t`Checked out ${short} with a detached HEAD.`, { select: commit.oid })
      }),
      merge: (name, noFf) => performGated('pre-merge-commit', 'post-merge', () => window.twig.mergeRevision(repository.id, name, noFf), t`Merged ${name} into ${target}.`),
      cherryPick: () => perform(() => window.twig.cherryPick(repository.id, commit.oid), t`Cherry-picked ${short}.`),
      revert: () => perform(() => window.twig.revertCommit(repository.id, commit.oid, commit.parents.length > 1 ? 1 : null), t`Reverted ${short}.`),
      rebase: () => confirmRebase(target, short, commit.oid),
      interactiveRebase: () => void openRebase(commit.oid),
      reword: () => void openReword(commit),
      reset: mode => {
        const run = () => perform(() => window.twig.resetTo(repository.id, mode, commit.oid), t`Reset ${target} to ${short}.`);
        // Soft and mixed keep every file, and Undo moves the branch back — but
        // only a dialog says which of the three this was before it runs.
        if (mode !== 'hard') {
          confirmWith(plans => plans.resetConfirm(target, short, mode, commit.oid, summary.staged.length > 0), run);
          return;
        }
        setDialog({
          type: 'confirm', title: t`Reset ${target} to ${short}`, command: ['reset', '--hard', commit.oid],
          consequence: t`Every uncommitted change in the working tree and the index is destroyed, and ${target} moves to ${short}. Commits left behind stay in the reflog for a while; uncommitted work does not.`,
          confirmLabel: t('Reset and discard changes'), onConfirm: run
        });
      },
      bisect: step => void performBisect(step, ['start', 'bad', 'good'].includes(step) ? commit.oid : null),
      mark: () => { choose(commit.oid); setDetail(true); },
      removeMark: () => void removeMark(commit.oid),
      copy: (text, done) => copyText(text, done),
      exportPatch: () => void exportPatches([commit.oid]),
      // Ref actions, mirroring the "Branches and tags" screen. Deletion has no
      // inverse, so every mutating one opens the §6.5 dialog first.
      renameBranch: name => setDialog({
        type: 'name', title: t`Rename ${name}`, label: t('New branch name'), placeholder: name, initialValue: name, confirmLabel: t('Rename branch'),
        onConfirm: ({ name: next }) => perform(() => window.twig.renameBranch(repository.id, name, next), t`Branch ${name} renamed to ${next}.`)
      }),
      setUpstream: ref => setDialog({
        type: 'upstream', branch: ref.name, current: ref.upstream || null,
        candidates: data.refs.filter(item => item.type === 'remote').map(item => item.name),
        onConfirm: value => perform(() => window.twig.setUpstream(repository.id, ref.name, value),
          value ? t`${ref.name} now tracks ${value}.` : t`${ref.name} no longer tracks anything.`)
      }),
      publishBranch: (name, remote) => setDialog({
        type: 'confirm', title: t`Publish ${name} to ${remote}`, command: pushRefCommand({ remote, ref: `refs/heads/${name}` }),
        consequence: t`${name} is pushed to ${remote} and becomes visible to everyone who fetches it. Nothing is force-pushed: if ${remote} has moved on, the push is refused.`,
        confirmLabel: t`Push to ${remote}`,
        onConfirm: () => perform(() => window.twig.pushRef(repository.id, remote, `refs/heads/${name}`, false), t`${name} pushed to ${remote}.`)
      }),
      deleteBranch: async name => {
        const result = await perform(() => window.twig.deleteBranch(repository.id, name, false), t`Branch ${name} deleted.`);
        if (result && result.ok === false) setDialog({
          type: 'confirm', title: t`Delete ${name} without checking`, command: ['branch', '-D', '--', name],
          consequence: t`Git refused to delete ${name} because it holds commits that are on no other branch. Deleting it anyway leaves those commits reachable only through the reflog, which expires.`,
          confirmLabel: t('Delete the branch anyway'),
          onConfirm: () => perform(() => window.twig.deleteBranch(repository.id, name, true), t`Branch ${name} force-deleted.`)
        });
      },
      checkoutRemote: ref => setDialog({
        type: 'name', title: t`Check out ${ref.name}`, label: t('Local branch name'),
        placeholder: ref.name.slice(ref.name.indexOf('/') + 1), confirmLabel: t('Create and check out'),
        onConfirm: ({ name }) => leavingDetached(() => performGated(null, 'post-checkout', () => window.twig.createBranch(repository.id, name, ref.target, true), t`Checked out ${name}.`, { select: ref.target }))
      }),
      deleteRemoteBranch: ref => {
        const split = splitRemoteRef(ref.fullName, remotes.map(item => item.name));
        if (!split) { setNote({ text: t('The remote of this branch is no longer configured. Reload the remotes first.'), failed: true }); return; }
        setDialog({
          type: 'confirm', title: t`Delete ${split.branch} on ${split.remote}`,
          command: pushRefCommand({ remote: split.remote, ref: split.ref, remove: true }),
          consequence: t`The branch is removed on ${split.remote} for everyone. Your local branches are untouched, and anyone who already fetched it keeps their copy until they prune.`,
          confirmLabel: t`Delete on ${split.remote}`,
          onConfirm: () => perform(() => window.twig.pushRef(repository.id, split.remote, split.ref, true), t`${ref.name} deleted on ${split.remote}.`)
        });
      },
      deleteTag: ref => setDialog({
        type: 'confirm', title: t`Delete tag ${ref.name}`, command: ['tag', '-d', '--', ref.name],
        consequence: t('The tag is removed locally. If it was already pushed, it stays on the remote until it is deleted there too.'),
        confirmLabel: t('Delete tag'),
        onConfirm: () => perform(() => window.twig.deleteTag(repository.id, ref.name), t`Tag ${ref.name} deleted.`)
      }),
      publishTag: (ref, remote) => setDialog({
        type: 'confirm', title: t`Publish ${ref.name} to ${remote}`, command: pushRefCommand({ remote, ref: `refs/tags/${ref.name}` }),
        consequence: t`The tag becomes visible to everyone who fetches ${remote}. A published tag is not meant to be moved afterwards.`,
        confirmLabel: t`Push to ${remote}`,
        onConfirm: () => perform(() => window.twig.pushRef(repository.id, remote, `refs/tags/${ref.name}`, false), t`${ref.name} pushed to ${remote}.`)
      }),
      deleteTagOnRemote: (ref, remote) => setDialog({
        type: 'confirm', title: t`Delete ${ref.name} on ${remote}`, command: pushRefCommand({ remote, ref: `refs/tags/${ref.name}`, remove: true }),
        consequence: t`The tag disappears from ${remote} for everyone. Clones that already fetched it keep their copy until they prune.`,
        confirmLabel: t`Delete on ${remote}`,
        onConfirm: () => perform(() => window.twig.pushRef(repository.id, remote, `refs/tags/${ref.name}`, true), t`${ref.name} deleted on ${remote}.`)
      })
    };
  }

  // A double-click on a branch checks it out: in the sidebar, on a badge in the
  // graph, or on a commit row whose branch is unambiguous. It goes through the
  // same handlers as the menu item, so a dirty tree still asks first.
  function checkoutOnDoubleClick(refs) {
    const choice = checkoutChoice(refs, { headBranch, locals: data.refs });
    if (choice.kind === 'none') { if (choice.reason) setNote(`${tr(choice.reason)}.`); return; }
    if (working) return;
    if (operation.kind !== 'none') { setNote(tr(finishFirst(operation.kind))); return; }
    const handlers = commitHandlers({ oid: choice.target || choice.ref.target, parents: [], subject: '', body: '' });
    if (choice.kind === 'branch') handlers.checkoutBranch(choice.name);
    else handlers.checkoutRemote(choice.ref);
  }

  function confirmIfDirty({ title, command, consequence, confirmLabel, run }) {
    void leavingDetached(() => {
      if (!dirty) { run(); return; }
      setDialog({ type: 'confirm', title, command, consequence, confirmLabel, onConfirm: run });
    });
  }

  /**
   * A checkout away from a detached HEAD that holds commits no branch, tag or
   * remote branch reaches asks first: afterwards they show only in the reflog.
   * Main counts them; with none, or HEAD on a branch, `run` goes ahead at once.
   */
  async function leavingDetached(run) {
    const oid = repository.status?.branch?.oid;
    if (!repository.status?.branch?.detached || !oid) { run(); return; }
    const count = await window.twig.countDetachedCommits(repository.id).catch(() => 0);
    if (!count) { run(); return; }
    setDialog({ type: 'leave-detached', count, oid, run });
  }
  function branchBeforeLeaving({ oid, run }) {
    setDialog({
      type: 'name', title: t`Create a branch at ${oid.slice(0, 7)}`, label: t('Branch name'), placeholder: 'feature/short-description',
      confirmLabel: t('Create branch'),
      onConfirm: async ({ name }) => {
        const result = await perform(() => window.twig.createBranch(repository.id, name, oid, false), t`Branch ${name} created.`);
        if (result?.ok) run();
      }
    });
  }

  // `done` is the whole sentence: "Path copied." takes its own gender in each language.
  function copyText(text, done) {
    void window.twig.copyText(text).then(() => setNote(done)).catch(() => setNote(t('Could not copy that.')));
  }

  /**
   * A sidebar ref's menu: the commit handlers aimed at the commit the ref
   * points to, plus what only makes sense for a ref — rebasing onto it,
   * comparing it with HEAD, branching or tagging from it by name.
   */
  function refHandlers(ref) {
    const base = commitHandlers({ oid: ref?.target || headOid || '', parents: [], subject: '', body: '' });
    const target = headBranch || 'HEAD';
    return {
      ...base,
      show: item => void jump(item.target),
      openWorktree: name => openWorktreeDialog(name),
      checkoutDetached: item => confirmIfDirty({
        title: t`Check out ${item.name}`, command: ['checkout', '--detach', item.target, '--'],
        consequence: t('HEAD will be detached: new commits will belong to no branch until you create one.'),
        confirmLabel: t('Check out'),
        run: () => performGated(null, 'post-checkout', () => window.twig.checkoutRef(repository.id, item.target, true), t`Checked out ${item.name} with a detached HEAD.`, { select: item.target })
      }),
      rebaseOnto: item => confirmRebase(target, item.name, item.target),
      // The same compare a drag-and-drop offers: the ref against HEAD, read-only.
      compare: item => {
        leaveCentre();
        selectionAnchor.current = item.target; jumpRequest.current++;
        setSelected(item.target); setSelection([]); setRange({ base: headOid, oid: item.target });
        setDetail(true); setDiff(null); setFileHistory(null); diffRequest.current++;
      },
      createBranchFrom: item => setDialog({
        type: 'name', title: t`Create a branch from ${item.name}`, label: t('Branch name'), placeholder: 'feature/short-description',
        confirmLabel: t('Create branch'), extra: t('Check it out straight away'),
        onConfirm: ({ name, checked }) => { const create = () => perform(() => window.twig.createBranch(repository.id, name, item.target, checked), t`Branch ${name} created.`, { select: item.target }); if (checked) void leavingDetached(create); else void create(); }
      }),
      createTagAt: () => base.createTag(),
      createBranchAtHead: () => commitHandlers({ oid: headOid, parents: [] }).createBranch(),
      createTagAtHead: () => commitHandlers({ oid: headOid, parents: [] }).createTag(),
      fetch: () => void perform(() => window.twig.runSync(repository.id, 'fetch-prune', null), t('Fetched.')),
      manage: () => choose('branches'),
      copy: copyText
    };
  }

  /**
   * A file row's menu. Opening and revealing go through main, which resolves
   * the path inside this repository's working tree and picks the editor from
   * its own setting; a refusal (the file is gone, it would run as a program,
   * the editor is not installed) is a note, and only a launch that actually
   * failed points at the console, where it is journaled.
   */
  const fileHandlers = {
    openInEditor: async path => {
      try {
        const result = await window.twig.openInEditor(repository.id, path);
        setNote(result.ok ? t`Opened ${path} in ${result.editor}.` : { text: tr(result.message), failed: result.reason === 'failed' });
      } catch { setNote(t('Could not open that file.')); }
    },
    reveal: async path => {
      try {
        const result = await window.twig.revealFile(repository.id, path);
        if (result.missing) {
          setNote(result.shown === '.' ? t`${path} is not in the working tree; showing the repository folder instead.`
            : t`${path} is not in the working tree; showing ${result.shown} instead.`);
        }
      } catch { setNote(t('Could not show that file.')); }
    },
    copyPath: path => copyText(path, t('Path copied.')),
    copyFullPath: path => copyText(absolutePath(repository.path, path), t('Full path copied.')),
    fileHistory: path => void openFileHistory(path),
    blame: (path, oid) => openBlame(path, oid)
  };

  /**
   * Rewording the tip is `commit --amend`, which touches nothing but HEAD, so
   * it is offered straight away. An older commit is rewritten the way Git
   * rewrites history — by replaying the range — so the commits Git would
   * replay are read first: the dialog can then say how many of them change
   * their object id, and a commit that is not on the current branch is refused
   * before the user writes a message for nothing.
   */
  async function openReword(commit) {
    const short = commit.oid.slice(0, 7);
    const initial = [commit.subject, commit.body].filter(Boolean).join('\n\n');
    const dialogFor = (command, consequence, confirmLabel, onConfirm) => setDialog({
      type: 'message', title: t`Reword ${short}`, label: t('Commit message'),
      initial, command, consequence, confirmLabel, onConfirm
    });
    if (headOid === commit.oid) {
      dialogFor(['commit', '--amend', '--only', '--file=-'],
        t`${short} gets a new object id. Its changes stay exactly as they are, and whatever is staged is left out of it. If the commit is already pushed, the remote will only accept it after a force push.`,
        t('Rewrite the message'),
        text => performGated(null, 'post-rewrite', () => window.twig.rewordCommit(repository.id, commit.oid, text), t('Message rewritten.')));
      return;
    }
    setWorking(true); setNote('');
    try {
      const parent = commit.parents[0];
      const commits = await window.twig.getRebaseCandidates(repository.id, parent);
      if (!commits.some(item => item.oid === commit.oid)) {
        throw new Error(headBranch ? t`${short} is not on ${headBranch}. Check out the branch that contains it first.`
          : t`${short} is not on the current HEAD. Check out the branch that contains it first.`);
      }
      const replayed = commits.length - 1;
      dialogFor(['rebase', '--interactive', parent],
        replayed === 1
          ? t`${short} and the one commit after it get new object ids; their changes are replayed unchanged. If any of them is already pushed, the remote will only accept them after a force push.`
          : tn(replayed, '{short} and the {n} commit after it get new object ids; their changes are replayed unchanged. If any of them is already pushed, the remote will only accept them after a force push.',
            '{short} and the {n} commits after it get new object ids; their changes are replayed unchanged. If any of them is already pushed, the remote will only accept them after a force push.', { short }),
        t('Rewrite and replay'),
        text => performGated('pre-rebase', 'post-rewrite', () => window.twig.rebaseOnto(repository.id, parent, buildRewordPlan(commits, commit.oid, text)), t('Message rewritten.')));
    } catch (failure) {
      setNote({ text: failureText(failure, t('Could not read the commits to replay.')), failed: true });
    } finally { setWorking(false); }
  }

  /**
   * Squashing a run of adjacent commits is an interactive rebase: the range
   * Git would replay is read first so the dialog can name the exact base, and
   * a selection that turns out not to be on the current branch is refused
   * before the user writes a message for nothing — the same shape as rewording
   * an older commit.
   */
  async function openSquash(selectedCommits) {
    const ordered = [...selectedCommits].reverse(); // oldest first, the order Git replays
    const base = ordered[0].parents[0];
    const count = selectedCommits.length;
    const combined = ordered.map(commit => [commit.subject, commit.body].filter(Boolean).join('\n\n')).filter(Boolean).join('\n\n');
    setWorking(true); setNote('');
    try {
      const commits = await window.twig.getRebaseCandidates(repository.id, base);
      const oids = ordered.map(commit => commit.oid);
      if (!oids.every(oid => commits.some(item => item.oid === oid))) {
        throw new Error(headBranch ? t`These commits are not all on ${headBranch}. Check out the branch that contains them first.`
          : t('These commits are not all on the current HEAD. Check out the branch that contains them first.'));
      }
      const after = commits.length - count;
      setDialog({
        type: 'message', title: tn(count, 'Squash {n} commit into one', 'Squash {n} commits into one'), label: t('Message for the squashed commit'),
        initial: combined, allowUnchanged: true,
        command: ['rebase', '--interactive', base.slice(0, 7)],
        consequence: after === 0
          ? tn(count, 'The {n} selected commit melts into one new commit with a new object id. If any of them is already pushed, the remote will only accept the result after a force push.',
            'The {n} selected commits melt into one new commit with a new object id. If any of them is already pushed, the remote will only accept the result after a force push.')
          : after === 1
            ? tn(count, 'The {n} selected commit melts into one new commit with a new object id; the one commit after it is replayed unchanged. If any of them is already pushed, the remote will only accept the result after a force push.',
              'The {n} selected commits melt into one new commit with a new object id; the one commit after them is replayed unchanged. If any of them is already pushed, the remote will only accept the result after a force push.')
            : tn(after, 'The {count} selected commits melt into one new commit with a new object id; the {n} commit after them is replayed unchanged. If any of them is already pushed, the remote will only accept the result after a force push.',
              'The {count} selected commits melt into one new commit with a new object id; the {n} commits after them are replayed unchanged. If any of them is already pushed, the remote will only accept the result after a force push.', { count }),
        confirmLabel: t('Squash and replay'),
        onConfirm: text => performGated('pre-rebase', 'post-rewrite',
          () => window.twig.rebaseOnto(repository.id, base, buildSquashPlan(commits, oids, text)),
          tn(count, 'Squashed {n} commit into one.', 'Squashed {n} commits into one.'))
      });
    } catch (failure) {
      setNote({ text: failureText(failure, t('Could not read the commits to squash.')), failed: true });
    } finally { setWorking(false); }
  }

  // Worktrees and submodules open as tabs of their own; App switches to them.
  const [toolsRefresh, setToolsRefresh] = useState(0);
  function openWorktreeDialog(branch = null, agent = false) { setDialog({ type: 'worktree', branch, agent }); }
  async function openTab(open) {
    setNote('');
    try { onOpenWorkspace?.(await open()); }
    catch (failure) { setNote(failureText(failure, t('Could not open it as a tab.'))); }
  }
  async function createWorktree(request) {
    setWorking(true); setNote('');
    try {
      const result = await window.twig.addWorktree(repository.id, request);
      if (!result.ok) { setNote({ text: tr(result.message), failed: true }); return; }
      setToolsRefresh(value => value + 1);
      if (request.create) void reload();
      // An agent's worktree stays on the board, where its card copies the command that starts the agent.
      if (result.agent) {
        setNote(result.excluded
          ? t`Agent worktree created in ${result.path} on ${request.branch}. ${result.excluded} added to .git/info/exclude. Copy its command on the board to start the agent.`
          : t`Agent worktree created in ${result.path} on ${request.branch}. Copy its command on the board to start the agent.`);
        return;
      }
      setNote(t`Worktree for ${request.branch} created in ${result.path}.`);
      onOpenWorkspace?.(result.workspace);
    } catch (failure) { setNote({ text: failureText(failure, t('Could not add the worktree.')), failed: true }); }
    finally { setWorking(false); }
  }

  /** `git format-patch` of the given commits (oldest first) into one file the save dialog names. */
  async function exportPatches(oids) {
    setNote('');
    try {
      const result = await window.twig.exportPatches(repository.id, oids);
      if (result.cancelled) return;
      if (result.ok) {
        setNote(result.count === 1 ? t`Patch saved to ${result.path}.`
          : tn(result.count, '{n} patch saved to {path}.', '{n} patches saved to {path}.', { path: result.path }));
      } else { setNote({ text: tr(result.message), failed: true }); }
    } catch (failure) { setNote({ text: failureText(failure, t('Could not export the patch.')), failed: true }); }
  }

  /** Pick a patch file in the native dialog; main says what it holds before anything runs. */
  async function openPatch() {
    setNote('');
    try {
      const patch = await window.twig.choosePatch(repository.id);
      if (!patch) return;
      if (patch.invalid) { setNote(`${patch.name}: ${tr(patch.reason)}`); return; }
      setDialog({ type: 'patch', patch });
    } catch (failure) { setNote(failureText(failure, t('Could not read that file.'))); }
  }

  /**
   * Cherry-pick or revert of a multi-selection, one sequencer run. The graph
   * lists commits newest first; a pick replays them oldest first, the order
   * they were made in, and a revert undoes them newest first.
   */
  function openPickMany(kind, commits) {
    const oids = commits.map(commit => commit.oid);
    const ordered = kind === 'cherry-pick' ? [...oids].reverse() : oids;
    const count = commits.length;
    const target = headBranch || 'HEAD';
    const title = kind === 'cherry-pick' ? tn(count, 'Cherry-pick {n} commit', 'Cherry-pick {n} commits') : tn(count, 'Revert {n} commit', 'Revert {n} commits');
    setDialog({
      type: 'confirm', danger: false,
      title,
      command: kind === 'cherry-pick' ? ['cherry-pick', ...ordered] : ['revert', '--no-edit', ...ordered],
      consequence: kind === 'cherry-pick'
        ? tn(count, '{n} new commit is made on {target}, oldest first, with the same changes and messages. If one conflicts, Git stops there and the banner offers Continue, Skip and Abort.',
          '{n} new commits are made on {target}, oldest first, with the same changes and messages. If one conflicts, Git stops there and the banner offers Continue, Skip and Abort.', { target })
        : tn(count, '{n} new commit is made on {target}, each undoing one selected commit, newest first. Nothing is removed from history. If one conflicts, Git stops there and the banner offers Continue, Skip and Abort.',
          '{n} new commits are made on {target}, each undoing one selected commit, newest first. Nothing is removed from history. If one conflicts, Git stops there and the banner offers Continue, Skip and Abort.', { target }),
      confirmLabel: title,
      onConfirm: () => void perform(() => (kind === 'cherry-pick' ? window.twig.cherryPickMany : window.twig.revertMany)(repository.id, ordered),
        kind === 'cherry-pick' ? tn(count, 'Cherry-picked {n} commit.', 'Cherry-picked {n} commits.') : tn(count, 'Reverted {n} commit.', 'Reverted {n} commits.'))
    });
  }

  /**
   * Abort, Skip, a plain rebase, a soft or mixed reset and putting a conflict
   * back ask first. Their words are a chunk of their own, loaded on the first
   * ask: the main bundle is at Vite's limit.
   */
  function confirmWith(build, onConfirm) {
    import('../ops/confirm-plans.js').then(plans => setDialog({ ...build(plans), onConfirm }))
      .catch(failure => setNote({ text: failureText(failure, t('The operation failed.')), failed: true }));
  }
  function confirmRebase(target, onto, oid) {
    confirmWith(plans => plans.rebaseConfirm(target, onto, oid),
      () => performGated('pre-rebase', 'post-rewrite', () => window.twig.rebaseOnto(repository.id, oid, null), t`Rebased ${target} onto ${onto}.`));
  }
  function confirmStep(step) {
    const kind = operation.kind;
    const run = () => perform(() => window.twig.runSequencer(repository.id, kind, step), tr(stepNote(kind, step)));
    if (step === 'continue') { void run(); return; }
    confirmWith(plans => plans.stepConfirm(operation, step, unsaved), run);
  }
  function confirmRestoreConflict(file) {
    confirmWith(plans => plans.restoreConflictConfirm(file), async () => {
      const result = await perform(() => window.twig.restoreConflict(repository.id, file), t`${file} is in conflict again.`);
      if (result && !result.ok) setNote({ text: tr(result.message) || t('The operation did not finish.'), failed: true });
    });
  }

  async function openRebase(oid) {
    setWorking(true); setNote('');
    try {
      const commits = await window.twig.getRebaseCandidates(repository.id, oid);
      setDialog({ type: 'rebase', oid, commits });
    } catch (failure) {
      setNote({ text: failureText(failure, t('Could not read the commits to rebase.')), failed: true });
    } finally { setWorking(false); }
  }

  useEffect(() => {
    let alive = true;
    if (!isCommitSelection(selected)) { setCommitState({ commit: null, loading: false, error: '' }); return; }
    setCommitState({ commit: null, loading: true, error: '' });
    const timer = setTimeout(() => {
      Promise.all([window.twig.getCommit(repository.id, selected), range ? window.twig.compareCommits(repository.id, range.base, range.oid) : Promise.resolve(null)])
        .then(([commit, files]) => { if (alive) setCommitState({ commit: files ? { ...commit, files } : commit, loading: false, error: '' }); })
        .catch(() => { if (alive) setCommitState({ commit: null, loading: false, error: t('Could not read this commit.') }); });
    }, 100);
    return () => { alive = false; clearTimeout(timer); };
  }, [selected, repository.id, range]);

  // Whatever a click in the sidebar picks has to be seen, so blame and the
  // conflict editor make room for it. Neither loses anything: blame reopens from
  // its file, and unsaved conflict edits stay in their draft.
  const leaveCentre = useCallback(() => { setConflict(null); setBlame(null); setBlameSel(null); }, []);
  const choose = useCallback((oid, mods = {}) => {
    const { shift = false, toggle = false } = typeof mods === 'boolean' ? { shift: mods } : mods;
    jumpRequest.current++;
    leaveCentre();
    const commits = dataRef.current.commits;
    const known = new Map(commits.map((commit, index) => [commit.oid, index]));
    const isCommit = isCommitSelection(oid) && known.has(oid);

    if (isCommit && toggle) {
      // Cmd/Ctrl-click adds or removes one commit from the selection.
      const base = selection.length ? selection : (known.has(selected) ? [selected] : []);
      const next = new Set(base);
      if (next.has(oid)) next.delete(oid); else next.add(oid);
      const ordered = commits.filter(commit => next.has(commit.oid)).map(commit => commit.oid);
      setSelection(ordered.length > 1 ? ordered : []);
      setRange(null);
      selectionAnchor.current = oid;
      setSelected(oid);
    } else if (isCommit && shift) {
      // Shift-click sweeps a contiguous run from the anchor.
      const anchorOid = known.has(selectionAnchor.current) ? selectionAnchor.current : (known.has(selected) ? selected : oid);
      const a = known.get(anchorOid);
      const b = known.get(oid);
      const [lo, hi] = a <= b ? [a, b] : [b, a];
      const ordered = commits.slice(lo, hi + 1).map(commit => commit.oid);
      setSelection(ordered.length > 1 ? ordered : []);
      // Exactly two commits keep the side-by-side compare the panel has always shown.
      setRange(ordered.length === 2 ? { base: anchorOid, oid } : null);
      setSelected(oid);
    } else {
      setSelection([]);
      setRange(null);
      selectionAnchor.current = isCommit ? oid : null;
      setSelected(oid);
    }
    setDetail(true); setDiff(null); setFileHistory(null); diffRequest.current++;
  }, [selected, selection, leaveCentre]);
  // Back to history returns to where the person was before the screen — the
  // commit (or uncommitted changes, or a worktree row) and its place in the
  // graph — and only falls back to the newest commit when that one is gone.
  const lastPlace = useRef(null);
  useEffect(() => { if (selected && !SCREENS.includes(selected)) lastPlace.current = selected; }, [selected]);
  const backToHistory = useCallback(() => {
    const place = lastPlace.current;
    if (isCommitSelection(place) && dataRef.current.oids.has(place)) {
      choose(place);
      setReveal(previous => ({ oid: place, seq: (previous?.seq || 0) + 1 }));
    } else if (place && !isCommitSelection(place)) choose(place);
    else choose(dataRef.current.commits[0]?.oid || null);
  }, [choose]);
  // A selection made in the graph lets the sidebar close what it kept open.
  const selectInGraph = useCallback((oid, options) => { setTreeKept(NO_KEYS); choose(oid, options); }, [choose]);

  async function jump(oid) {
    const request = ++jumpRequest.current;
    setError('');
    // A reload that starts mid-jump (the watcher, a regained focus) replaces
    // the pages being read: wait for it and go on from its pages instead of
    // silently giving up.
    for (;;) {
      if (reloading.current) await reloading.current.catch(() => {});
      if (jumpRequest.current !== request) return;
      if (dataRef.current.oids.has(oid)) { choose(oid); setReveal(previous => ({ oid, seq: (previous?.seq || 0) + 1 })); return; }
      if (dataRef.current.nextSkip === null) break;
      const epoch = generation.current;
      const more = await loadMore(JUMP_PAGE_SIZE);
      if (jumpRequest.current !== request) return;
      if (!more && generation.current === epoch && !reloading.current) break;
    }
    setError(t('This commit is not in the loaded repository history. Refresh to update it.'));
  }
  async function openFile(file) {
    const request = ++diffRequest.current;
    setFileHistory(null);
    const source = { kind: 'commit', oid: selected, base: range?.base || null };
    setDiff({ file, loading: true });
    try {
      const result = await window.twig.getFileDiff(repository.id, selected, file, range?.base || null);
      if (request === diffRequest.current) setDiff({ file, source, ...result, loading: false });
    } catch { if (request === diffRequest.current) setDiff({ file, error: t('Could not read the diff. Show output in the console.'), loading: false }); }
  }
  /**
   * The read-only diff of an uncommitted file, opened from its row in the
   * panel. An untracked file has no diff until Git tracks it, and tracking is a
   * mutation, so this says so instead of running `git add -N` unasked — the
   * staging screen is where that choice is made.
   */
  async function openWorktreeFile(file, section) {
    const request = ++diffRequest.current;
    setFileHistory(null);
    const source = { kind: section };
    if (section === 'untracked') {
      setDiff({ file: file.path, section, source, loading: false,
        note: t('Untracked — Git has no diff for this file until it is added. Open staging to add it.') });
      return;
    }
    setDiff({ file: file.path, section, loading: true });
    try {
      const result = await window.twig.getWorktreeDiff(repository.id, file.path, section === 'staged');
      if (request === diffRequest.current) setDiff({ file: file.path, section, source, patch: result.text, binary: result.binary, loading: false });
    } catch { if (request === diffRequest.current) setDiff({ file: file.path, section, error: t('Could not read the diff. Show output in the console.'), loading: false }); }
  }
  /** A file from a worktree chosen in the graph: what that worktree changed in it since it left the base. */
  async function openWorktreeChange(folder, file) {
    const request = ++diffRequest.current;
    setFileHistory(null);
    setDiff({ file: file.path, worktree: folder, loading: true });
    try {
      const result = await window.twig.getWorktreeFileDiff(repository.id, folder, file.path, file.untracked);
      if (request === diffRequest.current) setDiff({ file: file.path, worktree: folder, binary: file.binary, ...result, loading: false });
    } catch (failure) { if (request === diffRequest.current) setDiff({ file: file.path, worktree: folder, error: failureText(failure, t('Could not read this diff.')), loading: false }); }
  }
  async function openFileHistory(path) {
    const request = ++diffRequest.current;
    setDiff(null);
    setFileHistory({ path, loading: true });
    try {
      const { commits } = await window.twig.getFileHistory(repository.id, path);
      if (request === diffRequest.current) setFileHistory({ path, commits, loading: false });
    } catch { if (request === diffRequest.current) setFileHistory({ path, error: t('Could not read this file’s history. Show output in the console.'), loading: false }); }
  }
  /**
   * Opens blame for a committed version of a file. `oid` is always a real
   * commit id (the one the panel or the file-history row was showing), so the
   * blamed content is that commit's, never the working tree's.
   */
  function openBlame(path, oid) {
    if (!path || typeof oid !== 'string' || !/^[0-9a-f]{7,64}$/i.test(oid)) return;
    diffRequest.current++;
    setDiff(null); setFileHistory(null); setDetail(true);
    setBlameSel(null);
    setBlame({ path, oid, line: 1 });
  }
  function closeBlame() { setBlame(null); setBlameSel(null); }
  async function openHistoryDiff(commit) {
    const request = ++diffRequest.current;
    const file = commit.path || fileHistory.path;
    const oid = commit.oid;
    setDetail(true);
    setDiff({ file, oid, loading: true });
    try {
      const result = await window.twig.getFileDiff(repository.id, oid, file, null);
      if (request === diffRequest.current) setDiff({ file, oid, source: { kind: 'commit', oid, base: null }, ...result, loading: false });
    } catch { if (request === diffRequest.current) setDiff({ file, oid, error: t('Could not read the diff. Show output in the console.'), loading: false }); }
  }
  // What is staged, changed and untracked, split from the status the workspace
  // already holds: the row in the graph and its details panel both read this,
  // and neither of them runs Git to get it.
  const statusEntries = repository.status?.entries;
  const summary = useMemo(() => summarizeStatus(statusEntries), [statusEntries]);
  // Committing or stashing empties the working tree, and with it the row this
  // panel describes; the selection follows the row off the graph instead of
  // leaving an empty panel behind.
  // A repository with no commit yet has nothing else to show, so the same panel
  // opens by itself: it is where the first commit starts.
  const unborn = Boolean(repository.status?.branch) && !headOid;
  useEffect(() => {
    if (unborn) setSelected(current => current ?? UNCOMMITTED);
    else if (summary.paths === 0) setSelected(current => (current === UNCOMMITTED ? dataRef.current.commits[0]?.oid || null : current));
  }, [summary.paths, unborn]);
  // A stash that did not apply cleanly leaves conflicts and no operation for Git
  // to name, so the status says what the banner has to show.
  const conflicted = useMemo(() => summary.unstaged.filter(file => file.status === 'U').map(file => file.path), [summary]);
  const bannerState = useMemo(() => (operation.kind === 'none' && conflicted.length
    ? { ...IDLE, kind: 'conflict', conflicts: conflicted } : operation), [operation, conflicted]);
  useEffect(() => {
    if (!operationReady) return;
    pruneConflictDrafts(repository.id, [...operation.conflicts, ...conflicted]);
    readUnsaved();
  }, [operationReady, operation.conflicts, conflicted, repository.id, readUnsaved]);

  /**
   * Staging straight from the uncommitted panel. It runs the very channels the
   * staging screen runs — no new IPC, no new Git path — and then re-reads the
   * status the panel is drawn from. History is deliberately left alone: moving
   * a file in or out of the index moves no commit and no ref, so a `reload()`
   * would only throw away whatever is open for nothing. The diff on screen is
   * re-read instead, because staging is exactly what moves a file between the
   * two sides it can be read from.
   */
  async function runStaging(action, describe) {
    if (staging) return;
    setStaging(true); setStagingError('');
    try {
      const outcome = await action();
      await onRepositoryChanged?.();
      const open = diffRef.current;
      if (open?.section) await openWorktreeFile({ path: open.file }, open.section);
      setNote(describe(outcome));
    } catch (failure) {
      setStagingError(failureNote(failure, t('Git refused this operation.'), { repositoryId: repository.id }));
    } finally { setStaging(false); }
  }
  const conflicts = conflictCount(summary);
  const stageReason = toolbarBusyReason || (staging ? t('Git is working') : undefined)
    || (working ? t('Git is working') : undefined);
  /**
   * A bulk action is refused where the per-file buttons still work, exactly as
   * on the staging screen: `git add` on a conflicted file would mark it
   * resolved unseen, and unstaging everything is a mixed reset, which deletes
   * the marker of a merge, rebase, cherry-pick or revert and so cancels it.
   * Main refuses both too; the disabled button says why before the click.
   */
  const stageAllReason = stageReason
    || (conflicts ? tn(conflicts, 'Resolve the conflict first', 'Resolve the conflicts first') : undefined);
  const unstageAllReason = stageAllReason
    || (operation.kind !== 'none' ? tr(finishFirst(operation.kind)) : undefined);
  const stagingActions = {
    busy: staging,
    reasons: { stage: stageReason, unstage: stageReason, stageAll: stageAllReason, unstageAll: unstageAllReason,
      discardAll: stageAllReason,
      // Main refuses these too; the disabled button says why before the click.
      discard: (file, section) => stageReason
        || (file.status === 'U' ? t('Resolve the conflict first') : undefined)
        || (section === 'unstaged' && file.status === 'A' ? t('Only marked for tracking (git add -N): unstage it first') : undefined) },
    // Discarding always asks first (§6.5), then runs like staging does: the
    // status is re-read and the open diff refreshed, history is left alone.
    discard: (file, section) => setDialog({ type: 'confirm',
      ...discardDialog({ kind: section === 'untracked' ? 'untracked' : 'file', path: file.path }),
      onConfirm: () => void runStaging(() => window.twig.discardFile(repository.id, file.path, section),
        () => (section === 'untracked' ? t`Deleted ${file.path}. Undo brings it back.` : t`Discarded changes to ${file.path}. Undo brings them back.`)) }),
    discardAll: scope => setDialog({ type: 'confirm',
      ...discardDialog({ kind: scope === 'untracked' ? 'untracked-all' : 'tracked', paths: (scope === 'untracked' ? summary.untracked : summary.unstaged).map(file => file.path) }),
      onConfirm: () => void runStaging(() => window.twig.discardAll(repository.id, scope),
        outcome => (scope === 'untracked'
          ? tn(outcome.count, 'Deleted {n} untracked file. Undo brings them back.', 'Deleted {n} untracked files. Undo brings them back.')
          : tn(outcome.count, 'Discarded changes to {n} file. Undo brings them back.', 'Discarded changes to {n} files. Undo brings them back.'))) }),
    stage: file => void runStaging(() => window.twig.stageFile(repository.id, file.path), () => t`Staged ${file.path}.`),
    unstage: file => void runStaging(
      () => window.twig.unstageFile(repository.id, file.path, Boolean(repository.status?.branch?.unborn)),
      () => t`Unstaged ${file.path}.`),
    // `only`: the files a filter left on screen; null is the whole section.
    stageAll: (scope, only = null) => void runStaging(() => window.twig.stageAll(repository.id, scope, only),
      count => (scope === 'untracked' ? tn(count, 'Staged {n} new path.', 'Staged {n} new paths.') : tn(count, 'Staged {n} file.', 'Staged {n} files.'))),
    unstageAll: (only = null) => void runStaging(() => window.twig.unstageAll(repository.id, only),
      count => tn(count, 'Unstaged {n} file.', 'Unstaged {n} files.')),
    // A .gitignore rule is an edit to one file, not a Git command: it runs like
    // staging (status re-read, history left alone) and Undo takes it back out.
    ignore: (file, choice) => void runStaging(() => window.twig.addIgnoreRule(repository.id, file.path, choice.kind),
      outcome => (!outcome.ok ? tr(outcome.message)
        : outcome.stillShown ? t`Added ${outcome.pattern} to .gitignore, but a later rule still shows ${file.path}.`
          : outcome.created ? t`Added ${outcome.pattern} to .gitignore (new file). Undo takes it back out.`
            : t`Added ${outcome.pattern} to .gitignore. Undo takes it back out.`))
  };
  const dropReason = toolbarBusyReason || (working ? t('Git is working') : undefined)
    || (!operationReady ? t('Repository state is not verified yet. Refresh first.') : undefined)
    || (operation.kind !== 'none' ? tr(finishFirst(operation.kind)) : undefined)
    || (bisect.active ? t('Finish BugHunter first') : undefined)
    || (summary.paths ? t('Commit or stash your changes first') : undefined);
  async function selectDropAction(action, source, target) {
    if (action.key === 'compare') {
      leaveCentre();
      selectionAnchor.current = source.oid; jumpRequest.current++;
      setSelected(source.oid); setRange({ base: target.oid, oid: source.oid });
      setDetail(true); setDiff(null); setFileHistory(null); diffRequest.current++;
      return;
    }
    if (dropReason) return;
    setWorking(true);
    try {
      const commit = ['cherry-pick', 'revert'].includes(action.key) ? await window.twig.getCommit(repository.id, source.oid) : null;
      setDropDialog({ title: tr(action.text), parents: commit?.parents || [],
        request: { action: action.key, source, target, head: { oid: headOid, branch: headBranch || null }, mainline: null } });
    } catch { setNote(t('Could not read the dragged commit. Refresh and try again.')); }
    finally { setWorking(false); }
  }
  const screen = SCREENS.includes(selected) ? selected : null;
  // The other worktrees: rows and lanes in the graph, marks on their branches. Not read
  // behind a screen (the Worktrees one reads its own) or in a tab nobody is looking at.
  const [refreshPresses, setRefreshPresses] = useState(0);
  const worktreeBoard = useGraphWorktrees({ repositoryId: repository.id, enabled: active && !screen && !repository.blocked, tips: branchTips, refresh: `${refreshRequest}:${refreshPresses}` });
  const worktreeBranches = useMemo(() => branchWorktrees(worktreeBoard.worktrees), [worktreeBoard]);
  const worktreeFolder = selectedFolder(selected);
  const worktreeCard = worktreeFolder ? worktreeBoard.worktrees.find(entry => entry.path === worktreeFolder) ?? null : null;
  // A worktree removed elsewhere takes its selection with it, as a clean tree does "Uncommitted changes".
  useEffect(() => {
    if (worktreeFolder && !worktreeCard) setSelected(dataRef.current.commits[0]?.oid || null);
  }, [worktreeFolder, worktreeCard]);
  const [boardFocus, setBoardFocus] = useState(null);
  const [boardCompare, setBoardCompare] = useState(null);
  const uncommitted = selected === UNCOMMITTED;
  const hunterCommit = !screen && !range ? data.commits[indexMap.get(selected)] : null;
  const hunterReason = toolbarBusyReason || (working ? t('Git is working') : undefined)
    || (!operationReady ? t('Repository state is not verified yet. Refresh to check it.') : undefined)
    || (bisect.active ? t('BugHunter is already running. Use the panel below.') : undefined)
    || (operation.kind !== 'none' ? tr(finishFirst(operation.kind)) : undefined)
    || (dirty || bannerState.conflicts.length > 0 ? t('Commit or stash your changes first') : undefined)
    || (loading ? t('History is loading') : undefined)
    || (!data.commits.length ? t('This repository has no commits to search') : undefined)
    || (!hunterCommit ? t('Select a commit with the bug in the history first') : undefined);
  // The sidebar filters refs by name only when the search is about names and
  // messages; an author or a code fragment says nothing about branch names.
  const sidebarFilter = useDeferredValue(filter);
  const refSections = useMemo(() => {
    const needle = searchMode === 'message' ? sidebarFilter.toLowerCase() : '';
    return Object.fromEntries(['local', 'remote', 'tag'].map(type => {
      const all = data.refs.filter(ref => ref.type === type);
      const shown = needle ? all.filter(ref => ref.name.toLowerCase().includes(needle)) : all;
      return [type, { count: all.length, matches: shown.length, root: buildRefTree(shown) }];
    }));
  }, [data.refs, sidebarFilter, searchMode]);
  // Sidebar tree: closed by default, opened down to the selected ref.
  const selectedNames = useMemo(() => selectedRefNames(data.refs, isCommitSelection(selected) ? selected : null, pickedRef), [data.refs, selected, pickedRef]);
  const selectedKey = selectedNames.join('\n');
  const revealed = useMemo(() => revealedKeys(data.refs, selectedNames), [data.refs, selectedNames]);
  const treeShown = useMemo(() => treeKept.size ? new Set([...revealed, ...treeKept]) : revealed, [revealed, treeKept]);
  const filtering = searchMode === 'message' && sidebarFilter.trim() !== '';
  const tree = useMemo(() => ({
    selected: new Set(selectedNames),
    isOpen: key => isOpen(key, { manual: treeOpen, revealed: treeShown, filtering }),
    toggle: (key, open) => setTreeOpen(current => new Map(current).set(key, open))
  }), [selectedNames, treeOpen, treeShown, filtering]);
  // A new selection opens its folders even if they were closed by hand, and
  // scrolls the sidebar (only the sidebar) to show the ref.
  useEffect(() => {
    if (!selectedKey) return;
    setTreeOpen(current => forgetRevealed(current, revealed));
    const frame = requestAnimationFrame(() => {
      const box = sectionsRef.current;
      const item = box?.querySelector('.real-branch.selected-ref');
      if (!item) return;
      const top = item.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
      if (top < box.scrollTop) box.scrollTop = top;
      else if (top + item.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top + item.offsetHeight - box.clientHeight;
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new selection moves the tree
  }, [selectedKey]);
  const headRef = headBranch ? data.refs.find(ref => ref.type === 'local' && ref.name === headBranch) || null : null;
  // The branch under CURRENT BRANCH in the toolbar was clicked: show HEAD in
  // the history the way a click on it in the sidebar does, out of a search or
  // another screen. `revealHead` counts the clicks, so each one goes there again.
  useEffect(() => {
    if (!revealHead || !headOid) return;
    setFilter('');
    if (headRef) pickRef(headRef);
    setTreeKept(NO_KEYS);
    void jump(headOid);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new click moves the view
  }, [revealHead]);
  // The Branch button in the toolbar: the same dialog as Create branch here…,
  // at the commit selected in the history, or at HEAD.
  useEffect(() => {
    if (!branchRequest) return;
    const oid = isCommitSelection(selected) && dataRef.current.oids.has(selected) ? selected : headOid;
    if (oid) commitHandlers({ oid, parents: [] }).createBranch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new click opens it
  }, [branchRequest]);
  // The page-reload key: what is open stays open, as with any refresh not asked for by a button.
  useEffect(() => {
    if (!refreshRequest) return;
    void reload({ keepView: true }); void refreshOperation(); onRepositoryChanged?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new press refreshes
  }, [refreshRequest]);
  const headInfo = { branch: headBranch, oid: headOid, detached: Boolean(repository.status?.branch?.detached) };
  // Narrow (a small window, or zoomed in) the panel would leave the graph a sliver,
  // so it waits for the button instead of following every selection.
  const narrow = useMediaQuery(NARROW_WINDOW);
  const [detailInNarrow, setDetailInNarrow] = useState(false);
  useEffect(() => { if (!narrow) setDetailInNarrow(false); }, [narrow]);
  const closeDetail = () => { setDetail(false); setDetailInNarrow(false); };
  const openBoard = (folder, compare = null) => { setBoardFocus(folder); setBoardCompare(compare); choose('worktrees'); };
  const showDetail = detail && !conflict && !screen && (!narrow || detailInNarrow);
  // A view in the centre stands in for the graph and has its own heading, which leads
  // back to it: the graph's heading goes with the graph, and the way to the details
  // panel moves into the heading that stays.
  const centreView = Boolean(diff || fileHistory || blame || conflict);
  const detailButton = !showDetail && !conflict ? <Button icon={PanelRightOpen} aria-label={t('Show commit details')} onClick={() => { setDetail(true); setDetailInNarrow(true); }} /> : null;
  // What is on screen, for an AI agent asking through the MCP server. Sent
  // only from the active tab and only when the selection changes; main keeps
  // the last report in memory and nowhere else.
  const uiReport = active ? JSON.stringify(buildUiContext({ repositoryId: repository.id, selected, selection, range,
    diff: diff && { file: diff.file, oid: diff.oid, section: diff.section }, fileHistory: fileHistory && { path: fileHistory.path },
    blame: blame && { path: blame.path, oid: blame.oid }, conflict, screen, uncommitted })) : null;
  useEffect(() => { if (uiReport) window.twig?.reportUiContext?.(JSON.parse(uiReport)); }, [uiReport]);
  // Back from whatever stood in for the graph: the button that was pressed is gone
  // with it, and the way on starts at the graph, not at the top of the window.
  const centreOpen = Boolean(screen || diff || fileHistory || blame || conflict);
  const hadCentre = useRef(centreOpen);
  useEffect(() => {
    const returned = hadCentre.current && !centreOpen;
    hadCentre.current = centreOpen;
    if (returned && active && document.activeElement === document.body) document.querySelector('.workspace-tab:not([hidden]) .real-history-scroll')?.focus({ preventScroll: true });
  }, [centreOpen, active]);
  // The graph's rows are memoized: each handler they get keeps its identity for
  // the life of the tab and calls the current implementation. Fresh functions on
  // every render re-rendered every visible row of every tab on each refresh.
  const latest = useRef(null);
  latest.current = {
    worktreeMenu: (card, x, y) => { setMenu(null); setFileMenu(null); setRefMenu(null); setWorktreeTools(true); setWorktreeMenu({ card, x, y }); },
    removedWorktree: folder => { if (selectedFolder(selected) === folder) choose(dataRef.current.commits[0]?.oid || null); },
    openMenu, checkoutOnDoubleClick, choose, selectInGraph, openBoard,
    selectRef: ref => { setTreeKept(treeShown); pickRef(ref); void jump(ref.target); },
    refMenu: (ref, x, y) => { setWorktreeMenu(null); setMenu(null); setFileMenu(null); setRefMenu({ ref, x, y }); },
    renameRef: ref => { if (operation.kind === 'none' && !working) refHandlers(ref).renameBranch(ref.name); } };
  // A hidden tab keeps its notes until it is shown again.
  const noteRegion = useContext(NoteRegion);
  const rowHandlers = useMemo(() => ({
    select: (oid, options) => latest.current.selectInGraph(oid, options),
    selectOne: oid => latest.current.selectInGraph(oid),
    menu: (oid, x, y) => latest.current.openMenu(oid, x, y),
    checkout: refs => latest.current.checkoutOnDoubleClick(refs),
    uncommitted: () => latest.current.choose(UNCOMMITTED),
    // The panel is all a worktree row opens, so unlike a commit it shows even in a narrow window.
    worktree: folder => { latest.current.choose(worktreeSelection(folder)); setDetailInNarrow(true); },
    board: folder => latest.current.openBoard(folder),
    worktreeMenu: (card, x, y) => latest.current.worktreeMenu(card, x, y),
    stashes: () => latest.current.choose('stashes')
  }), []);
  const refLeafHandlers = useMemo(() => ({
    select: ref => latest.current.selectRef(ref),
    checkout: refs => latest.current.checkoutOnDoubleClick(refs),
    menu: (ref, x, y) => latest.current.refMenu(ref, x, y),
    rename: ref => latest.current.renameRef(ref)
  }), []);
  return <NoteRegion.Provider value={active ? noteRegion : null}><div className={`workspace real-workspace ${collapsed ? 'sidebar-small' : ''} ${showDetail ? '' : 'no-detail'}`} style={{ '--detail-width': `${fileHistory || blame ? fileHistoryWidth : width}px`, '--sidebar-width': `${sidebarWidth}px` }}>
    {active && toolbarSlot && createPortal(
      <Button className="tool bughunter-tool" icon={Bug} reason={hunterReason}
        title={hunterCommit ? t`🌱 BugHunter (git bisect): start from ${hunterCommit.oid.slice(0, 7)}, a commit where the bug is present` : '🌱 BugHunter (git bisect)'}
        onClick={() => { if (!hunterReason) void performBisect('start', hunterCommit.oid); }}>BugHunter</Button>, toolbarSlot)}
    {active && toolsSlot && createPortal(<>
      <Button className="tool" icon={FileInput}
        reason={working ? t('Wait for the current action') : operation.kind !== 'none' ? tr(finishFirst(operation.kind)) : undefined}
        title={t('Apply patch: a .patch or .mbox file — commits through git am, a plain diff through git apply')} onClick={() => void openPatch()}>{t('Patch')}</Button></>, toolsSlot)}
    {active && refreshSlot && createPortal(
      <Button className="repo-refresh" icon={RefreshCw} aria-label={t('Refresh')} reason={loading ? t('History is loading') : undefined} title={t('Refresh: re-read the history, branches and working tree')}
        onClick={() => { void reload(); void refreshOperation(); onRepositoryChanged?.(); setRefreshPresses(count => count + 1); }} />, refreshSlot)}
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label={t('Repository navigation')}>
      {collapsed ? <Button icon={PanelLeftOpen} aria-label={t('Expand repository sidebar')} onClick={() => setCollapsed(false)} /> : <>
        <div className="sidebar-filter"><Search /><input ref={filterRef} aria-label={t('Search commits and references')} placeholder={t('Search')} value={filter} onChange={event => setFilter(event.target.value)} />
          {filter && <button className="sidebar-filter-clear" aria-label={t('Clear search')} onClick={() => setFilter('')}><X /></button>}</div>
        <nav className="sidebar-nav" aria-label={t('Repository screens')}>
          <button className={`real-branch ${screen === 'branches' ? 'selected' : ''}`} aria-current={screen === 'branches' ? 'page' : undefined} onClick={() => choose('branches')}>
            <GitBranch /><span>{t('Branches and tags')}</span><small>{data.refs.length}</small></button>
          <button className={`real-branch ${screen === 'stashes' ? 'selected' : ''}`} aria-current={screen === 'stashes' ? 'page' : undefined} onClick={() => choose('stashes')}>
            <StashBox /><span>{t('Stashes')}</span><small>{stashes.length}</small></button>
          <button className={`real-branch ${screen === 'reflog' ? 'selected' : ''}`} aria-current={screen === 'reflog' ? 'page' : undefined} onClick={() => choose('reflog')} title={t('Where HEAD and each branch have been — recover lost work')}>
            <History /><span>{t('Reflog')}</span></button>
          <button className={`real-branch ${screen === 'worktrees' ? 'selected' : ''}`} aria-current={screen === 'worktrees' ? 'page' : undefined} onClick={() => openBoard(null)} title={t('Other checkouts of this repository, each in its own folder')}>
            <FolderGit2 /><span>{t('Worktrees')}</span></button>
          <button className={`real-branch ${screen === 'submodules' ? 'selected' : ''}`} aria-current={screen === 'submodules' ? 'page' : undefined} onClick={() => choose('submodules')} title={t('Repositories pinned inside this one')}>
            <Boxes /><span>{t('Submodules')}</span></button>
          <button className={`real-branch ${screen === 'maintenance' ? 'selected' : ''}`} aria-current={screen === 'maintenance' ? 'page' : undefined} onClick={() => choose('maintenance')} title={t("Repository size and Git's clean-up: git maintenance and git gc")}>
            <Wrench /><span>{t('Maintenance')}</span></button>
          <button className={`real-branch ${screen === 'automations' ? 'selected' : ''}`} aria-current={screen === 'automations' ? 'page' : undefined} onClick={() => choose('automations')}>
            <Workflow /><span>{t('Automations')}</span></button>
        </nav>
        <div className="sidebar-sections" ref={sectionsRef}>{[[t('LOCAL'), 'local'], [t('REMOTE'), 'remote'], [t('TAGS'), 'tag']].map(([label, type]) => {
          const open = tree.isOpen(sectionKey(type));
          return <details key={type} open={open}><summary onClick={event => { event.preventDefault(); tree.toggle(sectionKey(type), !open); }}
            {...contextMenuProps((x, y) => { setWorktreeMenu(null); setMenu(null); setFileMenu(null); setRefMenu({ section: type, label, x, y }); })}>{label}<span>{refSections[type].count}</span></summary>
            {open && <BranchTree node={refSections[type].root} type={type} tree={tree} handlers={refLeafHandlers} drag={drag} headBranch={headBranch} worktrees={worktreeBranches} />}
            {open && !refSections[type].matches && <p className="section-empty">{type === 'local' ? t('No matching local refs') : type === 'remote' ? t('No matching remote refs') : t('No matching tags refs')}</p>}
          </details>;
        })}</div><div className="sidebar-footer"><span {...(headRef ? { tabIndex: 0, title: t`${headRef.name} · Right-click for actions`,
          ...contextMenuProps((x, y) => { setWorktreeMenu(null); setMenu(null); setFileMenu(null); setRefMenu({ ref: headRef, x, y }); }) } : {})}><strong>{repository.status?.branch?.name || t('Detached HEAD')}</strong>
          {headRef && <small className="sidebar-upstream">{headRef.upstream
            ? <>→ {headRef.upstream}{headRef.ahead || headRef.behind ? ` · ${[headRef.ahead && t`${headRef.ahead} to push`, headRef.behind && t`${headRef.behind} to pull`].filter(Boolean).join(', ')}` : ` · ${t('in sync')}`}</>
            : t('Not published')}</small>}</span><Button icon={PanelLeftClose} aria-label={t('Collapse repository sidebar')} onClick={() => setCollapsed(true)} /></div>
      </>}
    </aside>
    {!collapsed && <Splitter side="left" width={sidebarWidth} onWidth={setSidebarWidth} label={t('Repository sidebar width')} />}
    <main className="graph-panel" aria-label={t('Repository history')}>
      {!screen && !centreView && <header className="graph-heading"><div><GitBranch /><strong>{t('History')}</strong><span className="count">{tn(data.commits.length, '{n} loaded', '{n} loaded')}</span></div><div>{detailButton}</div></header>}
      {error && <div className="history-error" role="alert">{error}<button onClick={onConsole}>{t('Show output')}</button></div>}
      {drag.state && <div className="git-drag-status" role="status">
        <span>{tx('Source {source} → Target {target}', { source: <strong>{endpointLabel(drag.state.source)}</strong>,
          target: <strong>{drag.state.target ? endpointLabel(drag.state.target) : t('Choose a branch or commit')}</strong> })}</span>
        <small>{sameEndpoint(drag.state.source, drag.state.target) ? t('Choose a different target') : drag.state.phase === 'menu' ? t('Choose an action below') : t('Drop on a branch or commit to see the actions')}</small>
        <Button onClick={drag.cancel}>{t('Cancel')}</Button>
      </div>}
      {dropRunning && <div className="git-drag-status" role="status">{t('Running Git action…')} <Button onClick={() => void window.twig.cancelSync(repository.id)}>{t('Cancel operation')}</Button></div>}
      <OperationNote note={note} onConsole={onConsole} onDismiss={() => setNote('')} />
      {bannerState.kind !== 'none' && <OperationBanner state={bannerState} busy={working} unsaved={unsaved} onOpenConflict={setConflict}
        onStep={confirmStep} onRestoreConflict={confirmRestoreConflict} />}
      <BisectBanner state={bisect} busy={working}
        blockedReason={operation.kind !== 'none' ? tr(finishFirst(operation.kind)) : dirty ? t('Commit or stash your changes before the next test') : undefined}
        selectedCommit={!screen && !range ? data.commits[indexMap.get(selected)] : null}
        onStep={(step, oid = null) => void performBisect(step, oid)} onOpenCommit={jump} />
      {lfs?.used && (lfs.installed === false || lfs.missing > 0 || lfsPulling) && <div className="lfs-banner" role="status">
        <HardDrive aria-hidden="true" />
        {lfs.installed === false
          ? <span>{tx('This repository keeps large files in {lfs}, but git-lfs is not installed. Those files are small pointers until you install it and run {command}.',
            { lfs: <strong>Git LFS</strong>, command: <code>git lfs install</code> })}</span>
          : <span title={lfs.missingPaths.join('\n')}>{lfsPointers(lfs)}</span>}
        {lfs.installed && <Button icon={HardDrive} reason={lfsPulling ? t('Downloading…') : working ? t('Wait for the current action') : undefined} onClick={() => void pullLfs()}
          title={t('Runs git lfs pull: downloads the content of these files and puts it in place of their pointers')}>{t('Download (git lfs pull)')}</Button>}
        {lfsPulling && <Button onClick={() => void window.twig.cancelRepositoryTool(repository.id)}>{t('Cancel')}</Button>}
      </div>}
      <div hidden={centreView || Boolean(screen)} className="history-slot">
        {search ? <div className="search-results">
          <div className="search-results-heading" role="status">
            <span>{searchSummary({ ...search, count: search.commits.length })}</span>
            <label className="search-mode"><span>{t('Search in')}</span>
              <select aria-label={t('Search in')} value={searchMode} onChange={event => setSearchMode(event.target.value)}>
                {SEARCH_MODE_OPTIONS.map(option => <option key={option.id} value={option.id}>{t(option.label)}</option>)}
              </select></label>
            <Button onClick={() => setFilter('')}>{t('Clear search results')}</Button>
          </div>
          {search.loading ? <div className="loading-shell" aria-label={t('Searching history')}>{Array.from({ length: 6 }, (_, i) => <div className="skeleton" key={i} />)}</div>
            : search.error ? <p className="empty-inline">{search.error} <button onClick={onConsole}>{t('Show output')}</button></p>
            : search.commits.length ? <CommitGraph commits={search.commits} lanes={search.lanes} laneCount={1} refMap={refMap} indexMap={searchIndexMap} selected={selected} head={repository.status?.branch?.oid}
                onSelect={rowHandlers.selectOne} onMenu={rowHandlers.menu} onCheckout={rowHandlers.checkout} onPickRef={pickRef} loadMore={NOOP} hasMore={false} loading={false} summary={null} stashes={NO_STASHES} marks={marks} bisectMarks={bisectMarks}
                onUncommitted={NOOP} onStashes={NOOP} active={active} commitColors={commitColors} drag={drag} headBranch={headBranch} />
              : <p className="empty-inline">{tr(search.invalid) || searchEmpty(search.query, search.mode)}</p>}
        </div>
        : loading && !data.commits.length ? <div className="loading-shell" aria-label={t('Loading history')}>{Array.from({ length: 12 }, (_, i) => <div className="skeleton" key={i} />)}</div>
          : <CommitGraph commits={data.commits} lanes={data.lanes} laneCount={data.width} refMap={refMap} indexMap={indexMap} selected={selected} selection={selectionSet} head={repository.status?.branch?.oid}
            onSelect={rowHandlers.select} onMenu={rowHandlers.menu} onCheckout={rowHandlers.checkout} onPickRef={pickRef} loadMore={loadMore} hasMore={data.nextSkip !== null} loading={loading} summary={summary} stashes={stashes} marks={marks} bisectMarks={bisectMarks}
            onUncommitted={rowHandlers.uncommitted} onStashes={rowHandlers.stashes} reveal={reveal} active={active} commitColors={commitColors} drag={drag} headBranch={headBranch} headLine
            worktrees={worktreeBoard.worktrees} worktreeBase={worktreeBoard.base} worktreeBranches={worktreeBranches} onWorktreeMenu={rowHandlers.worktreeMenu} onWorktree={rowHandlers.worktree} onWorktreeBoard={rowHandlers.board} />}
      </div>
      {conflict && <ConflictEditor key={conflict} repositoryId={repository.id} file={conflict} onConsole={onConsole} onBack={() => setConflict(null)} onDraft={readUnsaved}
        operation={bannerState} headBranch={operation.kind === 'rebase' ? operation.branch : headBranch} refs={data.refs}
        onResolved={(state, taken = null) => {
          setConflict(null); setOperation(state); readUnsaved();
          // Nothing Git would continue: the note says what is left of the stash.
          const last = state.kind === 'none' && !conflicted.some(file => file !== conflict);
          const file = conflict;
          setNote(taken ? { text: t`${file} now holds the whole version of ${taken.name} and is marked resolved.`,
            actions: [{ label: t('Put the conflict back'), run: () => confirmRestoreConflict(file) }] }
            : last ? t('Every conflict is resolved and the files are staged. If a stash left this, it is still in the list: drop it on the Stashes screen.') : t`${conflict} marked resolved.`);
          void reload(); onRepositoryChanged?.();
        }} />}
      {!conflict && screen === 'branches' && <RefsScreen repository={repository} refs={data.refs} headBranch={headBranch} busy={working}
        onConsole={onConsole} onBack={backToHistory} onPerform={perform} onDialog={setDialog} />}
      {!conflict && screen === 'stashes' && <StashScreen repository={repository} busy={working}
        onConsole={onConsole} onBack={backToHistory} onPerform={perform} onDialog={setDialog} />}
      {!conflict && screen === 'reflog' && <ReflogScreen repository={repository} refs={data.refs} headBranch={headBranch} operation={operation} busy={working}
        onConsole={onConsole} onBack={backToHistory} onPerform={perform} onDialog={setDialog} onJump={oid => void jump(oid)} />}
      {!conflict && screen === 'worktree' && <WorktreeScreen repository={repository} operation={operation} onConsole={onConsole} onChanged={({ history = false } = {}) => { if (history) void reload(); void refreshOperation(); onRepositoryChanged?.(); }}
        runAutomation={runAutomation} refreshKey={refreshRequest} onResolveConflict={setConflict} onBack={backToHistory} />}
      {!conflict && screen === 'worktrees' && <WorktreesScreen repository={repository} platform={platform} busy={working} refreshKey={`${toolsRefresh}:${branchTips}`} focus={boardFocus} compare={boardCompare}
        onBack={backToHistory} onNew={branch => openWorktreeDialog(branch)} onNewAgent={() => openWorktreeDialog(null, true)}
        onOpen={folder => openTab(() => window.twig.openWorktree(repository.id, folder))}
        onDialog={setDialog} onWorkspace={next => onWorkspace?.(next)} onConsole={onConsole}
        onChanged={({ history = false } = {}) => { if (history) void reload(); void refreshOperation(); onRepositoryChanged?.(); }} />}
      {!conflict && screen === 'submodules' && <SubmodulesScreen repository={repository} busy={working} refreshKey={toolsRefresh}
        onBack={backToHistory} onOpen={folder => openTab(() => window.twig.openSubmodule(repository.id, folder))}
        onDialog={setDialog} onChanged={() => onRepositoryChanged?.()} onConsole={onConsole} />}
      {!conflict && screen === 'maintenance' && <MaintenanceScreen repository={repository} busy={working}
        onBack={backToHistory} onDialog={setDialog} onConsole={onConsole} />}
      {!conflict && screen === 'automations' && <AutomationsScreen repository={repository} refreshKey={automationRefresh} busy={working || Boolean(execution)}
        onConsole={onConsole} onBack={backToHistory} onChanged={() => setAutomationRefresh(value => value + 1)}
        onRunEvent={(event, options) => void runAutomation(event, options)} />}
      {!conflict && !screen && blame && <BlameView repository={repository} seed={blame} onConsole={onConsole} detailButton={detailButton}
        onBack={closeBlame} onJump={oid => { closeBlame(); void jump(oid); }} onSelect={setBlameSel} />}
      {!conflict && !blame && diff && !fileHistory && <Diff diff={diff} repositoryId={repository.id} view={fileView} onConsole={onConsole} detailButton={detailButton} onBack={() => { diffRequest.current++; setDiff(null); }}
        onBlame={diff.file && (diff.oid || indexMap.has(selected)) ? () => openBlame(diff.file, diff.oid || selected) : undefined} />}
      {!conflict && !blame && fileHistory && <FileHistory data={fileHistory} selected={diff?.oid} onConsole={onConsole} detailButton={detailButton}
        onSelect={openHistoryDiff} onBack={() => { diffRequest.current++; setFileHistory(null); setDiff(null); }} />}
    </main>
    {showDetail && (fileHistory || blame
      ? <Splitter width={fileHistoryWidth} onWidth={setFileHistoryWidth} size={FILE_HISTORY_PANEL_SIZE} label={blame ? t('Blame details width') : t('File history changes width')} />
      : <Splitter width={width} onWidth={setWidth} />)}
    {showDetail && blame && <BlameDetail repositoryId={repository.id} sel={blameSel} view={fileView}
      onJump={oid => { closeBlame(); void jump(oid); }} onConsole={onConsole} />}
    {showDetail && !blame && fileHistory && <aside className="file-history-detail" aria-label={t('File history changes')}>
      {diff ? <Diff diff={diff} repositoryId={repository.id} view={fileView} onConsole={onConsole} onClose={() => { diffRequest.current++; setDiff(null); }} onCommit={() => void jump(diff.oid)}
        onBlame={() => openBlame(diff.file, diff.oid)} />
        : <p className="empty-inline">{t('Select a commit to view this file’s changes.')}</p>}
    </aside>}
    {showDetail && !fileHistory && !blame && uncommitted && <WorktreePanel summary={summary} branch={headBranch} unborn={unborn} open={diff}
      onFileMenu={(file, section, x, y) => { setWorktreeMenu(null); setMenu(null); setRefMenu(null); setFileMenu({ path: file.path, section, status: file.status, x, y }); }}
      actions={stagingActions} error={stagingError} onConsole={onConsole} onDismissError={() => setStagingError('')}
      onFile={(file, section) => (file.status === 'U' ? setConflict(file.path) : void openWorktreeFile(file, section))} onStaging={() => choose('worktree')} onClose={closeDetail} />}
    {showDetail && !fileHistory && !blame && worktreeCard && <WorktreeDetail repositoryId={repository.id} card={worktreeCard} base={worktreeBoard.base}
      openPath={diff?.worktree === worktreeCard.path ? diff.file : null} onFile={file => void openWorktreeChange(worktreeCard.path, file)}
      onOpen={folder => openTab(() => window.twig.openWorktree(repository.id, folder))} onBoard={openBoard} onClose={closeDetail} />}
    {showDetail && !fileHistory && !blame && !uncommitted && !worktreeCard && <CommitPanel repositoryId={repository.id} {...commitState} onClose={closeDetail} onParent={jump} onFile={openFile}
      openPath={diff && !diff.section ? diff.file : null} onFileMenu={(path, x, y) => { setWorktreeMenu(null); setMenu(null); setRefMenu(null); setFileMenu({ path, x, y }); }} onConsole={onConsole} range={range} commitColors={commitColors} remotes={remotes}
      mark={commitState.commit ? marks[commitState.commit.oid] || null : null} onSetMark={applyMark} onClearMark={removeMark} />}
    {worktreeTools && <WorktreeActions repository={repository} base={worktreeBoard.base} others={worktreeBoard.worktrees}
      menu={worktreeMenu} onClose={() => setWorktreeMenu(null)} operation={operation} busy={working || Boolean(toolbarBusyReason)} platform={platform} editor={editor}
      onShow={oid => void jump(oid)} onOpen={folder => openTab(() => window.twig.openWorktree(repository.id, folder))} onBoard={openBoard}
      onDialog={setDialog} onWorkspace={onWorkspace} setNote={setNote} setWorking={setWorking}
      onRemoved={folder => latest.current.removedWorktree(folder)}
      refresh={() => setRefreshPresses(value => value + 1)}
      onChanged={({ history = false } = {}) => { if (history) void reload(); void refreshOperation(); onRepositoryChanged?.(); }} />}
    {fileMenu && <Menu x={fileMenu.x} y={fileMenu.y} label={t`Actions for ${fileMenu.path}`} onClose={() => setFileMenu(null)}
      items={buildFileMenu({
        path: fileMenu.path, platform, editor,
        // A commit's file is blamed at that commit; an uncommitted one at HEAD,
        // unless it is new and HEAD has no version of it to blame.
        blameOid: fileMenu.section
          ? (fileMenu.status === 'A' ? null : headOid)
          : [commitState.commit?.oid, selected].find(oid => /^[0-9a-f]{7,64}$/i.test(oid || '')) || null,
        tracked: fileMenu.section !== 'untracked',
        move: fileMenu.section ? (fileMenu.section === 'staged' ? 'unstage' : 'stage') : null,
        discard: fileMenu.section === 'unstaged' ? 'changes' : fileMenu.section === 'untracked' ? 'untracked' : null,
        handlers: { ...fileHandlers,
          viewFile: () => {
            setFullFile(true);
            if (fileMenu.section) void openWorktreeFile({ path: fileMenu.path, status: fileMenu.status }, fileMenu.section);
            else void openFile(fileMenu.path);
          },
          discard: () => stagingActions.discard({ path: fileMenu.path, status: fileMenu.status }, fileMenu.section),
          ignore: choice => stagingActions.ignore({ path: fileMenu.path }, choice),
          ignoreReason: stageReason,
          discardReason: fileMenu.section && fileMenu.section !== 'staged' ? stagingActions.reasons.discard({ status: fileMenu.status }, fileMenu.section) : undefined,
          move: () => (fileMenu.section === 'staged' ? stagingActions.unstage : stagingActions.stage)({ path: fileMenu.path }),
          moveReason: fileMenu.status === 'U' ? t('Open it to resolve the conflict') : fileMenu.section === 'staged' ? stagingActions.reasons.unstage : stagingActions.reasons.stage }
      })} />}
    {refMenu && <Menu x={refMenu.x} y={refMenu.y} onClose={() => setRefMenu(null)}
      label={refMenu.ref ? t`Actions for ${refMenu.ref.name}` : t`Actions for ${refMenu.label}`}
      items={refMenu.ref
        ? buildRefMenu({ ref: refMenu.ref, head: headInfo, remotes: remotes.map(remote => remote.name), operation, handlers: refHandlers(refMenu.ref) })
        : buildSectionMenu({ type: refMenu.section, head: headInfo, remotes: remotes.map(remote => remote.name), operation, handlers: refHandlers(null) })} />}
    {menu && <Menu x={menu.x} y={menu.y} onClose={() => setMenu(null)}
      label={menu.multi ? tn(menu.multi.length, 'Actions for {n} selected commit', 'Actions for {n} selected commits') : t`Actions for commit ${menu.commit.oid.slice(0, 7)}`}
      items={menu.multi
        ? buildMultiCommitMenu({
          commits: menu.multi, operation, dirty, onCurrentBranch: menu.onBranch, someOnCurrentBranch: menu.someOnBranch,
          head: { branch: headBranch },
          handlers: {
            squash: () => void openSquash(menu.multi),
            cherryPick: () => openPickMany('cherry-pick', menu.multi),
            exportPatch: () => void exportPatches(exportOrder(menu.multi)),
            revert: () => openPickMany('revert', menu.multi),
            copyShas: () => void window.twig.copyText(menu.multi.map(commit => commit.oid).join('\n'))
              .then(() => setNote(tn(menu.multi.length, '{n} SHA copied.', '{n} SHAs copied.'))).catch(() => setNote(t('Could not copy that.')))
          }
        })
        : buildCommitMenu({
          commit: menu.commit, refs: refMap.get(menu.commit.oid) || [], remotes: remotes.map(remote => remote.name), operation, bisect, dirty,
          mark: marks[menu.commit.oid] || null,
          head: { branch: headBranch, oid: headOid, detached: Boolean(repository.status?.branch?.detached) },
          handlers: commitHandlers(menu.commit)
        })} />}
    {dropMenu && <Menu x={dropMenu.x} y={dropMenu.y} label={t('Drag and drop actions')} className="drop-action-menu" onClose={() => { setDropMenu(null); drag.cancel(); }}
      items={dropActions(dropMenu.source, dropMenu.target, remotes.map(remote => remote.name)).map(action => ({ ...action,
        text: tr(action.text),
        reason: action.key === 'compare' ? undefined : dropReason,
        hint: action.key !== 'compare' && dropReason ? dropReason : tr(action.hint),
        run: () => void selectDropAction(action, dropMenu.source, dropMenu.target) }))} />}
    {dropDialog && <DropDialog {...dropDialog} remoteNames={remotes.map(remote => remote.name)} onClose={() => setDropDialog(null)}
      onRun={request => { setDropDialog(null); setDropRunning(true);
        void perform(() => window.twig.runDrop(repository.id, request), t('Drag and drop action finished.')).finally(() => setDropRunning(false)); }} />}
    {dialog?.type === 'confirm' && <ConfirmDialog {...dialog} onClose={() => setDialog(null)} />}
    {dialog?.type === 'leave-detached' && <LeaveDetachedDialog count={dialog.count} oid={dialog.oid} onClose={() => setDialog(null)}
      onLeave={dialog.run} onBranch={() => branchBeforeLeaving(dialog)} />}
    {dialog?.type === 'name' && <NameDialog {...dialog} onClose={() => setDialog(null)} />}
    {dialog?.type === 'message' && <MessageDialog {...dialog} onClose={() => setDialog(null)} />}
    {dialog?.type === 'upstream' && <UpstreamDialog branch={dialog.branch} current={dialog.current} candidates={dialog.candidates}
      onClose={() => setDialog(null)} onConfirm={dialog.onConfirm} />}
    {dialog?.type === 'worktree' && <WorktreeDialog repository={repository} refs={data.refs} headOid={headOid} headBranch={headBranch}
      initialBranch={dialog.branch} agent={Boolean(dialog.agent)} onClose={() => setDialog(null)} onCreate={request => void createWorktree(request)} />}
    {dialog?.type === 'patch' && <PatchDialog patch={dialog.patch} branch={headBranch} onClose={() => setDialog(null)}
      onApply={index => void (dialog.patch.kind === 'mbox'
        ? perform(() => window.twig.applyPatchCommits(repository.id, dialog.patch.token), dialog.patch.commits.length === 1 ? t('Patch applied as commits.')
          : tn(dialog.patch.commits.length, '{n} patch applied as commits.', '{n} patches applied as commits.'))
        : perform(() => window.twig.applyPatchFiles(repository.id, dialog.patch.token, index), index ? t('Patch applied to the files and staged.') : t('Patch applied to the files.')))} />}
    {dialog?.type === 'rebase' && <RebaseDialog commits={dialog.commits} base={dialog.oid} onClose={() => setDialog(null)}
      onRun={entries => performGated('pre-rebase', 'post-rewrite', () => window.twig.rebaseOnto(repository.id, dialog.oid, entries), t('Rebase finished.'))} />}
    {execution && <ExecutionPanel event={execution.event} label={execution.label} phase={execution.phase}
      steps={execution.steps} result={execution.result} blocked={execution.blocked} bypassed={execution.bypassed}
      onClose={() => (execution.result ? resolveGate(false) : cancelGate())} onRetry={() => resolveGate(false)} onBypass={() => resolveGate(false, true)}
      onRunAgain={rerunGate} />}
  </div></NoteRegion.Provider>;
}

// A tab re-renders when its own props or state change, not with every journal
// event or refresh of another tab that re-renders the window around it.
export default memo(HistoryWorkspace);
