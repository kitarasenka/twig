import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GitBranch, Sprout, Globe, Tag, FilePenLine, Bookmark, Bug, CheckCircle2, FlaskConical, SkipForward, XCircle } from 'lucide-react';
import { StashBox } from '../../ui/stash-icons.js';
import lazyScreen from '../../ui/lazy-screen.jsx';
import { WorktreeRefIcon, worktreeRefTitle } from './worktree-ref.jsx';
import { pickRows, selectedFolder, worktreeLanes } from './worktree-lanes.js';
import { LANE_ORIGIN, LANE_WIDTH, ROW_HEIGHT, authorInitials, authorTint, createRowMetrics, headLineIndex, headLinePath, segmentPath } from './layout.js';
import { HEAD_WIDTH, MARK_WIDTH, badgeWidth, extraHeight, packRefLines } from './ref-lines.js';
import { ageStop, ageStrokeClass, ageTextClass } from './age-color.js';
import { markClass } from './mark-color.js';
import { bisectClass } from './bisect-marks.js';
import { GRAPH_AUTO_MIN, HISTORY_COLUMNS, TOGGLABLE_COLUMNS, clampColumnWidth, clampGraphScroll, dragColumnWidth, graphFloor, nudgeColumnWidth, readColumnWidths, revealGraphX, writeColumnWidths, readColumnVisibility, writeColumnVisibility } from './column-widths.js';
import { refEndpoint, rowEndpoint } from './useGitDrag.js';
import { isMenuKey, matchesShortcut } from '../../app/shortcuts.js';
import { summaryChips } from '../worktree/worktree-summary.js';
import { localDayKey, relativeTime } from '../../ui/relative-time.js';
import Menu from '../../ui/Menu.jsx';
import { revealInvisible } from '../../ui/invisible.js';
import { t, tn } from '../../i18n/i18n.js';

const EMPTY_SELECTION = new Set();
const NO_BISECT_MARKS = new Map();
const BISECT_ICONS = { culprit: Bug, bad: XCircle, good: CheckCircle2, skip: SkipForward, testing: FlaskConical };

/** A BugHunter answer on the commit it was given for: an icon and the word, never colour alone. */
function BisectChip({ mark }) {
  const Icon = BISECT_ICONS[mark.kind] || SkipForward;
  return <span className={bisectClass(mark.kind)} title={mark.title}><Icon aria-hidden="true" /><span>{mark.word}</span></span>;
}
/** What `selected` holds while the uncommitted row, not a commit, is chosen. */
export const UNCOMMITTED = 'uncommitted';
// Only a repository with other worktrees loads the rows.
const WorktreeStrip = lazyScreen(() => import('./WorktreeStrip.jsx'));
const EMPTY_LINES = [[]];
const NO_WORKTREES = [];
const NO_WORKTREE_BRANCHES = new Map();
/** The Branch / tag cell keeps a gap to the graph column (`padding-right`). */
const REF_CELL_PADDING = 8;

/** Measures ref names in the badge font (10px of --font-ui) on an offscreen
 * canvas: no layout, no reflow, one measurement per distinct name. Without a
 * canvas (an old engine, a headless stub) it falls back to a per-character
 * estimate, which only costs a slightly loose line break. */
function makeTextMeasure() {
  const cache = new Map();
  let context = null;
  try {
    context = document.createElement('canvas').getContext('2d');
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim();
    context.font = `10px ${family || 'sans-serif'}`;
  } catch {
    context = null;
  }
  return text => {
    let width = cache.get(text);
    if (width === undefined) {
      width = context ? context.measureText(text).width : text.length * 5.6;
      cache.set(text, width);
    }
    return width;
  };
}

/**
 * "3 days ago", "5 months ago", "6 years ago": the wording the reflog and the
 * fetch status use, with weeks, months and years — no more "2,410 days ago".
 * Cheap on purpose: it runs for every visible row, and the old version built a
 * new Intl formatter on every call.
 */
export function relativeDate(value) {
  const time = Date.parse(value);
  return Number.isNaN(time) ? '' : relativeTime(time / 1000);
}

