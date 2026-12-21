import { useState } from 'react';
import Button from '../../ui/Button.jsx';
import Dialog from '../../ui/Dialog.jsx';
import Menu from '../../ui/Menu.jsx';
import FileStatus from '../diff/FileStatus.jsx';
import { ShowAll, useBudget } from '../../ui/useBudget.jsx';
import { showAllFiles } from '../diff/FileList.jsx';
import { buildWorktreeMenu } from './worktree-menu.js';
import { finishCommands, folderLabel, worktreeRemoveCommand } from './tools-view.js';
import { failureText, t, tn, tr } from '../../i18n/i18n.js';

const shown = command => command.map(arg => (/[\s"'`$\\]/.test(arg) ? JSON.stringify(arg) : arg)).join(' ');

/** Shared by the lazy board and the graph's lazy actions: one set of words and commands. */
export function useWorktreeActions({ repository, base, onDialog, onWorkspace, onChanged, onRemoved, setNote, refresh, setWorking }) {
  const [squash, setSquash] = useState(null);
  const [apply, setApply] = useState(null);
  async function run(action, done) {
    setWorking(true); setNote('');
    try { await done(await action()); }
    catch (failure) { setNote({ text: failureText(failure, t('That did not finish.')), failed: true }); }
    finally { setWorking(false); refresh?.(); }
  }
  function remove(entry, force) {
    void run(() => window.twig.removeWorktree(repository.id, entry.path, force), result => {
      if (result.ok) { setNote(t`Worktree ${folderLabel(entry.path)} removed.`); onWorkspace?.(result.workspace); onRemoved?.(entry.path); onChanged?.(); }
      else if (result.dirty && !force) confirmRemove(entry, true);
      else setNote({ text: tr(result.message), failed: true });
    });
  }
  function confirmRemove(entry, force = false) {
    onDialog({
      type: 'confirm', title: t`Remove worktree ${folderLabel(entry.path)}`, command: worktreeRemoveCommand(entry.path, force),
      consequence: agentWarning(entry) + (force
        ? `${t`${entry.path} has uncommitted or untracked files. Removing it anyway deletes them for good.`} ${entry.branch ? t`The branch ${entry.branch} and its commits stay.` : ''}`
        : `${t`The folder ${entry.path} is deleted.`} ${entry.branch ? t`The branch ${entry.branch} and its commits stay in the repository.` : t('Its commits stay in the repository.')} ${t('Git refuses if it has uncommitted work.')}`),
      danger: true,
      confirmLabel: force ? t('Remove and discard its changes') : t('Remove worktree'),
      onConfirm: () => remove(entry, force)
    });
  }
  function confirmFinish(entry) {
    onDialog({
      type: 'confirm', title: t`Remove ${folderLabel(entry.path)} and ${entry.branch}`, command: finishCommands(entry.path, entry.branch),
      consequence: agentWarning(entry) + (entry.empty
        ? t`${entry.branch} has no commit of its own, so the folder ${entry.path} and the branch go. Git refuses if the worktree has uncommitted files.`
        : t`Its work is in ${base}, so the folder ${entry.path} and the branch ${entry.branch} go. Git refuses if the worktree has uncommitted files.`),
      danger: true,
      confirmLabel: t('Remove worktree and branch'),
      onConfirm: () => void run(() => window.twig.finishWorktree(repository.id, entry.path), result => {
        if (result.workspace) { onWorkspace?.(result.workspace); onRemoved?.(entry.path); }
        if (result.ok) { setNote(t`Worktree ${folderLabel(entry.path)} and branch ${result.branch} removed.`); onChanged?.(); }
        else setNote({ text: tr(result.message), failed: true });
      })
    });
  }
  async function openSquash(entry) {
    setNote('');
    try { setSquash(await window.twig.planWorktreeSquash(repository.id, entry.path)); }
    catch (failure) { setNote({ text: failureText(failure, t('Could not plan the squash.')), failed: true }); }
  }
  function doSquash(message) {
    const plan = squash;
    setSquash(null);
    void run(() => window.twig.squashWorktree(repository.id, plan.folder, { message, branchOid: plan.branchOid, baseOid: plan.baseOid }), result => {
      if (result.ok) {
        setNote(t`${plan.branch} squashed into ${result.base} as ${result.oid.slice(0, 7)}. Undo takes the commit back.`);
        onChanged?.({ history: true });
      } else setNote({ text: tr(result.message), failed: true });
    });
  }
  function agentWarning(entry) {
    return entry.connected ? `${t('An agent is connected from this folder.')} ` : '';
  }
  function confirmUnlock(entry) {
    onDialog({ type: 'confirm', title: t`Unlock ${folderLabel(entry.path)}`, command: ['worktree', 'unlock', '--', entry.path],
      consequence: t('The worktree can then be removed or pruned. Unlock cannot be undone.'), confirmLabel: t('Unlock'),
      onConfirm: () => void run(() => window.twig.unlockWorktree(repository.id, entry.path), result => {
        setNote(result.ok ? t('Worktree unlocked.') : { text: tr(result.message), failed: true });
      }) });
  }
  async function openApply(entry) {
    setNote('');
    try { setApply({ ...await window.twig.planWorktreeApply(repository.id, entry.path), connected: entry.connected }); }
    catch (failure) { setNote({ text: failureText(failure, t('Could not plan apply.')), failed: true }); }
  }
  function doApply() {
    const plan = apply;
    setApply(null);
    void run(() => window.twig.applyWorktree(repository.id, plan.folder, {
      branchOid: plan.branchOid, baseOid: plan.baseOid, fingerprint: plan.fingerprint
    }), result => {
      if (result.moved) { setApply({ ...result.plan, connected: plan.connected, moved: result.message }); setNote({ text: tr(result.message), failed: true }); }
      else if (result.ok) { setNote(t`Worktree changes staged in ${result.base}. Undo in the base takes them back.`); onChanged?.({ history: true }); }
      else setNote({ text: tr(result.message), failed: true });
    });
  }
  return { confirmRemove, confirmFinish, openSquash, openApply, confirmUnlock,
    dialogs: <>{squash && <SquashDialog plan={squash} onSquash={doSquash} onClose={() => setSquash(null)} />}
      {apply && <ApplyDialog plan={apply} onApply={doApply} onClose={() => setApply(null)} />}</> };
}

/** Loaded only when a worktree menu first opens. No effects and no Git on menu open. */
export default function WorktreeActions({ menu, onClose, others, operation, busy, platform, editor, onShow, onOpen, onBoard, ...options }) {
  const actions = useWorktreeActions(options);
  const handlers = {
    show: onShow, open: onOpen, board: onBoard, squash: actions.openSquash, apply: actions.openApply,
    remove: actions.confirmRemove, finish: actions.confirmFinish, unlock: actions.confirmUnlock,
    copy: async text => { try { await window.twig.copyText(text); options.setNote(t('Copied.')); } catch (failure) { options.setNote({ text: failureText(failure, t('Could not copy.')), failed: true }); } },
    reveal: folder => external(() => window.twig.revealWorktree(options.repository.id, folder)),
    editor: folder => external(() => window.twig.openWorktreeFolder(options.repository.id, folder))
  };
  async function external(action) {
    try { const result = await action(); if (!result.ok) options.setNote({ text: tr(result.message), failed: true }); }
    catch (failure) { options.setNote({ text: failureText(failure, t('That did not finish.')), failed: true }); }
  }
  return <>{menu && <Menu x={menu.x} y={menu.y} onClose={onClose} label={t`Actions for ${folderLabel(menu.card.path)}`}
    items={buildWorktreeMenu({ card: menu.card, base: options.base, others, operation, busy, platform, editor, handlers })} />}{actions.dialogs}</>;
}

function ApplyDialog({ plan, onApply, onClose }) {
  const budget = useBudget(plan.files);
  return <Dialog title={t`Apply to ${plan.base} without committing`} wide onClose={onClose}>
    <form className="squash-dialog apply-dialog" onSubmit={event => { event.preventDefault(); if (!plan.problem) onApply(); }}>
      <p>{t`Commits, uncommitted changes and new files become staged changes on ${plan.base} in ${plan.basePath}. No commit is made.`}</p>
      <p className={plan.connected ? 'history-error' : 'warn'} role={plan.connected ? 'alert' : undefined}>
        {plan.connected && <strong>{t('An agent is connected from this folder.')} </strong>}
        {t('The snapshot is taken when you press Apply. If an agent is still writing, some files may be incomplete.')}</p>
      {plan.moved && <p role="alert" className="warn">{tr(plan.moved)}</p>}
      {plan.problem && <p role="alert" className="warn">{tr(plan.problem)}</p>}
      {plan.warnings.map(warning => <p key={warning} className="warn">{tr(warning)}</p>)}
      <p>{tn(plan.files.length, '{n} file', '{n} files')}</p>
      <ul className="stash-files" aria-label={t('Files this worktree changed')}>
        {budget.shown.map(file => <li key={file.path}><div className="apply-file"><FileStatus status={file.status} /> <code>{file.path}</code> <small>{file.untracked ? t('untracked') : file.binary ? t('binary') : `+${file.insertions ?? 0} −${file.deletions ?? 0}`}</small></div></li>)}
        {budget.hidden > 0 && <li><ShowAll budget={budget} label={showAllFiles} /></li>}
      </ul>
      <p className="muted">{t`In ${plan.folder}, using a temporary copy of its index (GIT_INDEX_FILE), with 🌱 Twig identity and the snapshot message on standard input:`}</p>
      {plan.commands.slice(0, 3).map((argv, index) => <code key={index} className="confirm-command">$ git {shown(argv)}</code>)}
      <p className="muted">{t`Then in ${plan.basePath}; <tree> and <snapshot> are the outputs above:`}</p>
      {plan.commands.slice(3).map((argv, index) => <code key={index} className="confirm-command">$ git {shown(argv)}</code>)}
      <p className="muted">{t('Undo runs git reset --merge in the base while nothing has changed since apply. There is no Redo.')}</p>
      <div className="dialog-actions"><Button type="button" data-autofocus onClick={onClose}>{t('Cancel')}</Button>
        <Button type="submit" className="primary" reason={tr(plan.problem)}>{t('Apply')}</Button></div>
    </form>
  </Dialog>;
}

/**
 * The squash, before it runs: the commits that become one, the message
 * (written from them, the person's to edit), what is left out, and the exact
 * commands, run in the base worktree.
 */
function SquashDialog({ plan, onSquash, onClose }) {
  const [message, setMessage] = useState(plan.message);
  const reason = tr(plan.problem) || (message.trim() ? undefined : t('Write a commit message'));
  return <Dialog title={t`Squash ${plan.branch} into ${plan.base}`} wide onClose={onClose}>
    <form className="squash-dialog" onSubmit={event => { event.preventDefault(); if (!reason) onSquash(message); }}>
      <p className="muted">{tn(plan.commits.length,
        '{n} commit of {branch} become one commit on {base}. The worktree and its branch stay until you remove them.',
        '{n} commits of {branch} become one commit on {base}. The worktree and its branch stay until you remove them.',
        { branch: plan.branch, base: plan.base })}</p>
      {plan.problem && <p role="alert" className="warn">{tr(plan.problem)}</p>}
      {plan.warnings.map(warning => <p key={warning} className="warn">{tr(warning)}</p>)}
      {plan.commits.length > 0 && <ul className="board-commits" aria-label={t('Commits to squash')}>
        {plan.commits.map(commit => <li key={commit.oid}><code>{commit.oid.slice(0, 7)}</code><span>{commit.subject}</span></li>)}
      </ul>}
      <label htmlFor="squash-message">{t('Message')} <span className="muted">{t('— written from the commits, yours to edit')}</span></label>
      <textarea id="squash-message" rows={7} value={message} spellCheck={false} data-autofocus onChange={event => setMessage(event.target.value)} />
      {plan.commands.length > 0 && <>
        <p className="muted">{t`These commands will run in ${plan.basePath}, the message on standard input:`}</p>
        {plan.commands.map((argv, index) => <code key={index} className="confirm-command">$ git {shown(argv)}</code>)}
        <p className="muted">{t`Your pre-commit and commit-msg automations run before the commit. If one of them, a conflict or a Git hook stops it, ${plan.base} is put back as it was (git reset --merge). Undo in ${plan.base} takes the commit back and leaves its changes staged.`}</p>
      </>}
      <div className="dialog-actions">
        <Button type="button" onClick={onClose}>{t('Cancel')}</Button>
        <Button type="submit" className="primary" reason={reason}>{t`Squash into ${plan.base}`}</Button>
      </div>
    </form>
  </Dialog>;
}
