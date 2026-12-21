import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('twig', Object.freeze({
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getLanguage: () => ipcRenderer.invoke('language:get'),
  setLanguage: choice => ipcRenderer.invoke('language:set', choice),
  checkForUpdate: () => ipcRenderer.invoke('update:check'),
  getUpdateState: () => ipcRenderer.invoke('update:state'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  cancelUpdate: () => ipcRenderer.invoke('update:cancel'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  setAutoUpdateCheck: value => ipcRenderer.invoke('update:auto', value),
  onUpdateState: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid update listener');
    const callback = (_event, state) => listener(state);
    ipcRenderer.on('update:state', callback);
    return () => ipcRenderer.removeListener('update:state', callback);
  },
  getSshKeys: () => ipcRenderer.invoke('ssh:keys'),
  secureSshKey: name => ipcRenderer.invoke('ssh:secure-key', name),
  getSshConfig: () => ipcRenderer.invoke('ssh:config'),
  generateSshKey: (name, comment, passphrase) => ipcRenderer.invoke('ssh:generate', name, comment, passphrase),
  saveSshConfig: (content, digest) => ipcRenderer.invoke('ssh:save-config', content, digest),
  testSshConnection: target => ipcRenderer.invoke('ssh:test', target),
  cancelSshConnection: () => ipcRenderer.invoke('ssh:cancel'),
  addSshHost: (key, host, digest) => ipcRenderer.invoke('ssh:add-host', key, host, digest),
  scanSshHost: target => ipcRenderer.invoke('ssh:scan-host', target),
  trustSshHost: token => ipcRenderer.invoke('ssh:trust-host', token),
  getAskpassPrompt: () => ipcRenderer.invoke('askpass:current'),
  answerAskpass: (id, answer) => ipcRenderer.invoke('askpass:answer', id, answer),
  onAskpassPrompt: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid askpass listener');
    const callback = (_event, view) => listener(view);
    ipcRenderer.on('askpass:prompt', callback);
    return () => ipcRenderer.removeListener('askpass:prompt', callback);
  },
  getUndoState: id => ipcRenderer.invoke('undo:state', id),
  moveUndo: (id, direction) => ipcRenderer.invoke('undo:move', id, direction),
  onUndoUpdate: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid Undo listener');
    const callback = (_event, update) => listener(update);
    ipcRenderer.on('undo:update', callback);
    return () => ipcRenderer.removeListener('undo:update', callback);
  },
  watchRepository: id => ipcRenderer.invoke('repo:watch', id),
  onRepositoryChange: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid repository-change listener');
    const callback = (_event, update) => listener(update);
    ipcRenderer.on('repo:external-change', callback);
    return () => ipcRenderer.removeListener('repo:external-change', callback);
  },
  getMcpSettings: () => ipcRenderer.invoke('mcp:get'),
  setMcpEnabled: enabled => ipcRenderer.invoke('mcp:set', enabled),
  reportUiContext: context => ipcRenderer.send('mcp:ui-context', context),
  setMcpCommitsAllowed: allowed => ipcRenderer.invoke('mcp:allow-commits', allowed),
  getCommitProposal: () => ipcRenderer.invoke('mcp:proposal-current'),
  decideCommitProposal: (id, decision) => ipcRenderer.invoke('mcp:proposal-decide', id, decision),
  getCommitProposalFile: (id, file) => ipcRenderer.invoke('mcp:proposal-file', id, file),
  onCommitProposal: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid proposal listener');
    const callback = (_event, proposal) => listener(proposal);
    ipcRenderer.on('mcp:proposal', callback);
    return () => ipcRenderer.removeListener('mcp:proposal', callback);
  },
  onCommitProposalStep: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid proposal step listener');
    const callback = (_event, step) => listener(step);
    ipcRenderer.on('mcp:proposal-step', callback);
    return () => ipcRenderer.removeListener('mcp:proposal-step', callback);
  },
  getBackgroundFetch: () => ipcRenderer.invoke('fetch:get'),
  setBackgroundFetch: interval => ipcRenderer.invoke('fetch:set', interval),
  getBackgroundFetchStatus: id => ipcRenderer.invoke('fetch:status', id),
  onBackgroundFetch: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid background-fetch listener');
    const callback = (_event, update) => listener(update);
    ipcRenderer.on('fetch:update', callback);
    return () => ipcRenderer.removeListener('fetch:update', callback);
  },
  getLfsStatus: (id) => ipcRenderer.invoke('lfs:status', id),
  pullLfs: (id) => ipcRenderer.invoke('lfs:pull', id),
  cancelRepositoryTool: (id) => ipcRenderer.invoke('tools:cancel', id),
  getRepositoryStats: (id) => ipcRenderer.invoke('maintenance:stats', id),
  runMaintenance: (id, task) => ipcRenderer.invoke('maintenance:run', id, task),
  getSubmodules: (id) => ipcRenderer.invoke('submodules:list', id),
  updateSubmodules: (id, paths = null) => ipcRenderer.invoke('submodules:update', id, paths),
  openSubmodule: (id, path) => ipcRenderer.invoke('submodules:open', id, path),
  getWorktrees: (id) => ipcRenderer.invoke('worktrees:list', id),
  planWorktree: (id, name, where = 'next') => ipcRenderer.invoke('worktrees:plan', id, name, where),
  addWorktree: (id, request) => ipcRenderer.invoke('worktrees:add', id, request),
  removeWorktree: (id, path, force = false) => ipcRenderer.invoke('worktrees:remove', id, path, force),
  pruneWorktrees: (id) => ipcRenderer.invoke('worktrees:prune', id),
  openWorktree: (id, path) => ipcRenderer.invoke('worktrees:open', id, path),
  getWorktreeBoard: (id, fresh = true) => ipcRenderer.invoke('worktrees:board', id, fresh),
  getGraphWorktrees: (id, fresh = true) => ipcRenderer.invoke('worktrees:graph', id, fresh),
  getWorktreeReview: (id, path) => ipcRenderer.invoke('worktrees:review', id, path),
  getWorktreeFileDiff: (id, path, file, untracked = false) => ipcRenderer.invoke('worktrees:file-diff', id, path, file, untracked),
  planWorktreeApply: (id, folder) => ipcRenderer.invoke('worktrees:apply-plan', id, folder),
  applyWorktree: (id, folder, request) => ipcRenderer.invoke('worktrees:apply', id, folder, request),
  revealWorktree: (id, folder) => ipcRenderer.invoke('worktrees:reveal', id, folder),
  openWorktreeFolder: (id, folder) => ipcRenderer.invoke('worktrees:open-folder', id, folder),
  unlockWorktree: (id, folder) => ipcRenderer.invoke('worktrees:unlock', id, folder),
  planWorktreeSquash: (id, path) => ipcRenderer.invoke('worktrees:squash-plan', id, path),
  squashWorktree: (id, path, request) => ipcRenderer.invoke('worktrees:squash', id, path, request),
  finishWorktree: (id, path) => ipcRenderer.invoke('worktrees:finish', id, path),
  compareWorktrees: (id, left, right) => ipcRenderer.invoke('worktrees:compare', id, left, right),
  getWorktreeCompareDiff: (id, left, right, file) => ipcRenderer.invoke('worktrees:compare-file', id, left, right, file),
  onMcpAgents: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid agents listener');
    const callback = () => listener();
    ipcRenderer.on('mcp:agents', callback);
    return () => ipcRenderer.removeListener('mcp:agents', callback);
  },
  exportPatches: (id, oids) => ipcRenderer.invoke('patch:export', id, oids),
  choosePatch: (id) => ipcRenderer.invoke('patch:choose', id),
  applyPatchCommits: (id, token) => ipcRenderer.invoke('patch:am', id, token),
  applyPatchFiles: (id, token, index = false) => ipcRenderer.invoke('patch:apply', id, token, index),
  getWorkspace: () => ipcRenderer.invoke('workspace:startup'),
  checkGit: () => ipcRenderer.invoke('git:check'),
  onWorkspaceUpdate: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid workspace listener');
    const callback = (_event, workspace) => listener(workspace);
    ipcRenderer.on('workspace:update', callback);
    return () => ipcRenderer.removeListener('workspace:update', callback);
  },
  onRefreshKey: listener => {
    if (typeof listener !== 'function') throw new TypeError('Invalid refresh listener');
    const callback = () => listener();
    ipcRenderer.on('app:refresh', callback);
    return () => ipcRenderer.removeListener('app:refresh', callback);
  },
  openRepository: () => ipcRenderer.invoke('repositories:open'),
  initRepository: (token) => ipcRenderer.invoke('repositories:init', token),
  chooseRepositoryLocation: (id) => ipcRenderer.invoke('repositories:choose-location', id),
  locateRepository: (id, token) => ipcRenderer.invoke('repositories:locate', id, token),
  selectRepository: (id) => ipcRenderer.invoke('repositories:select', id),
  removeRepository: (id) => ipcRenderer.invoke('repositories:remove', id),
  resetDemoWorkspace: () => ipcRenderer.invoke('sandbox:reset'),
  setDemoWorkspaceVisible: (visible) => ipcRenderer.invoke('sandbox:visible', visible),
  getRemotes: (id) => ipcRenderer.invoke('remotes:read', id),
  changeRemote: (id, action, name, url = null, expected = null) => ipcRenderer.invoke('remotes:change', id, action, name, url, expected),
  cancelRemote: (id) => ipcRenderer.invoke('remotes:cancel', id),
  chooseCloneDestination: () => ipcRenderer.invoke('clone:destination'),
  cloneRepository: (token, name, url) => ipcRenderer.invoke('clone:start', token, name, url),
  cancelClone: () => ipcRenderer.invoke('clone:cancel'),
  getGitProfile: (id, scope) => ipcRenderer.invoke('profile:read', id, scope),
  saveGitProfileValue: (id, scope, key, value, expected) => ipcRenderer.invoke('profile:save', id, scope, key, value, expected),
  getHistoryPage: (id, skip = 0, limit = 250) => ipcRenderer.invoke('history:page', id, skip, limit),
  getRefs: (id) => ipcRenderer.invoke('history:refs', id),
  getTagDetails: (id) => ipcRenderer.invoke('refs:tags', id),
  getCommit: (id, oid) => ipcRenderer.invoke('history:commit', id, oid),
  getSignature: (id, oid) => ipcRenderer.invoke('history:signature', id, oid),
  getCommitFiles: (id, oid) => ipcRenderer.invoke('history:files', id, oid),
  getFileDiff: (id, oid, file, base = null) => ipcRenderer.invoke('history:diff', id, oid, file, base),
  getImagePair: (id, file, source) => ipcRenderer.invoke('history:image', id, file, source),
  getFileText: (id, file, source) => ipcRenderer.invoke('history:file-text', id, file, source),
  compareCommits: (id, base, oid) => ipcRenderer.invoke('history:compare', id, base, oid),
  getReflog: (id, branch = null, skip = 0) => ipcRenderer.invoke('reflog:read', id, branch, skip),
  getDiscards: id => ipcRenderer.invoke('discard:list', id),
  restoreDiscard: (id, backup) => ipcRenderer.invoke('discard:restore', id, backup),
  moveBranchTo: (id, branch, oid, expected) => ipcRenderer.invoke('reflog:move-branch', id, branch, oid, expected),
  getRebaseCandidates: (id, oid) => ipcRenderer.invoke('history:rebase-todo', id, oid),
  listMarks: (id) => ipcRenderer.invoke('marks:list', id),
  setMark: (id, oid, color, note) => ipcRenderer.invoke('marks:set', id, oid, color, note),
  clearMark: (id, oid) => ipcRenderer.invoke('marks:clear', id, oid),
  getFileHistory: (id, file) => ipcRenderer.invoke('history:file-log', id, file),
  getBlame: (id, oid, path) => ipcRenderer.invoke('blame:file', id, oid, path),
  getReverseBlame: (id, startOid, endRef, path) => ipcRenderer.invoke('blame:reverse', id, startOid, endRef, path),
  getBlameBefore: (id, oid, path, line, parentIndex = null) => ipcRenderer.invoke('blame:before', id, oid, path, line, parentIndex),
  cancelBlame: (id) => ipcRenderer.invoke('blame:cancel', id),
  searchHistory: (id, query, mode = 'message') => ipcRenderer.invoke('history:search', id, query, mode),
  copyText: (text) => ipcRenderer.invoke('app:copy', text),
  getEditor: () => ipcRenderer.invoke('editor:get'),
  setEditor: (preset) => ipcRenderer.invoke('editor:set', preset),
  openInEditor: (id, path) => ipcRenderer.invoke('file:open', id, path),
  revealFile: (id, path) => ipcRenderer.invoke('file:reveal', id, path),
  readWorktree: (id) => ipcRenderer.invoke('worktree:read', id),
  getWorktreeDiff: (id, path, staged = false) => ipcRenderer.invoke('worktree:diff', id, path, staged),
  stageFile: (id, path) => ipcRenderer.invoke('worktree:stage', id, path),
  unstageFile: (id, path, unborn = false) => ipcRenderer.invoke('worktree:unstage', id, path, unborn),
  getUntrackedDiff: (id, path) => ipcRenderer.invoke('worktree:untracked-diff', id, path),
  applyUntrackedSelection: (id, path, digest, selection) => ipcRenderer.invoke('worktree:apply-untracked', id, path, digest, selection),
  stageAll: (id, scope, only = null) => ipcRenderer.invoke('worktree:stage-all', id, scope, only),
  unstageAll: (id, only = null) => ipcRenderer.invoke('worktree:unstage-all', id, only),
  addIgnoreRule: (id, path, kind) => ipcRenderer.invoke('worktree:ignore', id, path, kind),
  discardFile: (id, path, section) => ipcRenderer.invoke('worktree:discard', id, path, section),
  discardAll: (id, scope) => ipcRenderer.invoke('worktree:discard-all', id, scope),
  discardSelection: (id, path, digest, selection) => ipcRenderer.invoke('worktree:discard-lines', id, path, digest, selection),
  applySelection: (id, path, staged, digest, selection) => ipcRenderer.invoke('worktree:apply', id, path, staged, digest, selection),
  createCommit: (id, message, amend = false, expectedHead = null, coAuthors = [], bump = null) => ipcRenderer.invoke('worktree:commit', id, message, amend, amend ? expectedHead : null, coAuthors, bump),
  getBumpPlan: id => ipcRenderer.invoke('automation:bump-plan', id),
  getCoAuthors: (id) => ipcRenderer.invoke('worktree:co-authors', id),
  stashPush: (id, includeUntracked = false, message = '') => ipcRenderer.invoke('stash:push', id, includeUntracked, message),
  stashPop: (id) => ipcRenderer.invoke('stash:pop', id),
  stashList: (id) => ipcRenderer.invoke('stash:list', id),
  stashFiles: (id, oid) => ipcRenderer.invoke('stash:files', id, oid),
  stashDiff: (id, oid, path, untracked = false) => ipcRenderer.invoke('stash:diff', id, oid, path, untracked),
  stashAction: (id, action, index, expectedOid, name = null) => ipcRenderer.invoke('stash:action', id, action, index, expectedOid, name),
  getDivergence: (id, branch = null) => ipcRenderer.invoke('sync:divergence', id, branch),
  runSync: (id, mode, branch = null, remote = null) => ipcRenderer.invoke('sync:run', id, mode, branch, remote),
  removeGitLock: (id, file) => ipcRenderer.invoke('git:remove-lock', id, file),
  countDetachedCommits: id => ipcRenderer.invoke('git:detached-commits', id),
  cancelSync: (id) => ipcRenderer.invoke('sync:cancel', id),
  runDrop: (id, request) => ipcRenderer.invoke('sync:drop', id, request),
  pushRef: (id, remote, ref, remove = false) => ipcRenderer.invoke('sync:push-ref', id, remote, ref, remove),
  getOperationState: (id) => ipcRenderer.invoke('ops:state', id),
  mergeRevision: (id, revision, noFf = false) => ipcRenderer.invoke('ops:merge', id, revision, noFf),
  cherryPick: (id, oid) => ipcRenderer.invoke('ops:cherry-pick', id, oid),
  revertCommit: (id, oid, mainline = null) => ipcRenderer.invoke('ops:revert', id, oid, mainline),
  cherryPickMany: (id, oids) => ipcRenderer.invoke('ops:cherry-pick-many', id, oids),
  revertMany: (id, oids) => ipcRenderer.invoke('ops:revert-many', id, oids),
  resetTo: (id, mode, oid) => ipcRenderer.invoke('ops:reset', id, mode, oid),
  runSequencer: (id, kind, step) => ipcRenderer.invoke('ops:sequencer', id, kind, step),
  rebaseOnto: (id, oid, entries = null) => ipcRenderer.invoke('ops:rebase', id, oid, entries),
  rewordCommit: (id, oid, message) => ipcRenderer.invoke('ops:reword', id, oid, message),
  createBranch: (id, name, startPoint, checkout = false) => ipcRenderer.invoke('refs:create-branch', id, name, startPoint, checkout),
  createTag: (id, name, oid, message = '') => ipcRenderer.invoke('refs:create-tag', id, name, oid, message),
  checkoutRef: (id, target, detach = false) => ipcRenderer.invoke('refs:checkout', id, target, detach),
  deleteBranch: (id, name, force = false) => ipcRenderer.invoke('refs:delete-branch', id, name, force),
  renameBranch: (id, from, to) => ipcRenderer.invoke('refs:rename-branch', id, from, to),
  setUpstream: (id, branch, upstream) => ipcRenderer.invoke('refs:upstream', id, branch, upstream),
  deleteTag: (id, name) => ipcRenderer.invoke('refs:delete-tag', id, name),
  getBisectState: (id) => ipcRenderer.invoke('bisect:state', id),
  runBisect: (id, step, oid = null) => ipcRenderer.invoke('bisect:run', id, step, oid),
  readConflict: (id, path) => ipcRenderer.invoke('conflict:read', id, path),
  saveConflict: (id, path, content, mtimeMs, size) => ipcRenderer.invoke('conflict:save', id, path, content, mtimeMs, size),
  takeConflictSide: (id, path, side) => ipcRenderer.invoke('conflict:take', id, path, side),
  settleConflictDeletion: (id, file, keep) => ipcRenderer.invoke('conflict:settle-deleted', id, file, keep),
  markConflictResolved: (id, path) => ipcRenderer.invoke('conflict:resolve', id, path),
  restoreConflict: (id, path) => ipcRenderer.invoke('conflict:restore', id, path),
  getAutomationConfig: (id) => ipcRenderer.invoke('automation:config', id),
  saveAutomationConfig: (id, config) => ipcRenderer.invoke('automation:save', id, config),
  trustAutomations: (id, trust) => ipcRenderer.invoke('automation:trust', id, trust),
  runAutomation: (id, event, options = null) => ipcRenderer.invoke('automation:run', id, event, options),
  cancelAutomation: (id) => ipcRenderer.invoke('automation:cancel', id),
  getAutomationRuns: (id) => ipcRenderer.invoke('automation:runs', id),
  getAutomationRun: (id, executionId) => ipcRenderer.invoke('automation:run-detail', id, executionId),
  onAutomationStep: (listener) => {
    if (typeof listener !== 'function') throw new TypeError('Automation listener must be a function');
    const callback = (_event, step) => listener(step);
    ipcRenderer.on('automation:step', callback);
    return () => ipcRenderer.removeListener('automation:step', callback);
  },
  getConsoleEntries: () => ipcRenderer.invoke('console:entries'),
  getConsoleOutput: (id) => ipcRenderer.invoke('console:output', id),
  clearConsole: () => ipcRenderer.invoke('console:clear'),
  runConsoleCommand: (id, input) => ipcRenderer.invoke('console:run-command', id, input),
  onConsoleUpdate: (listener) => {
    if (typeof listener !== 'function') throw new TypeError('Console listener must be a function');
    const callback = (_event, update) => listener(update);
    ipcRenderer.on('console:update', callback);
    return () => ipcRenderer.removeListener('console:update', callback);
  }
}));