const CommitRow = memo(function CommitRow({ commit, layout, top, height, total, index, selected, member, head, stashes, stashX, onStashes, refs, refLines, mark, bisect, onSelect, onMenu, onCheckout, onPickRef, dayStart, age, drag, headBranch, visibility, origin, headIndex, worktreeLinks, worktreeBranches }) {
  // In age mode a row paints its own age onto every lane crossing it, so the
  // graph reads as one gradient down the page instead of per-branch colours.
  const stroke = age === null ? null : ageStrokeClass(age);
  const laneX = origin + layout.lane * LANE_WIDTH;
  const headLine = headLinePath(index, headIndex, height, laneX);
  const worktreeLines = worktreeLinks.map(link => headLinePath(index, link.tip, height, laneX, link.x)).filter(Boolean);
  const endpoint = rowEndpoint(commit, refs, headBranch);
  return <div role="option" id={`commit-${commit.oid}`} aria-selected={selected || member} aria-posinset={index + 1} aria-setsize={total}
    {...drag?.bind(endpoint)}
    className={`real-commit-row ${selected ? 'selected' : member ? 'multi-selected' : ''} ${dayStart ? 'new-day' : ''} ${mark ? `marked ${markClass(mark.color)}` : ''} ${drag?.className(endpoint) || ''} ${drag?.state?.source.oid === commit.oid ? 'drag-source-row' : ''} ${drag?.state?.target?.oid === commit.oid ? 'drag-target-row' : ''}`}
    style={{ top, height }} onClick={event => onSelect(commit.oid, { shift: event.shiftKey, toggle: event.metaKey || event.ctrlKey })}
    onDoubleClick={() => onCheckout?.(refs || [])}
    onContextMenu={event => { event.preventDefault(); onMenu(commit.oid, event.clientX, event.clientY); }}>
    <span className="ref-cell">
      {visibility.branch && refLines.map((line, lineIndex) => <span className="ref-line" key={lineIndex}>
        {lineIndex === 0 && mark && <span className="mark-chip" title={mark.note || t('Marked')}><Bookmark aria-label={mark.note ? t`Marked: ${mark.note}` : t('Marked')} /></span>}
        {lineIndex === 0 && head && <Sprout aria-label="HEAD" />}
        {line.map(refIndex => refs[refIndex]).map(ref => <span key={ref.fullName} title={ref.type === 'tag' ? `${ref.fullName} · ${t('Drag onto a target')}` : ref.type === 'local' && worktreeBranches.has(ref.name) ? `${ref.fullName} · ${worktreeRefTitle(worktreeBranches.get(ref.name))}` : `${ref.fullName} · ${t('Double-click to check out')} · ${t('Drag onto a target')}`} tabIndex={0}
          onClick={() => onPickRef?.(ref)}
          onDoubleClick={event => { event.stopPropagation(); onCheckout?.([ref]); }}
          {...drag?.bind(refEndpoint(ref))} className={`ref-badge ${ref.type === 'remote' ? 'remote-ref' : ''} ${ref.type === 'local' && ref.name === headBranch ? 'current-ref' : ''} ${drag?.className(refEndpoint(ref)) || ''}`}>
          {ref.type === 'remote' ? <Globe /> : ref.type === 'tag' ? <Tag /> : ref.type === 'local' && worktreeBranches.has(ref.name) ? <WorktreeRefIcon card={worktreeBranches.get(ref.name)} /> : <GitBranch />}<span>{ref.name}</span></span>)}
      </span>)}</span>
    <span className="lane-cell"><span className="lane-track">
      <svg className="real-lane" aria-hidden="true" height={height}>
        {stashes && <path className="stash-link" d={`M${laneX} ${height / 2}H${stashX}`} />}
        {headLine && <path className="head-link" d={headLine} />}
        {worktreeLines.map(line => <path key={line} className="worktree-link" d={line} />)}
        {layout.segments.map((segment, i) => <path key={i} className={stroke || `graph-color-${segment.color}`} d={segmentPath(segment, height, origin)} />)}
        <circle className={`${stroke || `graph-color-${layout.color}`} author-tint author-tint-${authorTint(commit.author)}`} cx={laneX} cy={height / 2} r={8} />
        {mark && <circle className="mark-node" cx={laneX} cy={height / 2} r={8} />}
        <text className="commit-initials" x={laneX} y={height / 2}>{authorInitials(commit.author.name)}</text>
      </svg>
      {stashes && <button className="stash-node" style={{ '--stash-x': `${stashX}px` }}
        title={`${tn(stashes.length, 'Stash on this commit:', '{n} stashes on this commit:')}\n${stashes.map(item => item.message).join('\n')}`}
        aria-label={tn(stashes.length, 'Open the stash based on this commit', 'Open stashes based on this commit')}
        onClick={event => { event.stopPropagation(); onStashes(); }}>
        <StashBox />{stashes.length > 1 && <span>{stashes.length}</span>}</button>}
    </span></span>
    <span className="commit-subject" title={revealInvisible(`${bisect ? `${bisect.title}\n` : ''}${commit.subject}\n${commit.body}`)}>{bisect && <BisectChip mark={bisect} />}<span>{revealInvisible(commit.subject) || t('(no subject)')}</span><span className="commit-preview">{revealInvisible(commit.body.replace(/\s+/g, ' '))}</span></span>
    <span className="author-col" title={visibility.author ? commit.author.email : undefined}>{visibility.author && revealInvisible(commit.author.name)}</span>
    <span className={`date-cell ${age === null ? '' : ageTextClass(age)}`} title={visibility.date ? commit.committedAt : undefined}>{visibility.date && relativeDate(commit.committedAt)}</span>
  </div>;
});

