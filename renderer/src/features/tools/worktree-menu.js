import { compareChoices, finishable, folderLabel, launchCommand, squashReason, worktreeMutationReason, worktreeRemoveReason } from './tools-view.js';
import { t } from '../../i18n/i18n.js';

/** The card already holds every input: opening this menu never reads Git. */
export function buildWorktreeMenu({ card, base, others = [], operation = { kind: 'none' }, busy = false, platform, editor, handlers }) {
  const blocked = worktreeMutationReason(card, operation, busy);
  const folderReason = card.forged ? t('The .git file of this folder does not lead to its repository.')
    : card.prunable ? t('Its folder is gone') : card.bare ? t('A bare repository has no files to show') : undefined;
  const choices = compareChoices(others, card.path);
  const items = [
    { key: 'show', text: t('Show in history'), reason: !card.head ? t('This worktree has no commit to show') : handlers.showReason, run: () => handlers.show(card.head) },
    { key: 'open', text: t('Open as tab'), reason: folderReason || (card.current ? t('This worktree is open in this tab') : undefined), run: () => handlers.open(card.path) },
    { key: 'compare', text: t('Compare with'), reason: folderReason || (card.main ? t('This is the base') : !choices.length ? t('No other worktree to compare with') : undefined),
      submenu: choices.map(entry => ({ key: `compare-${entry.path}`, text: `${folderLabel(entry.path)}${entry.branch ? ` (${entry.branch})` : ''}`, run: () => handlers.board(card.path, entry.path) })) },
    { key: 'board', text: t('All worktrees'), run: () => handlers.board(card.path) }
  ];
  if (!card.main) items.push({ separator: true },
    { key: 'squash', text: base ? t`Squash into ${base}…` : t('Squash into base…'), reason: blocked || folderReason || squashReason(card, base, busy), run: () => handlers.squash(card) },
    { key: 'apply', text: base ? t`Apply to ${base} without committing…` : t('Apply to base without committing…'),
      reason: blocked || folderReason || (!base ? t('The main worktree is not on a branch') : card.branch === base ? t('This is the base')
        : !card.ahead && !card.changes?.files ? t('This worktree has no changes to apply.') : undefined), run: () => handlers.apply(card) });
  items.push({ separator: true },
    { key: 'reveal', text: platform === 'darwin' ? t('Reveal in Finder') : platform === 'win32' ? t('Show in Explorer') : t('Show in file manager'), reason: folderReason, run: () => handlers.reveal(card.path) });
  // App supplies the saved editor's label; System default intentionally has no folder action.
  const label = typeof editor === 'string' ? editor : editor?.label;
  if (label && label !== 'System default' && editor?.preset !== 'system') items.push({ key: 'editor', text: t`Open folder in ${label}`, reason: folderReason, run: () => handlers.editor(card.path) });
  items.push({ key: 'copy', text: t('Copy'), submenu: [
    { key: 'copy-path', text: t('Folder path'), run: () => handlers.copy(card.path) },
    { key: 'copy-branch', text: t('Branch name'), reason: card.branch ? undefined : t('This worktree is not on a branch'), run: () => handlers.copy(card.branch) },
    { key: 'copy-sha', text: t('SHA'), reason: card.head ? undefined : t('This worktree has no commit to show'), run: () => handlers.copy(card.head) },
    { key: 'copy-launch', text: t('Agent launch command'), run: () => handlers.copy(launchCommand(card.path, platform)) }
  ] });
  if (!card.main) {
    items.push({ separator: true });
    if (card.locked) items.push({ key: 'unlock', text: t('Unlock…'), reason: blocked || folderReason, run: () => handlers.unlock(card) });
    const finish = finishable(card);
    items.push({ key: 'remove', text: finish ? t('Remove worktree and branch…') : t('Remove…'), danger: true,
      reason: blocked || folderReason || worktreeRemoveReason(card, busy), run: () => (finish ? handlers.finish : handlers.remove)(card) });
  }
  return items;
}