export default function CommitGraph({ commits, lanes, laneCount, refMap, indexMap, selected, selection, head, onSelect, onMenu, onCheckout, onPickRef, loadMore, hasMore, loading, summary = null, stashes = [], marks = {}, bisectMarks = NO_BISECT_MARKS, onUncommitted, onStashes, reveal = null, active, commitColors = 'lanes', drag, headBranch, headLine = false, worktrees = NO_WORKTREES, worktreeBase = null, worktreeBranches = NO_WORKTREE_BRANCHES, onWorktree, onWorktreeBoard, onWorktreeMenu }) {
  const selectionSet = selection || EMPTY_SELECTION;
  const scroller = useRef(null);
  const [viewport, setViewport] = useState({ top: 0, height: 600 });
  const [focusIndex, setFocusIndex] = useState(0);
  const [columns, setColumns] = useState(() => readColumnWidths(window.localStorage));
  const [visibility, setVisibility] = useState(() => readColumnVisibility(window.localStorage));
  const [columnMenu, setColumnMenu] = useState(null);
  const [resizing, setResizing] = useState(null);
  const colResize = useRef(null);
  const columnsRef = useRef(null);
  const graphView = useRef({ content: 0, width: 0 });
  const [graphScroll, setGraphScroll] = useState(0);
  const [fontsReady, setFontsReady] = useState(false);
  const KEY_STEP = 12;
  // Badge widths are measured with the very font the badges are drawn in, so
  // the lines we lay out are the lines the browser paints. One canvas, one
  // measurement per distinct ref name; no DOM is touched per row.
  const measure = useMemo(() => {
    void fontsReady; // re-measure once the web font has replaced the fallback
    return makeTextMeasure();
  }, [fontsReady]);
  useEffect(() => {
    // Fira Sans arrives after the first paint; re-measure once it has.
    let live = true;
    document.fonts?.ready.then(() => { if (live) setFontsReady(true); });
    return () => { live = false; };
  }, []);
  // A hidden column keeps its grid track but shrinks to nothing, rather than
  // dropping the track: that would shift every later column into the wrong slot.
  const visibleWidth = key => (visibility[key] ? columns[key] : 0);
  // Badges wrap instead of collapsing into `+N`, so a row with many refs is
  // taller than the rest. The wrapping is computed here, ahead of the render,
  // because virtualization needs every row's height before it draws any row.
  const { refLines, metrics } = useMemo(() => {
    const available = (visibility.branch ? columns.branch : 0) - REF_CELL_PADDING;
    const lines = new Map();
    const extras = [];
    if (available > 0) {
      for (let index = 0; index < commits.length; index += 1) {
        const oid = commits[index].oid;
        const refs = refMap.get(oid);
        if (!refs?.length) continue;
        const lead = (marks[oid] ? MARK_WIDTH : 0) + (head === oid ? HEAD_WIDTH : 0);
        const packed = packRefLines(refs.map(ref => badgeWidth(ref.name, measure)), available, lead);
        lines.set(oid, packed);
        const extra = extraHeight(packed.length);
        if (extra) extras.push([index, extra]);
      }
    }
    return { refLines: lines, metrics: createRowMetrics(extras) };
  }, [commits, refMap, marks, head, visibility.branch, columns.branch, measure]);
  function toggleColumn(key) {
    setVisibility(prev => {
      const next = { ...prev, [key]: !prev[key] };
      writeColumnVisibility(window.localStorage, next);
      return next;
    });
  }
  function openColumnMenu(event) {
    event.preventDefault();
    setColumnMenu({ x: event.clientX, y: event.clientY });
  }
  // A stash is parked work, not a commit: it hangs off the commit it was based
  // on by a dashed link into an extra lane on the right, keyed by that base oid.
  const stashesByBase = useMemo(() => {
    const map = new Map();
    for (const stash of stashes) {
      if (!stash.base) continue;
      const list = map.get(stash.base);
      if (list) list.push(stash); else map.set(stash.base, [stash]);
    }
    return map;
  }, [stashes]);
  const stashLane = stashesByBase.size ? 1 : 0;
  // Not the top row, HEAD gets a dashed line of its own on the far left, and
  // every commit lane moves one lane to the right to make room for it.
  const headIndex = headLine ? headLineIndex(head, indexMap, hasMore) : null;
  const headLanes = headIndex === null ? 0 : 1;
  // Worktree rows and their lanes belong to the history, not to search results (`headLine` tells them apart).
  const pinnedWorktree = selectedFolder(selected);
  const strip = useMemo(() => (headLine ? pickRows(worktrees, pinnedWorktree) : { rows: NO_WORKTREES, hidden: 0 }), [headLine, worktrees, pinnedWorktree]);
  const lanesOfWorktrees = useMemo(() => worktreeLanes(strip.rows, indexMap, hasMore, headLanes), [strip, indexMap, hasMore, headLanes]);
  const worktreeLinks = useMemo(() => lanesOfWorktrees.filter(lane => lane.tip !== null), [lanesOfWorktrees]);
  const stripRef = useRef(null);
  const origin = LANE_ORIGIN + (headLanes + strip.rows.length) * LANE_WIDTH;
  const stashX = origin + laneCount * LANE_WIDTH;
  // The graph column fits the lanes by default; a drag pins it to a fixed width.
  // Narrower than its lanes, the column clips them and scrolls sideways by
  // itself (`graphOffset`), so the lanes never spill over the message column.
  const autoGraphWidth = Math.max(GRAPH_AUTO_MIN, (laneCount + stashLane + headLanes + strip.rows.length) * LANE_WIDTH + 24);
  const minGraphWidth = graphFloor(autoGraphWidth);
  const graphWidth = Number.isFinite(columns.graph) ? clampColumnWidth('graph', columns.graph, minGraphWidth) : autoGraphWidth;
  const graphOffset = clampGraphScroll(graphScroll, autoGraphWidth, graphWidth);
  const graphOverflow = autoGraphWidth - graphWidth;
  graphView.current = { content: autoGraphWidth, width: graphWidth };
  const columnWidth = key => (key === 'graph' ? graphWidth : columns[key]);
  const columnFloor = key => (key === 'graph' ? minGraphWidth : HISTORY_COLUMNS[key].min);
  /** Shift the graph sideways by `delta` px; false when it is already at that edge. */
  function scrollGraph(delta) {
    const { content, width } = graphView.current;
    const current = clampGraphScroll(graphScroll, content, width);
    const next = clampGraphScroll(current + delta, content, width);
    if (next === current) return false;
    setGraphScroll(next);
    return true;
  }
  const scrollGraphRef = useRef(scrollGraph);
  scrollGraphRef.current = scrollGraph;
  useEffect(() => {
    // A sideways wheel or trackpad swipe over the graph moves the lanes, not the
    // table; at either edge it falls through to the table again. Listened to
    // natively: React's wheel listener is passive and cannot preventDefault.
    const node = scroller.current;
    const wheel = event => {
      if (!event.target.closest?.('.lane-cell')) return;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientWidth : 1;
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0;
      if (sideways && scrollGraphRef.current(sideways * scale)) event.preventDefault();
    };
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, []);
  function beginColResize(key, event) {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    colResize.current = { key, x: event.clientX, width: columnWidth(key), id: event.pointerId };
    setResizing(key);
  }
  function moveColResize(event) {
    const drag = colResize.current;
    if (!drag || event.pointerId !== drag.id) return;
    const width = dragColumnWidth(drag.key, drag.width, event.clientX - drag.x, columnFloor(drag.key));
    setColumns(prev => (prev[drag.key] === width ? prev : { ...prev, [drag.key]: width }));
  }
  function endColResize() {
    if (!colResize.current) return;
    colResize.current = null;
    setResizing(null);
    setColumns(prev => { writeColumnWidths(window.localStorage, prev); return prev; });
  }
  function keyColResize(key, event) {
    let next;
    if (event.key === 'ArrowLeft') next = nudgeColumnWidth(key, columnWidth(key), -KEY_STEP, columnFloor(key));
    else if (event.key === 'ArrowRight') next = nudgeColumnWidth(key, columnWidth(key), KEY_STEP, columnFloor(key));
    else if (event.key === 'Home' || event.key === 'Enter') next = HISTORY_COLUMNS[key].defaultWidth;
    else return;
    event.preventDefault();
    setColumns(prev => { const merged = { ...prev, [key]: next }; writeColumnWidths(window.localStorage, merged); return merged; });
  }
  function resetColResize(key) {
    setColumns(prev => { const merged = { ...prev, [key]: HISTORY_COLUMNS[key].defaultWidth }; writeColumnWidths(window.localStorage, merged); return merged; });
  }
  const columnHandle = key => <span role="separator" tabIndex={0} aria-orientation="vertical"
    className={`col-resize ${resizing === key ? 'active' : ''}`}
    aria-label={t`Resize ${t(HISTORY_COLUMNS[key].label)} column`} title={t('Drag to resize · double-click to reset')}
    aria-valuenow={columnWidth(key)} aria-valuemin={columnFloor(key)} aria-valuemax={HISTORY_COLUMNS[key].max}
    onPointerDown={event => beginColResize(key, event)} onPointerMove={moveColResize} onPointerUp={endColResize}
    onPointerCancel={endColResize} onLostPointerCapture={endColResize}
    onDoubleClick={() => resetColResize(key)} onKeyDown={event => keyColResize(key, event)} />;
  const previousSelection = useRef(null);
  const dragY = useRef(null);
  const dragging = drag?.state?.phase === 'drag' && !drag.state.keyboard;
  useEffect(() => {
    if (!dragging) { dragY.current = null; return; }
    let frame;
    let previous = 0;
    const scroll = time => {
      const node = scroller.current;
      const bounds = node.getBoundingClientRect();
      const y = dragY.current;
      const elapsed = Math.min(32, time - (previous || time));
      previous = time;
      if (y !== null && y >= bounds.top && y <= bounds.bottom) {
        const speed = y < bounds.top + 40 ? -1 : y > bounds.bottom - 40 ? 1 : 0;
        node.scrollTop += speed * elapsed * 0.45;
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);
  useLayoutEffect(() => {
    const node = scroller.current;
    const observer = new ResizeObserver(() => {
      if (node.clientHeight) setViewport({ top: node.scrollTop, height: node.clientHeight });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // A jump (a ref in the sidebar, Go to commit, a parent) brings its commit to
  // the middle when it is off screen, even if it was selected already. Runs
  // before the selection's own minimal scroll, which then has nothing to do.
  const revealed = useRef(0);
  useLayoutEffect(() => {
    if (!reveal || reveal.seq === revealed.current || reveal.oid !== selected) return;
    const index = indexMap.get(reveal.oid);
    if (index === undefined) return;
    revealed.current = reveal.seq;
    const node = scroller.current;
    const top = metrics.top(index);
    const height = metrics.height(index);
    if (top < node.scrollTop || top + height > node.scrollTop + node.clientHeight) {
      node.scrollTop = Math.max(0, top - Math.max(0, node.clientHeight - height) / 2);
      setViewport({ top: node.scrollTop, height: node.clientHeight || 600 });
    }
  }, [reveal, selected, indexMap, metrics]);
  useLayoutEffect(() => {
    const index = indexMap.get(selected);
    if (index === undefined || previousSelection.current === selected) return;
    previousSelection.current = selected;
    setFocusIndex(index);
    const node = scroller.current;
    const top = metrics.top(index);
    const bottom = top + metrics.height(index);
    if (top < node.scrollTop) node.scrollTop = top;
    else if (bottom > node.scrollTop + node.clientHeight) node.scrollTop = bottom - node.clientHeight;
    setViewport({ top: node.scrollTop, height: node.clientHeight || 600 });
    // A clipped graph brings the selected commit's dot into view as well.
    const lane = lanes[index]?.lane;
    if (lane !== undefined) setGraphScroll(prev => revealGraphX(clampGraphScroll(prev, autoGraphWidth, graphWidth), origin + lane * LANE_WIDTH, graphWidth, autoGraphWidth));
  }, [selected, indexMap, metrics, lanes, autoGraphWidth, graphWidth, origin]);
  const { start, end } = metrics.range(commits.length, viewport.top, viewport.height);
  const focused = focusIndex >= start && focusIndex < end ? commits[focusIndex]?.oid : null;
  function keyboard(event) {
    if (matchesShortcut(event, 'pickUp') || matchesShortcut(event, 'drop')) {
      const commit = commits[focusIndex];
      if (commit) drag?.keydown(rowEndpoint(commit, refMap.get(commit.oid), headBranch), event);
      return;
    }
    // The menu key (Shift+F10 by default) is how a keyboard reaches a context
    // menu; the menu opens over the focused row rather than at the pointer.
    if (isMenuKey(event)) {
      const commit = commits[focusIndex];
      if (!commit) return;
      event.preventDefault();
      const row = scroller.current.querySelector(`#commit-${CSS.escape(commit.oid)}`)?.getBoundingClientRect();
      onMenu(commit.oid, row ? row.left + 24 : 24, row ? row.bottom : 24);
      return;
    }
    // Left and right move a clipped graph sideways, two lanes at a time.
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.altKey && !event.metaKey && !event.ctrlKey) {
      if (scrollGraph((event.key === 'ArrowLeft' ? -2 : 2) * LANE_WIDTH)) event.preventDefault();
      return;
    }
    let index = focusIndex;
    if (event.key === 'ArrowDown') index++;
    else if (event.key === 'ArrowUp') index--;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = commits.length - 1;
    else if (event.key === 'PageDown') index += Math.floor(viewport.height / ROW_HEIGHT);
    else if (event.key === 'PageUp') index -= Math.floor(viewport.height / ROW_HEIGHT);
    else return;
    event.preventDefault();
    index = Math.max(0, Math.min(index, commits.length - 1));
    if (commits[index]) onSelect(commits[index].oid, event.shiftKey);
    if (index >= commits.length - 2 && hasMore && !loading) loadMore();
  }
  // One clock reading per render, shared by every visible row: age is a property
  // of the moment the graph is drawn, not of each row on its own.
  const now = commitColors === 'age' ? Date.now() : null;
  const graphClip = graphOverflow > 0
    ? `${graphOffset > 0 ? 'graph-clip-left' : ''} ${graphOffset < graphOverflow ? 'graph-clip-right' : ''}` : '';
  return <div className={`history real-history ${resizing ? 'col-resizing' : ''} ${graphClip}`} data-colors={commitColors} style={{
    '--graph-width': `${graphWidth}px`, '--graph-content': `${autoGraphWidth}px`, '--graph-scroll': `${graphOffset}px`,
    '--col-branch': `${visibleWidth('branch')}px`, '--col-message': `${columns.message}px`,
    '--col-author': `${visibleWidth('author')}px`, '--col-date': `${visibleWidth('date')}px`,
  }}>
    <div className="real-history-columns" ref={columnsRef} onContextMenu={openColumnMenu}>
      <span>{visibility.branch && <>{t('Branch / tag')}{columnHandle('branch')}</>}</span><span>{t('Graph')}{columnHandle('graph')}</span>
      <span>{t('Commit message')}{columnHandle('message')}</span>
      <span className="author-col">{visibility.author && <>{t('Author')}{columnHandle('author')}</>}</span>
      <span>{visibility.date && <>{t('Date')}{columnHandle('date')}</>}</span>
    </div>
    {columnMenu && <Menu x={columnMenu.x} y={columnMenu.y} label={t('Show columns')} onClose={() => setColumnMenu(null)}
      items={TOGGLABLE_COLUMNS.map(key => ({
        key, text: t(HISTORY_COLUMNS[key].label), checked: visibility[key], stayOpen: true, run: () => toggleColumn(key),
      }))} />}
    {summary && summary.paths > 0 && <button className={`worktree-row ${selected === UNCOMMITTED ? 'selected' : ''}`}
      aria-pressed={selected === UNCOMMITTED} title={t('Show the uncommitted files in the details panel')}
      onClick={onUncommitted}>
      <span className="worktree-row-icon"><FilePenLine aria-hidden="true" /></span>
      <span className="worktree-row-text">{tn(summary.paths, 'Uncommitted changes, {n} file', 'Uncommitted changes, {n} files')}</span>
      <span className="worktree-row-chips">{summaryChips(summary).map(chip =>
        <span className={`worktree-chip chip-${chip.key}`} key={chip.key}>{chip.text}</span>)}</span>
    </button>}
    {strip.rows.length > 0 && <WorktreeStrip rows={strip.rows} hidden={strip.hidden} lanes={lanesOfWorktrees} headLane={headLanes === 1} base={worktreeBase} selected={pinnedWorktree}
      visibility={visibility} onMenu={onWorktreeMenu} onSelect={onWorktree} onBoard={onWorktreeBoard} stripRef={stripRef} />}
    <div className="real-history-scroll" ref={scroller} role="listbox" aria-label={t('Commit history')} aria-multiselectable="true" tabIndex={0}
      onDragOverCapture={event => { if (dragging) dragY.current = event.clientY; }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget)) dragY.current = null; }}
      aria-busy={loading} aria-activedescendant={focused && active ? `commit-${focused}` : undefined}
      onKeyDown={keyboard} onScroll={event => {
        const node = event.currentTarget;
        setViewport({ top: node.scrollTop, height: node.clientHeight });
        // The header is a sibling of the scroller, so it has to be shifted by hand
        // to stay aligned once resized columns push the table wider than the pane.
        if (columnsRef.current) columnsRef.current.style.transform = `translateX(${-node.scrollLeft}px)`;
        if (stripRef.current) stripRef.current.style.transform = `translateX(${-node.scrollLeft}px)`;
        if (node.scrollHeight - node.scrollTop - node.clientHeight < ROW_HEIGHT * 15 && hasMore && !loading) loadMore();
      }}>
      <div className="virtual-commits" style={{ height: metrics.totalHeight(commits.length) }}>
        {commits.slice(start, end).map((commit, offset) => <CommitRow key={commit.oid} commit={commit} layout={lanes[start + offset]} index={start + offset} total={commits.length}
          top={metrics.top(start + offset)} height={metrics.height(start + offset)} refLines={refLines.get(commit.oid) || EMPTY_LINES}
          selected={selected === commit.oid} member={selectionSet.has(commit.oid)} head={head === commit.oid} refs={refMap.get(commit.oid)} onSelect={onSelect} onMenu={onMenu} onCheckout={onCheckout} onPickRef={onPickRef} age={now === null ? null : ageStop(commit.committedAt, now)}
          mark={marks[commit.oid] || null} bisect={bisectMarks.get(commit.oid.toLowerCase()) || null} stashes={stashesByBase.get(commit.oid)} stashX={stashX} onStashes={onStashes} drag={drag} headBranch={headBranch} visibility={visibility} origin={origin} headIndex={headIndex} worktreeLinks={worktreeLinks} worktreeBranches={worktreeBranches}
          dayStart={start + offset > 0 && localDayKey(commit.committedAt) !== localDayKey(commits[start + offset - 1].committedAt)} />)}
      </div>
    </div>
    <div className="history-pagination">{loading ? <span role="status">{t('Loading history…')}</span> : hasMore
      ? <button onClick={loadMore}>{t('Load older commits')}</button>
      : <span>{commits.length ? t('Beginning of history') : t('No commits yet. Create your first commit to start this history.')}</span>}</div>
  </div>;
}
