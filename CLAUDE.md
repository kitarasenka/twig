# twig

🌱 Twig — автономный десктопный Git-клиент на Electron + React 18 + Vite,
JavaScript ESM / Node 20. Бриф-источник правды: `PROMPT.md`, прочитать целиком.

Отдельный публичный репозиторий (`github.com/kitarasenka/twig`), выделен из
приватного монорепозитория `nodes-managers` (каталог `modules/git_desk`) через
`git subtree split` — история M0…M6 сохранена, пути в старых коммитах остались с
префиксом `modules/git_desk/`. Это **не** сервис nodex: `nodex.json`, PM2-запись
и упоминания монорепо в новом коде не нужны. В `nodes-managers/modules/git_desk`
пока лежит незакоммиченная копия того же состояния — трогать её отдельно.

Название во всех пользовательских текстах — **🌱 Twig**, с росточком и пробелом:
сайт, кнопки, заголовки, метаданные страницы, сообщения приложения и документация.
Технические идентификаторы `twig`, пути и имена файлов установщиков — отдельные
машинные имена; написание бренда ими не определяется.

## Состояние

Контекстное меню worktree в графе и Apply (2026-11-10, вне вех; по задаче пользователя). `WorktreeStrip` открывает меню правой кнопкой и через `isMenuKey` (Menu / Shift+F10), без чтения Git; остальные меню графа закрываются взаимно. Чистый `features/tools/worktree-menu.js` строит Show in history (через jump/reveal; отсутствующий commit объясняется), Open as tab, Compare with (оба worktree передаются доске), All worktrees, Squash, Apply, Reveal, открытие папки в выбранном редакторе (без System default), Copy, Unlock и Remove/Finish с причинами и danger. У main нет мутаций, у forged они выключены. Общий ленивый `WorktreeActions.jsx` хранит Remove, Finish, SquashDialog и ApplyDialog для графа и доски; второй вопрос Remove с `--force` общий, подключённый из папки агент назван в вопросе. Удаление выбранного worktree возвращает выбор на вершину; Unlock доступен и на доске. **Apply:** `worktrees:apply-plan|apply` → `planApply` / `applyWorktree` в `main/git/worktree-board.js`; список файлов как в review, отказы и предупреждение о файлах базы, ветка/папка назначения, точные argv (выходы write-tree/commit-tree обозначены `<tree>` / `<snapshot>`), заметное предупреждение при connected. Временная копия индекса (`withEverythingStaged` принимает проверенный Git-prefix linked worktree), add --all → write-tree → commit-tree --no-gpg-sign с собственным identity и сообщением через stdin → merge --squash --no-autostash в базе. Индекс/файлы источника и HEAD базы не меняются; снимок висячий, refs/twig/discard и squash-записей нет, Done не появляется. Перед применением сверяются оба tip и SHA-256 отпечатка status/index/метаданных изменённых файлов, повторно после снимка; moved возвращает новый план в диалог. Конфликт или отказ откатывается reset --merge; файлы конфликтов названы. `worktrees:apply` в Undo (scope all): reset --merge, затем цепочка заканчивается словами, Redo нет; любое позднейшее изменение запрещает инверсию. **IPC:** reveal/open-folder/unlock проверяют sender/frame/число аргументов и папку по сохранённому репозиторию и списку worktree, forged отвергается; reveal — showItemInFolder. `planOpenFolder` запрещает System default; один spawn без shell и с журналом переиспользует `launchEditor`. Unlock идёт через undo.perform и явно обрывает цепочку даже при неизменном снимке status. Мост и точный список smoke обновлены. Безопасное чтение forged worktree через проверенный git-dir сохранено; его мутации запрещены. 41 новый ключ переведён во все 8 каталогов (носителями не вычитано), устаревшая подсказка locked удалена, `i18n-keys.mjs --messages` выполнен. Проверено на macOS / Node 20.20.0 / Git 2.54.0: полностью `npm test` и `npm run test:smoke` зелёные (включая tools-smoke после выноса); после финальной правки списка файлов/сверки выбора повторены build, worktree-board и worktree-graph-smoke. Настоящий Git: commits + незакоммиченное + untracked в staged базы, индекс/файлы источника побайтно прежние, HEAD базы на месте, несвязанные файлы базы целы, одинаковый untracked по целевому пути вызывает отказ без потери, конфликты/отказы плана/moved, настоящий UndoService, отсутствие squash refs, unlock и барьер цепочки. Node-проверки меню — порядок, причины, forged/main/locked/finishable, Compare/Copy и редактор; Electron — мышь/клавиатура, Squash поверх графа + Undo, Apply Cancel/подтверждение/устаревший план + diff --cached + Undo, выбранный Remove с --force, Unlock, Compare, отказы новых IPC (папка, аргументы, sender/frame/arity). Снимки `artifacts/worktree-{menu,apply}-{dark,light}.png` просмотрены; исправлено процентное обрезание списка файлов Apply. Основной бандл 482,78 КБ, меню и диалоги ленивые; новых токенов, сети и таймеров нет. `git diff --check` чисто. Не проверено: нативные Windows и Linux, запуск настоящего внешнего редактора/файлового менеджера на этих системах. Версия 0.26.0 → **0.27.0** (minor, по поручению пользователя 2026-12-21): тегом `twig-v0.27.0` уезжают это меню с Apply и вместе с ним MCP-правки того же рабочего дерева — `paths`/`excludePaths` (`main/mcp/file-selection.js`), `outline` и `hunks` (`outline.js`), `snapshot`/`since` (`snapshots.js`, `incremental.js` — зависимость `diff` 9.0.0 в `dependencies`), `search_history diffs: false`, укороченные описания и INSTRUCTIONS, замер токенов `site/mcp-benchmark.json` (`js-tiktoken` в devDependencies, `scripts/mcp-sessions.mjs`, проверка `scripts/checks/mcp-review.mjs` в `npm test` не входит).

Сведение четырёх правок 2026-11-10 (ветка `fix/first-day-dead-ends`, по поручению пользователя «по пункту 1 сделай 1–6»): потоки делались параллельно в worktree и сведены merge; конфликты были только в записях ниже, `exec.js` (askpass-сессия + счётчик `gitRunningIn`) и списках проверок `package.json`. 154 новые строки переведены агентами во все 8 каталогов (носителями не вычитаны), 6 устаревших ключей удалены; ja «Put the conflict back» = 競合状態に戻す (не 元に戻す — это Undo). `patches.mjs` иногда падал сам: искал в журнале `caf`, а это бывает внутри хэша `rev-parse` — теперь ищет `+caf`. `npm test` и все 28 смоуков зелёные, основной бандл 481 КБ (вынесены лениво `WorktreeScreen`, `OperationBanner`, `confirm-plans.js`, `AskpassDialog`). Версия 0.25.0 → **0.26.0** (minor, по поручению пользователя): тегом `twig-v0.26.0` уезжают все шесть правок.

Тупики после аудита: возврат, Clone, worktree (2026-11-10, вне вех; по поручению пользователя, пункты 1.5–1.6 разбора конкурентов). **Back to history** со всех экранов (Stashes, Reflog, Branches, Worktrees, Submodules, Maintenance, Automations, staging) возвращает прежний выбор, а не верхний commit: `lastPlace` в `HistoryWorkspace` помнит последний выбор не-экрана (commit, Uncommitted, строка worktree), `backToHistory` выбирает его и шлёт `reveal`; commit, которого нет в истории, — вершина. Дифф/история файла/blame/конфликт выбор и раньше не трогали. **Clone**: имя папки следует за URL (`settings/clone-name.js`, `cloneFolderName`, как `git clone`, только имя, которое примет `validateCloneName`), пока человек не впишет своё; черновик (URL, имя, папка, ошибка) живёт в App (`cloneDraft`), поэтому Show output, закрывающий диалог, ничего не теряет; после провала хвост вывода Git — в диалоге («What Git said»); `clone:destination` отдаёт `expires`, истёкшая папка просит выбрать её снова. **Worktree**: ветка, чей reflog знает только своё создание (`unmovedBranches`, один `git log -g` на все ветки с ahead = 0), — `empty`, «No commits yet», не Done; Remove worktree and branch для неё разрешён (`finishable`). Влитое на форже распознаётся (`mergedOnForge`, только при ahead > 0 и behind > 0): rebase merge — каждый commit ветки имеет commit с тем же `patch-id --stable` среди 200 новейших commit базы, squash — patch-id всего `base...tip`; один `patch-id` на всё, объекты не пишутся, ответ кэшируется по (tip базы, tip ветки), `forge: true`. Squash с разрешёнными конфликтами не распознаётся. Проверки: `worktree-board.mjs` (свежий, ordinary merge, squash и rebase как на форже, частично влитая, кэш, finish), `repositories.mjs` (`cloneFolderName`), смоуки `history-smoke` (глубокий commit → Stashes → Back), `repositories-smoke` (имя из URL, провал, Show output и форма), `worktree-graph-smoke` («No commits yet»), `tools-smoke`. Переводов новых строк ещё нет. Версия не менялась.

Git и ssh спрашивают в окне (2026-11-10, вне вех; UX7 аудита, по поручению пользователя). Было: push/pull по HTTPS без сохранённого credential helper и ключ с паролем падали без вопроса. Выяснилось, что прежний `GIT_ASKPASS` (`"execPath" "askpass.cjs"` строкой) **не запускался никогда**: Git и ssh исполняют askpass как один файл без shell, «cannot exec» → «terminal prompts disabled». Теперь `main/askpass.js` (без electron): при старте `mkdtemp` 0700 во временной папке, копия `askpass.cjs` и исполняемая обёртка `askpass` (`#!/bin/sh exec <execPath> <script>`, пути в кавычках), Unix-сокет 0600 (Windows — named pipe). `runGit({ prompt: true })` (`setAskpassBroker`) открывает сессию: одноразовый токен + `TWIG_ASKPASS_SOCKET`, `GIT_ASKPASS` = `SSH_ASKPASS` = обёртка, `SSH_ASKPASS_REQUIRE=force`, ставятся после `env` вызывающего; без `prompt` переменные `TWIG_ASKPASS_*` вычищаются. `prompt` только у действий человека: `runSync`, `pushRef`, clone, fetch на экране Remotes, submodule update, `lfs pull`, drag-and-drop; фоновый fetch, MCP и чтения не спрашивают. Сессия закрывается на `exit` Git, на отмене (до `kill`: askpass держит stderr Git, иначе `close` не наступит) и в `finish`: вопрос уходит с экрана. `createPromptQueue`: один вопрос за раз, 5 мин на ответ, ответ ≤ 4096 без переводов строк. Виды (`classifyPrompt`): secret (password/passphrase/token — поле type=password, для https подсказка про personal access token), text, host (неизвестный host key: отпечаток, Cancel в фокусе, «Trust this host» = `yes`), confirm, notice. Каналы `askpass:current|answer`, событие `askpass:prompt`; мост `getAskpassPrompt`, `answerAskpass`, `onAskpassPrompt`. Окно — ленивый чанк `features/askpass/AskpassDialog.jsx`. Ответ не попадает ни в журнал, ни в argv, ни на диск. Settings → SSH: блок «Use a key with a Git host» — `ssh:add-host` дописывает Host-блок (`sshHostPlan`: перед первым Host/Match, после глобальных строк; IdentityFile, IdentitiesOnly, AddKeysToAgent; `UseKeychain yes` на macOS, если ssh из PATH его принимает, иначе без него), через `saveConfig` (проверка `ssh -G`, бэкап, digest), запись в журнале `🌱 Twig add Host …`; команда `ssh-add [--apple-use-keychain]` с Copy. «Check host key» — `ssh:scan-host`: `ssh -G` по копии конфига без Match exec → host/port, `ssh-keyscan`, отпечатки считаются в main, сверка с `ssh-keygen -F`: unknown (токен) / known / changed (не заменяется, подсказка `ssh-keygen -R`) / unreachable; `ssh:trust-host(token)` дописывает ровно показанные ключи в `~/.ssh/known_hosts` атомарно, 0600, без дублей, отказ на симлинке. Проверки: `scripts/checks/askpass.mjs` (в `test:profile`: виды, очередь, настоящий `git credential fill` через окно и без него, Cancel, отмена без зависания, поддельный токен, обёртка для ssh, **настоящий `ssh-add` спрашивает пароль ключа через SSH_ASKPASS**, Host-блоки, scan/trust/changed через подставной `ssh-keyscan` на PATH, алиас с портом), `scripts/askpass-smoke.mjs` (в `test:smoke`: Pull по dumb HTTP с Basic auth на 127.0.0.1 — Cancel, имя и token в окне, ветка сдвинулась, токен не в журнале и не в config; ключ → Host-блок → проверка host key → Trust; снимки `artifacts/askpass-{dark,light}.png`, `ssh-host-{dark,light}.png` просмотрены). Не проверено: Windows (обёртка через sh Git for Windows, named pipe) и Linux, настоящий push по SSH с вопросом о host key (нет sshd; путь ssh → SSH_ASKPASS проверен через `ssh-add`). Версия не менялась.

Разрушающее — только после вопроса (2026-11-10, вне вех; по запросу пользователя, находки UX9, UX10, UX19, UX39 аудита 0.23.0). **Конфликт:** состояние операции несёт `onto`, `incoming`, `incomingName` (из `MERGE_MSG`) и `resolvedFiles` (`ls-files --resolve-undo`, только пока операция идёт); `features/conflicts/side-labels.js` (`conflictSides`, `refNamer`) называет стороны по смыслу: при rebase ours — то, на что переносим, theirs — ваш commit; при merge — ваша ветка и вливаемая. «Take all of <имя>» — через ConfirmDialog с обеими командами (danger, если в редакторе несохранённые правки). Разрешённое можно вернуть в конфликт: `conflict:restore` → `checkout --merge -- :(literal)<путь>` (resolve-undo индекса, отказ, если Git его не помнит), из заметки после Take all и из баннера (строка «Resolved · Put the conflict back»). **Баннер:** Abort и Skip — ConfirmDialog с командой, шагом N из M, числом уже разрешённых файлов и черновиков; Abort отодвинут от Continue. **Меню:** rebase на commit/ref и reset soft/mixed — ConfirmDialog. Reset soft/mixed теперь в `UNDOABLE_KINDS` (`ops:reset`, args `[mode]`, инверсия — тот же reset на `before.head`, scope `all`); mixed, перед которым что-то было staged (`staged` в снимке), и hard обрывают цепочку словами. Диалог interactive rebase: точная команда, «Undo не вернёт», drop и commit, уже лежащие на remote (`published` у кандидатов: `rev-list <base>..HEAD --not --remotes`). **Автоматизации:** удаление pipeline — диалог; черновик редактора живёт в `pipeline-draft.js` (память, перезапуск теряет) и возвращается после ухода с экрана. Тексты диалогов — ленивый чанк `features/ops/confirm-plans.js`, баннер операции тоже ленивый: основной бандл 497,7 КБ. Проверки: `history-ops-live` (стороны, resolve-undo, restore, published), `history-ops`, `undo.mjs` (soft/mixed туда и обратно, отказы), `ops-smoke` (Abort/Cancel, имена сторон, Put back, Take all с Cancel, soft reset + Undo, предупреждения rebase), `flows-smoke`, `automations-smoke` (черновик, удаление). Версия не менялась.

Причина провала словами и detached HEAD (2026-11-10, вне вех; по запросу пользователя, находки аудита UX23 и UX25). **Причина через IPC:** Error из main доходит до окна только текстом, поэтому `carryDetail` (`main/git/failure.js`) в обёртках `worktree-ipc` и `history-ops-ipc` дописывает после `DETAIL_MARK` (`\0twig:detail\0`) JSON `{ reason, hooks }`; `failureText` отрезает его, так что старые места показывают ту же фразу. `reason` (= `gitReason`) теперь у ошибок `stage.js`, `refs-ops.js` (`mutate`), результатов `history-ops.js` (`run`) и `withState`; у commit — ещё `hooks` (исполняемые pre-commit/prepare-commit-msg/commit-msg по `rev-parse --git-path hooks`), у неудачного push без отказа ref — pre-push. **Распознавание:** чистый `renderer/src/app/git-failure.js` (`splitFailure`, `classifyFailure`: lock, identity, signing, host-key, ssh-auth, https-auth, network, hook, other; `lastLine` — последняя `fatal:`/`error:` без префикса), слова и кнопки — `app/failure-note.js` (`failureNote`): Remove the lock…, Open Git profile, Open SSH settings, Open remotes; остальное — прежняя фраза и строка Git под ней (`detail`, не переводится). Кнопки шлют window-событие `twig:failure-action`, App открывает диалог или ленивый `RemoveLockDialog.jsx`. Применено: экран staging (`guard`), панель незакоммиченного (`runStaging`), `perform` в HistoryWorkspace (checkout, merge, ветки, теги…), sync (`syncOutcome` с `repositoryId`). **Lock:** канал `git:remove-lock` → `removeLock`: путь абсолютный `*.lock`, после realpath родителя — внутри git-dir или common dir этого репозитория, обычный файл (не ссылка, не папка); отказ, пока 🌱 Twig сам гоняет git в этом репозитории (`undo.isBusy` или новый `gitRunningIn` в `exec.js` — счётчик процессов по cwd); журнал `🌱 Twig remove <путь>`. Чужую программу, держащую lock, не видно — об этом говорит диалог. **Detached HEAD:** на экране staging полоса `.detached-strip` с Create branch here… (`checkout -b` на HEAD); `leavingDetached` в HistoryWorkspace перед checkout ветки/коммита/remote как новой ветки и «создать и переключиться»: `git:detached-commits` (`rev-list --count HEAD --not --branches --tags --remotes`, проба HEAD — `rev-parse --symbolic-full-name`, код 0) > 0 → ленивый `LeaveDetachedDialog.jsx`: Cancel / Check out anyway / Create branch first… (ветка на HEAD, потом тот же checkout). Экран Branches and tags (`RefsScreen`) и drag-and-drop не спрашивают — не трогались. Бандл: `WorktreeScreen` стал ленивым чанком (24,6 КБ), основной 499 → 483 КБ. Мост: `removeGitLock`, `countDetachedCommits`. Проверки: `scripts/checks/git-failure.mjs` (в `npm test`, настоящий Git с изолированным global config: identity через `user.useConfigOnly`, index.lock при stage, падающий pre-commit, `core.hooksPath`, подпись несуществующим gpg, отказ checkout, сеть — отказ соединения на порт 1; удаление lock и отказы: относительный, не `.lock`, NUL, снаружи, `..`, ссылка, папка, busy, lock linked worktree и ref-lock в common dir; счёт detached; `gitRunningIn`), новый смоук `scripts/failure-smoke.mjs` (в `test:smoke`: lock на stage и на commit → кнопка → Cancel ничего не удаляет → удаление → повтор работает, запись в журнале, отказы IPC; identity → Open Git profile; полоса detached; вопрос перед checkout — Cancel, Create branch first…, Check out anyway; снимки `artifacts/failure-{lock,detached,leave-detached}.png` просмотрены). Переводы новых строк в каталоги не внесены (i18n.mjs красный только по ним). Версия не менялась.

Worktree в графе (2026-11-07, вне вех; по запросу пользователя: worktree и агенты были видны только на экране Worktrees). У всех worktree одна история, поэтому это не второе дерево, а дорожки в том же графе. Над коммитами — `WorktreeStrip.jsx` (ленивый чанк): строка на каждый другой worktree (`otherWorktrees`: без своей вкладки, bare и пропавших папок), на тех же столбцах сетки, что и коммит: ветка, узел, папка и слова (`changesLine`, `progressLine`, `graphBadges`), время. От узла — свой пунктир до коммита (`worktreeLanes`, `stripPaths`, `headLinePath(…, laneX)`): самый дальний tip получает левую дорожку, HEAD остаётся крайней слева, `origin` сдвигается на число строк. Строк не больше 4 (`pickRows`, порядок как у Git, остаются срочные: предложение, конфликт, агент, изменения; выбранная всегда), остальное — «N more worktrees» на доску. Блок — сосед `.real-history-scroll`, сдвигается по `scrollLeft` как шапка. Ветка, занятая другим worktree, в графе и сайдбаре: иконка папки, при подключённом агенте — робот, в подсказке «Checked out in worktree …» (`worktree-ref.jsx`). Клик по строке — выбор `worktree:<путь>` (`worktreeSelection`, `holdsView` в `HistoryWorkspace`), справа `WorktreeDetail.jsx` (что изменено с точки ответвления, только чтение; показывается и в узком окне), файл — дифф в центре (`openWorktreeChange`, плашка с папкой, без Full file и Blame), All worktrees открывает доску на этом worktree (`focus`). Данные: канал `worktrees:graph` → `loadGraphWorktrees` = доска, но без единого запуска git, если в `.git/worktrees` пусто (`mayHaveWorktrees`). `useGraphWorktrees`: через тот же `createBoardRefresh`, только активная вкладка и не за экраном; читает при показе, сдвиге ветки, Refresh (кнопка тулбара и клавиша — разные пути, оба учтены), `onMcpAgents`, `onCommitProposal`, возврате фокуса. Правки агента без коммита видны по фокусу и Refresh, не мгновенно. `loadWorktrees`: `current` сверяется через `canonicalFolder` (репозиторий, открытый через симлинк). Основной бандл 499 КБ — у самого предела Vite в 500, новое в него класть нельзя без выноса. Проверки: `worktree-lanes.mjs`, `worktree-board.mjs`, `worktree-graph-smoke.mjs` (настоящий мост MCP из папки worktree; снимки `artifacts/worktree-graph{,-agent,-light}.png` просмотрены). `worktree-smoke` мерил заметку во время `note-rise` (на чистом HEAD падал 1 из 8), теперь ждёт конца анимации. `smoke.mjs` строка 174 (`(cwd: `, пустой текст) упала один раз, причина не найдена, 4 повтора и полный прогон зелёные, проверка не ослаблена. Версия 0.24.0 → **0.25.0** (minor, по поручению пользователя): тегом `twig-v0.25.0` уезжают worktree в графе, одна шапка над центральным видом и кнопка хэша в истории файла.

Одна шапка над центральным видом (2026-11-07, вне вех; по запросу пользователя): дифф, история файла, blame и редактор конфликтов подменяют граф и начинают шапку «← Back to history», поэтому строка `.graph-heading` («History · N loaded») при них больше не рисуется (`centreView` в `HistoryWorkspace`), как и на экранах. Кнопка «Show commit details» (`detailButton`, окно < 900 CSS px или закрытая панель) в этих видах стоит в их шапке. Проверки: `ui-polish.mjs`, `history-smoke.mjs` (нет второй строки, кнопка в шапке диффа при масштабе 2). Хэш над диффом в истории файла — кнопка `.commit-hash-link` со стрелкой: рамка, при наведении тинт и сдвиг стрелки (без движения при reduced motion), ведёт туда же, куда «Go to commit». Версия не менялась.

Исправления по аудиту 0.23.0 (2026-11-07, вне вех; по запросу пользователя «исправим всё подтверждённое»). Закрыты 80 находок, подтверждённых запуском или замером. Не трогались SEC-B8 (Electron: нужно решение пользователя, см. ниже) и 24 находки, проверенные только чтением кода. Отчёт, PoC и `priorities.json` — `artifacts/audit-2026-11/` (не коммитится). Работа шла пятью потоками; на стыках поймано и исправлено при сборке: bare-папка после `safe.bareRepository=explicit` выглядела как пустая и получала бы `git init` (`isBare` теперь `--git-dir=.`), Publish в единственный remote с другим именем отказывал в push-плане (`choosePush` принимает `publish`), lease в диалоге показывал не ту команду, смена адреса push называлась «файлы изменились» (`staleWhy`: files/push/settings/checks). `eslint` игнорирует `.claude/**` (иначе агентские worktree красят `npm test`). Версия 0.23.0 → **0.24.0** (minor, по поручению пользователя): тегом `twig-v0.24.0` уезжает всё это и правка диффа на доске Worktrees.

**Доверие к репозиторию.** `main/git/config-risk.js` перешёл с denylist на allowlist: `SAFE` — инертные ключи, всё остальное показывается, если значение не снимает вопрос (`harmless`). `inspectRepository` читает ключи как их печатает Git (регистр подсекции важен), scope local и worktree, include, `config.worktree`, `.git/modules` и вложенные `.git` у gitlink, исполняемые хуки (с `core.hooksPath`), alternates, `exec` в rebase-todo; значения в журнал не идут. Окно показывает и настройки push. `main/repository-trust.js`: `repository-trust.json` по common dir — принятые находки, файлы слежки, их stamp. `setGitGate` в `exec.js`: перед каждым git сверка lstat (0,2 мс), git спрашивается только если файлы изменились. Новая находка — все git этого репозитория отказывают (`refused`, code -1), MCP тоже; вкладка STOPPED (`blocked`), вопрос один раз на изменение на `repositories:select` и по repo-watch, «Keep stopped» держится до Open repository. Записи самого 🌱 Twig в `.git/config` вопроса не дают. Clone и `git init` принимаются без вопроса (`made`), Locate… и `submodules:open`/`worktrees:open` проходят `confirmRepository`. Демо-песочница вне гейта. `start()` зовёт `trust.guard` для всех репозиториев раньше первого чтения. BASE_ARGS: `safe.bareRepository=explicit`, `protocol.ext/fd.allow=never` — git в bare только с `--git-dir` (в проверках тоже). `GIT_NO_LAZY_FETCH=1` всегда, снимается у принятого partial clone (Git < 2.45 переменную не знает, там защищает только окно). Перед сетью — `validateRemoteTransport`. Фоновый fetch без хуков и alternateRefsCommand, отказывает при `findFetchRisks`. Continue/Skip rebase с `exec` в todo отказывает. Доска Worktrees: `linkedCheckouts` даёт `--git-dir/--work-tree`, файл `.git` папки не читается, поддельный — метка `.git leads elsewhere`. `validateRefName` запрещает ведущий дефис; `--end-of-options` в merge/checkout. Консоль: allowlist опций branch/tag/symbolic-ref/ls-remote, `git diff` только внутри дерева. `runGit` без `maxBytes` — предел 128 МиБ, превышение = провал; сообщение 1 МБ, дифф 32 МБ — обрезка словами. Смоуки, чьи фикстуры пишут в локальный конфиг не-инертный ключ или кладут хук, повиснут на окне. Проверки: `repository-trust.mjs`, `trust-smoke.mjs`.

**Push и предложения агента.** `main/git/push-plan.js`: `readPushPlan` (config + `remote get-url --push --all`), `choosePush` повторяет правила голого `git push`, `pushArgv` даёт `git push <remote> refs/heads/b:<dst>`. По имени, не по URL: URL оставляет refs/remotes позади. `+` не применяется, mirror снимается `-c remote.<r>.mirror=false`. Кнопка Push и Commit & Push идут через план. Предложение привязано к дереву: `withEverythingStaged` (копия индекса + `add --all` + `write-tree`), сверка при нажатии, после stage, после automations, после commit (`commitDrift`: дерево изменил хук → `ok:false`, без tag и push). Дифф файла в диалоге — `mcp:proposal-file`. В диалоге адрес push и имена хуков (`hooks`). Подмена: `view.replaced`, кнопки ждут 1,5 с и «I have read it», `RATE_LIMITED` раз в 5 с на папку, Stop agents proposing commits. Остаток: хук всё ещё может изменить commit (сообщается, не предотвращается); между последней сверкой и push миллисекунды. Trust `.twig/hooks.json`: `validatePipeline` при чтении, потоковый SHA-256 скриптов и файлов из аргументов. Secret scan читает с `--text` и фиксированными префиксами, не прочитано — провал; Squash теперь запускает pre-commit и commit-msg automations. Журнал: stdout автоматических чтений, Blame, Search history, Export на диск не пишется; 0600 в userData; `redactCredentials` шире; Settings → Clear journal. MCP: очередь на соединение (32), лимит 4 вызова, дедлайн 60 с, `escapeInvisible` на всех ответах, `revealInvisible` в окне. SSH: `configKeyword` как strdelim OpenSSH. Prism: Worker `syntax-worker.js` + `highlight-client.js`, срок 1,5 с, запасной путь с лимитами 32 КБ/500. Проверки: `push-plan.mjs`, `highlight-smoke.mjs`, `mcp-commit`, `mcp`, `automation-run`.

**Undo и большие списки.** Снимок Undo не читает файлы: отпечаток по lstat, 32 одновременно; 100 000 файлов 25 с → 2 с. Поля снимка `digest`, `shape`, `refs`. Запись проверяется по `undoScope(kind)`: `refs`, `files` (записанные пути), `all`. `INDEX_KINDS` (staging) цепочку не рвут, пока верхняя запись не `all`. `operations.json` — `format: 2`, старый файл обрывает цепочку словами. Reflog → Discarded changes (`discard:list|restore`). Слова: `undoLabel`, `ENDS_CHAIN`, `main/git/operation-words.js`, `app/sync-words.js`; kind и режим в предложения не подставляются (`undo.mjs` это проверяет). Доска: `board-refresh.js` (один read, один отложенный, разрыв 2,5 с), `worktrees:board` с `fresh`, счётчики `%(ahead-behind)` с откатом на rev-list. Списки: `ui/list-budget.js` (500 плюс Show all), консоль 300 записей плюс Show older, `BranchTree`/`RefLeaf`/`ConsoleEntry` в memo, `PAIRED_ROWS` = 20 000. Упаковка: в `dependencies` только fira-sans (нужна site.yml), `electronLanguages` без be: его нет в Chromium; asar 8 МБ. Замеры: createTag на 100 000 файлов 93 с → 2,4 с, клик по Uncommitted 2,5 с → 138 мс, 20 коммитов агентов на доске 747 → 155 процессов.

**Тупики повседневной работы.** Отказ push: `runSync` отдаёт `refusal`, `pushRefusal` читает только статус ref; Push with lease… только если upstream tip есть в reflog branch; иначе Pull with rebase / Pull and merge. Pull при ahead и behind спрашивает. Publish: один remote — он, несколько — диалог, ноль — заметка с Add remote…. `OperationNote` понимает `actions` и `detail`. Конфликт без операции: `bannerState` выводит `conflict` из status, строка U ведёт в ConflictEditor. Modify/delete: Keep/Delete (`conflict:settle-deleted`). Черновики: `conflict-drafts.js` (память, перезапуск теряет), `commit-draft.js` (`twig:commit-draft:<id>`). Cmd/Ctrl+R вне `npm run dev` — Refresh (`before-input-event`; Playwright `keyboard` до него не доходит, в смоуках `sendInputEvent`). Старт: окно до git, `loadStored()` → `start()` (`first` — активный, `settled` — пачками по 6, `workspace:update`), `available === undefined` значит «не прочитан». Без Git: `GitMissing`, `git:check`. Упавший сев — `seedError`. Папка без Git: `git init` через диалог (`main/git/init.js`); bare — своя причина. Locate…: `relocate` + `rekey` у `movers`; **новое хранилище по id обязано войти в `movers`** в `main/index.js`. OFFLINE заменён на MISSING. Untracked на staging: просмотр без `add -N`, `worktree:apply-untracked` при выборе строк. ExecutionPanel через ui/Dialog, «Cancel» честно останавливает. `ui/ErrorBoundary.jsx` на окне, вкладке и в lazyScreen. Branch в тулбаре работает. Проверки: `flows.mjs`, `flows-smoke.mjs`, `startup-smoke.mjs`.

**Полировка.** Вкладки — `app/TabStrip.jsx` (148–240 px, мягкие края, «All tabs»). `Menu.jsx` умеет подменю, меню коммита: сначала действия над коммитом, ниже подменю по ref. Текущая branch первая и залита (`orderRefs`). `ui/Dialog.jsx`: Esc на keydown, закрывает родитель, поэтому `onClose` может спросить. `ui/modal-open.js` останавливает сочетания App. Предложение агента: фокус в сообщении, Enter и пробел ждут 1 с. Экраны: одна шапка (`ScreenTitle`), `aria-current`. Консоль: `ConsoleSplitter`, `twig:console-height`. Форма коммита на staging — одна строка до фокуса. `.note-stack` через CSS `anchor()`, заметки тулбара по вкладке (`app/tab-notes.js`, `setSyncNote(note, id)`). Settings: Interface / Connections / This repository. Масштаб: container query `toolbar`, при < 900 CSS px панель деталей ждёт кнопку. `keepBrand` ставит NBSP при показе. `assetsInlineLimit: 0`. i18n: `DISTINCT` запрещает совпадение Undo/Cancel, Abort/Cancel, Dismiss/Discard. Проверки: `ui-polish.mjs`, `polish-smoke.mjs`.

Не проверено: Windows, Linux, Worker подсветки в упакованном asar, реальное нажатие Cmd+R через меню ОС, старые Git (`%(ahead-behind)`, `GIT_NO_LAZY_FETCH`); около 300 новых строк в 8 каталогах носителями не вычитаны. Открытое решение: Electron 41 вне поддержки и не закрывает GHSA-jr5w-w6x2-84p9; ограничение Node 20 относится только к машине сборки, цель — 43+ (SEC-B8), Node 20 записан в брифе, решает пользователь.

Дифф файла на доске Worktrees виден при любом числе файлов (2026-11-06, вне вех;
по запросу пользователя). Дифф и раньше загружался, но `.diff-view` стоял в одной
колонке под списком файлов с `max-height: none` и получал остаток: при 40 файлах —
1 px. Теперь список и дифф лежат в `.board-split` (grid): при открытом диффе файлы
слева, дифф справа, в узкой панели (`@container`, `.board-detail` < 640 px) и в
Compare (таблице нужна ширина) — друг под другом, 2fr/3fr. `.board-review.has-diff`
держит минимальную высоту, короткое окно прокручивает `.board-detail`, а
`useRevealDiff` докручивает до открытого диффа только эту панель (не
`scrollIntoView`). Проверка: `tools-smoke.mjs` — worktree с 41 файлом, высота
диффа ≥ 200 px на доске и в Compare, в окне 1000×640 дифф внутри панели
(`waitFor` на тексте обрезанное не ловит, нужен замер блока); снимки
`artifacts/worktree-board-diff{,-compact}.png`. `npm test` и `tools-smoke`
зелёные. Версия не менялась.

Языки интерфейса (2026-11-01, вне вех; по запросу пользователя): кроме
английского — ru, uk, be, de, es, fr, zh (упрощённый), ja. **Git-слова не
переводятся** (решение пользователя: branch не «ветка»): branch, commit, merge,
rebase, stash, tag, remote, HEAD, push, pull, fetch, worktree, staged/untracked и
т. п. остаются английскими внутри предложений; команды, пути, имена — как есть.
Ядро — `renderer/src/i18n/i18n.js` (без импортов; грузят Vite, main и Node):
ключ — сам английский текст (gettext), без каталога остаётся английский.
`` t`Delete ${name}?` `` (ключ `Delete {0}?`), `t('…')`, `tn(n, '{n} file',
'{n} files', vars)` (Intl.PluralRules), `mark()` для констант уровня модуля
(показываются `t(label)`), `tr(text)` — английский из main/общих модулей:
точный ключ → ключ с плейсхолдерами как шаблон → по предложениям (пробелы и
переводы строк между ними сохраняются) → как есть; шаблонами сверяются
**только сообщения main** — `renderer/src/i18n/messages.js` (`MESSAGE_KEYS`:
ключи `ui`/`uiN` и `t`/`tn`/`mark` в модулях, которые импортирует main;
генерирует `node scripts/i18n-keys.mjs --messages`, `i18n.mjs` сверяет), иначе
`{0}s`/`{0} is {1}` портили пути, вывод хуков и темы коммитов. Имена шагов
автоматизаций и заметки релиза — данные, `tr()` к ним не применяется;
`failureText(failure, fallback)` снимает префикс Electron «Error invoking remote
method» и переводит; `formatDateTime`/`formatRelative`/`formatNumber`/`formatList`
(английский — en-GB, как прежние даты). `rich.js` — `tx('… {name} …', { name:
<strong/> })` для предложений с элементами. **Main пишет по-английски** (журнал,
MCP, проверки): сообщения, которые доходят до окна, помечены `` ui`…` ``/`uiN()`
(возвращают тот же английский), renderer переводит их `tr()` при показе. Подписи
операций журнала (`operation:`) и консоль — английские. Нативные окна main
(меню, open/save, message box) — свой переводчик `native`/`nt` из
`main/language.js` (`createI18n()`), поэтому общие модули в main не начинают
писать в журнал на языке человека. Выбор — Settings → Language: System (по
умолчанию, `app.getPreferredSystemLanguages()`) или язык; хранится в main
(`language.json` в userData, `LanguageStore`), каналы `language:get|set`, мост
`getLanguage`/`setLanguage`; `TWIG_LANGUAGE` в окружении побеждает (смоуки
закрепляют `en`). Renderer до первой отрисовки грузит каталог (`i18n/load.js`,
`import.meta.glob` — один чанк на язык, 200–300 КБ, грузится только выбранный),
ставит `<html lang>`; смена языка перерисовывает `App` с нуля (ключ в `Root` в
`main.jsx`) и снова открывает Settings. Каталоги — `renderer/src/i18n/locales/
<code>.json` (2516 ключей, 117 с формами множественного числа; es/fr `many`
необязателен). Ключи собирает `scripts/i18n-keys.mjs` (espree: `t`/`tn`/`mark`/
`tx`/`ui`/`uiN`/`nt`; аргумент — только литерал; не затенять эти имена
локальными переменными). Проверка `scripts/checks/i18n.mjs` (в `npm test`,
`node scripts/checks/i18n.mjs ru` — один язык): переводчик, `tr` по шаблону и
множественному числу, системный язык; в каждом каталоге все ключи, нет лишних,
плейсхолдеры те же, все формы множественного числа, и **запрет переведённых
Git-слов** (`GIT_WORDS`: «ветк», «коммит», «слияни», 分支, ブランチ, « branche »…).
**Новый текст в интерфейсе** = обернуть в `t`/`tn` и добавить перевод во все 8
каталогов, иначе `npm test` красный. Смоук `scripts/i18n-smoke.mjs` (в
`test:smoke`): старт на английском, ru/de/ja через Settings (окно перерисовано,
Settings снова открыт, `lang`, Pull/Push остаются), перезапуск сохраняет язык,
меню ОС на японском, возврат к System; снимки `artifacts/i18n-{ru,de,ja}-*.png`
просмотрены. `npm test`, все 20 прежних смоуков и новый — зелёные. Переводы
сделаны агентами по глоссарию и прошли проверку, но носителем языка не
вычитаны (кроме того, что увидит пользователь в ru). Версия 0.22.0 → **0.23.0** (minor, по поручению
пользователя): тегом `twig-v0.23.0` уезжают языки и правка `tr()`.

Worktrees для параллельных агентов, шаги 1 и 2 (2026-10-31, вне вех; по запросу
пользователя; решения: папка `.claude/worktrees/<имя>` как у `claude -w`,
результат в базу — Squash, агентов 🌱 Twig не запускает — только даёт команду).
**MCP:** `containing` в `main/mcp/context.js` теперь находит ближайший к папке
агента checkout (`checkoutRoot`) и, если это linked worktree подключённого
репозитория (`commonDir`: `.git`-файл → `<common>/worktrees/<name>` с
`commondir` и обратной ссылкой `gitdir`, без запуска Git), отвечает им самим —
`{ id: путь, name: '<папка> (worktree of <репо>)', worktreeOf }`. Раньше агент
в `.claude/worktrees/x` читал и коммитил основной checkout. Автоматизации и
Bump такого worktree — от `worktreeOf`. Поддельный `.git`-файл → прежний
откат на открытый репозиторий с `note`. **Очередь предложений**
(`commit-proposal.js`): новое вытесняет только предложение из того же
worktree, из другого — ждёт (`waiting` в виде, `waitingLine` в диалоге),
ответ на текущее показывает следующее; `pendingPaths()` для доски; App:
`closeProposal` дочитывает следующее, повторный показ того же id меняет только
счётчик. **Доска** — экран Worktrees переписан
(`features/tools/WorktreesScreen.jsx`, слова в `tools-view.js`:
`launchCommand`, `changesLine`, `progressLine`, `boardBadges`, `squashReason`,
`finishCommands`): карточки (незакоммиченное +/−, «N commits ahead of main ·
M behind», «Squashed/Merged into main», «Changed …», метки Agent / Commit
proposed / Done), справа — всё, что worktree сделал с точки ответвления
(`merge-base` с базой: коммиты + незакоммиченное одним `git diff <fork>`,
untracked отдельно, дубль при гонке с коммитом агента отбрасывается) и дифф
файла; Copy command (`window.twig.copyText`), Squash into main…, Open as tab,
Remove… / Remove worktree and branch…. База — ветка основного worktree.
Обновляется по ключу tips локальных веток (`branchTips`), фокусу окна и
Refresh. **New agent worktree…** — `WorktreeDialog agent`: имя задачи →
`agent/<имя>` от HEAD в `<main>/.claude/worktrees/<имя>`, вкладку не открывает,
при необходимости дописывает `/.claude/worktrees/` в `.git/info/exclude`
(проба `ls-files --others --ignored --directory`, запись журналируется как
`🌱 Twig append .git/info/exclude`). Git-слой — `main/git/worktree-board.js`:
все чтения доски с кодом 0 (кроме `merge-base` без общего предка); Squash —
`merge --squash --no-autostash <oid>` + `commit --file=-` в базовом worktree,
сверка tips из диалога, конфликт/отказ/хук → `reset --merge` (main как был,
неотслеживаемое цело), через `undo.perform(..., 'worktree:commit')` — Undo
берёт коммит назад, изменения остаются staged; staged в базе — отказ. Что
работа «в базе»: ahead = 0 (merged) или записи `refs/twig/squash/<ветка>` +
`refs/twig/squash-tip/<ветка>` (squash сделан 🌱 Twig на том же tip и он в
базе); squash на форже не распознаётся. `finishWorktree` — только для такой:
`worktree remove` (грязный — отказ) + `branch -D` + удаление записей. Каналы
`worktrees:board|review|file-diff|squash-plan|squash|finish`, `worktrees:plan`
теперь `(name, 'next'|'choose'|'agent')`, `worktrees:add` для агента
сверяет ветку с токеном. `ConfirmDialog` принимает несколько команд.
С 2026-11-07 Squash запускает pre-commit и commit-msg автоматизации. Проверки:
`scripts/checks/worktree-board.mjs` (в `npm test`, настоящий Git: слова,
папка и exclude, счётчики, обзор, Squash с Undo, откат при конфликте и хуке,
MCP-разрешение worktree и поддельный `.git`, finish), `mcp-commit.mjs`
(очередь двух worktree), `tools-smoke.mjs` (агентский worktree от создания до
удаления с веткой, 5 новых отказов IPC; снимки
`artifacts/worktree-board-{dark,light}.png`, `worktree-squash.png`
просмотрены), `smoke.mjs` (мост). Правки рабочих файлов агента (без
коммита) доска видит по фокусу окна и Refresh, не мгновенно.

Шаг 2 (2026-10-31, тот же заход): **Agent connected** — транспорт MCP держит
сессии открытых соединений (`sessions()`, `onClose`), сессия знает папку
моста (`cwd`, `onInitialize`), `service.agents()` — сессии, чья папка без
догадки разрешается в подключённый репозиторий или его worktree (`path`,
`connectedAt`, `lastCallAt`); событие `mcp:agents` (мост `onMcpAgents`)
перечитывает доску. Карточка: метка «Agent connected» и строка «last asked …»
(`connectedLine`); агент, запущенный в основной папке и сам создающий
worktree (субагенты), считается за основную. **Сравнение двух worktree**:
«Compare with» в правой части доски → `worktrees:compare`
(`compareWorktrees`: обзоры обеих сторон, файлы объединением со статусом и
+/− каждой, `compareCell`) и `worktrees:compare-file`
(`loadWorktreeCompareDiff`: `git diff --no-index` двух файлов на диске, с
незакоммиченным; − левая сторона, + правая; заголовок с абсолютными путями
отрезан до первого `@@`; не обычный файл, ссылка за пределы worktree, > 1 МБ —
словами). **Open in Terminal не делается** — решение пользователя «только
команду давать». Проверки: `worktree-board.mjs` (сравнение, ссылка наружу,
метка), `mcp.mjs` (мост в подключённой папке появляется в `agents()` и
исчезает при закрытии, оба раза событие), `tools-smoke.mjs` (второй агент,
таблица, дифф, Stop comparing, 15 отказов IPC; снимок
`artifacts/worktree-compare.png` просмотрен), `smoke.mjs` (мост).
`docs/mcp.md` дополнен. Версия не менялась.

Назад в историю словами, заметки — всплывающие над консолью (2026-10-26, вне
вех; по запросу пользователя: крестик, который возвращал в историю, был
непонятен, а заметка «push finished.» вставала над графом и сдвигала его).
Центральные виды, которые подменяют граф — дифф файла, история файла, blame и
редактор конфликтов, — начинают шапку кнопкой **← Back to history**, как экраны
Stashes/Reflog/Branches; крестика у них больше нет (Esc в blame — то же «назад»).
Дифф в правой панели истории файла по-прежнему закрывается крестиком «Close
diff». У стрелок шагов blame появились подсказки. Заметки после действий
(`OperationNote`: граф, экраны Maintenance/Worktrees/Submodules/Automations,
отказы на экране веток и бывшая `.sync-note` App — sync, stash, Undo, демо,
предложение агента) рисуются порталом в `.note-stack` — нулевой высоты док
прямо над консолью, справа, поверх рабочей области (z-index под меню),
выплывают снизу (`note-rise`, reduced motion — без движения). Крестик — иконка
18 px в кнопке 32 × 32. Обычная заметка уходит сама через 6 с (`NOTE_MS`), пока
на ней нет указателя или фокуса; провал (`{ text, failed: true }`) остаётся до
крестика — его Show output ведёт к причине. Провалы sync/stash/Undo/демо теперь
тоже такие (красные, с Show output). Контекст `NoteRegion`: App даёт элемент
стека, `HistoryWorkspace` — только активной вкладке, у скрытой заметка ждёт её
показа. Inline-тревоги экрана веток (ошибка тегов, «not fully merged») остались
на месте. Проверки: `console-focus.mjs` (портал, провал не уходит сам),
`history-smoke` (в центральном диффе нет «Close diff», Back to history левее
пути), `worktree-smoke` (заметка push над консолью, крестик ≥ 32 px, уходит
сама); смоуки переведены с «Close diff» на «Back to history». `npm test` и все
20 смоуков зелёные; снимки обеих тем просмотрены. `history-stream.mjs`
(«the replaced read is marked stopped») нестабилен сам по себе — ~1 из 5
прогонов, правка его не касается. Версия не менялась.

Файл целиком в любой версии (2026-10-26, вне вех; по запросу пользователя):
у каждого диффа файла — в центре (файл коммита, сравнение двух коммитов,
незакоммиченное staged/unstaged/untracked), в правой панели истории файла и в
панели blame (коммит выбранной строки) — переключатель **Changes / Full file**.
Full file показывает весь файл с номерами строк и подсветкой синтаксиса, а
переключатель **With this commit’s changes** (staged/unstaged/сравнение — свои
слова) меняет версию «после» на «до»: коммит ↔ его первый родитель, сравнение —
коммит ↔ base, staged — индекс ↔ HEAD, unstaged — диск ↔ индекс; у untracked
переключателя нет (только диск). Строки, которые изменение добавляет/переписывает
(«после») или удаляет/переписывает («до»), подкрашены `diff-added`/`diff-deleted`
и помечены +/−; номера берутся из уже открытого патча (`annotatePatch`), git
ради них не запускается. Стрелки Previous/Next change идут от строки на трети
экрана (ручная прокрутка учитывается), по кругу. Нет версии — словами («This
commit deletes the file.», «The file did not exist before this commit.») и
кнопкой «Show it before …/at …»; бинарный — без текста, больше 5 МБ — размер.
Выбор Changes/Full file и до/после — состояние `HistoryWorkspace`
(`fullFile`/`withChanges`), держится, пока открываются файл за файлом, не
переживает перезапуск. В меню файла (панель коммита и незакоммиченного) — пункт
**View full file** (`handlers.viewFile`, подсказка «As of this commit» / «As it
is now»). Main: канал `history:file-text` (`main/git/file-text.js`,
`loadTextPair`) — те же стороны и те же два `cat-file`, что у просмотрщика
картинок (`readGitSides`/`readDiskSide` из `image-blob.js` получили `maxBytes` и
`what`; записи журнала «Read file versions/bytes», код 0, байты не пишутся),
`MAX_TEXT_BYTES` = 5 МиБ, бинарный — NUL в первых 8000 байт, как у Git, не-UTF-8
→ U+FFFD; диск — без симлинков и выхода из дерева. Мост `getFileText`. Renderer:
чистый `features/diff/file-view.js` (`fileLines`, `changedLines`,
`changeStarts`, `stepChange`, `versionLabels`, `versionProblem`,
`changeSummary`), `FileView.jsx` — отдельный чанк (5,6 КБ, основной бандл
+2 КБ); прокрутка с виртуализацией вынесена из `DiffLines` в общий
`RowScroller` (`gutter="file"` — один столбец номеров), `FileViewSwitch` —
рядом с `DiffToolbar`. В панели blame файл прокручивается сам (`max-height:
70vh`). Проверки: `scripts/checks/file-view.mjs` (в `npm test`: строки, CRLF,
подсвеченные строки обеих сторон против настоящего `git show`, слова, и на
настоящем Git — root, merge, сравнение, staged/unstaged/untracked, удаление,
бинарный, > 5 МБ, симлинк и выход из дерева, отказы, журнал без текста файла),
`context-menus.mjs` (View full file), `smoke.mjs` (мост), `history-smoke.mjs`
(меню → удалённый файл → «Show it before», до/после hello.txt с метками,
добавленный файл, 5 отказов IPC; снимок `artifacts/full-file.png` просмотрен),
`blame-smoke.mjs` (полный файл коммита строки до/после),
`worktree-smoke.mjs` (диск/индекс, untracked без переключателя и без трекинга).
`npm test` и смоуки smoke, history, blame, worktree, image, everyday, browse,
ops зелёные. Версия 0.20.2 → **0.21.0** (minor, по поручению пользователя):
тегом `twig-v0.21.0` уезжает эта правка.

Gentoo на сайте и в README (2026-10-18, вне вех; по запросу пользователя):
в `#download` под карточками — `.gentoo-card` «LINUX / GENTOO»: оверлей сообщества
`vitaly-zdanevich/gentoo-overlay` (amd64, glibc), ссылки на `dev-vcs/twig-bin`
(готовая сборка) и `dev-vcs/twig` (из исходников), три команды установки
(`eselect repository add …`, `emaint sync -r …`, `emerge -a twig-bin`) и оговорка,
что версия в оверлее может отставать (на 2026-10-18 там 0.14.0). Ссылки — не
`.download-link`, счёт установщиков в `site/check.mjs` не меняется. README —
те же ссылки и блок команд. Свои ebuild'ы 🌱 Twig не собирает.

Первый экран лендинга — фоновое видео в духе страниц Apple (2026-10-18, вне
вех; по запросу пользователя). Секция `.cinema` вместо прежнего `.hero`: видео
`site/assets/video/twig-hero.mp4` (720p, 2,8 МБ) и `twig-hero-1080.mp4` (4,3 МБ,
первым `<source>` с `media` для ≥ 1600 px или ≥ 1000 px при 2dppx), muted/loop/autoplay,
постер `twig-hero.webp` — общий план с карточкой агента (кадр 11 с); на
`max-aspect-ratio: 1/1` (вертикальный монитор, телефон) кадр `contain` полосой
на 30 % высоты, своё затемнение ниже неё, текст на чёрном — тот же живой прогон, что и демо, но окно 🌱 Twig на весь кадр с
наездами «камеры» и карточкой терминала, без подписей (`render-hero.mjs` рядом с
`render.mjs`, не в git). С JS и без reduced motion `site.js` (`setupCinema`)
ставит `.is-scrolly`: секция 420vh (380vh ≤ 800px), сцена `sticky`, пять шагов
(заголовок h1 → три строки → описание и кнопки) проявляются по прогрессу
прокрутки, затемнение и масштаб видео растут; кнопка «Пауза»/«Смотреть», пауза
вне экрана, Save-Data — не играет, Tab в скрытый шаг доводит прокрутку до него.
Без JS и при reduced motion — шаги столбиком поверх постера, видео скрыто CSS.
Вкладки-сценарии и видео с подписями (`#demo`) вынесены со главной на
отдельную страницу `site/how-it-works.html` («Как работает»: h1 «Агент
предлагает. Commit нажимаете вы.», `#demo`, `#scenarios`, CTA); на главную ведут
пункт шапки «Как работает» и кнопка `.ghost` в финальном шаге первого экрана.
С главной убраны пункт «Видео», галерея `#screens` («Снято в самом 🌱 Twig…») и
пункт «Экраны»; README ссылается на `how-it-works.html#demo`. `site/check.mjs`: how-it-works.html на 4 ширинах (видео, сценарии без JS, якоря), вкладки — на ней; атрибуты и файлы фона, статичный
режим при reduced motion, а с движением — финальный шаг виден в конце прокрутки,
заголовок ушёл, Download ведёт на `#download`.

Демо-видео на лендинге и в README (2026-10-18, вне вех; по запросу
пользователя, к запуску на Product Hunt): 44 с, 1080p,
`site/assets/video/twig-demo.mp4` + постер `twig-demo.webp`; в README —
`twig-demo-play.webp` (кадр с ▶) ссылкой на `#demo` сайта (GitHub не играет mp4
из репозитория). Настоящий прогон: 🌱 Twig на демо-песочнице и `claude -p`
(Sonnet) через MCP-мост — выделение → `get_ui_context`/`get_commit` →
`list_changes`/`propose_commit` → Commit → Undo. Скрипты не в git:
`artifacts/product-hunt/video/record.mjs` (CDP screencast окна + журнал событий)
и `render.mjs` (кадры из журнала: окно, расшифровка терминала, подписи → ffmpeg).
Лендинг: секция `#demo` перед `#workspace`, пункт «Видео» в навигации,
`<video preload="none">` без автозапуска, CSP + `media-src 'self'`,
`build.mjs` копирует `assets/video` (без `-play`), `preview.mjs` знает `.mp4`,
`site/check.mjs` проверяет атрибуты и что файл и постер отдаются. Версия не менялась.

Открытый файл подсвечен в панели коммита (2026-10-17, вне вех; по запросу
пользователя): строка файла, чей дифф открыт в центре, получает
`aria-pressed` и тот же тинт `--accent-bg`/`--accent`, что уже был в панели
«Uncommitted changes» (правило `.commit-file[aria-pressed='true']` теперь
общее). `CommitPanel` получил проп `openPath` (`diff.file`, если дифф не из
незакоммиченного), кнопка файла — одна `fileButton` для Path и Tree.
Закрытие диффа снимает подсветку. Проверка: `history-smoke.mjs`. Версия не
менялась.

Провал больше не раскрывает консоль сам (2026-10-16, вне вех): sync, stash,
Undo, push-гейт, открытие репозитория, конфликт-редактор, blame, экраны
Maintenance/Submodules/Worktrees/Automations вместо `showConsole()` оставляют
заметку. Общий `ui/OperationNote.jsx`: провал (`{ text, failed: true }`) —
красный тинт, планка `--danger`, иконка и настоящая кнопка **Show output**
(ведёт к записи через `showConsole`); отказы на экране веток — тот же вид.
`console-focus.mjs` требует, чтобы каждый вызов `onConsole()`/`showConsole()`
стоял за нажатием. Заодно: строки файлов плотнее (бейдж статуса 1rem, gap
6px, кнопки 22–24 px), кнопки вкладки не выше 24 px — заливка наведения не
заходит на рамку и акцентную линию.

Закрытие вкладки репозитория спрашивает (2026-10-16, вне вех; по запросу
пользователя): крестик вкладки и сочетание `closeTab` (Cmd/Ctrl+W) открывают
диалог «Close tab» — «Close the <имя> tab?», пояснение (ничего не удаляется;
демо — песочница остаётся, вернуть из Settings) и кнопки **Cancel** / **Yes,
close** (на ней фокус, Enter закрывает). `askCloseTab`/`confirmCloseTab` в
`App.jsx`, общий путь для крестика и клавиши; вкладка «New repository»
закрывается без вопроса. `Dialog` фокусирует `[data-autofocus]` после
`showModal` (иначе фокус уходил на крестик заголовка). Проверки:
`sandbox-smoke` (Cancel оставляет вкладку, фокус на «Yes, close»),
`repositories-smoke` (закрытие через диалог). Версия не менялась.

Сочетания клавиш — в Settings, в интерфейсе их больше нет; консоль — Path и
🌱 (2026-10-15, вне вех; по запросу пользователя). Чистый
`renderer/src/app/shortcuts.js`: `SHORTCUTS` (14 действий: console, settings,
newTab, closeTab, search, undo, redo, menu, rename, moveUp/Down, pickUp, drop,
blameBefore), комбо вида `Mod+Shift+Z` (`Mod` = Cmd на macOS, Ctrl иначе),
клавиша — по `event.code` (Option+D даёт «∂», Cmd+J в русской раскладке — «о»;
теперь работают), изменения — `localStorage` `twig:shortcuts` (только отличия
от умолчаний). `matchesShortcut(event, id)` спрашивают обработчики в момент
нажатия, `isMenuKey` — клавиша Menu всегда плюс переназначаемый Shift+F10.
Отказы с причиной: занято другим действием (`conflict`), Esc/Tab, навигационные
клавиши без модификатора, буква без модификатора у глобальных действий,
Cmd+C/V/X/A/Q/H/M/R и зум. Испорченный файл: конфликтующие изменения
отбрасываются при загрузке. Переведены App, CommitGraph, useGitDrag,
HistoryWorkspace (F2), CommitPanel/WorktreeScreen/WorktreePanel (меню),
RebaseDialog/PipelineEditor (Alt+↑/↓), ConflictEditor (undo/redo — те же
ключи), BlameView (`[`; прежний второй ключ `b` убран). Экран
`features/settings/ShortcutsSettings.jsx` (кнопка «Keyboard shortcuts» в
Settings): клик → «Press keys…», Esc — выйти без изменений, сброс по одному и
«Reset all shortcuts». Из интерфейса убраны `kbd` (поиск сайдбара, консоль),
сочетания в подсказках (Undo/Redo, Settings, вкладки, ветки, drag, «Close ·
Esc») и `hint: 'F2'` в меню ветки; проп `mod` больше не передаётся. Консоль:
переключатель **Path** (`twig:console-path`, по умолчанию скрыт; подсказка
строки и Copy entry всегда с cwd); команды, которые 🌱 Twig запускает сам
(`!isUserCommand`), начинаются с «🌱 :», команды человека — с «$»
(`commandWords` в `short-command.js`). Проверки: `scripts/checks/shortcuts.mjs`
(в `npm test`: события → комбо, умолчания, переназначение, отказы, сброс,
битое хранилище, ни одного `kbd`/сочетания в текстах и сырых проверок
модификаторов в 14 файлах), `short-command.mjs` (Path, префикс),
`context-menus.mjs`, `smoke.mjs` (🌱-строка, Path, Esc при записи не закрывает
диалог, Cmd+F отказан с именем, Cmd+Shift+K работает сразу, старый Cmd+J — нет,
Reset all), `history-smoke` (меню без «F2»). `npm test` и смоуки smoke,
history, drop, ops, blame, worktree, automations, browse, everyday, tools,
reflog зелёные. Версия не менялась.

`ssh-undo-smoke` больше не пишет в dev-профиль (2026-10-15): его bootstrap
ставил `userData` через `app.setPath`, а с 3ac41fe `main/index.js` без ключа
`--user-data-dir` переводит запуск из исходников в `twig-dev` — репозиторий
теста, его журнал и Undo попадали в профиль разработчика (5 временных
`twig-ssh-undo-ui-*/repo` в списке, ~1300 строк журнала). Теперь ключ
передаётся явно, и тест сверяет `app.getPath('userData')`. Остальные смоуки
ключ передавали и раньше.

Консоль: переключатель **Short** (2026-10-15, вне вех; по запросу
пользователя). В панели инструментов консоли `.switch` «Short», по умолчанию
включён, выбор — `localStorage` `twig:console-commands` (`short`/`full`).
Short показывает команду как её набирают: без глобального `--no-pager -c …`,
без `-z`, `--no-color`, `--no-ext-diff`, `--no-textconv`, `--no-show-signature`,
`--src/dst-prefix`, `--progress`, без `:(literal)` и `--` (кроме случая, когда
за ним слово с `-`), длинный `--format=…` свёрнут, полный oid — 7 символов.
Это только отображение: подсказка строки, подсказка статус-строки и Copy entry
всегда дают точный argv; поиск идёт по полному argv. Команды автоматизаций
(`executable`) не сокращаются. Чистый `renderer/src/app/short-command.js`
(`shortArgv`, `commandLine`, `read/writeCommandView`), проверка
`scripts/checks/short-command.mjs` (в `npm test`), `smoke.mjs` — `git
--version` в Short, точная команда в подсказке, Off показывает полный argv и
запоминается; `browse-smoke` ищет `branch -d feature/old`. Версия не менялась.

Консоль не раскрывается при открытии репозитория (2026-10-15, вне вех; по
запросу пользователя): `openRepository` в `App.jsx` после успешного «Open
repository» делал `setConsoleOpen(true)` — при первом запуске (пустой профиль →
открыть папку) консоль всегда выезжала. Теперь она раскрывается только по
`Cmd/Ctrl+J`, клику по статус-строке или провалу (`showConsole`).
`history-smoke` проверяет `aria-expanded="false"` после открытия; смоуки,
которые сворачивали консоль кликом, сворачивают её, только если она открыта.
Версия не менялась.

Производительность и баги по исследованию 2026-10-10 (вне вех; по поручению
пользователя «исправь все по очереди»). Отчёт с замерами «до» и скрипты
воспроизведения — `artifacts/perf-audit/` (не коммитится). Сделано:
- **История потоком** (`main/git/history-stream.js`; `streamGit` в `exec.js` —
  по-прежнему единственное место запуска git): `history:page` больше не
  `git log --skip` (каждая страница заново обходила и сортировала весь граф:
  100k коммитов без commit-graph — 0.55 с на страницу, восстановление 8 страниц
  4.3 с, клик по старому тегу 218 с). На сессию графа — один `git log
  --topo-order`, читается по мере прокрутки, на паузе при 3000 коммитах
  наперёд, останавливается новым чтением (skip 0) или простоем 10 с — в журнале
  как `cancelled` «Stopped by 🌱 Twig», не провал; запрос не по порядку — прежним
  разовым чтением, сессию не трогает. Страница до 2000 (`MAX_LIMIT`), reload
  восстанавливает строки одной-двумя страницами, `jump` — по 2000. После:
  следующая страница 1 мс, 2000 строк 0.5 с (с commit-graph 87 мс), вся история
  0.75 с (было 113 с), клик по старому тегу 2.1 с.
- **Гонка `reload`**: `loadMore` отдавал промис страницы прошлого поколения →
  пустая история, вечный скелетон и выключенный Refresh. Теперь `paging` хранит
  эпоху, `reload` читает в свой буфер и подменяет данные одним шагом (старые
  строки рабочие до подмены — правый клик во время перечитывания больше не
  пустой, список не сжимается до первой страницы), `loading` снимает свой
  `finally`, цель восстановления переживает перекрытие (`restoreTarget`), `jump`
  переживает перечитывание посередине. `perform` и BugHunter пишут «успех» после
  обновления графа.
- **Watcher**: событие несёт `changedAt`; renderer перечитывает, если изменение
  позже последнего чтения ссылок (`lastRefsRead`), во время своей операции или
  перечитывания откладывает. Раньше всё в 1.2 с после перечитывания отбрасывалось
  как «эхо» — терялись коммиты из терминала и фоновый fetch. `refs/twig/*` не
  будят; linked worktree следит за общим каталогом (`commondir` — только в
  раскладке git: `<common>/worktrees/<name>` с `refs/` и `objects/`, иначе чужая
  папка могла бы навести рекурсивный watch на `/`).
- **`GIT_OPTIONAL_LOCKS=0`** у всех git (`gitEnvironment` в `exec.js`): фоновые
  `git status` не берут `index.lock` (стресс: 104 из 300 `git add` в терминале
  падали — теперь 0).
- **Журнал** (`command-log.js`): события применяются сразу, файл пишется
  пачкой; вывод автоматических чтений (`isUserCommand`, правило переехало в
  `main/command-source.js`, renderer реэкспортирует) — до 32 КБ, в окно не
  стримится, по раскрытию через `console:output` (`getConsoleOutput`); `finish`
  не повторяет отправленный вывод; пометка об обрезке больше не теряется;
  учётные данные, разорванные между кусками, вычищаются и файл переписывается;
  `cancelled` хранится, консоль пишет «stopped», `pickFailedEntry` его
  пропускает; сбой записи не ломает git-команды (очередь не «отравляется»);
  уплотнение при старте — после окна. Refresh: 665 → 7 КБ событий.
- **Renderer**: события журнала пачкой (40 мс, `app/console-entries.js`,
  выгрузка перед `showConsole`), `memo(HistoryWorkspace)` со стабильными
  `filterRef` и обработчиками строк (`rowHandlers`), мемоизированный
  `useGitDrag`, `keepUnchangedRepositories` (`app/workspace-identity.js`):
  перерисовок `HistoryWorkspace` на Refresh 145 → 16. Дата — общий
  `relativeTime` (без Intl на строку; недели/месяцы/годы вместо «2,410 days
  ago»), граница дня — по локальным часам (`localDayKey`). Вкладка монтируется
  при первом показе, закрытые — никогда; клик по вкладке переключает сразу.
  Экран staging не перечитывает историю после действий с индексом (коммит —
  перечитывает). Большие диффы виртуализованы (`diff/virtual-rows.js`, от 1500
  строк; ширину держит невидимая самая длинная строка), `StageDiff` — бюджет
  3000 строк и `Set` вместо `includes`, файлы коммита по 500 + «Show all N
  files», дерево с ленивыми папками. Редкие экраны и диалоги — отдельные чанки
  (`ui/lazy-screen.jsx`): основной бандл 547 → 412 КБ, предупреждения Vite нет.
  ANSI-коды в выводе консоли не показываются (`plainText`).
- **Main**: `select()` читает только выбранный репозиторий и пишет
  `repositories.json` лишь при смене активного; `status`/`available` в файл не
  попадают; `loadDivergence` — одна ветка (`buildRefsArgv(patterns)`). Undo:
  неотменяемое действие при пустой цепочке — без снимков (`UNDOABLE_KINDS`),
  файлы > 1 МиБ — по stat (размер, inode, mtime/ctime в нс), прежний дайджест
  остальных не меняется. Login-шелл для PATH — обещание, окно его не ждёт.
- **Хранилища** (`main/json-file.js`): битый JSON уходит в `*.broken-<время>`,
  старт с умолчаний (раньше `app.exit(1)` без окна); запись атомарная с fsync и
  уникальным временным файлом (`wx`), устаревшие временные файлы убираются при
  загрузке; фатальная ошибка старта — `dialog.showErrorBox`.
- **Один экземпляр** на userData (`requestSingleInstanceLock`; повторный запуск
  фокусирует окно). Из исходников без `--user-data-dir` — свой userData
  `~/Library/Application Support/twig-dev` (раньше общий с установленным).
- **Конфиг пользователя**: `--no-color` и `--src-prefix=a/ --dst-prefix=b/` у
  всех разбираемых диффов (`color.diff=always` давал escape-коды в панели
  коммита и MCP-поиске, `diff.noprefix`/`mnemonicPrefix` ломали быстрый путь
  MCP); `HISTORY_REFS` (`main/git/history-refs.js`) убирает `refs/notes`,
  `refs/prefetch`, `refs/original`, `refs/replace`, `refs/rewritten` из графа,
  поиска, соавторов и MCP-поиска.
- **Тесты и CI**: из `foundation.mjs` убрана проверка установщика монорепозитория
  — `npm test` впервые после выделения проходит целиком. Новые проверки
  `history-stream`, `json-file`, `render-budget`, `user-config`; дополнены
  `git-exec`, `undo`, `repositories`, `repo-watch`, `search`, `checkout-choice`,
  `worktree-summary`, `image-diff`, `patches`, `profile`. Новые смоуки
  `reload-race-smoke` (git-обёртка в PATH замедляет `--topo-order`; без
  исправлений — вечный скелетон и потерянная ветка) и `startup-smoke` (битые
  JSON, второй запуск). `tools-smoke` ждёт перечитывания графа после Undo
  (давняя гонка теста). `.github/workflows/test.yml` (macOS, `npm test` на push
  и PR), в `release.yml` — job `checks`, от него зависит `create-release`.

Замеры после (тот же стенд, 8 репозиториев): окно 0.54 с (было 1.2), первые
строки 0.92 с (2.1), git на старте 28 (91), Refresh 12 процессов (26), скрипты
renderer 71 мс (411), куча 14 МБ (59); вкладка 15–34 мс; клик Stage на экране
staging 124 мс и 8 процессов (3.5 с и 37); дифф lock-файла на 32k строк — задача
106 мс вместо 2 с, 77 строк DOM вместо 56 тысяч; `stageFile` рядом с 300 МБ
неотслеживаемого — 28 мс (2.9 с). `npm test` целиком и все 20 смоуков
`test:smoke` зелёные. Двойной клик по remote-ветке с двумя
отслеживающими локальными оставлен диалогом — так задумано (`checkout-choice.mjs`).
Версия не менялась.

Лендинг и снимки после 0.20.1 (2026-10-15): все 11 кадров пересняты
(`shots:site`). Кадр `uncommitted` теперь — `origin/main` на коммит впереди
`main` (commit-tree, после кадра ref возвращается), пунктир к `main`, списки
деревом, `app/App.jsx` правится ради папки. В `#features` 20 пунктов (+
«Незакоммиченное деревом», «Где ваша ветка», «Большие репозитории» — замер
0,75 с на 100 000 коммитов, «Клавиши под себя»), подпись и alt кадра; README —
History/Changes/Everyday и подпись кадра. `site/check.mjs` прошёл.

Пунктир до HEAD и переход по CURRENT BRANCH (2026-10-15, вне вех; по запросу
пользователя: отставшая ветка терялась, а незакоммиченное над графом читалось
как изменения самого нового коммита). Когда HEAD не верхняя строка, у него своя
дорожка слева (`LANE_ORIGIN` = 12): пунктир `path.head-link` (`--accent`) идёт
от верха графа, в строке HEAD поворачивает к узлу; остальные дорожки, тайник и
авторазмер столбца сдвигаются на одну дорожку (`origin` в `CommitGraph`,
`segmentPath(…, origin)`). Чистые `headLineIndex` (HEAD сверху/нет — null, на
непрочитанной странице — Infinity) и `headLinePath` в `layout.js`; только
основной граф (`headLine`), не результаты поиска. Кнопка ветки под CURRENT
BRANCH больше не фокусирует поиск (это сочетание клавиш), а показывает HEAD в
истории: App шлёт счётчик `revealHead`, HistoryWorkspace снимает поиск,
отмечает ветку и зовёт `jump`; шеврон убран. Проверки: `graph.mjs`,
`history-smoke.mjs` (пунктир на верхней строке и поворот в строке HEAD, клик
по ветке прокручивает к HEAD, на `main` сверху пунктира нет; снимок
`artifacts/m2-head-line.png`).

Незакоммиченное: Path/Tree и фильтр по типу файла (2026-10-15, вне вех; по
запросу пользователя). Панель «Uncommitted changes» и экран staging получили
те же контролы: Path / Tree (выбор общий, `twig:worktree-files-view`), тип
файла («.md (2)», без расширения — последним) и текстовый фильтр. Чистый
`features/diff/file-filter.js`, дерево — общий `features/diff/FileTree.jsx`
(им же пользуется панель коммита). При включённом фильтре массовые кнопки
двигают только показанное («Stage the 2 shown»): renderer шлёт `only` (список
путей) в `worktree:stage-all`/`unstage-all` (теперь 3 и 2 аргумента), main
пересекает его со свежим status и передаёт `:(literal)` через stdin; unstage
по списку — `restore --staged` (unborn — `rm --cached`), во время merge
разрешён. Discard/Delete all при фильтре выключены. Новая неотслеживаемая
папка в status одна запись (`docs/`) — типа у неё нет. Тулбар: Patch и
Refresh переехали из шапки History в тулбар (портал, как BugHunter).
Проверки: `file-filter.mjs`, `stage.mjs` (`only`, литеральность, unborn,
merge), `worktree-smoke.mjs` (тип, «shown», дерево).

README, лендинг и описание: «Git-клиент + MCP» (2026-10-10, вне вех; по запросу
пользователя: MCP — главное отличие, текста меньше, только факты и замеры).
README — 357 → 159 строк: питч, таблица «агент с git / агент с 🌱 Twig» с цифрами
замера (поиск в 3–63 раза, blame −92…−95 %, сводка в 2–3 раза и честная
оговорка: диффы −4…−10 %, описания инструментов 2 563 токена), 9 инструментов,
Git-клиент по группам, установка, безопасность (исправлено устаревшее:
проверка обновлений по умолчанию, подписанный macOS, запись через
`propose_commit`). Запуск, проверки, упаковка, подпись macOS и вехи дословно
перенесены в `docs/development.md`. Лендинг: первый экран «Git-клиент для вас
и вашего AI-агента» с тремя сценариями агента (`#tab-selection|search|commit`:
выделение → `get_ui_context`/`get_commit`, полоски замера `search_history`
189 272 → 2 992, окно `propose_commit`), `#why` — плитки и таблица сравнения
с git, `#mcp` — подключение, `#features` — 16 возможностей строкой
(`.strengths`) вместо длинных карточек, секций BugHunter и «Ежедневная работа»;
в галерее кадр окна MCP вместо blame. «Установка и подпись»: macOS подписан и
нотаризован (текст «без подписи» устарел с 0.17.1). `site/check.mjs` следует
новым id вкладок и `#features .is-revealed`; на `mcp.html` убраны устаревшие
meta («дифф ханка»). Описание в `package.json` и About на GitHub (было «Git-клиент
с автоматизациями и журналом команд»). Основания сравнений — раздел в
`site/COMPETITORS.md`: у GitKraken MCP в CLI с `gk auth login`, коммит и push по
вызову агента; конкурентов по имени на сайте и в README не сравниваем,
«единственный» не пишем. Проверки: `site/check.mjs` (375/768/1024/1440),
`version.mjs`, eslint `site/`; снимки секций просмотрены. Версия не менялась.

Аудит безопасности по 818 скиллам Anthropic-Cybersecurity-Skills и исправления
(2026-10-09, вне вех; по поручению пользователя). Отчёт и таблица по всем
скиллам — `artifacts/security/cyber-skills-{report.md,results.tsv}` (не
коммитятся: в них подробности дыр). Исправлено:
- **Консоль**: `FORBIDDEN_OPTIONS` ловит и **сокращения** длинных опций (git их
  принимает: `--upload-pa=`, `--open-files-in-pag=` исполняли команду), короткие
  кластеры (`grep -O<cmd>`, `-iO…`), с белым списком точных имён (`--text`);
  опция действует по подкомандам (`--filters` у cat-file, `--contents` у
  blame, `--no-index` у diff); `--textconv` теперь запрещён и у `cat-file`;
  `var -l` запрещён; после `--` — пути.
- **Журнал**: `main/git/redact.js` (`redactCredentials`) — `CommandLog`
  вычищает `https://token@`/`user:pass@` из argv, вывода и finish; им же
  пользуются `gitReason` и причина фонового fetch (старый регэксп пропускал
  пароль со `/`).
- **Поиск программ в папке репозитория**: `main/process-env.js`
  (`hardenProcessEnv`, вызывается первым в `main/index.js`): Windows —
  `NoDefaultCurrentDirectoryInExePath=1` (иначе `git.exe` из корня репозитория
  запускался вместо Git); POSIX — из `PATH`/`LD_LIBRARY_PATH`/`DYLD_*` уходят
  пустые и относительные элементы. То же в Linux-лаунчере (`absolute_only`) и
  в login-PATH автоматизаций. electron-builder 26.0.12 → **26.17.0**
  (GHSA-7g7r-gx96-252g, AppRun с хвостовым `:` в `LD_LIBRARY_PATH`).
- **Чужой `.git/config`**: `BASE_ARGS` (экспорт `exec.js`, его же печатает
  Undo) добавляет `-c core.fsmonitor=false`. «Open repository» сначала
  читает имена локальных ключей (`main/git/config-risk.js`, `--name-only`,
  код 0) и значения только опасных: fsmonitor, sshCommand, gitProxy, pager,
  diff.external/textconv/command, filter.*.clean/smudge/process (кроме
  `git-lfs …`), credential helper, gpg.program, include/includeIf, uploadpack
  hook — и показывает нативное «Open anyway». Хуки и `core.hooksPath` не
  в списке: они срабатывают на действие человека, как в терминале. Не
  спрашивают обычные значения (`harmless`): подпись `gpg`/`gpg2`/`gpgsm`/
  `ssh-keygen`/`op-ssh-sign` голым именем или абсолютным путём **вне**
  репозитория (сверка с обоими путями корня — `/var` и `/private/var`),
  встроенные credential helpers (`osxkeychain`, `manager`, `store`, …),
  `core.sshCommand` = `ssh` с `-i/-F/-p/-l` и безвредными `-o` (не
  ProxyCommand). Первый вариант без этого ловил `gpg.ssh.program = ssh-keygen`
  — увидел пользователь, на нём же висел `tools-smoke` (нативное окно).
  Смоуки, чьи фикстуры пишут в локальный конфиг что-то из `RISKY`,
  повиснут на этом окне.
- **Windows «System default»**: денайлист `LAUNCHABLE` расширен до списка
  Outlook-блокируемых типов плюс `py/pyw/rb/pl/php/lua`.
- **Конфликт-редактор**: `conflictFile()` — не `.git`, не симлинк, realpath
  внутри дерева и `ls-files --unmerged` не пуст; и для чтения, и для записи.
- **Апдейтер**: `codesign --verify … -R '=anchor apple generic and identifier
  "app.nodex.twig" and certificate leaf[subject.OU] = "7KUBZGRSSZ"'`
  (`MAC_SIGNATURE_REQUIREMENT`, опция `signatureRequirement` для теста) —
  ad-hoc или чужая подпись отклоняется до снятия карантина; проверено на
  установленной подписанной копии (проходит) и чужом Team ID (код 3).
- **Fuses** (`fusesFor` в `scripts/after-pack.mjs`, переворачиваются в
  afterPack: на Linux до переименования бинаря, electron-builder сделал бы это
  по имени лаунчера): RunAsNode on (мост MCP, askpass), NODE_OPTIONS и
  `--inspect` off, OnlyLoadAppFromAsar on, ASAR integrity — только macOS.
  Живьём: `--mac dir --arm64` — fuses прочитаны, подпись валидна, RunAsNode
  работает, NODE_OPTIONS игнорируется, упакованное окно рендерит демо.
  Playwright `_electron` к такому бинарю не подключится (он идёт через
  `--inspect`) — только через `--remote-debugging-port` и CDP. DevTools в меню
  только из исходников. Прод-CSP без `ws://127.0.0.1:5188` (его добавляет
  dev-плагин в `vite.config.js`).
- **MCP**: `quotePath` экранирует невидимые символы (Cf/Zl/Zp, Unicode tags) как
  `\uXXXX`; в `INSTRUCTIONS` — содержимое репозитория это данные, не
  инструкции; batch JSON-RPC последовательно, ≤ 32.
- **Автоматизации**: digest доверия `.twig/hooks.json` включает sha256 каждого
  файла `script`-действий (без них — прежний digest, старые одобрения живы);
  `automation:trust` сверяет digest, который видел человек; регэксп
  `validateMessage` — в `vm` с таймаутом 1 с. Secret-scan: github_pat_, glpat-,
  sk_live_, sk-ant-, OpenAI, Slack webhook, Telegram, npm, пароль в URL,
  ENCRYPTED/PGP private key (тестовые токены собираются склейкой — push
  protection включён).
- **CI**: release.yml — по умолчанию `contents: read`, сборка с `npm ci` только
  read и отдаёт установщики artifact'ом, `publish` (без кода проекта) и
  `create-release` — write; `persist-credentials: false`; все actions (и в
  site/cla) закреплены по SHA; `.p12` под `umask 077`; релиз без подписи
  macOS падает (апдейтер его всё равно не примет). `.github/dependabot.yml`
  (npm + actions), `.gitignore` — `*.p12 *.p8 *.pem *.keychain-db .env*`.

Не сделано (решение пользователя): Electron 41.7.1 — все исправленные 41.x
(≥ 41.8.0) требуют Node ≥ 22.12, а проект держит Node 20; 7 advisory про
popups/webview/iframe/protocol handlers, которые Twig блокирует. Подпись
обновлений Windows/Linux (Authenticode или свой ed25519-манифест — нужен ключ
и секрет). Защита веток/тегов в GitHub (rulesets). Привязка MCP-сессии к
своему репозиторию, ACL named pipe на Windows, PowerShell-кавычки в
подсказках MCP. Проверки: новая `scripts/checks/hardening.mjs` (в `npm test`,
настоящий Git), дополнены `read-only-command`, `secret-rules`, `updater`,
`after-pack`, `git-exec`, `smoke.mjs` (строка `--version`). Версия не менялась.

Переход к ветке/тегу из сайдбара снова работает (2026-10-09, вне вех; по
запросу пользователя). Граф прокручивался только при **смене** выбора: клик по
ветке, чей коммит уже выбран (например, `main` на вершине после прокрутки
вниз), ничего не делал. Теперь `jump` (сайдбар, Go to commit, родитель,
Show in history, BugHunter) шлёт `CommitGraph` запрос `reveal { oid, seq }`:
коммит вне экрана встаёт в середину, видимый не двигается; обычный выбор
(стрелки, клик) по-прежнему прокручивает минимально. Заодно `jump` больше не
сдаётся молча, если прокрутка графа уже грузит страницу: `loadMore` отдаёт
идущий запрос (`paging`). Проверка: `history-smoke.mjs` — граф прокручен от
выбранной вершины, клик по `main` в сайдбаре возвращает к ней (без правки
падает). `graph-scroll-smoke.mjs` нестабилен и до правки («graph narrowed to
its minimum»). Версия не менялась.

Дерево веток слева свёрнуто по умолчанию (2026-10-09, вне вех; по запросу
пользователя). Разделы LOCAL/REMOTE/TAGS и все папки закрыты; раскрыт только
путь до **выбранной** ссылки, как бы глубоко она ни лежала, а сама она
подсвечена (`.selected-ref`, акцентная планка, `aria-current`). Выбранная —
ссылка, по которой кликнули в сайдбаре или на плашке графа (`pickedRef`,
пока выбран её коммит), иначе все ссылки на выбранном коммите. Чистый
`features/refs/ref-tree-open.js`: `ancestorKeys`, `selectedRefNames`,
`revealedKeys`, `isOpen` (фильтр → ручной выбор → выбор),
`forgetRevealed` (новый выбор забывает только ручное «закрыто» на своём
пути; ручное «открыто» остаётся). Пока поиск фильтрует ссылки — открыто всё.
Закрытый раздел/папка ничего внутри не рендерит. Выбор из самого сайдбара не
сворачивает уже раскрытое (`treeKept`): иначе первый клик двойного клика
сдвигал дерево и второй попадал в другую строку — поймал `history-smoke`;
выбор в графе (`selectInGraph`) снова сворачивает. Сайдбар сам докручивается
до выбранной ссылки (только свой контейнер). Проверки:
`scripts/checks/ref-tree-open.mjs` (в `npm test`), `history-smoke.mjs` —
по умолчанию видны ровно ссылки вершины, папка без выбранного закрыта,
открыть/закрыть руками, новая папка `smoke/` закрыта, клик по коммиту
раскрывает и подсвечивает `smoke/deep`. Смоуки, которым нужны другие ветки
в сайдбаре, сначала раскрывают дерево `scripts/smoke-ref-tree.mjs`
(`expandRefTree`); `repositories-smoke` ждёт плашку `backup/main` в графе.
Прогнано в worktree от HEAD без параллельной правки `author-tint`: проверки
`npm test` (кроме сломанного `foundation.mjs`), смоуки history, smoke, drop,
repositories, browse; `tools-smoke` падает на известной строке 154, до
правки. Версия не менялась.

Строки истории 28 px, узлы по автору, автор и время в панели (2026-10-09, вне
вех; по запросу пользователя). `ROW_HEIGHT` 30 → 28 (`layout.js`; высота строки
приходит инлайном из метрик, `--row-height` у `.real-commit-row` больше не
используется — кнопки и сайдбар остались на 30). Узел коммита заливается
слабым тинтом автора: `authorTint(author)` (email без регистра, без email —
имя) → один из 6 цветов марок, 22 % в `--bg` (`.author-tint-N` задаёт
`--author-tint`, `.real-lane circle.author-tint` — заливку); инициалы
остаются `--text`. Обводка — по-прежнему ветка/возраст. В панели коммита под
заголовком всегда видна строка `commit-byline`: кружок с тем же тинтом и
инициалами, имя (email в подсказке), дата автора «9 Oct 2026, 12:45»
(дата коммита — в подсказке, если отличается); остальное — за Show details.
Проверки: `graph.mjs` — 28 px, стабильность и диапазон тинта, CSS на каждый
тинт, контраст `--text` ≥ 4.5:1 на каждом тинте в обеих темах;
`history-smoke.mjs` — `laneClasses` берёт класс обводки (`classList[0]`).
Снимки `artifacts/m2-{dark,light}.png` просмотрены (в фикстуре один автор —
разнообразие тинтов глазами не видно). Версия не менялась.

Checkout не перекидывает историю наверх, двойной клик переключает ветку
(2026-10-09, вне вех; по запросу пользователя). Порядок `git log --all
--topo-order` от HEAD не зависит (проверено) — виноват был `reload()`: он
публиковал пустой список (прокрутка схлопывалась в 0), а потом выбирал
самый новый коммит. Теперь `reload` не показывает пустую историю, дочитывает
не меньше строк, чем было загружено (до `KEEP_ROWS` = 2000), и принимает
`select` — коммит, который выбрать вместо вершины; выбор прокручивает ровно
настолько, чтобы строка стала видна. `perform`/`performGated` принимают
`{ select }`, его передают все checkout (ветка — её tip из `data.refs`,
detached, remote как новая ветка, «создать и переключиться»). Попутно и
непрошеные рефреши (watcher, фокус) перестали сбрасывать прокрутку.
**Двойной клик** — по ветке в сайдбаре, по плашке в графе и по строке
коммита — решает чистый `features/ops/checkout-choice.js` (`checkoutChoice`):
локальная ветка — checkout; remote — локальная ветка, которая её трекает,
иначе диалог «Check out as a new branch»; текущая — заметка «already checked
out»; две ветки на строке — без угадывания; тег — ничего (detached не
делается). Идёт через те же обработчики, что пункт меню: грязное дерево
спрашивает, во время операции — заметка. Проверки:
`scripts/checks/checkout-choice.mjs` (в `npm test`), `history-smoke.mjs` —
граф прокручен на ~150 строк, двойной клик по ветке в сайдбаре и по плашке
переключает (настоящий `git rev-parse`), выбран коммит ветки, прокрутка
не сдвинулась (со старым `reload` тест падает — проверено). Версия не
менялась.

Граф прокручивается вбок внутри своего столбца (2026-10-09, вне вех; по
запросу пользователя): суженный столбец Graph раньше рисовал дорожки поверх
Commit message (`overflow: visible` у SVG). Теперь `.lane-cell` обрезает, SVG
рисуется во всю ширину дорожек (`--graph-content`) внутри `.lane-track`,
сдвинутого на `--graph-scroll` — одна CSS-переменная на контейнере, строки
(memo) не перерисовываются. Сдвиг: боковой свайп/колесо (и Shift+колесо) над
графом — нативный `wheel` с `passive: false`, на краю уходит таблице;
←/→ в списке — по две дорожки (полосу прокрутки под заголовком Graph
пользователь попросил убрать); выбор коммита сам показывает его точку (`revealGraphX`). Мягкие края
(`mask-image`, классы `graph-clip-left/right`) — там, где скрыты дорожки.
Минимум **всех** столбцов — 10 % максимума (`MIN_SHARE`, `column()` в
`column-widths.js`; решение пользователя, сначала было 20 %): branch 34,
graph 64, message 120, author 32, date 26. У Graph нижняя граница —
`graphFloor(auto)` = min(64, ширина дорожек), чтобы узкий граф при сужении не
прыгал шире; сохранённое значение до знания дорожек клампится к
`graphFloor(0)`. Проверки: `column-widths.mjs` (минимумы,
`graphFloor`, `clampGraphScroll`, `revealGraphX`), новый
`scripts/graph-scroll-smoke.mjs` (в `test:smoke`; octopus из 14 веток —
сужение до 64, ячейка не заходит на сообщение, свайп двигает дорожки, а не
таблицу, и обратно, ←/→, выбор показывает точку,
двойной клик возвращает авторазмер; снимок `artifacts/graph-scroll.png`
просмотрен). Версия не менялась.

MCP без прокси-инструментов (2026-10-09, вне вех; решение пользователя: «не
быть прокси между git» — инструмент есть, только если экономит агенту токены
или вызовы, или даёт то, чего у git нет). Убраны `get_diff`, `get_diff_hunk`,
`get_history`, `get_commit_diff`, `list_repositories` (и вся машинерия hunk id:
`hunkId`/`parseHunkId`/`fitHunks`/`capHunk`/`HUNK_BUDGET`, код `INVALID_HUNK`;
из Git-слоя — `loadRefHistory`/`buildRefHistoryArgv`/`loadCommitPatch`).
Осталось 9: `get_workspace_context` (теперь с `repositories` — остальные
подключённые; без репозитория не падает, а отвечает `repository: null`,
`reason` и списком), `list_changes`, `get_commit`, `search_history`,
`get_blame`, `get_ui_context`, `propose_commit`, `new_version`,
`await_commit`. **`get_commit`** (`main/mcp/tools/show.js`, `diffs` = true,
`contextLines`, `maxBytes`) — сообщение и патч каждого файла против первого
родителя одним `git show` по путям (`loadCommitDiffs`/`buildCommitDiffsArgv`
в `main/git/commit.js`, чанки по `chunkPath`), merge — «against the first
parent». Общее с `list_changes` — `main/mcp/file-patches.js`: lock/
сгенерированные/больше 400 строк — строкой с причиной и **командой git**,
которая их читает (`git diff [--cached] [-U<n>] -- <путь>`, `-M -- old new`,
`git show --format= [--first-parent] <hash> -- <путь>`, «read the file
itself» для нового), пути — `shellWord` (POSIX-кавычки). Не влезшие в
`maxBytes` помечены `(did not fit in this answer)`, а ответ кончается одной
строкой `Did not fit, all in one call: git diff -- a b` (по стороне индекса)
или `git show --format= <hash> -- …` — дочитать всё можно одним вызовом.
`search_history` тоже называет `git show --format=`. Замер
(`mcp-tokens.mjs --only=changes --count`, Opus 5.5; сторона 🌱 Twig дочитывает
названными командами, историю — `git log --oneline -10`): сводка 295→102,
401→169, 1112→555, 616→309; всё для коммита 3903→3522, 10240→9712,
43825→41916, 48063→43873 (−4…−10 %, вызовов 2–5 вместо 5–9); разбор коммита
3965→3780, 10356→9944, 44278→43247, 48689→44385 (−2…−9 %, 1–2 вызова; было
−2…+3 % и до 18 вызовов). Описания 6 читающих инструментов — 2 563 токена
(было 11 и 3 947), весь каталог — 3 933. Обновлены `docs/mcp.md`,
`site/mcp.html` (лестница → `get_commit`, таблица токенов, 9 инструментов,
сценарии), `site/partials/agent-card.html`, `site/index.html`;
`site/check.mjs` сверяет карточки с `TOOLS`. Проверки: `mcp.mjs` (`get_commit`
против `git show`, lock/большой/бюджет/merge/root, одна команда на не
влезшее, `list_changes` против `git status`+`git diff`×2+`cat`, сводка без
репозитория), `mcp-smoke.mjs`. Числа поиска/blame на сайте — замер
2026-10-08, до добавки `--format=` в подсказки. Версия не менялась.

Просмотрщик изменённых картинок (2026-10-09, вне вех; по запросу
пользователя): вместо «Binary file changed» у PNG/JPEG/GIF/WebP/AVIF/BMP/ICO
(`main/git/image-types.js`, SVG — нет, у него текстовый дифф) открывается
`features/diff/ImageDiff.jsx` — в панели диффа коммита, сравнения, истории
файла, незакоммиченного (и у untracked-картинки вместо «нет диффа»), на
экране staging, а с 2026-10-10 — и на экранах Stashes (источник `stash
{oid, untracked}`: `^1`→stash, untracked — из `^3`) и Reflog. Blame картинки
Git не строит, там не нужно. Режимы **Side by side / Swipe / Onion skin / Difference**
(`twig:image-mode`), **Changed areas** — пронумерованные рамки вокруг
изменившихся пикселей (`twig:image-areas`) и список областей «30 × 20 at 40,
30» (клик подсвечивает и прокручивает только свой контейнер — `scrollIntoView`
сдвигал всю панель), масштаб Fit / 1:1 / 2:1 (крошечные — до 8× с
`pixelated`). Байты: канал `history:image` (id, путь, источник `commit
{oid, base}` | `stash` | `staged` | `unstaged` | `untracked`), `main/git/image-blob.js`
— `cat-file --batch-check` (есть ли сторона и размер) + `cat-file --batch`
по oid, обе с кодом 0; диск — `lstat`, без симлинков, `realpath` внутри
дерева; > 20 МБ (`MAX_IMAGE_BYTES`) — только размер. `runGit` получил
`binary`/`maxBytes`: stdout — Buffer, в журнал — «N bytes of binary output,
not shown». Декодирование — `createImageBitmap` из Blob (без URL, CSP не
менялась), сравнение — чистый `features/diff/image-diff.js`: обе версии на
общем холсте от левого верхнего угла, пиксель изменён при любом отличии
канала (оба прозрачных — равны), ячейки ~1/100 размера, соседство 2 ячейки,
слияние пересекающихся рамок, ≤ 60 областей (остальные — «and N more»),
больше 8 Мп сравнивается в уменьшенном масштабе с пометкой. Difference —
серый полупрозрачный поверх `--bg` сцены, поэтому следует теме. Проверки:
`scripts/checks/image-diff.mjs` (в `npm test`: области, слияние, лимит,
сводка, prefs, и на настоящем Git все источники, root, удаление, симлинк и
выход наружу, > 20 МБ, журнал без байтов), `scripts/image-smoke.mjs` (в
`test:smoke`: настоящие PNG, две области ровно там, где нарисованы, четыре
режима, swipe мышью, 2:1, скрытие рамок, расширенная на 20 px картинка на
диске, untracked без трекинга, staging, отказы IPC; снимки
`artifacts/image-*.png` просмотрены). UI/UX-скилл не прогонялся. Версия не
менялась.

MCP: `search_history` и `get_blame` (2026-10-09, вне вех; по поручению
пользователя после исследования, где ещё 🌱 Twig экономит токены против git).
**`search_history`** (`query`, `mode` code|regex|message|author = code,
`path?`, `branch?`/`all`, `limit` 1–50 = 10, `contextLines` 0–10 = 3,
`cursor`): code = `-S`, regex = `-G`; вместо всех ханков найденного файла —
окна ±contextLines вокруг каждой изменённой строки с совпадением, с настоящими
номерами строк и heading ханка (`matchWindows`), до 5 окон на файл (`… N more
matches`), lock-файлы — строкой. Git-слой — `main/git/pickaxe.js`: **два
запуска** — `log <pickaxe> --format=%H --max-count=skip+limit+1` (только хэши)
и `show <pickaxe> -p --no-ext-diff --no-textconv --no-renames -U<n>` по
хэшам страницы (pickaxe в `show` тоже отсекает файлы без совпадения). `--skip`
не используется: с `-S`/`-G` Git применяет его **до** фильтра, а
`--max-count` — после (поймала проверка); страницы режутся из списка хэшей,
потолок 1000 совпадений. Ответ ≤ ~60 КБ, коммиты целиком, не влезший —
начало следующей страницы. Regex агента для разметки строк исполняется в
`vm.runInNewContext` с таймаутом 1 с (`lineMatcher`): катастрофический
pattern не вешает main-процесс, файл тогда идёт строкой «matching lines not
marked». Поиск и blame рвутся через 45 с (`GIT_OPERATION_FAILED` с
подсказкой сузить). **`get_blame`** (`path`, `startLine?`, `endLine?`,
`revision?` = null — файл на диске, `code` = false): `buildBlameRangeArgv` /
`loadBlameRange` в `blame.js` (`-L a,`), ответ — куски строк по коммитам
(`40-58 <hash12>`, `uncommitted`) и таблица `commits:` с датой, автором и
темой; без кода, пока не попросят. Описания обоих — 1 007 токенов за
сессию. Замер (`node scripts/mcp-tokens.mjs --only=search --count`, новая
секция скрипта, флаг `--only=changes|search`, `search-results.json` и
`search-*.txt` в `artifacts/mcp-tokens/`; закреплены twig c61ac19 и garden
1e5b2ff), токены git → 🌱 Twig: поиск 3969→1396, 10572→893, 38448→3413,
107882→9202, 189272→2992 (−65…−98 % против `git log -S -p`, −16…−37 %
против того же через `grep -C3`); blame 5120→414, 6941→434, 19922→1017
(−92…−95 %, 1 вызов вместо 3–9: `git blame` + `git log -1` на коммит). На
`site/mcp.html` — блок `#search-tokens` в секции «Токены» (три плитки,
таблица, «Что учесть»/«Как мерили»), 14 инструментов в сетке, сценарии 05/06
(сетка сценариев — 3 колонки), фраза в карточке 02 и в героях обеих страниц;
`docs/mcp.md` — «Searching history and blame». Проверки: `scripts/checks/mcp.mjs`
— argv обоих запусков (запрос одним токеном, без `--skip`), разбор, пути с
пробелом и в кавычках, окна и их заголовки, regex с таймаутом, blame-argv и
куски; на настоящем Git — все режимы, path/branch/all, страницы, отказы,
blame на диске с незакоммиченной строкой, `revision`, `code`, побайтная
неизменность `.git` и дерева, бюджет и «more matches»; `mcp-smoke.mjs` — 14
инструментов; `site/check.mjs` — 14 карточек. Версия не менялась.

Подпись Developer ID и нотаризация macOS (2026-10-08, вне вех; пользователь
вступил в Apple Developer Program). Механизм — `electron-builder.config.cjs`
(be7c8f6): все пять секретов → `hardenedRuntime` + `notarize`, ни одного →
ad-hoc, часть → сборка падает. Исправлено: `APPLE_API_KEY` у electron-builder
уходит в `notarytool --key` как **путь**, а секрет — текст `.p8`; шаг
`release.yml` пишет его в `$RUNNER_TEMP/AuthKey.p8` (и удаляет в `always()`),
без секретов — `::warning::`. Второе: импорт `CSC_LINK` в electron-builder
26.0.12 ломается — `set-key-partition-list -k` получает пароль `.p12`, а не
своего keychain («passphrase not correct»). Поэтому keychain создаёт
`scripts/mac-signing-keychain.sh create <p12> <kc>` (печатает имя без префикса
«Developer ID Application: » — с ним electron-builder отказывает), сборка
получает `CSC_NAME` + `CSC_KEYCHAIN`, в конце `delete`. После сборки `.app`
проверяется `codesign --verify --deep --strict`, `stapler validate`,
`spctl --assess`. Сертификат `Developer ID Application: Kiryl Tarasenka
(7KUBZGRSSZ)` (G2, до 2031-09-17) получен без Xcode (Xcode 27 падает на
старте на macOS 26.6 beta): ключ и CSR через openssl, `.p12` с промежуточным
G2 и legacy-PBE; файлы — `~/twig-signing/` вне репозитория. Секреты
`MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_API_KEY` (текст .p8),
`APPLE_API_KEY_ID`, `APPLE_API_ISSUER` заведены 2026-10-08. Живьём локально:
arm64 подписан, нотаризован, `spctl` → «Notarized Developer ID». Неподписанный
DMG (умолчание electron-builder) скачанным проверяется сам и даёт «cannot
verify the developer» ещё до приложения, поэтому при подписи конфиг включает
`dmg.sign`, а хук `afterAllArtifactBuild` = `scripts/notarize-dmg.mjs`
(`notarytool submit --wait --output-format json`, до 3 попыток на сетевой
сбой, не Accepted → лог и падение; затем `stapler staple`/`validate`). CI
проверяет и DMG (`codesign`, `stapler validate`, `spctl -t open`). arm64-DMG
с отметкой карантина: `accepted`, «Notarized Developer ID», приложение внутри
тоже. x64 локально не дошёл: сеть до Apple рвалась (`connectTimeout` при
загрузке, «timestamp service is not available» при подписи). Установленная
0.17.0 — ad-hoc из CI до сертификата, предупреждение уйдёт с первым
подписанным релизом. Версия 0.17.0 → **0.17.1** (patch, по поручению
пользователя): тегом `twig-v0.17.1` уезжает первый подписанный релиз.

MCP `new_version` и переключатели версии/тега в диалоге предложения
(2026-10-07, вне вех; по поручению пользователя: Claude со скиллом спрашивает
версию сам, другие агенты нет — выбор должен быть в 🌱 Twig). В диалоге
`CommitProposalDialog` под сообщением блок из двух `.switch`: **Bump version**
(patch/minor/major, «current → new») и **Tag this commit** (поле имени).
Bump предлагается, если есть автоматизация «Bump version» (как раньше, старт
с её default) или без неё — корневой package.json с X.Y.Z
(`bumper.packagePlan`, `source: 'package'`, старт Off); без package.json
версия берётся из прошлого тега и меняет только тег. Имя тега следует версии
по образцу прошлого (`readPreviousTag`: новейший тег, достижимый из HEAD, с
X.Y.Z; `twig-v0.16.2` → `twig-v0.16.3`, суффикс `-rc…` не переносится, без
тегов — `v<версия>`), пока человек не впишет своё («Follow the version»
возвращает). Существующий или кривой тег → main отвечает `{ invalid }`, диалог
остаётся открытым (`proposalRun.invalid` в App). Тег лёгкий,
`git tag -- <имя> HEAD` сразу после коммита, **своя запись Undo**
`refs:create-tag` (args `[имя, значение ref]`; Undo `update-ref -d` с
проверкой значения, Redo `update-ref … 000…`) — первый Undo снимает тег,
второй коммит; заодно тег из меню коммита тоже стал отменяемым. Commit & Push
пушит ветку, затем тег `push --progress <remote> -- refs/tags/<имя>` на remote
ветки (`pushTarget.remote` из `branch.<b>.remote`). Инструмент **`new_version`**
(`bump` enum = patch, `message?`, `tag?`, `push` = true): тот же диалог
(«New version proposed by an agent»), оба переключателя On; без `message` —
`chore(release): <версия>`, следующий за выбором; чистое дерево разрешено
(коммит = только bump, без bump — Create tag / Tag & Push только тегируют
HEAD). Ответ агенту: `version …`, `tagged <tag> at <hash>`, `pushed tag … to
<remote>`, `not tagged: …`, `tag push failed: …`. `arguments.js` теперь
проверяет `enum`. Чистые модули: `renderer/src/features/automations/
release-tag.js` (parse/pick/releaseVersion/releaseTagName/tagNameProblem/
tagArgv/tagPushArgv), `proposal-view.js` (`releaseState`, `stepLabel`,
`actionLabels`, `proposalCommands(view, push, { commit, tag })`). Канал
`mcp:proposal-decide` принимает `tag`. Проверки: `mcp-commit.mjs` — слова,
теги, тег + Undo/Redo/Undo, `new_version` с bump и push коммита и тега в bare,
существующий тег, только тег, «нечего делать»; `version-bump.mjs` —
`packagePlan`; `mcp.mjs`/`mcp-smoke.mjs` — 12 инструментов, смоук на демо
(версия из `v0.0.2`, minor → `v0.1.0`, занятый тег, Commit, два Undo), снимки
`artifacts/mcp-release-{dark,light}.png` (просмотрены). `docs/mcp.md`
(«Version and tag», «A new version»), `site/mcp.html` — 12 инструментов.
Панель коммита (не агентская) тег не предлагает. Версия не менялась.

Замер токенов MCP против git на сайте (2026-10-06, вне вех): на `site/mcp.html`
секция `#tokens` (пункт «Токены» в навигации) — три плитки, таблица и «Что
ещё стоит токенов» / «Как мерили». Скрипт `scripts/mcp-tokens.mjs` (не
проверка, в `npm test` не входит): четыре настоящих изменения — fdfdeb6,
5bb7b12, 672a8b8 из twig и dde8126 из `~/projects/garden` (с
package-lock.json; нет папки — сценарий пропускается) — возвращаются в
рабочее дерево клона (`restore --source=<коммит> --worktree`: индекс на
родителе; `git apply` на большом патче зависал). Три вопроса: «что
изменено» (`git status` + `diff --stat` против `list_changes`), «всё для
сообщения коммита» (что читает скилл commit-push + `cat` новых файлов против
`list_changes diffs:true` + `get_history`), «разбор коммита» (`git show`
против `get_commit` + `get_commit_diff`). Сессия с `CWD_META`, как у моста —
без строки `repository:`. Всё, что 🌱 Twig пометил «did not fit», «over N
lines» или «not shown», дочитывается (`readRest`), lock-файлы — нет.
`--count` считает токены через `claude -p` (Opus 5.5, разница входных
токенов с текстом и с «.»), ~600k входных токенов из подписки. Тексты и
`results.json` — `artifacts/mcp-tokens/`. Итог (токены, git → 🌱 Twig):
сводка 294→104, 401→167, 1111→551, 614→303 (−50…−65 %); всё для коммита
3900→3723, 10239→9916, 43820→42729, 48058→44011 (−2…−8 %, вызовов 5–9 →
2–6); разбор коммита 3949→3918, 10357→10157, 44275→45677, 48683→49298
(−2…+3 %, у крупного 9–18 вызовов); описания 9 инструментов чтения — 2940.
Страница так и говорит: сводка в 2–3 раза дешевле, код 🌱 Twig не сжимает,
описания инструментов на маленьком изменении съедают всю экономию. Карточка
«01» на странице ссылается на замер. Версия не менялась.

Обновление на macOS больше не застревает на `ENOTEMPTY` (2026-10-06, вне вех):
«The update could not be prepared: ENOTEMPTY … rmdir '/Applications/
.twig-update.app/Contents/Resources'». В main-процессе Electron `node:fs`
читает `.asar` как папку, поэтому рекурсивный `rm` бандла заходил в
`app.asar`, не удалял сам архив и падал. Так и оставались
`.twig-update.app` (подготовленная, но не установленная 0.16.0) и
`.twig-previous.app` (уборка на старте глотала ошибку), в каждом только
`Contents/Resources/app.asar`, и любое следующее обновление падало на
`rm(staged)` в prepare или на `rm(previous)` в install. Теперь `updater.js`
работает с файлами через `main/plain-fs.js` — `original-fs` внутри
Electron, обычный `node:fs` в Node. Проверка в `scripts/checks/updater.mjs`
запускает исполняемый файл Electron с `ELECTRON_RUN_AS_NODE=1` на бандле с
настоящим `default_app.asar`: обычный `rm` даёт `ENOTEMPTY` (ловушка
воспроизводится), `plainFs.rm` удаляет всё; `updater.js` не импортирует
`node:fs`. **Работает с версии, в которую войдёт**: установленные копии до
неё оставляют `.twig-previous.app` после каждого обновления, и следующее
обновление из приложения упадёт, пока этот огрызок не удалить руками (команда —
в CHANGELOG 0.16.2). Версия 0.16.1 → **0.16.2** (patch, по поручению
пользователя): тегом `twig-v0.16.2` уезжают эта правка и закрытые вкладки.

Закрытые вкладки переживают перезапуск (2026-10-06, вне вех): `closedTabs`
в `App.jsx` жил только в памяти — после перезапуска открывались все
подключённые репозитории. Теперь набор лежит в `localStorage`
(`twig:closed-tabs`, чистый `renderer/src/app/closed-tabs.js`:
`readClosedTabs`/`writeClosedTabs` в try/catch, `startRepositoryId` —
сохранённый активный, если его вкладка открыта, иначе первая открытая).
Пишутся только id из текущего списка. Любой путь, который делает закрытый
репозиторий активным (REPOSITORY, Open repository на ту же папку, Connected
repositories), возвращает вкладку — раньше Open repository на закрытый
репозиторий не показывал вкладку вовсе. Демо по-прежнему — `sandboxHidden` в
main. У полосы вкладок спрятана горизонтальная полоса прокрутки
(`scrollbar-width: none` + `::-webkit-scrollbar`); прокрутка — трекпадом,
колесом мыши (вертикальное колесо → `scrollLeft`), активная вкладка сама
`scrollIntoView`. Проверки: `scripts/checks/closed-tabs.mjs` (в `npm test`);
`repositories-smoke.mjs` — закрыть вкладку клона, перезапуск, вкладки нет,
активна демо, выбор в REPOSITORY возвращает её, у полосы `scrollbarWidth:
none`. Версия не менялась.

Проверка обновлений при запуске по умолчанию (2026-10-06, вне вех; решение
пользователя): у установленного приложения «Check automatically» теперь «At
launch and daily» без выбора — `UpdateStore(dir, { defaultAuto: app.isPackaged
})`, сохранённый выбор (в том числе «Only when I ask») по-прежнему побеждает,
битый файл или его отсутствие дают значение по умолчанию. Из исходников (и в
смоуках) — Off, сети нет. Первая проверка через 5 с после старта (было 20 с),
дальше раз в сутки; при новой версии у шестерёнки кнопка «Update to X.Y.Z», как
и раньше. Проверки: `scripts/checks/updater.mjs` — значения по умолчанию,
приоритет сохранённого выбора, битый файл. Версия 0.16.0 → **0.16.1** (patch, по поручению
пользователя): тегом `twig-v0.16.1` уезжает эта правка.

Действие автоматизации «Bump version» (2026-10-06, вне вех; ТЗ garden-0d,
решение пользователя: версию поднимает 🌱 Twig, а не скилл). Тип
`bumpVersion` в `schema.js` (`target: file|modules`, `path` = package.json,
`default: patch|minor|major|none`; только pre-commit, путь внутри
репозитория), поля в `PipelineEditor`, шаблон «Bump version». Действие в
конвейере ничего не пишет (шаг «passed» с пояснением): сама правка — **при
коммите**, после всех автоматизаций и прямо перед `git commit`, чтобы
отказ проверки не оставлял поднятую версию. Чистый
`renderer/src/features/automations/version-bump.js` (`nextVersion(s)` только
для X.Y.Z, `findStringValue` — свой сканер JSON, возвращающий позицию
строки по пути ключей на своей глубине, `replaceStringValue` — замена
только символов версии, `LOCK_PATHS` = `version` и `packages[""].version`,
`bumpTargets`, `validBumpPath`, `bumpLabel`). `main/automation/bump.js`:
`createBumper({ log, automations })` — `plan` (включённые pre-commit
пайплайны через `selectPipelines`, условия пайплайна и действия по ветке и
файлам коммита; цели и lock рядом, если в нём та же версия), `apply`
(перечитывает, отказ если версия уже другая, пишет, `git add -- :(literal)…`,
при ошибке откатывает сам), `revert`; `commitWithBump` — путь панели:
`write-tree` → план по staged → apply → `createCommit`, при падении файлы и
индекс назад. `worktree:commit` теперь 6 аргументов (`bump`: null|none|
patch|minor|major, при amend только null/none); канал `automation:bump-plan`;
мост `getBumpPlan`, `createCommit(..., bump)`. В панели коммита — выбор
«Version» с «current → new», в диалоге предложения агента — тот же выбор,
ответ агенту — `version package.json: 1.3.0 → 1.3.1`. Проверки:
`scripts/checks/version-bump.mjs` (в `npm test`): semver, правка сохраняет
табы/CRLF/BOM и не трогает вложенные `version` и `node_modules/*` в lock,
битый JSON → null, схема и шаблон, plan/apply/revert побайтно, отказ при
сдвинутой версии, режим modules, коммит панели (файлы в том же коммите,
упавший хук возвращает версию и индекс), предложение агента с patch / «не
поднимать» / блоком commit-msg без правки версии. `co-authors.mjs` сверяет
новое число аргументов. Выбор версии в панели коммита глазами не
просматривался (в демо-песочнице нет package.json). Версия не менялась.

MCP: агент предлагает коммит, человек подтверждает (2026-10-06, вне вех; по
решению пользователя, ТЗ от сессии garden-0d). Инструменты `propose_commit`
(`message`, `push` = false, `repository?`) и `await_commit` (`proposalId`);
`readOnlyHint: false`, `destructiveHint: false`, `openWorldHint: true`.
Разрешение — Settings → AI agents (MCP) → **Allow agents to propose commits**
(`allowCommits` в `mcp.json`, Off даже при включённом сервере; выключение
отвечает всем открытым предложениям), без него `WRITE_DISABLED`. Исполнитель —
`main/mcp/commit-proposal.js` (без electron): `readProposalState` — что
возьмёт коммит «всего» (как `git add -A`) и отпечаток: HEAD, ветка, путь+статус
и `lstat` (size/mode/mtimeNs) каждого изменённого файла; отказ при идущей
операции, конфликтах, detached HEAD (`REPOSITORY_BUSY`) и пустом дереве
(`NOTHING_TO_COMMIT`). `present(view)` выводит окно вперёд (`app.focus
({steal})` на macOS) и шлёт `mcp:proposal`; закрытое окно —
`CONFIRMATION_UNAVAILABLE`. Одно предложение на экране, новое вытесняет старое
(«superseded»), через 30 мин — «expired». Решение приходит `mcp:proposal-decide`
(`commit`/`commit-push`/`cancel`, сообщение из диалога, `bump`): сначала
сверка отпечатка — изменилось → `{ stale }`, диалог показывает новый список и
просит снова, устаревшее не коммитится. Потом в одном
`undo.perform('worktree:commit')`: `write-tree` (сохранить индекс) →
`stageEverything` (`git add --all`, новый в `stage.js`) → автоматизации
pre-commit и commit-msg (`triggerPipeline`, как у панели) → `createCommit` →
post-commit; при блоке или падении `git commit` — `read-tree` назад и причина
агенту (`error.detail` = хвост stderr хука, `gitReason` в `commit-ops.js`,
URL без credentials). Undo откатывает коммит агента. Push: pre-push и
`runSync` (`push` или `push-upstream` на origin) через `undo.perform`;
`runSync` теперь отдаёт `reason`. Ответ агенту — текст: `committed <hash12> on
<branch>: <subject>` (+ «message edited in 🌱 Twig»), `pushed to <upstream>`,
`push failed: …`, `cancelled by user`, `not committed: …`. Ожидание — 45 с на
вызов (у Codex таймаут вызова по умолчанию 60 с), дальше `waiting` с
`proposalId` для `await_commit`. Трейлеры не добавляются. Renderer:
`features/proposal/CommitProposalDialog.jsx` (репозиторий, ветка, куда пуш,
файлы со счётчиками, редактируемое сообщение с фокусом, точные команды,
по умолчанию — кнопка, которую просил агент) и чистый `proposal-view.js`;
монтируется в `App.jsx`, пока идёт выполнение, `null` от main не закрывает
диалог (иначе причина отказа пропадала бы). Мост: `setMcpCommitsAllowed`,
`getCommitProposal`, `decideCommitProposal`, `onCommitProposal`,
`onCommitProposalStep`. Сайт и `docs/mcp.md` («Proposing a commit»)
обновлены, на сайте 11 инструментов. Проверки: `scripts/checks/mcp-commit.mjs`
(в `npm test`, настоящий Git, `UndoService`, `AutomationsStore`, локальный
bare) — права и хранилище, слова диалога, Cancel без изменений, устаревшее
дерево → повторный показ, правленое сообщение, всё взято, Undo, блок
автоматизации и падение Git-хука с возвратом индекса, Commit & Push и новый
upstream, отказы, вытеснение и отзыв; `mcp-smoke.mjs` — `WRITE_DISABLED`,
переключатель, диалог, Cancel, Commit с правкой, Undo, отказы IPC, снимки
`artifacts/mcp-proposal-{dark,light}.png` (просмотрены). UI/UX-скилл по
диалогу не прогонялся. Версия не менялась.

MCP тратит меньше токенов (2026-10-06, вне вех): агент со скиллом commit-push
замерил, что JSON-ответы в 2–2,5 раза тяжелее вывода `git`, а прочитать всё
можно только вызовом на файл. Четыре правки. (1) **Всё одним вызовом:**
`list_changes` получил `diffs: true` и `contextLines` — под строкой каждого
файла его ханки. Lock-файлы (`package-lock.json`, `yarn.lock`, `go.sum`, …),
`*.min.js/css`, source maps и файлы больше 400 изменённых строк
(`FILE_LINE_LIMIT`) идут одной строкой с причиной. Бюджет 60 КБ заполняется
от мелких к крупным, файл показывается целиком или никак; untracked — не
больше 40 за ответ. Отслеживаемые читаются **одним `git diff` на сторону**
(`loadWorktreeDiffs` + `buildDiffsArgv` в `main/git/worktree.js`): чанк
сопоставляется с путём по длине строки `diff --git a/P b/P` (`chunkPath`), а
заквоченный заголовок или дубль читается отдельно. (2) **Текст вместо JSON**
у `list_changes`, `get_diff`, `get_diff_hunk`, `get_history`, `get_commit`,
`get_commit_diff`: строка файла как `M +2 -1 path` (`fileLine`, `bin`,
`old -> new`, путь в JSON-кавычках только при управляющих символах, кавычках,
краевых пробелах или ` -> `), ханки как у git (`hunkHeader` без `,1`), без
`diff --git`/`index`/`---`/`+++`. `get_workspace_context`,
`list_repositories`, `get_ui_context` и ошибки остались JSON
(`toolResult` отдаёт строку как есть). (3) **Без повторов:** id только у
ханков «not shown» (`@@ … @@ [w3-1a2b3c4d: +5 -2, not shown]`), id
сокращён до 8 hex, `repository` не повторяется, `get_commit` перечисляет
файлы строками, хэши в тексте — 12 символов. (4) **Репозиторий по папке
агента:** мост кладёт `process.cwd()` в `initialize` (`_meta`,
`CWD_META = 'app.nodex.twig/cwd'`), сессия хранит его (`clientCwd`), а
`ctx.forClient` берёт подключённый репозиторий, в котором лежит эта папка.
Иначе — открытый в окне, и только тогда ответ начинается с
`repository: <путь>` и `note:`. Пути сверяются и как записаны, и через
`realpath` — на macOS мост видит `/private/var/…`, а репозиторий подключён как
`/var/…` (поймала проверка). Живьём оба запущенных моста Claude Code стояли в
каталогах своих проектов. Демо-песочница: `list_changes` 311 → 85 Б,
`get_diff` 614 → 245 Б, всё с диффами 386 Б против 354 Б у
`git status --short` + `git diff --numstat` + `git diff`, где нет
untracked-файла. Обновлены `docs/mcp.md`, `site/mcp.html` (лестница
«сводка → всё сразу → файл» с новыми ответами) и карточка в окне MCP;
заодно починена оборванная фраза «… can be undone. on 🌱 Twig’s own
executable». Кадр `mcp.webp` на сайте не переснимался — на нём старая
подпись карточки. Проверки: `scripts/checks/mcp.mjs` — формат строк и
кавычки, `chunkPath`, один `git diff` на сторону, что пропускается и почему,
бюджет от мелких к крупным, имя с табом через одиночное чтение, ответ не
длиннее `git diff --numstat` + `git diff -U1` ×1,2, папка агента (сессия и
настоящий мост), симлинк, по-прежнему побайтная неизменность `.git`;
`mcp-smoke.mjs` — текстовые ответы через мост на исполняемом файле Electron.
Работает в версии, в которую это войдёт: установленная 0.15.0 отвечает
по-старому. Версия не менялась.

Кнопка MCP и страница «🌱 Twig as MCP» (2026-10-04, вне вех): в тулбаре сразу
после BugHunter — кнопка **MCP** (иконка Bot), открывает то же окно «AI agents
(MCP)»; когда сервер включён — точка на углу иконки, а имя/подсказка говорят
«MCP: on — …» словами (`mcpToolTitle` в `mcp-view.js`). Состояние App читает на
старте и при каждом открытии/закрытии диалога, переключатель внутри окна
обновляет кнопку сразу (`onChange`). Окно дополнено блоками «What your agent
gets» (4 возможности), «Connect an agent» (3 шага) и «Try asking» (4 просьбы).
На 1000 px тулбар помещается (`smoke.mjs` compact).
Сайт: новая страница `site/mcp.html` (почему это круто — 6 карточек, лестница
сводка→файл→ханк с настоящими ответами на демо-песочнице, 9 инструментов,
сценарии, подключение, безопасность, честные ограничения, CTA на загрузки);
на главной — пункт «MCP» в навигации и секция `#mcp` после BugHunter. Общая
карточка «Агент в терминале» — `site/partials/agent-card.html` (`{{agentcard}}`
в обеих страницах). Размеры 434/311/614 Б измерены на демо-песочнице, на
крошечном репозитории сырой git не больше — страница не обещает «в N раз меньше
токенов», а говорит «ровно то, что спросили». `site.js` больше не падает без
вкладок героя. `site/check.mjs` проверяет mcp.html на 375/768/1024/1440 (без
переполнения, якоря, 9 инструментов, CTA ведёт на `#download`, без внешних
запросов); `mcp-smoke.mjs` входит через кнопку тулбара и проверяет её
положение после BugHunter и точку. Снимки сайта пересняты (`shots:site`): на них
тулбар с кнопкой MCP, плюс новый кадр `mcp.webp` (окно MCP) — секция `#panel`
на mcp.html; в этом кадре блоки конфигов подменяются выводом `clientConfigs`
для установленного macOS-приложения (`/Users/you/…`), чтобы на публичный сайт
не попали пути разработческой копии и временного профиля — подпись кадра так и
говорит. UI/UX-скилл прогнан по трём новым экранам, решения — в
`design/TOKENS.md` («UI/UX skill pass: MCP»). Версия не менялась.

MCP-сервер для AI-агентов (2026-10-04, вне вех): Claude Code, Codex, Cursor и
любой MCP-клиент читают подключённые репозитории через 🌱 Twig — не обёртка над
git CLI, а компактный JSON поверх существующего Git-слоя, по принципу
summary → file → hunk. Описание для людей — `docs/mcp.md`. **Только чтение**:
9 инструментов (`get_workspace_context`, `list_repositories`, `list_changes`,
`get_diff`, `get_diff_hunk`, `get_history`, `get_commit`, `get_commit_diff`,
`get_ui_context`), все `get_`/`list_`, `readOnlyHint`; нет run_command/shell и
ни одной мутации. Settings → **AI agents (MCP)** (кнопка «Set up AI agents»):
Off по умолчанию (`mcp.json` в userData, `main/mcp-store.js`), статус, готовые
конфиги Claude Code (`claude mcp add --scope user …`), Codex (TOML) и
`mcpServers` JSON с Copy.

Транспорт: main слушает Unix-сокет `userData/mcp/twig.sock` (папка 0700, сокет
0600; путь длиннее 100 байт → 0700-папка `twig-mcp-<hash>` во временном каталоге
с проверкой владельца и прав; Windows — named pipe), **только пока включено**.
Клиент запускает stdio-мост `twig-mcp.mjs`: main копирует его и
`protocol.mjs` в `userData/mcp/` при каждом включении и пишет `endpoint.json`
(сокет, версия); команда — собственный бинарь 🌱 Twig с
`ELECTRON_RUN_AS_NODE=1` (AppImage — через `$APPIMAGE`), Node не нужен. Мост
переподключается на каждом сообщении, при подключении посреди сессии
повторяет `initialize` клиента, а без 🌱 Twig сам отвечает initialize/tools/list
и `TWIG_UNAVAILABLE` на вызовы. Слои: `main/mcp/protocol.mjs` (каталог, без
импортов), `session.js` (JSON-RPC/MCP, не знает о транспорте),
`socket-transport.js`, `tools/{workspace,changes,history,ui}.js`, `context.js`
(репозиторий только из подключённого списка — имя, корень или любой путь
внутри; журнал с префиксом `MCP:`; `GIT_OPTIONAL_LOCKS=0`), `serialize.js`
(id ханков `w|s|u|c<контекст>-<sha8>` — проверяются перечитыванием, бюджеты
60 КБ на дифф / 80 КБ на ханк, ответ не режется посреди ханка; текстовый
формат — см. «MCP тратит меньше токенов»), `ui-context.js`,
`service.js` (без electron), `main/mcp-ipc.js` (`mcp:get|set`, односторонний
`mcp:ui-context`). Активный репозиторий — тот же `repo:watch`, что у watcher'а;
выделение шлёт `HistoryWorkspace` через чистый
`features/graph/ui-context-report.js` (только то, что реально хранится:
branch/hunk всегда null). Git-слой дополнен, не продублирован: `numstat.js`,
`loadRefHistory`, `resolveRevision`/`validateRevision`, `loadCommitPatch`,
`splitPatchFiles`, `loadUntrackedDiff` (`diff --no-index /dev/null`, ≤1 МБ),
`context`/`env`/`allUntracked` у `loadWorktree(Diff)`, `env` у
`loadOperationState`. Консоль: чтения агента — только в Full History
(`MCP:` в `AUTOMATIC_PREFIXES`) с плашкой **MCP**.

Проверки: `scripts/checks/mcp.mjs` (в `npm test`) — каталог, парсеры, все 11
сценариев брифа на настоящем Git (чистый, изменённые, staged+unstaged,
untracked, конфликт merge, большой дифф и гигантский ханк, нет файла/коммита,
лимит истории, дифф одного файла, нет репозитория), **побайтная неизменность
`.git` и рабочего дерева** после всех инструментов, устаревший id ханка,
сокет + мост (выключение/включение, холодный старт без 🌱 Twig).
`scripts/mcp-smoke.mjs` (в `test:smoke`): включение в Settings, копирование,
мост на исполняемом файле Electron, контекст демо-песочницы, выделение
коммита/файла в окне видно агенту, отказы IPC, плашка MCP в консоли, перезапуск,
выключение; снимки `artifacts/mcp-settings-{dark,light}.png`. Живьём —
macOS arm64 из исходников; у упакованной `--mac dir` сборки проверено только,
что её бинарь с `ELECTRON_RUN_AS_NODE=1` запускает мост (fuse RunAsNode не
выключен), включение из Settings в упакованном приложении не прогонялось.
Windows и Linux не проверялись. `tools-smoke.mjs` падает и на чистом HEAD
(строка 153, `Side one` — две строки в графе после Undo cherry-pick), к этой
правке не относится. Версия не менялась.

Обновление из приложения (2026-09-25, вне вех): раньше «Check for updates»
только давал ссылку — новую версию надо было скачать, установить и на macOS
ещё разрешить в Privacy & Security. Теперь: Settings → Updates → **Check for
updates** (и опционально «Check automatically: At launch and daily», по
умолчанию «Only when I ask», `updates.json` в userData, `main/update-store.js`)
→ в шапке у шестерёнки кнопка **Update to X.Y.Z** → «Downloading N%» (в
Settings — полоса, байты, **Cancel download**, «What's new» из тела релиза) →
**Restart to update**. Squirrel/electron-updater не подходит: на macOS он
требует ту же Developer ID-подпись у нового бандла, а у нас ad-hoc. Поэтому
берётся тот же установщик, что на сайте, а целостность — по `digest`
(`sha256:…`), который GitHub считает при загрузке ассета (`pickAsset` в
`main/update-check.js`: имя строго `artifactName` этой установки, URL строго
`…/releases/download/twig-v<версия>/<имя>`, без digest — не качается).
`main/update-target.js` (чистый) определяет установку: **mac** (бандл из
`execPath`; AppTranslocation — отказ с «перенеси в Applications»), **win**
(NSIS x64), **appimage** (`$APPIMAGE`), **deb** (`/opt/…`), иначе/из исходников
— unsupported с причиной. `main/updater.js` (без electron): `downloadAsset` —
редиректы вручную (≤5, только github.com/`*.githubusercontent.com`), поток в
файл с sha256 на лету, лишний/недостающий байт или чужой хэш — файл удаляется,
простой 60 с и Cancel рвут чтение даже если тело игнорирует abort. Подготовка:
mac — `hdiutil attach -readonly` → `ditto` в `.twig-update.app` рядом с
текущим → bundle id `app.nodex.twig`, версия = релиз, `codesign --verify
--deep --strict`, снятие `com.apple.quarantine` (файлы пишет наш процесс,
флага и так нет — поэтому Gatekeeper больше не спрашивает); win — `MZ`;
AppImage — ELF + `AI\x02`, копия `.twig-update.AppImage` рядом; deb —
`!<arch>`, в Downloads. Установка: mac — rename текущего в
`.twig-previous.app`, staged на его место (откат при ошибке; EPERM → подсказка
про App Management), затем `/bin/sh` ждёт выхода pid и делает `open <app>`;
AppImage — rename поверх файла, перезапуск тем же helper'ом без APPDIR/
FONTCONFIG_* старого mount'а; win — `installer --updated /S --force-run`; deb —
`shell.openPath`. Следующий запуск удаляет `.twig-previous.app`/staged и
`userData/updates`. Каналы `update:state|check|download|cancel|install|auto`
(`main/update-ipc.js`, `app:check-update` удалён), событие `update:state`;
мост `checkForUpdate`, `getUpdateState`, `downloadUpdate`, `cancelUpdate`,
`installUpdate`, `setAutoUpdateCheck`, `onUpdateState`. Слова —
`renderer/src/app/update-view.js`. Restart выключен, пока идёт sync/Undo.
**Работает начиная с версии, в которую это войдёт**: с 0.13.0 и раньше
обновиться придётся вручную последний раз.
Проверки: `scripts/checks/updater.mjs` (в `npm test`, без сети): выбор ассета и
враждебные поля релиза, все цели установки, хосты/размер/checksum/отмена
скачивания, helper перезапуска реально ждёт процесс, потоки AppImage/Windows/
deb, а на macOS — **настоящий DMG** (`hdiutil create`), mount, чужой bundle id и
чужая версия отклоняются, подмена бандла и уборка. `smoke.mjs` — мост, Off по
умолчанию, кнопки в шапке нет, отказ IPC. **Живьём на macOS arm64:** упакованный
`--mac dir` с `extraMetadata.version=0.12.0` через UI скачал настоящий
`Twig-0.13.0-macos-arm64.dmg`, Cancel вернул «доступно», повторно из шапки —
до Restart, перезапуск открыл 0.13.0 из того же пути, подпись валидна, xattr
пуст. Windows и Linux живьём не проверялись. Версия не менялась.

Соавторы, .gitignore из меню, пометки bisect, теги, обслуживание (2026-09-24,
вне вех). Пять возможностей одним заходом.

- **Соавторы** (`main/git/co-author-trailer.js` — общий для main и renderer,
  `main/git/co-authors.js`, `worktree/CoAuthors.jsx`): под сообщением коммита
  кнопка «Add co-authors» (по умолчанию форма не выше прежней — иначе на
  маленьком окне она перекрывала дифф staging, поймал `worktree-smoke`);
  выбор — только из авторов истории: `log --exclude=refs/twig/* --exclude=refs/stash
  --all -z --format=%aN%x00%aE --max-count=5000` (mailmap, счёт коммитов, себя по
  `config --default '' --get user.email` и бэкапы 🌱 Twig не предлагает).
  Каждый человек — слово argv `--trailer=Co-authored-by: Имя <email>` (Git сам
  ставит блок трейлеров); превью строки под полем строит тот же модуль.
  `missingCoAuthors` отбрасывает тех, чья строка уже есть в сообщении: при amend
  Git (`addIfDifferentNeighbor`) иначе повторил бы трейлер. `worktree:commit`
  теперь 5 аргументов, кривой соавтор отклоняет запрос до Undo; канал
  `worktree:co-authors`, мост `getCoAuthors`.
- **.gitignore** (`main/git/ignore-plan.js` чистый, `main/git/ignore.js`): у
  untracked-файла в меню панели незакоммиченного и (новое) правым кликом /
  Shift+F10 на экране staging — «Ignore this file» (`/путь`), «Ignore all .ext
  files» (`*.ext`), «Ignore folder dir/» (`/dir/`); подсказка пункта — точная
  строка. Renderer шлёт путь и вид, шаблон считает main (спецсимволы
  экранируются, `#`/`!` в начале тоже), путь обязан быть untracked в свежем
  status. Пишется корневой `.gitignore` (сохраняются окончания строк, дубликат
  не добавляется, симлинк/не-файл/>1 МБ — отказ), в журнал как
  `🌱 Twig append .gitignore <шаблон>`. Undo — kind `worktree:ignore`: до и после
  записи снимок `.gitignore` коммитом в `refs/twig/discard` (экспортирован
  `snapshot` из `discard.js`), Undo = `restore --source=<до>` или `clean -f -x`,
  если файл создан этим действием; Redo = `restore --source=<после>`.
- **Пометки bisect в графе** (`graph/bisect-marks.js`): у коммитов чип с иконкой и
  словом терминов репозитория — bad / good / skipped / testing (ревизия на
  проверке) / first bad (результат). Все ответы берутся из `BISECT_LOG`
  (`parseBisectLog`: строки `git bisect <term> <oid>` и комментарии
  `# <term>: [<oid>]` — только в них записаны концы `bisect start <bad> <good>`);
  `refs/bisect/*` держит лишь последний bad. Состояние bisect получило `marked`.
- **Теги** (`refs.js`: `loadTagDetails`, канал `refs:tags`, мост `getTagDetails`;
  `refs/tag-sort.js`): на вкладке Tags экрана «Branches and tags» — annotated /
  lightweight / signed, автор тега, дата, тема сообщения и «Full message»;
  лёгкий тег честно говорит, что сообщения у него нет (не подставляет
  сообщение коммита). Сортировка Version (по умолчанию: числа числами,
  пре-релиз раньше релиза, теги без цифр в конце) / Date / Name, выбор в
  `localStorage` `twig:tag-sort`; поиск идёт и по сообщениям. Разбор
  многострочного `for-each-ref`: каждое поле кончается NUL, `\n` Git'а —
  в начале следующей записи.
- **Обслуживание** (`main/git/maintenance-plan.js` чистый, `maintenance.js`,
  `tools/MaintenanceScreen.jsx`, пункт «Maintenance» в сайдбаре): размер из
  `count-objects -v` (на диске, объекты, паки, рыхлые, мусор) и подсказка по
  порогам авто-gc. **Optimize** — `maintenance run --task=commit-graph
  --task=loose-objects --task=incremental-repack`, затем `prune-packed`
  (задача loose-objects удаляет рыхлые копии упакованного только при
  *следующем* запуске — один клик ничего не уменьшал, поймала проверка);
  ничего нужного не удаляет, без диалога. **Clean up** — `git gc` через §6.5 с
  предупреждением про истечение reflog и удаление недостижимого старше двух
  недель. Каналы `maintenance:stats|run` (задача из allowlist, не argv), отмена —
  общая `tools:cancel`, через `undo.perform` (цепочку Undo не рвёт — проверено).

Проверки: новые `tags.mjs`, `co-authors.mjs`, `ignore.mjs`, `maintenance.mjs`
(в `npm test`, на настоящем Git, Undo — через настоящий `UndoService`),
дополнен `bisect.mjs`; новый смоук `scripts/everyday-smoke.mjs` (в `test:smoke`):
все пять сценариев, Undo правила, 8 отказов IPC, снимки `artifacts/everyday-*.png`.
Все 15 смоуков и `npm test` (кроме заранее сломанного `foundation.mjs`) зелёные.
Версия не менялась.

UI/UX-проход по свежим снимкам (2026-09-24, вне вех): решения — в
`design/TOKENS.md` («UI/UX pass over the app»). Кнопки получили уровни:
`primary` / новый `secondary` / обычная / `danger` (рамка только у
подтверждающей кнопки опасного диалога) / `danger quiet` (корзины в списках,
Abort в баннере операции, Bypass once — красным, но не громче всех); выключенная
`primary`/`danger` выглядит обычной. `.text-button` — Fira Sans (id родителей —
моно). Панель коммита: тема первой, марка — одной строкой под деталями
(`.mark-remove`, заметка в поле с `secondary` Save note), «1 changed file»,
сортировка «Sort by path/status». Выделение в графе — рамка, тинт марок слабее.
Незакоммиченное: без повторного заголовка (шапка `UNCOMMITTED CHANGES` +
сводка), плюс/минус — акцентный квадрат 26 px (`button.move`; заодно починены
селекторы `.bulk`, которые ничего не выбирали: `className` у `Button` ложится на
сам `<button>`), «Uncommitted changes, 1 file». Тулбар: бейдж на углу иконки,
BugHunter — иконка `Bug` + слово (полное имя в подсказке). Сайдбар: поиск
«Search» + `kbd` сочетания, подвал — ветка, её upstream и «N to push/pull» /
«in sync» / «Not published». Все `<summary>` — нарисованный шеврон вместо
треугольника. Консоль: строка статуса показывает последнее действие из «My»
по имени операции (полный argv — в `title`), провал — словом. Дифф: посимвольное
уточнение только при ≥ 50 % общего и ≤ 2 правках на сторону, числа целиком
(`rememberTabs`→`keyboardNav` больше не конфетти, `250`→`500` — замена числа).
Конфликт: «Take all ours/theirs» в шапке, «Take …» в блоке; колонка BASE без
записанной базы сжимается до «Not in the markers ⓘ». История файла и blame
открывают правую панель на 560 px. Редактор автоматизаций: один уровень рамок,
у `ol.rule-list` снят отступ списка, переключатель «Keep going» не центрируется.
В шапке графа хвостовой разделитель виден только при наведении.
Проверки: `intraline.mjs` и `syntax.mjs` закрепляют новое уточнение (замена
идентификатора целиком, числа целиком, опечатка по-прежнему посимвольно);
смоук-локаторы обновлены под «1 file». `foundation.mjs` падает до этой правки и
независимо от неё: копирует `../../tools/install-modules.js` из монорепозитория,
которого в выделенном репозитории нет. Все 14 смоуков зелёные; снимки сайта
пересняты (`shots:site`). Попутно: `.new-day` перебивал `box-shadow` выделения —
добавлено `.real-commit-row.new-day.selected`. Версия не менялась.

README и сайт догнали 0.8.8–0.10.0, скриншоты сняты заново (2026-09-24, вне вех).
Снимки больше не берутся из смоук-артефактов с фикстурами: `scripts/site-shots.mjs`
(`npm run shots:site`) сеет демо-песочницу во временном профиле под `/tmp`
(консоль печатает cwd), окно 1440×880 → 2880×1760, и проводит UI по сценариям:
марки через `setMark` + Refresh, набранная команда в консоли, полоса и панель
незакоммиченного (README переносится в индекс плюсом, затем правится ещё раз на
диске), история файла, blame, шаблоны автоматизаций и блокировка, BugHunter
(правки сначала уходят во внешний `stash -u` — ему нужно чистое дерево) и
конфликт: коммит в `feature/command-log` делается через временный
`GIT_INDEX_FILE` без трогания дерева, merge — внешним git. Скрипт ничего не
проверяет (это делают смоуки), только снимает; перед кадром закрывает
`.operation-note`. PNG → `artifacts/site-shots/`, WebP (`cwebp -q 88`) →
`site/assets/shots/` — их используют и README (`<picture>` с тёмной/светлой
версией + таблица-галерея), и сайт. `site/assets/workspace.png` удалён;
`site/build.mjs` копирует все `assets/shots/*.webp`, `preview.mjs` знает MIME
`.webp`. На сайте новая секция `#screens` (шесть кадров, ссылка «Экраны» в
навигации) и правки текстов (журнал My/Full History, закрываемая демо, номера
строк). README: полоса незакоммиченного, номера строк, перенос плашек, консоль
My/Full History и ужатие журнала, Undo/Redo, SSH, Check for updates, AppImage и
Linux-лаунчер; M5 описана честно — осталась только живая проверка Windows/Linux.
Проверки: `site/check.mjs` на 375/768/1024/1440, `version.mjs`, `eslint .`.

Worktrees, сабмодули, подписи, патчи, диапазоны, LFS (2026-09-24, вне вех).
Шесть возможностей одним заходом; Git-слой каждой — отдельный модуль в
`main/git/`, каналы — новый `main/repo-tools-ipc.js` (кроме применения патча и
cherry-pick/revert диапазона — они в `history-ops-ipc.js`, потому что отвечают
состоянием операции и идут через `undo.perform`).

- **Worktrees** (`worktrees.js`): экран «Worktrees» в сайдбаре (`git worktree
  list --porcelain -z`: Main / This tab / Locked / Folder missing), «Open as tab»,
  «Remove…» (§6.5; грязный — второй диалог с `--force`; main и текущий
  отказываются; вкладка удалённого закрывается вместе с ним, ветка остаётся),
  «Prune missing». Пункт меню ветки **Open <b> in a new worktree…** и кнопка
  «New worktree…» открывают `WorktreeDialog`: существующая свободная ветка или
  новая от HEAD, папка — `<repo>-<ветка>` рядом с основной (номер, если занято)
  или выбранная нативным диалогом. Папку планирует main и держит **токеном**
  (`main/token-registry.js`, 15 мин, одноразовый, привязан к репозиторию):
  renderer путь не присылает, показанная команда = исполняемая. После `worktree
  add` main делает `repositories.add` — новая вкладка открывается сразу
  (`onOpenWorkspace` → `openWorkspaceTab` в App).
- **Сабмодули** (`submodules.js`): закреплённый коммит — gitlink из `ls-files
  --stage -z`, имя/URL/ветка — `config --file .gitmodules -z` (имя может
  содержать точки), что выкачано — HEAD внутри; человеческий `git submodule
  status` не парсится. Состояния pinned / moved / uninitialized словами, URL без
  credentials. «Initialize» / «Check out pinned commit» / «Update all…» —
  `git submodule update --init -- <пути>` через §6.5 (без danger), отмена,
  обрывает Undo честно. «Open as tab» — инициализированный сабмодуль вкладкой.
- **Подписи** (`signature.js`, `features/commit/signature-view.js`): есть ли
  подпись — по заголовку `gpgsig` самого коммита, потому что без
  `gpg.ssh.allowedSignersFile` Git отвечает `N` и для подписанного SSH-коммита;
  `%G?` — только результат проверки. В панели коммита строка с иконкой и словом
  (Verified / Signed, signer not trusted / Bad signature / …, для неподтверждаемой
  SSH — что настроить), в деталях строка Signature. Канал `history:signature`,
  читается после самого коммита. Профиль: Sign new commits (`commit.gpgSign`),
  Signature format, Signing key, Sign annotated tags, Allowed signers file —
  значения-выборы через `PROFILE_CHOICES` в main. `exec.js` теперь всегда
  добавляет `-c log.showSignature=false`: включённый у человека
  `log.showSignature` печатал бы вывод gpg в NUL-записи всех `log`/`show`
  (явный `--show-signature` в консоли его перебивает).
- **Патчи** (`patches.js`): «Export … as a patch…» в меню коммита и мультивыделения
  — каждый коммит `format-patch` во временную папку, склейка **байтами** в один
  mbox (кодировки не портятся), путь — нативный диалог сохранения; merge
  отказывается заранее (этот Git делает для него патч по первому родителю).
  «Apply patch…» в шапке истории: `patch:choose` (диалог, разбор: mbox или diff,
  коммиты, файлы, `apply --check`) → токен → `PatchDialog` с командой →
  `patch:am` (`am --3way --`, Undo — reset как у cherry-pick) или `patch:apply`
  (`apply [--index] --`, всё или ничего, обрывает Undo). Попутно исправлено:
  идущий `git am` раньше читался как rebase (`rebase-apply` общий) — теперь вид
  операции `am` (файл `applying`, шаги `next`/`last`), баннер зовёт
  `am --continue/--skip/--abort`.
- **Cherry-pick и revert диапазона**: в меню мультивыделения «Cherry-pick N
  commits onto <ветка>…» (старые первыми; отказ, если какие-то уже на ветке) и
  «Revert N commits…» (новые первыми; только коммиты ветки); merge-коммит в
  выделении отказывает с причиной. Один запуск sequencer'а (`ops:cherry-pick-many`,
  `ops:revert-many`, 2–100 oid, main перепроверяет merge через `rev-list
  --min-parents=2`), диалог с точной командой, один Undo откатывает всю серию.
- **Git LFS** (`lfs.js`, `features/diff/lfs-pointer.js`): LFS узнаётся по
  `filter=lfs` в закоммиченных `.gitattributes` — без git-lfs вообще, так что
  «не установлен» тоже честно сказано. Все пробы выходят с кодом 0 (`ls-files` +
  `cat-file --batch`, git-lfs ищется в exec path и PATH, а не запуском `git lfs`):
  проба с «ненайдено = код 1» выглядела бы в журнале провалом, и «Show output»
  показал бы на неё вместо настоящей ошибки — это поймал `browse-smoke`. С git-lfs плашка над графом считает
  файлы-указатели (`lfs ls-files --long`) и даёт **Download (git lfs pull)** с
  отменой. Дифф указателя показывается карточкой «Replaced in Git LFS: 1000 B →
  2.4 MB» с размерами и oid, «Show pointer text» — исходный текст.

Проверки: `signature.mjs`, `patches.mjs`, `lfs.mjs`, `submodules.mjs`,
`worktrees.mjs` (в `npm test`, **на настоящем Git**; SSH-подпись — настоящим
ssh-keygen, git-lfs — подставной скрипт на PATH, сабмодули — с
`protocol.file.allow=always` через `GIT_CONFIG_*`), `history-ops(-live).mjs` —
диапазоны. Смоук `scripts/tools-smoke.mjs` (в `test:smoke`): плашка LFS и pull,
карточка указателя, Verified signature, cherry-pick выделения + Undo (нативное
подтверждение подменяется), экспорт и `am`, worktree из меню ветки открывается
вкладкой и удаляется вместе с ней, сабмодуль вкладкой, 8 отказов IPC; снимки
`artifacts/tools-*.png`. Версия 0.10.0 → **0.11.0** (minor, по поручению
пользователя): тегом `twig-v0.11.0` уезжает всё, что сделано 2026-09-24 —
контекстные меню, rename, подсветка, discard, поиск, reflog, фоновый fetch и
эти шесть возможностей.

Reflog и восстановление потерянного (2026-09-24, вне вех): в сайдбаре пункт
**Reflog** (иконка History, рядом со Stashes) — экран «где был HEAD / каждая
ветка»: селектор «HEAD has been / <ветка> has been», новые сверху, у каждой
записи `HEAD@{n}`, действие словом (Reset, Checkout, Amend, Rebase, …), детали
reflog-сообщения (полные SHA сокращены до 7, полный текст в `title`), время
**перемещения** (не коммита), короткий SHA и тема коммита. Коммит, который не
держит ни ветка, ни тег, ни remote, ни HEAD, помечен плашкой **«On no branch»**
(иконка + слово, не только цвет); фильтр «Only commits on no branch». Справа —
детали выбранной записи: сообщение, автор, файлы и дифф (граф такой коммит
показать не может), предупреждение, что Git удалит его по истечении reflog.
Действия: **Create branch here…** (имя предлагается: ветка, на которой коммит
был сделан, — из ближайшего `checkout: moving from X` — если имя свободно, иначе
`recovered-<sha>`; `NameDialog` получил `suggested`, чтобы предложенное имя можно
было принять как есть), **Move <ветка> here…** (в reflog HEAD — текущая ветка,
в reflog ветки — она сама; выключено с причиной: detached, ветки нет, уже здесь,
идёт операция), **Show in history** (выключено для потерянных), **Copy SHA**.
Клавиатура: стрелки/Home/End по списку. Постранично по 200 («Load older entries»).

Git-слой — `main/git/reflog.js`: `git log --walk-reflogs --date=unix -z` в своём
NUL-формате (`%gd` с `--date=unix` даёт время перемещения, индекс `@{n}` — позиция
записи; человеческий вывод `git reflog` и файлы `.git/logs` не читаются — у
reftable их нет), `--no-show-signature`, ветка полным `refs/heads/…` перед `--`,
`--max-count=limit+1` говорит, есть ли ещё страница. «Потерянность» — один
`rev-list --ignore-missing --stdin --not --branches --tags --remotes HEAD` на
страницу (id через stdin). Перенос ветки (`moveBranch`) сверяет, что ветка всё
ещё там, где её видел экран (`expected`), и что коммит существует. Команду строит
чистый `main/git/reflog-plan.js` (его же печатает диалог §6.5): текущая ветка —
`reset --keep <oid>` (файлы следуют за веткой, незакоммиченное остаётся, а при
конфликте с ним Git отказывает и ничего не двигается), другая —
`update-ref -m "🌱 Twig: move … from the reflog" refs/heads/<b> <new> <old>`
(compare-and-swap: сдвинувшаяся ветка не перезаписывается). Undo — kind
`reflog:move-branch`, аргументы `[ветка, откуда, куда, checked-out]` из результата
действия, инверсия — та же команда с переставленными концами. Каналы
`reflog:read` (history-ipc; `null` = HEAD) и `reflog:move-branch` (history-ops-ipc,
отказ во время merge/rebase), мост `getReflog`/`moveBranchTo`. `ConfirmDialog`
теперь берёт в кавычки аргументы с пробелами/кавычками (как `DropDialog`), иначе
`-m` сообщение читалось бы как несколько слов.

Фоновый fetch по расписанию (2026-09-24, вне вех; **по согласию**): Settings →
«Background fetch»: Off (по умолчанию) / Every 5 / 15 / 30 minutes / Every hour.
Текст под выбором прямо говорит, что это единственный сетевой доступ, который
🌱 Twig делает сам, и показывает статус открытого репозитория («Last fetched …» /
«Fetching now…» / причина ошибки). Подсказка кнопки Pull говорит, насколько свежи
бейджи. Согласие хранится в **main** (`main/fetch-store.js`,
`background-fetch.json` в userData; нет файла или он битый — Off), потому что
fetch запускает main. `main/background-fetch.js` (без импортов Electron):
`BACKGROUND_FETCH_ARGV` = `fetch --all --no-tags --no-recurse-submodules` (двигаются
только remote-tracking ветки; теги приходят только ручным fetch; без prune);
`createFetchScheduler` — **ни одного таймера, пока Off или репозиторий не открыт**,
иначе один `setTimeout` на ближайший срок: только репозиторий активной вкладки
(идёт за `repo:watch`, при закрытии окна останавливается), новый репозиторий —
через 10 с, дальше — через интервал; ошибка ждёт следующего интервала (без
повторов в цикле); пока идёт действие человека на этом репозитории
(`undo.isBusy`) — не стартует (повтор через минуту), а начатое действие отменяет
идущий фоновый fetch (`undo.onChange` → `cancel`), чтобы не спорить за lock'и
ref'ов. `backgroundFetch` в `sync.js` журналируется как
`Background: fetch all remotes` (в консоли — только Full History), причина ошибки
для Settings очищается от credentials в URL. Каналы `fetch:get|set|status`
(`main/fetch-ipc.js`, интервал строго из allowlist), событие `fetch:update`;
после него App перечитывает бейджи, граф перечитывает watcher. Мост:
`getBackgroundFetch`, `setBackgroundFetch`, `getBackgroundFetchStatus`,
`onBackgroundFetch`. Слова — чистый `renderer/src/app/background-fetch-view.js`;
общий `renderer/src/ui/relative-time.js`.

Чтобы fetch не рвал Undo: отпечаток состояния (`undo-snapshot.js`) больше не
включает `refs/remotes/*` и строку `# branch.ab` (ahead/behind считается от
remote-tracking ветки) — ни одна инверсия их не читает и не двигает. Ручной
`fetch`/`fetch-prune` тоже больше не обрывает цепочку, если сдвинул только
remote-ветки (обрывает, только если принёс теги). Watcher перестал реагировать
на `FETCH_HEAD`: его переписывает каждый fetch, даже пустой, а fetch, который
что-то принёс, двигает refs.

Проверки: `scripts/checks/reflog.mjs` и `scripts/checks/background-fetch.mjs`
(в `npm test`, **на настоящем Git**): argv и разбор, страницы, reflog ветки,
ветка без reflog, потерянные после `branch -D` и `reset --hard`, предложенное
имя, перенос текущей ветки (`reset --keep` сохраняет незакоммиченное, отказ при
конфликте) и чужой (`update-ref`, отказ на устаревшем tip), Undo/Redo через
настоящий `UndoService`; планировщик на фиктивных часах (Off — ноль таймеров,
только активный репозиторий, уступает действиям, отмена, пауза после ошибки),
хранилище, настоящий fetch против локального bare (двигается только
`origin/main`, тегов нет, HEAD и файлы на месте, **цепочка Undo жива**),
credentials не попадают в текст. Новый смоук `scripts/reflog-smoke.mjs` (в
`test:smoke`): Off 12 с — ни одного fetch; включение — бейдж Pull «1» без клика,
запись в журнале, выключение; reflog, «On no branch», восстановление удалённой
ветки под её именем, Move main here с точной командой, Cancel, Undo, reflog
ветки, Show in history, 5+3 отказа IPC; снимки
`artifacts/reflog-{dark,light}.png`, `artifacts/background-fetch-settings.png`.
Версия не менялась.

Отмена изменений (Discard) с настоящим Undo (2026-09-24, вне вех): файл,
выбранные строки, вся секция Changes; удаление untracked-файла, папки или всей
секции Untracked. Где: иконки ↶ / корзина на каждом файле и в заголовках секций
панели незакоммиченного и экрана staging, «Discard N selected» рядом со «Stage N
selected» в построчном диффе, пункт «Discard changes…» / «Delete file…» в меню
файла. Всё — через диалог §6.5 (`ConfirmDialog`) с точной командой из общего
чистого модуля `main/git/discard-plan.js` (его же исполняет main — показанное не
может разойтись с запущенным). Staged не сбрасывается: сначала unstage.
Отказы (и в main, и выключенной кнопкой с причиной): конфликт, сабмодуль,
файл после `git add -N`, путь, которого уже нет в секции, устаревший digest
диффа, построчный discard нового/удалённого файла.

Как работает Undo (`main/git/discard.js`): **до** сброса файлы кладутся в
объекты Git — `hash-object -w --stdin-paths`, дерево через временный
`GIT_INDEX_FILE` (настоящий индекс не трогается), `commit-tree` (свой
identity, `--no-gpg-sign`, сообщение через stdin) под скрытым ref
`refs/twig/discard`; бэкапы цепочкой (до 200, дальше цепочка начинается заново).
**После** сброса — второй снимок тех же путей. Undo = `git restore
--source=<before> --worktree` по всем путям (no-overlay: восстановленный
удалённый файл снова удаляется), Redo = `restore --source=<after>` + `clean -f`
для untracked. Пути идут через `--pathspec-from-file=-` (команды Undo теперь могут
быть `{ argv, stdin }`). `undo.perform` для kind `worktree:discard` сохраняет
аргументы из результата действия (id двух коммитов и пути — не содержимое).
Бэкапы скрыты: `--exclude=refs/twig/*` **перед** `--all` в истории и поиске
(после `--all` Git его молча игнорирует — проверено), `for-each-ref` читает
только heads/remotes/tags. Даже после обрыва цепочки Undo содержимое лежит в
`git log refs/twig/discard`. Каналы `worktree:discard|discard-all|discard-lines`,
мост `discardFile/discardAll/discardSelection`.

Попутно исправлены два бага раскладки, найденные смоуком: тулбар диффа в
колонке сжимался до нуля и перекрывал первые строки (`flex: none`), а у
`.worktree-body` не было высоты строки грида — длинный дифф на экране staging
вылезал под форму коммита вместо прокрутки (`grid-template-rows: minmax(0, 1fr)`).

Поиск по автору, файлу и содержимому (2026-09-24, вне вех): в строке
результатов поиска — селектор «Search in»: Messages and hashes (как было) /
Author name or email (`--author`, литерально, без регистра) / Changed file path
(pathspec `:(glob,icase)**/*текст*` + `/**`, glob-символы экранированы) /
Code added or removed (`-S`, pickaxe: где строка появилась или исчезла; точный
регистр, счёт по файлу) / Code matching a regex (`-G`). Сломанный regex — не
ошибка, а ответ `{ invalid }` с причиной Git. Новый поиск отменяет прежний
(`AbortController` на репозиторий в `history:search`, теперь 3 аргумента, режим
из allowlist). Сайдбар фильтрует ветки по имени только в режиме сообщений.
Подписи — чистый `renderer/src/features/graph/search-modes.js` (паритет списка
режимов с `SEARCH_MODES` в main проверяется).

Проверки: `scripts/checks/discard.mjs` и `scripts/checks/search.mjs` (в
`npm test`, **на настоящем Git**): все виды discard, сохранение staged-части,
исполняемый бит, симлинк, папка, бэкапы вне истории, Undo/Redo побайтно через
настоящий `UndoService`, отказы; все режимы поиска, `-S` появление/исчезновение,
`-G`, сломанный regex, экранирование glob, скрытые бэкапы, отмена.
`worktree-smoke.mjs` — Cancel ничего не делает, удаление untracked и Undo,
построчный discard и Undo, Discard all/Delete all, 4 новых отказа IPC;
`history-smoke.mjs` — поиск по пути, автору (200+), `-S`, сломанный regex,
сайдбар не фильтруется, отказ IPC на неизвестный режим. Версия не менялась.

Подсветка синтаксиса и дифф «слово в слово» (2026-09-24, вне вех; §8.6 брифа):
дифф в панели коммита, стешах, blame-детали и на экране staging красится по
типу файла, blame — тоже. Над каждым диффом тулбар: язык («JavaScript» /
«Plain text») и переключатель **Lines / Words**. Words складывает пару
«удалённая + добавленная» строка, которую `annotatePatch` счёл правкой, в одну
строку `diff-changed` с маркером `~` и обоими номерами: общее один раз,
удалённые слова зачёркнуты, добавленные подчёркнуты — **целыми словами**
(`segmentPair` теперь отдаёт ещё `merged` из пословного LCS, без посимвольного
уточнения: `250`→`500` читается как замена слова, а не «2500»). Переписанные
строки остаются раздельными. Staging — только подсветка (там выбирают строки).
Настройка Settings → «Syntax highlighting» On/Off; режим и флаг —
`localStorage` (`twig:diff-mode`, `twig:syntax`), одно window-событие
переключает все открытые диффы разом (`useDiffPrefs`).

Токенайзер — **Prism 1.30.0** (MIT, без своих зависимостей; бриф запрещает
только графовые библиотеки и обёртки над git), 45 грамматик. Он отдаёт токены
как данные, HTML не генерируется — React экранирует текст как обычно. Prism и
грамматики — **отдельный чанк** (106 КБ / 35 КБ gzip), грузится при первом
диффе с цветом (`useHighlighter`), основной бандл +10 КБ, сборка без
предупреждений. `prism-setup.js` выключает автоподсветку страницы и worker.
Модули: `diff/languages.js` (имя файла → грамматика, без импортов),
`diff/syntax.js` (`highlightLines`: блок строк → диапазоны по строкам; роли
Prism сведены к семи: keyword/string/number/comment/function/type/property;
лимиты 2000 символов на строку и 300 КБ на блок — дальше обычный текст),
`diff/diff-view.js` (без импортов: `sideSyntax` — старая и новая сторона
каждого ханка подсвечиваются целиком, чтобы многострочные комментарии и
строки красились верно; `lineSpans`/`splitByRanges` — слияние синтаксиса с
сегментами изменений; `displayRows` — режимы Lines/Words).

Палитра: семь токенов `--syntax-*` и `--danger-bg` (фон удалённой строки —
раньше удалённая строка отличалась только красным текстом) в обеих темах.
Цвета подобраны расчётом: каждый держит ≥4.5:1 на всех 16 фонах, где может
оказаться код (панели, hover, добавленная/удалённая строка, тинты изменений
поверх каждого из них); тинты `.diff-seg-add/-del` снижены с 26/34 % до 20/22 %
— подчёркивание и зачёркивание по-прежнему несут смысл без цвета. Комментарии
ещё и курсивом: в тёмной теме их серый близок к тексту. С подсветкой строки
добавления/удаления пишутся цветом текста, их отличают тинт фона и маркер +/-
(маркер не выделяется при копировании).

Заодно исправлена гонка, которую вскрыл `browse-smoke`: `jump()` (кнопка
BugHunter «Show test commit», клик по ветке в сайдбаре, «Show in history»)
молча ничего не делал, если попадал в идущий `reload()` — `loadMore` отказывал
по `busy`. Теперь `reload` хранит свой промис (`reloading`), и `jump` его
дожидается. До правки тест падал ~1 из 2 прогонов, после — 4 из 4 зелёные.

Проверки: `scripts/checks/syntax.mjs` (в `npm test`) — карта языков, каждая
грамматика загружена и импортирована, диапазоны (многострочные шаблоны,
комментарии, тройные кавычки), лимиты, 4000 строк JS (235 КБ) за ~80 мс,
стороны ханка, слияние с сегментами, Words (одна строка на пару, переписанные
раздельно, синтаксис каждой стороны, целые слова), настройки с падающим
storage, контраст всех `--syntax-*` и `--text` на 16 фонах, считанных из
`tokens.css` и процентов тинтов в `history.css`; `smoke.mjs` — JS-дифф в
песочнице с `.syn-keyword`, тулбар «JavaScript», Settings Off/On;
`history-smoke.mjs` — Words на hello.txt и возврат в Lines. Версия не менялась.

Контекстные меню файлов и левой панели (2026-09-24, вне вех): меню файла (панель
коммита и панель незакоммиченного) получило **Open in <редактор>**, **Reveal in
Finder** / Show in Explorer / Show in file manager, **Copy path** / **Copy full
path**; у незакоммиченных ещё Stage/Unstage, у untracked нет File history/Blame.
Редактор выбирается в Settings → «Open files with»: System default, VS Code,
Cursor, Zed, Sublime Text или «Other application…» (нативный диалог в main).
Настройка живёт в **main** (`main/editor-store.js`, `editor.json` в userData):
renderer называет только preset из allowlist и никогда не передаёт путь к
программе. Чистый `main/editor.js`: `planOpen` — macOS всегда через `open -t` /
`open -a <App>` (System default = текстовый редактор, файл не «запускается»);
Windows/Linux System default = `shell.openPath`, но исполняемые типы (`.exe`,
`.bat`, `.desktop`, `.sh`, …) и файлы с exec-битом **отказываются**; preset на
Win/Linux ищет CLI на login-PATH, у Windows одинокий `.cmd` не запускается —
берётся `.exe` рядом. `resolveRepositoryFile` — путь только внутри рабочего
дерева. `main/files-ipc.js`: `editor:get|set`, `file:open`, `file:reveal`
(sender/frame/число аргументов, репозиторий по сохранённому списку); запуск —
один `spawn` с `shell:false`, журналируется как «Open in editor». Отсутствующий
в дереве файл → причина `missing`; reveal такого файла выделяет ближайшую
существующую папку (`showItemInFolder`, не `openPath` — папка `x.app` бы
запустилась). Левая панель: у каждой ветки/remote-ветки/тега — меню
(`renderer/src/features/refs/ref-menu.js`: Show in history, Check out, Merge,
Rebase onto, Compare with HEAD, Create branch/tag from, Copy name/SHA, плюс
общие с меню коммита Rename/Upstream/Publish/Delete — вынесены в
`refActionItems` в `commit-menu.js`), у заголовков LOCAL/REMOTE/TAGS — Create
branch/tag at HEAD, Fetch (`fetch --prune`), Open Branches and tags; у имени
текущей ветки в подвале — меню этой ветки. Всё и с клавиатуры (Shift+F10/Menu).
Rename у локальной ветки в меню сайдбара стоит третьим, сразу под Check out, с
подсказкой **F2**; F2 на ветке в сайдбаре сразу открывает диалог. `NameDialog`
получил `initialValue`: диалог переименования (сайдбар, меню коммита, экран
Branches and tags) начинается с текущего имени, выделенного целиком, а
неизменённое имя отклоняется («That is the current name»). У remote-веток
Rename нет: Git не переименовывает ref на сервере.
Проверки: `scripts/checks/context-menus.mjs` (в `npm test`), `history-smoke.mjs`
(редактор-скрипт через заглушку диалога, reveal, оба копирования, отказы IPC,
меню ветки/тега/секций), мост в `smoke.mjs`. Версия не менялась.

Незакоммиченное видно и разбирается в правой панели (2026-09-22, вне вех):
строка `Uncommitted changes` над графом была обычной строкой текста с иконкой —
теперь это **полоса** во всю ширину: тинт `--accent-bg`, акцентная планка слева
(`inset 3px 0`), иконка в залитом квадратике и **разбивка справа чипами**
`N staged` / `N changed` / `N untracked` (цвет не единственный носитель — каждый
чип называет свой список словом; пустой список не печатается нулём). Счётчик
в подписи по-прежнему считает **пути**, а не строки списков: путь с правкой и в
индексе, и в дереве попадает в оба списка, как его моделирует Git.

Клик по полосе больше **не** уводит со страницы: это теперь **выбор**, а не
экран. Граф остаётся на месте, а правый блок — тот же слот, что у коммита, —
показывает `WorktreePanel`: Staged / Changed / Untracked с бейджами статуса,
фильтром по пути, строкой-сводкой (`1 staged · 2 changed · 1 untracked on main`),
пометкой про конфликты и кнопкой **Open staging** — прежний экран рабочего
дерева (staging по строкам и коммит) в одном клике. Клик по файлу открывает его
дифф **только на чтение** в центре (тот же `DiffLines`, что у коммита) с плашкой
`Staged` / `Not staged`; untracked-файл дифф не получает вовсе и честно говорит
почему — `git add -N` за спиной не выполняется, это решение принимают на экране
staging.

Файлы **двигаются прямо из панели**: у каждого в Changed и Untracked — плюс
справа (в индекс), у каждого в Staged — минус (обратно); в заголовке каждого
списка — **Stage all** / **Unstage all**. Направление задано одной таблицей
`MOVES` в `WorktreePanel.jsx`, чтобы два экрана не учили противоположным
жестам. Новых каналов нет: панель сама `window.twig.*` не зовёт вовсе —
`HistoryWorkspace` отдаёт ей готовые действия, а те идут через те же
`stageFile`/`unstageFile`/`stageAll`/`unstageAll`, что и экран staging, и через
тот же `undo.perform`. Отказы тоже те же: массовые действия выключены, пока есть
конфликт (`git add` пометил бы его разрешённым не глядя), а `Unstage all` — ещё
и во время merge/rebase/cherry-pick/revert (это mixed reset, он снёс бы маркер
операции и молча её отменил); пофайловые кнопки при этом работают. Unstage до
первого коммита получает `unborn`, как на экране. После действия **история не
перечитывается**: индекс не двигает ни коммит, ни ref, поэтому зовётся только
`onRepositoryChanged()` (свежий `git status`, из которого и режутся списки) и
перечитывается открытый дифф — staging как раз и переносит файл между его двумя
сторонами. Открытый дифф берётся из `diffRef`, а не из замыкания: обработчик
асинхронный. Ошибку панель показывает у себя, со «Show output».

Git ради этого не запускается: списки режет чистый модуль без импортов
`renderer/src/features/worktree/worktree-summary.js` (грузят Vite и
Node-проверка) — `summarizeStatus` из `repository.status.entries`, которые и так
читаются на каждом обновлении, плюс `summaryChips`/`summaryLabel`/`SECTIONS`/
`conflictCount`. Правило деления — то же, что у `loadWorktree` в
`main/git/worktree.js`, и проверка держит их друг против друга. Единственная
правка в main: `loadWorktreeDiff` возвращает ещё и `text` — тот самый патч, из
которого уже разобраны ханки (второго `git diff` нет, канал `worktree:diff` не
менялся); построчный staging по-прежнему работает по `hunks`.

`selected` получил четвёртое небазовое значение `UNCOMMITTED` (`'uncommitted'`,
экспорт `CommitGraph.jsx`). Оно **не** в `SCREENS`: экраны заменяют граф, а это
его не трогает. `isCommitSelection()` в `HistoryWorkspace` — одно место, где
решается «это oid или нет». Обычный `reload()` его сохраняет (staging из панели
перечитывает историю), а когда дерево становится чистым, выбор сам уходит на
вершину: строки, которую панель описывает, в графе больше нет.

Проверки: `scripts/checks/worktree-summary.mjs` (в `npm test`) — деление на три
списка, оба списка у одного пути, `paths` считает пути, игнор не в счёт,
сортировка, мусор на входе, чипы и подпись, **паритет с `loadWorktree` на живом
`porcelain=v2`** плюс сверка пяти строк его кода (правило не может разъехаться
молча), паритет имён классов с `history.css`, то, что `uncommitted` не попал в
`SCREENS`, что панель не зовёт ни одного канала сама, что направление плюса и
минуса совпадает с экраном staging, что оба массовых отказа на месте, что
`unborn` передаётся, и что после staging история не перечитывается;
`worktree-smoke.mjs` — граф остаётся на экране, чипы `1 changed`/`1 untracked`,
дифф файла в панели с плашкой `Not staged`, **плюс и минус на файле и все три
массовые кнопки с проверкой индекса настоящим `git diff --cached`** (включая то,
что `Unstage all` возвращает новый файл в untracked, а не удаляет его), затем
`Open staging` и прежний сценарий; `history-smoke.mjs` — панель, untracked без
диффа и **без трекинга** (`git status` после просмотра всё ещё
`?? untracked.txt`), `Open staging`; `automations-smoke.mjs` — тот же лишний
клик до staging. Снимки — `artifacts/uncommitted-{dark,light,diff}.png`.
Версия 0.9.1 → **0.10.0** (minor, по поручению пользователя): новая
функциональность, тегом `twig-v0.10.0` уезжает эта правка.

Демо-вкладку можно закрыть (2026-09-21, вне вех): у `workspace-demo` теперь такой
же крестик, как у остальных вкладок, и `Cmd/Ctrl+W` на ней тоже закрывает.
Закрытие **запоминается между запусками** и **ничего не удаляет**: песочница
остаётся на диске, «Show demo workspace» открывает ту же самую, с её историей,
стешем и марками. Раньше вкладка была вечной (`remove` для неё отказывал, а
крестик не рисовался вовсе).

Хранится один флаг `sandboxHidden` в `repositories.json` (`main/store.js`:
`save(repositories, activeId, sandboxHidden = <текущее>)` — обычные записи его
не переворачивают, отсутствие поля в старом файле значит «открыта»). Песочница
по-прежнему **производная** запись, а не строка списка репозиториев:
`decorate()` в `main/git/repository.js` просто не подставляет её, пока флаг
поднят. Заодно закрытая демо **ничего не стоит на старте**: `load()` не зовёт
`ensureSandbox` (то есть не сеет и не проверяет 12 коммитов) и `refreshSandbox`
не запускает `status` — ни одного git-процесса. `setSandboxVisible(true)`
вызывает `ensureSandbox` уже в момент показа. `resetSandbox()` при закрытой
демо отказывает («The demo workspace is closed»), а `remove()` по-прежнему
отказывает всегда: «убрать из списка подключённых» и «закрыть вкладку» — разные
вещи. Канал `sandbox:visible` (1 аргумент, строго boolean, иначе запрос
**отклоняется**), мост `setDemoWorkspaceVisible`.

В `App.jsx`: крестик у демо-вкладки зовёт `setDemoVisible(false)` (через
`demoVisibleRef` — обработчик `Cmd+W` живёт в подписке, её нельзя пересоздавать
на каждый рендер), после закрытия фокус уходит на соседнюю вкладку или на экран
«New repository», и показывается заметка «Demo workspace closed. Settings brings
it back.». Раздел Settings → «Demo workspace» переключается: пока демо открыта —
прежний «Reset demo workspace», когда закрыта — «Show demo workspace» с
пояснением, что песочница цела. Та же кнопка есть на экране «New repository».
Отдельно исправлено следствие: теперь возможно состояние «ни одного
репозитория» (демо закрыта, ничего не подключено) — на старте приложение
открывает вкладку «New repository», а не пустое окно.

Проверки: `scripts/checks/repositories.mjs` (в `npm test`) — демо первой
вкладкой, закрытие прячет её и **не трогает `.git`**, флаг переживает новый
экземпляр сервиса, при закрытой демо `load()` не добавляет ни одной записи в
журнал, `resetSandbox` отказывает, показ возвращает **тот же** oid HEAD, а не
свежий сев; `sandbox-smoke.mjs` — закрытие крестиком в живом Electron, падение
на экран «New repository», заметка, файлы на месте, **перезапуск** приложения с
закрытой демо (журнал не вырос → git на старте не запускался), отсутствие
кнопки Reset, «Show demo workspace» возвращает ту же песочницу с её стешем
(снимок `artifacts/sandbox-closed.png`); `smoke.mjs` — у демо-вкладки есть
крестик и в списке моста появился `setDemoWorkspaceVisible`.
Версия 0.9.0 → **0.9.1** (patch, по поручению пользователя): тегом
`twig-v0.9.1` уезжает эта правка, закоммиченная без бампа.

Консоль открывается на «My» и живёт только внизу (2026-09-21, вне вех): кнопка
`Terminal` из тулбара убрана — консоль и так всегда на виду своей статус-строкой
внизу окна, а `Cmd/Ctrl+J` никуда не делся; второй выключатель наверху только
занимал место. Фильтр журнала переименован: `All` → **Full History**,
`My actions` → **My**, и по умолчанию теперь выбран **My**. Правило «чьё это»
переехало из инлайнового `!operation.startsWith('Background')` в чистый модуль
без импортов `renderer/src/app/command-source.js` (грузят Vite и Node-проверка):
`isUserCommand(operation)` отбрасывает `Background: …`, `Read …`, `Resolve …`,
`Verify …` и поимённо `Check file at start`, `Check reverse-blame range`,
`Search commit history`, `Seed demo workspace`. Префикса `Check ` быть не может —
`Check out branch` это настоящее действие; пустая подпись остаётся в «My»
(команда всё-таки выполнялась). В «My» остаются commit/amend, checkout, merge,
rebase, cherry-pick, revert, reset, staging, stash, ветки и теги, pull/push,
clone, blame, автоматизации, Undo/Redo и всё, что набрано в строке консоли; все
чтения, которыми 🌱 Twig сам рисует граф, refs и рабочее дерево, видны только в
Full History. Пустой экран под «My» так и говорит: «Nothing you ran yet. Full
History also shows what 🌱 Twig runs on its own.» «Show output» по-прежнему
переключает фильтр на Full History — иначе нужная запись могла бы быть отфильтрована.
Git не вызывается, новых IPC/таймеров/сети нет: изменился только рендер уже
полученного журнала. Проверки: `scripts/checks/console-focus.mjs` (в `npm test`)
— классификация ~50 подписей, паритет с подписями из `main/git/*.js` (новое
автоматическое чтение обязано быть названо явно), старт на `mine`, имена кнопок
и отсутствие `Terminal` в тулбаре; `smoke.mjs` — в тулбаре кнопки нет, консоль
открывается на My, стартовая проверка Git не показана и появляется по Full
History; `history-smoke.mjs` — набранная команда видна в «My», чтение графа
(`--topo-order`) — только в Full History. Смоук-скрипты жмут консоль за её
статус-строку (`.console-status`), а не за кнопку тулбара. Заодно починены два
устаревших локатора в `blame-smoke.mjs` (`M code.txt` → `Modified code.txt`):
бейдж статуса файла получил `aria-label` ещё в 2026-09-08, а тест остался
со старым именем и падал независимо от этой правки.
Версия 0.8.9 → **0.9.0** (minor, по поручению пользователя): тем же тегом
`twig-v0.9.0` уезжает и эта правка.

Журнал больше не растёт без предела (2026-09-16, вне вех): приложение
перестало запускаться — `🌱 Twig failed to start: Invalid string length`.
`command-log.jsonl` в `userData` дорос до 882 МБ, а `CommandLog.load()` читал его
одной строкой: у V8 потолок строки ~512 МБ. Две причины и две правки в
`main/command-log.js`. Первая: журнал append-only, а обрезался только список в
памяти (2000 записей) — файл не обрезался никогда. Теперь `load()` читает файл
**построчно** (`createReadStream` + `readline`, ENOENT гасится на потоке, а
readline его только повторяет) и в конце **уплотняет** файл: перезаписывает его
минимальным журналом, который воспроизводит ровно оставшиеся записи
(`start` + `output` + `finish` на запись), атомарно через `.tmp` + `rename`.
То же самое происходит в сессии, когда с момента последнего уплотнения дописано
больше `COMPACT_BYTES` (16 МБ). Вторая: вывод одной команды не ограничивался
вовсе — 265 МБ из тех 882 дали страницы `git log`, перечитываемые рефрешами.
Теперь на каждый поток записи `MAX_STREAM` = 256 КБ, дальше чанк не пишется ни
в память, ни в файл, а в конце обрезанного вывода стоит «… output truncated by
🌱 Twig at 256 KB.». Обрезанный чанк уходит и слушателям (`console:update`),
поэтому renderer и main видят одно и то же. Живьём: 882 МБ загрузились за 472 мс
и файл стал 34 МБ, приложение стартовало. Проверки в `scripts/checks/git-exec.mjs`
(в `npm test`): 8 МБ вывода одной команды дают < 300 КБ в записи и < 2 МБ в файле,
перезагрузка компактного журнала даёт те же записи, а журнал на 2400 команд
загружается, оставляет последние 2000 и уменьшает файл.
Версия 0.8.7 → **0.8.8** (patch, по поручению пользователя): тем же тегом
уезжают перенос плашек, номера строк в диффе и неразрушающий авторефреш.

**Непрошеный рефреш ничего не закрывает** (2026-09-16, вне вех): `reload()`
принимает `{ keepView: true }` — в этом режиме он не трогает `selected`,
`selection`, `range`, `diff` и `fileHistory`, а перечитывает только refs, стеши,
марки и граф. Именно так зовут его watcher и возврат фокуса: раньше сворачивание
и разворачивание окна закрывало открытую панель коммита (дифф, историю файла) и
перекидывало выбор на вершину. Панель адресует содержимое по oid и пути и
перечитывает его сама, поэтому оставить её смонтированной безопасно даже если
коммит переписали — она скажет об этом, а граф просто не подсветит строку. Наши
собственные действия (checkout, rebase, кнопка Refresh) по-прежнему зовут
`reload()` без флага: там старый выбор устарел намеренно.

Номера строк в просмотре изменений (2026-09-16, вне вех): у каждой строки диффа
слева теперь два столбца — номер на старой стороне и на новой, как в редакторах.
Считаются из заголовка ханка (`@@ -10,4 +20,5 @@`) — единственного места, где
патч их называет: удалённая строка двигает старую сторону, добавленная — новую,
контекст обе; сам заголовок, `\ No newline at end of file` и шапка файла номера
не получают. Завершающий перевод строки патча больше не даёт пустую строку в
конце (раньше она рисовалась пустым `div`, теперь бы ещё и получила номер).
`annotatePatch` в `renderer/src/features/diff/intraline.js` добавляет к каждой
строке `oldLine`/`newLine`; `DiffLines.jsx` рендерит `.diff-gutter` с двумя
`.diff-line-number`, ширина каждого столбца — по самому длинному номеру этого
диффа (`--diff-old-digits`/`--diff-new-digits` в `ch`), поэтому код начинается с
одной колонки. Полоса номеров липнет к левому краю (`position: sticky`) при
горизонтальной прокрутке и не попадает в выделение (`user-select: none`), чтобы
копирование диффа не тащило номера. Отдельная заливка `--surface` и правая
граница; новых токенов нет. Git не вызывается, новых IPC/таймеров/сети нет —
только рендер уже полученного патча. Тем же путём номера появились в стешах и
в blame-детали (общий `DiffLines`); построчный staging (`StageDiff`) свои номера
имел и раньше. Проверки: `scripts/checks/intraline.mjs` (нумерация контекста/
удаления/добавления, второй ханк со своим счётом, `-0,0` у нового файла, строки
вне ханка, хвостовой перевод строки, паритет имён классов с CSS и JSX);
`history-smoke.mjs` — в реальном DOM у удалённой строки номер только слева, у
добавленной только справа, у заголовка ханка номеров нет.

macOS-сборка ad-hoc подписывается (2026-09-15, вне вех): DMG 0.8.6 и всех
более ранних версий устанавливался как «App is damaged and can't be opened»
на Apple Silicon (arm64) — не обходимое предупреждение Gatekeeper, а жёсткий
отказ ядра запускать полностью неподписанный код (на этот счёт с macOS 11
на arm64 действует более строгое правило, чем на Intel, где неподписанный
билд обычно ещё можно открыть через ПКМ → Open). Причина — `build.mac.identity`
в `package.json` явно `null` (платного Apple Developer ID нет), а
`release.yml` дополнительно ставит `CSC_IDENTITY_AUTO_DISCOVERY=false`;
`identity: null` — по коду `macPackager.js` electron-builder — значит «не
подписывать вовсе», без отката на ad-hoc, и по той же причине `afterSign`
electron-builder никогда не срабатывает (`doSignAfterPack` вызывает его,
только если реальная подпись произошла). Лечение — в `scripts/after-pack.mjs`
(этот хук выполняется всегда, независимо от того, подписал ли electron-builder
приложение сам): для `electronPlatformName === 'darwin'` запускается
`codesign --force --deep --sign - <appOutDir>/<productFilename>.app` —
ad-hoc-подпись без identity и entitlements, только чтобы ядро приняло код.
После неё `codesign --verify --deep --strict` отвечает «valid on disk», а
Gatekeeper переходит к обычной проверке Developer ID/нотаризации и показывает
привычное преодолимое предупреждение вместо отказа. `identity: null` в
конфиге остался как есть — платной подписи по-прежнему нет, изменилось
только то, что происходит после неудачи её найти. Живая проверка:
`npm run pack:mac` на macOS arm64 — оба архива (`mac-arm64`, `mac`) получили
`flags=0x2(adhoc)` и прошли `codesign --verify --deep --strict`. Проверка
`scripts/checks/after-pack.mjs` (в `npm test`) собирает фейковый `.app`-бандл
(валидный `Info.plist` + Mach-O `/usr/bin/true` вместо бинаря) и требует,
чтобы `codesign --verify --deep` его принял; на не-macOS хосте эта часть
пропускается (`codesign` есть только на macOS, а собрать mac-таргет тоже
можно только на macOS). Версия 0.8.6 → **0.8.7** (patch, тем же тегом
уезжает и фикс).

Ветки и теги переносятся по строкам, а не прячутся за «+N» (2026-09-14, вне вех):
столбец `Branch / tag` показывал две плашки и заглушку `+N` — число вместо имён.
Теперь показываются **все** ссылки: плашки переносятся на столько строк, сколько
нужно, а сама строка коммита становится выше (у ячейки `padding-block`, узел
графа и дорожки центрируются по фактической высоте). Перенос считается заранее,
а не отдаётся `flex-wrap`: виртуализованному списку высота строки нужна **до**
отрисовки. Чистый модуль без импортов `renderer/src/features/graph/ref-lines.js`
(грузят Vite и Node-проверка): `badgeWidth` (хром плашки + ширина имени),
`packRefLines` (жадная укладка слева направо; `lead` — место, занятое галкой HEAD
и марки на первой строке; плашка шире столбца получает свою строку и обрезается
там, а не исчезает), `extraHeight`. Ширина имени меряется `canvas.measureText`
тем же шрифтом (10px `--font-ui`), кэш на имя, перемер один раз по
`document.fonts.ready`; без canvas — оценка по числу символов. В `layout.js` —
`createRowMetrics(extras)`: высоты хранятся **разреженно** (`[индекс, добавка]`
только для высоких строк), `top`/`height`/`totalHeight`/`range` идут бинарным
поиском, поэтому 100k коммитов по-прежнему считаются за миллисекунды и без
массива на 100k. `segmentPath(segment, height)` рисует дорожки от высоты строки.
Git не вызывается, новых IPC/таймеров/подписок/сети нет. Проверки:
`scripts/checks/graph.mjs` (в `npm test`) — укладка строк, совпадение разреженных
метрик с наивной префиксной суммой, окно видимых строк внутри высокой строки,
пути дорожек на высоте 48, «ни одна ссылка не потеряна»; `history-smoke.mjs` —
у вершины пять ссылок, в DOM названы все, `+N` нет, `.ref-line` больше одной,
строка выше соседней, следующая строка начинается ровно под ней, каждая плашка
внутри своей строки.

Linux-сборки запускаются на хосте с более новым fontconfig (2026-09-14, вне вех):
AppImage на Gentoo падал сразу после старта — `Could not find any font: Sans, sans`
и `FATAL:SkFontMgr_FontConfigInterface.cpp: Not implemented`. Причина не в сборке:
Electron несёт **свой** fontconfig (2.17, кэш v11), а система пишет кэши
новым (2.18, v12); старый читатель отказывается и читать такие кэши, и
перегенерировать их («We will not regenerate the cache because some cache files
were generated by a newer version»), считает все каталоги шрифтов пустыми — и
Chromium умирает на первом же тексте. Тот же класс бага известен по Brave и
Spotify. `NODE_OPTIONS` в логе — только шум: Electron их игнорирует в упакованном
приложении, но печатает ERROR на каждый старт.

Лечение — в упаковке, а не в коде приложения: хук `afterPack`
(`scripts/after-pack.mjs`, только `linux`) переносит бинарь Electron в
`twig.bin`, а на его место кладёт bash-лаунчер (его имя и зовут AppRun у
AppImage и `.desktop`-запись у deb). Лаунчер снимает унаследованный
`NODE_OPTIONS` и подставляет `FONTCONFIG_FILE`/`FONTCONFIG_PATH` на
`build/fontconfig/fonts.conf`, скопированный в `etc/fonts/` рядом с бинарём
(`FONTCONFIG_SYSROOT` снимается, иначе он переприклеил бы все пути). Единственное
отличие этого конфига от системного — **свой каталог кэша**
(`<cachedir prefix="xdg">twig/fontconfig</cachedir>` → `~/.cache/twig/fontconfig`):
там лежат кэши, написанные нашим же fontconfig, поэтому конфликта версий быть не
может. Каталоги шрифтов перечислены обычные (плюс flatpak-овские `/run/host/…`),
настройки хоста (хинтинг, сглаживание, алиасы) подтягиваются через
`<include ignore_missing="yes">/etc/fonts/conf.d</include>`, в конце — запасные
generic-семейства. Шрифты внутрь сборки не кладутся: у хоста они есть, ломался
только их поиск. Отказ от подмены — `TWIG_SYSTEM_FONTCONFIG=1` в окружении.
Ни сети, ни новых зависимостей, ни изменений в `main/`/renderer.
Проверка `scripts/checks/after-pack.mjs` (в `npm test`): бинарь переименован,
лаунчер на его месте и исполняемый, `bash -n` его принимает, конфиг совпадает с
файлом в репозитории (копия не может разъехаться), один-единственный `cachedir`,
повторный прогон хука не заворачивает лаунчер сам в себя, macOS/Windows не
тронуты. Живьём собран `electron-builder --linux AppImage` (arm64, на macOS):
`release/linux-arm64-unpacked/twig` — это лаунчер, `twig.bin` — Electron,
`etc/fonts/fonts.conf` на месте. **Сам запуск на Gentoo проверяет пользователь:**
Linux здесь не запускался.

«Show output» ведёт к самой ошибке (2026-09-14, вне вех): кнопка рядом с
сообщением об ошибке (рабочее дерево, панель коммита, ветки, стеши, blame,
настройки, автоматизации) раньше просто открывала консоль — запись с провалом
приходилось искать глазами среди тысяч. Теперь она **раскрывает** нужную запись:
фильтр сбрасывается (`All`, пустой поиск), запись разворачивается с выводом,
скроллится в вид, получает фокус клавиатуры и подсветку (`.console-entry.focused`
— тот же `--danger`, тинт `color-mix` 12 %, разовая анимация 900 мс; снимается
при открытии другой записи). Тем же путём идут автооткрытия консоли после
провала sync/undo/stash/reset песочницы. Чистый модуль без импортов
`renderer/src/app/console-focus.js` (грузят Vite и Node-проверка):
`pickFailedEntry` — **самая свежая** запись с ненулевым кодом, перешагивая
успешные, которые успели пройти после неё (наш же reload); идущие команды не
считаются провалом; провал старше 60 с (`FOCUS_WINDOW_MS`) или с нечитаемой
датой даёт `null` — консоль тогда просто открывается, а не показывает пальцем на
чужую ошибку. `App` читает журнал через `entriesRef`, а не через замыкание, чтобы
асинхронный обработчик не взял устаревший список. Новых IPC, запусков Git,
таймеров и сети нет; `requestAnimationFrame` один на нажатие и отменяется.
Проверки: `scripts/checks/console-focus.mjs` (в `npm test`) — выбор записи,
окно давности, паритет с Console.jsx/layout.css/App.jsx; `browse-smoke.mjs` —
отказ `branch -d` на неслитой ветке, нажатие «Show output», и в DOM именно эта
команда подсвечена и раскрыта (снимок `artifacts/m5-console-focus.png`).

Ручная проверка обновлений (2026-09-14, вне вех): в Settings — раздел
«Updates» с кнопкой **Check for updates**. По нажатию (и только по нему) main
делает **один** запрос к `https://api.github.com/repos/kitarasenka/twig/releases/latest`
и сравнивает тег (`twig-v<version>`) с `app.getVersion()`. Ни фоновых проверок,
ни таймеров, ни скачивания, ни установки, ни телеметрии: наружу уходит только
`User-Agent: Twig/<version>` и `Accept`, никаких токенов и идентификаторов.
Ответ — «эта версия последняя» / «доступна X» / причина отказа, плюс ссылка на
Releases, которую открывает существующий `will-navigate` → `shell.openExternal`.
Чистый модуль без импортов `main/update-check.js` (грузят main и Node-проверка):
`parseVersion` (принимает `twig-v0.8.3`/`v0.8.3`/`0.8.3`, отвергает пререлизы и
мусор), `compareVersions`, `interpretRelease` (**URL из ответа сети доверяется
только если он начинается с `https://github.com/kitarasenka/twig/releases/`**,
иначе подставляется страница Releases; нераспознанный тег — `unknown`, а не
догадка), `checkForUpdate` (инъекция `fetch` ради теста, `redirect: 'error'`,
дедлайн 10 с через `AbortController` + `clearTimeout` в `finally` — не
`AbortSignal.timeout`, иначе таймер держит event loop). Канал
`app:check-update` в `main/ipc.js` проверяет sender/frame/0 аргументов и
переиспользует незавершённый запрос, если нажать дважды. CSP рендерера не
трогали: запрос делает main, renderer в сеть по-прежнему не ходит.
Проверки: `scripts/checks/update-check.mjs` (в `npm test`, **без сети**:
разбор тегов, сравнение, враждебные `html_url`, форма запроса, 404/503/битый
JSON/офлайн/таймаут), `smoke.mjs` — кнопка есть и доступна, но **не нажимается**
(прогон обязан остаться без сетевых вызовов). Версия остаётся 0.8.3.

Версия в README не разъезжается (2026-09-14, вне вех): `scripts/checks/version.mjs`
(первым в `npm test`) сверяет `package.json`, оба поля `package-lock.json` и
строку «Current version: X.Y.Z» в `README.md`. Сайт править не нужно:
`site/build.mjs` подставляет `{{version}}` из `package.json`, а Pages-воркфлоу
срабатывает на изменение `package.json`.

Переезд в отдельный репозиторий + публикация лендинга на GitHub Pages
(2026-09-08, вне вех): GitHub Pages для приватного репозитория требует
Enterprise, поэтому весь `modules/git_desk` выделен в публичный
`github.com/kitarasenka/twig` через `git subtree split --prefix=modules/git_desk`
(13 коммитов M0…M6 + один импорт-коммит с незакоммиченной «вне вех» работой:
реальная песочница, портативные сборки, редизайн сайта, регулируемые столбцы,
бейдж статуса файла, построчный дифф, ref-операции в меню). Монорепо-копия
`nodes-managers/modules/git_desk` пока оставлена как есть.

Воркфлоу `.github/workflows/site.yml` собирает `site/dist` и деплоит его на Pages
при push в `main` по путям `site/**`, `package.json`,
`renderer/src/ui/tokens.css` и самого воркфлоу, плюс `workflow_dispatch`.
Job `build`: `npm ci --omit=dev` c `ELECTRON_SKIP_BINARY_DOWNLOAD=1` (для
`build:site` нужны только `@fontsource/fira-sans` и `tokens.css` из репо, не
electron/vite/playwright), затем `build:site` с
`TWIG_SITE_DOWNLOAD_BASE=https://github.com/${{ github.repository }}/releases/download/twig-v<version>/`,
`upload-pages-artifact`; job `deploy` — `actions/deploy-pages` (нативный Pages
этого же репозитория, репозиторий публичный). Concurrency-group
`pages`, `cancel-in-progress: false`. Разово в Settings → Pages выбрать source
«GitHub Actions».

`site/build.mjs`: новая переменная `TWIG_SITE_DOWNLOAD_BASE` — абсолютный
`https://`-префикс для кнопок скачивания вместо соседнего `downloads/` (по
умолчанию). Значение нормализуется (хвостовой `/`) и проверяется регэкспом
`^https://<host>(/<seg>)*/$`; не-`https` или подозрительный путь роняет сборку.
Имена файлов приписываются к базе как раньше и по-прежнему проходят
`^[a-zA-Z0-9._-]+$`. Установщики на Pages не помещаются (~1 ГБ на сайт против
восьми сборок Electron), поэтому бинарники — ассеты GitHub Release с тегом
`twig-v<version>`; до публикации Release кнопки отдают 404 (то же, что при
самостоятельном хостинге до загрузки файлов). Порядок выпуска в
`site/README.md` (раздел «GitHub Pages»).

`site/check.mjs`: download-ссылки теперь могут быть кросс-доменными.
`downloadUrl`/`isDownload` резолвят href из `downloads.json` относительно origin;
route-перехват фикстуры и фильтр внешних запросов (обе страницы) сверяются с этим
множеством, а не с глобом `**/downloads/*`. Проверка прогнана локально в обоих
режимах (относительный `downloads/` и абсолютный Release-URL), 8 ссылок,
без утечки внешних запросов; `eslint site/build.mjs site/check.mjs` чист.
Живьём воркфлоу запускается после первого push в новый репозиторий; в Settings →
Pages должен быть выбран source «GitHub Actions». Версия остаётся 0.8.0.

Сайт: конкретные преимущества и анимации (2026-09-08, вне вех): переработаны
`site/index.html` и `site/style.css`. Первый экран — три переключаемых примера
(автоматизация блокирует push, предпросмотр merge, локальная марка с заметкой).
Главные акценты: визуальные автоматизации, марки, журнал и реальная песочница;
rebase/staging/конфликты/blame — отдельный основной набор. Убраны лозунги и
неподтверждённые обещания скорости. Сравнение официальных сайтов GitKraken,
Fork, Tower, Sourcetree, GitHub Desktop и основания утверждений лежат в
`site/COMPETITORS.md`; исключительность возможностей не заявляется.

`site/site.js` — небольшой локальный скрипт без зависимостей: ARIA-вкладки
(стрелки/Home/End, панель получает фокус по Tab) и одноразовый IntersectionObserver
для появления секций. Нет автопереключения/опроса/бесконечных анимаций.
Reduced motion выключает движение, включая изменение настройки в открытой
вкладке. Без JS все примеры видны подряд, якоря и загрузки работают.
CSP разрешает только свой скрипт; `preview.mjs` отдаёт `.js` с корректным MIME.
При сборке `tokens.css` берётся из приложения, селектор светлой темы расширен
с root до контейнера секции — палитра больше не дублируется в CSS лендинга.
Снимок `site/assets/workspace.png` обновлён из `artifacts/sandbox-dark.png`:
реальная песочница, регулируемые столбцы и статусы файлов. Иллюстрации на сайте
отдельно подписаны, Git-команды не выполняются. Ранее записанное «без клиентского
JavaScript» относится к первоначальному лендингу и больше не актуально.

Проверки этой правки: `npm run build:site`, ESLint для `site/*.mjs`/`site/site.js`
и `git diff --check` прошли. Chromium проверил 375/768/1024/1440 px: без JS по
HTTP, с JS — локальную сборку `site/dist/index.html`; все вкладки, клавиатуру,
стабильную высоту примеров, отсутствие переполнения, смену reduced motion,
ресурсы, якоря и восемь ссылок (ответы установщиков — фикстуры, не бинарники).
Просмотрены снимки `artifacts/site-desktop.png`, `site-mobile.png` и полные страницы.

Аудит безопасности: только статический HTML и локальный JS, CSP без inline/eval,
нет форм, fetch, cookies/storage, исполнения команд и новых зависимостей.
Аудит производительности: анимации конечные, нет таймеров/опроса; observer
отключается для показанной секции и на pagehide, учитывает reduced motion.
Снимок загружается лениво; исходные ресурсы локальные, фото-генерация не нужна.


Авторефреш при изменениях извне (2026-09-08, вне вех): раньше история
перечитывалась только после действия внутри 🌱 Twig или по кнопке Refresh —
коммит/checkout/fetch из терминала оставались невидимыми. Теперь `main` следит
за git-каталогом активного репозитория и шлёт renderer событие, по которому
`HistoryWorkspace` перечитывает граф, refs, стеши, марки и состояние операции.
**Это не опрос:** один `fs.watch` (`persistent: false`) на git-каталог,
дебаунс 300 мс, ни одного `setInterval`. Событийная модель, как у уже
существующего `onUndoUpdate`. Чистый модуль `main/repo-watch.js` (без импортов
`electron`, чтобы Node-проверка гоняла его напрямую): `resolveGitDir`
(`.git`-каталог или файл-указатель `gitdir:`, без запуска Git),
`isWatchedPath` (реагируем на `HEAD`/`ORIG_HEAD`/`*_HEAD`/`packed-refs` и
каталоги `refs`/`logs`/`rebase-*`/`sequencer`; `index` и `*.lock` игнорируются —
`git status` внутри нашего же reload переписывает `index`, это была бы петля),
`createRepositoryWatcher(getWindow)` (`watch(cwd|null)`, `stop`, `watching`).
IPC-канал `repo:watch` в `main/ipc.js` резолвит репозиторий только по
сохранённому списку и переключает единственный watcher вслед за активной
вкладкой; renderer зовёт его из `App.jsx` по активному репозиторию (в т. ч.
песочница), `null` — когда репозиторий не открыт. `preload`: `watchRepository`
и `onRepositoryChange`. В `HistoryWorkspace` эффект слушает событие только для
активной вкладки и ещё `blur`→`focus` с реальным отсутствием > 1.5 с (запас на
`git add`, который в `.git` не пишет, и на платформы без `fs.watch`);
`run()` пропускается, если идёт наша операция (`working`/`dropRunning`/
`execution`/`conflict`/git-drag) или наш reload был < 1.2 с назад
(`lastReload`-штамп в `reload()` — глушит собственное эхо от переноса HEAD).
Новых таймеров опроса, подписок и сети нет; git не запускается ни на hover, ни
на событие watcher (только тот же `reload`, что и по кнопке). Проверки:
`scripts/checks/repo-watch.mjs` (в `npm test`) — `isWatchedPath`, `resolveGitDir`
на настоящем temp-`.git` (каталог, `gitdir:`-файл, отсутствие), реальный
`fs.watch`: событие на смену ref'а, дебаунс, `.lock` молчит, `watch(null)`
глушит; `history-smoke.mjs` — коммит из внешнего `git` появляется в графе без
кнопки Refresh. Версия остаётся 0.8.0.

Регулируемые по ширине столбцы истории (2026-09-08, вне вехи): у всех пяти
столбцов графа — `Branch / tag`, `Graph`, `Commit message`, `Author`, `Date` —
на правом краю появился маркер перетаскивания; тянешь вправо — столбец шире.
`Graph` особый: по умолчанию (`defaultWidth: null`) считается от числа дорожек;
drag фиксирует его ширину, двойной клик / `Home`/`Enter` возвращают `null` и
авторазмер. Все остальные столбцы, включая `Commit message`, — обычные
фиксированные ширины (`var(--col-*)`); слабину добирает **хвостовой трек**
`minmax(0, 1fr)` шестой колонкой грида (без своего span), поэтому ползунок на
правом крае столбца тянет именно этот столбец сразу и заметно, а горизонтальный
скролл появляется только когда колонки перерастают панель. Шапка
(`.real-history-columns` — сосед скроллера, а не его потомок) сдвигается вручную
по `scrollLeft` через `transform` в `onScroll`, чтобы не разъехаться с телом.
`--table-min-width` (сумма фикс-ширин + `var(--graph-width)` + padding, без
`1fr`) задаёт `min-width` и шапке, и `.virtual-commits`. Заголовки столбцов центрированы
(`justify-content: center` на `.real-history-columns > span`). Маркер —
`<span role="separator" aria-orientation="vertical" tabIndex=0>` в ячейке шапки:
pointer-drag с `setPointerCapture`, `←`/`→` (шаг 12 px, `→` всегда расширяет),
`Home`/`Enter` и двойной клик — сброс к дефолту; `aria-valuenow/min/max`.
Ширины лежат в `localStorage` (`twig:history-columns`, JSON
`{branch,graph,message,author,date}`, `graph` = число или `null`, `message` —
реальная ширина, а не минимум) по образцу
`twig:commit-colors`/`twig:commit-details`; чтение и запись в try/catch,
значение вне диапазона подтягивается в него на чтении. На ≤1250 px столбец
`Author` (и его маркер) уже скрыт прежним `.author-col { display: none }` (плюс
явный `.real-history-columns > .author-col { display: none }` — новый `> span`
перебивал бы его по специфичности) — шаблон грида и `--table-min-width` там на
4 дорожки. Чистый модуль без импортов
`renderer/src/features/graph/column-widths.js` (грузят Vite и Node-проверка):
`HISTORY_COLUMNS` (min/max/default по столбцу, у `graph` default `null`),
`clampColumnWidth` (нечисло → default, у `graph` это `null`),
`normalizeColumnWidths`, `read/writeColumnWidths`, `dragColumnWidth`,
`nudgeColumnWidth`. Grid-шаблон в `history.css` — на
`var(--col-branch) var(--graph-width) var(--col-message) var(--col-author) var(
--col-date) minmax(0,1fr)` с дефолтами на `.real-history`; `CommitGraph`
считает `graphWidth = columns.graph ?? auto` и проставляет `--*` инлайном. Git
не вызывается, новых IPC/таймеров/подписок/сети нет. Проверки:
`scripts/checks/column-widths.mjs` (в `npm test`) — клампы, drag, `graph`-null,
нормализация, round-trip и падающий storage; `history-smoke.mjs` тянет маркеры
`Branch / tag`, `Commit message`, `Graph`, проверяет рост
`--col-branch`/`--col-message`/`--graph-width` и что они пережили перезагрузку,
а двойной клик по `Graph` вернул авторазмер. Версия остаётся 0.8.0.

Детали коммита скрыты по умолчанию (2026-09-08, вне вех): в панели коммита при
открытии видны только заголовок (subject), список файлов и дифф. Тело сообщения
(`.commit-body`), карточка автора и метаданные (`Authored` / `Committed` /
`Parents`) свёрнуты за кнопкой `Show details` / `Hide details` (`.details-toggle`,
обычный `.text-button` под заголовком). Выбор запоминается в `localStorage`
(`twig:commit-details`, `show`/`hide`) по образцу темы и `twig:commit-colors` —
коммит открывается так же, как в прошлый раз; чтение и запись в try/catch. Режим
сравнения (`range`) кнопки не показывает и всегда рендерит эти блоки. Git не
вызывается, новых IPC/токенов/таймеров нет. `ops-smoke.mjs` перед снимками тем
жмёт `Show details`, чтобы на ревью-картинках были автор и сообщение. Версия
остаётся 0.8.0.

Цветной бейдж статуса файла (2026-09-08, вне вех): буква статуса перед путём
изменённого файла (панель коммита, рабочее дерево, файлы стеша) теперь —
залитый скруглённый квадратик: буква в `var(--bg)` на заливке `--mark-*`, свой
цвет на каждый статус — added/untracked `--mark-green`, modified `--mark-amber`,
deleted/conflict `--mark-red`, renamed/copied `--mark-blue`, type-change
`--mark-violet`, прочее `--mark-slate`. Переиспользует те же шесть токенов марок
ровно как узлы графа (заливка цветом марки, глиф в `--bg`); новых токенов нет.
Цвет не единственный носитель: буква сама называет статус, у каждого бейджа
`title`/`aria-label` («Added», «Modified», …). Чистый модуль без импортов
`renderer/src/features/diff/file-status.js` (`FILE_STATUS`, `fileStatus` —
нормализация: ведущая буква, `R100`→`R`, `?`→untracked, пробел/неизвестное →
нейтральный) грузят Vite и Node-проверка; общий компонент
`renderer/src/features/diff/FileStatus.jsx` заменил три копии
`<span className="file-status">`. Git не вызывается, новых IPC/таймеров/сети нет.
Проверка `scripts/checks/file-status.mjs` (в `npm test`): нормализация, паритет
имён классов с `history.css` (каждый класс залит токеном марки), контраст `--bg`
на каждой заливке ≥ 3:1 в обеих темах (тот же порог, что у марок в
`foundation.mjs` — глиф это жирный однобуквенный бейдж с дублирующей текстовой
подписью). Версия остаётся 0.8.0.

Построчный дифф изменённых частей строки (2026-09-08, вне вех): в диффе строки,
которую хунк одновременно удаляет и добавляет обратно, теперь подсвечивается
**только изменившийся фрагмент**, а не вся строка. Дифф идёт по **токенам**
(слова, пробелы, одиночная пунктуация), а не по сырым символам: вставка
`runAutomation = null, ` перед `onConsole` подсвечивает ровно этот фрагмент, а не
раскидывает общие буквы `o`/`n`/`s` по строке (первый заход был посимвольным и
на реальных правках кода давал мусор). Заменённый токен, который лишь слегка
поправили («сорока» → «сорок»), затем уточняется до символа. Цвет не единственный
носитель: добавленное подчёркнуто, удалённое — зачёркнуто
(`.diff-seg-add` / `.diff-seg-del`, лёгкий `color-mix` 26 % / 34 % от `--accent` /
`--danger` на `var(--text)`, как у марок; новых токенов нет; тинт нарочно слабый,
чтобы текст держал 4.5:1). Ядро — чистый модуль без импортов
`renderer/src/features/diff/intraline.js` (грузят Vite и Node-проверка):
`segmentPair` — токенайзер + LCS по токенам + `refine` (пара delete→insert
уточняется посимвольно, если общего ≥ 25 %) → сегменты `same/del/add`, возвращает
`null`, если строки равны, длиннее 400 символов или общего меньше 20 % (это уже
переписывание — тогда красится вся строка); `segmentHunkLines` — пары k-я
удалённая ↔ k-я добавленная в одном подряд идущем блоке; `annotatePatch` — то же
для сырого текста патча, строки до первого `@@` (`diff --git`, `index`,
`---`/`+++`) никогда не парятся. Общий компонент `renderer/src/features/diff/
DiffLines.jsx` заменил три копии `patch.split('\n').map(...)` в `HistoryWorkspace`
(панель коммита / история файла), `StashScreen` и `BlameDetail`; `StageDiff`
(построчный staging) рендерит сегменты в `.line-text`. Git не вызывается, новых
IPC/таймеров/сети нет — только рендер уже полученного патча. Проверки:
`scripts/checks/intraline.mjs` (в `npm test`) — реконструкция обеих сторон из
сегментов, guard'ы длины и похожести, парность в хунке и патче, паритет имён
классов с CSS; `history-smoke.mjs` дополнительно проверяет `.diff-seg-add/-del`
в реальном DOM на правке hello.txt на вершине. Версия остаётся 0.8.0
(см. запись про 0.8.0 ниже — до 1.0.0 не бампаем во время проверки).

Ref-операции в контекстном меню коммита (2026-09-08, вне вех): раньше меню
графа (§8.2) только *создавало* ветки/теги, а удаление/переименование/upstream/
публикация жили лишь на экране «Branches and tags». Теперь для каждой ссылки,
которая указывает на этот коммит (её плашка на строке), меню добавляет полный
набор с того экрана: локальная ветка — `Rename …`, `Set upstream for …`,
`Publish … to <remote>` (по пункту на remote, если их >1), `Delete` (у текущей
ветки пункт есть, но выключен — «checked-out branch cannot be deleted»);
remote-ветка — `Check out … as a new branch…`, `Delete … on its remote`;
тег — `Publish … to <remote>`, `Delete tag …`, `Delete … on <remote>`.
Пункты без настроенного remote не показываются. Все мутирующие идут через тот
же §6.5-диалог, что и на экране: удаление слитой ветки — сразу `branch -d`,
отказ открывает `-D`; удаление на remote — `sync:push-ref --delete`; публикация —
`sync:push-ref` без force. Никаких новых IPC-каналов и git-путей: те же
`window.twig.deleteBranch/renameBranch/setUpstream/deleteTag/pushRef/createBranch`.
`buildCommitMenu` получил параметр `remotes` (список имён); `UpstreamDialog`
вынесен из `RefsScreen.jsx` как экспорт и подключён к `dialog` типа `upstream`
в `HistoryWorkspace`. `commit-menu.js` — `renderer/src/features/refs/remote-ref.js`
(`splitRemoteRef`, `pushRefCommand`) переиспользуется для команд в диалоге.
Проверки: `history-ops.mjs` — новые кейсы applicability (пункты появляются
только при наличии ссылки, publish требует remote, текущая ветка не удаляется,
mid-operation всё выключено); `ops-smoke.mjs` — меню на ветке показывает
Rename/Delete, создание ветки `scratch` из меню и её удаление из меню (реальный
`branch -d` + перезагрузка графа). `npm test` и `ops-smoke` зелёные. Версия не
бампалась (см. запись про 0.8.0 ниже).

Версия с датой и патчноуты выпусков (2026-09-14, вне вех): в шапке сайта
(первая строка героя) теперь `ДЕСКТОПНЫЙ GIT-КЛИЕНТ · v0.8.4 · 14 СЕНТЯБРЯ 2026`,
а перед блоком скачивания — секция `#whats-new` «Что нового в X.Y.Z» со списком
изменений выпуска и свёрнутыми тремя предыдущими. Источник — новый
`CHANGELOG.md` (русские пользовательские строки, раздел
`## <версия> — <дата>`), тот же текст уходит в тело GitHub Release.
Дата выпуска хранится как `releaseDate` (`YYYY-MM-DD`) рядом с `version` в
`package.json`: форматируется один раз при сборке (`Intl`, ru-RU, без «г.»), на
странице остаётся статический `<time datetime=…>` — клиентских часов и локалей
нет. Чистый модуль без зависимостей `scripts/changelog.mjs` (`formatDate`,
`parseChangelog`, `pickRelease`, `releaseNotes`) грузят `site/build.mjs`,
`scripts/checks/version.mjs` и `scripts/release-notes.mjs` — последний печатает
раздел версии, и `release.yml` отдаёт его в `gh release create --notes-file`
вместо `--generate-notes` (список коммитов релиз читает человек, а не машина);
раздела нет — воркфлоу падает до публикации. `version.mjs` (первым в `npm test`)
дополнительно требует: `releaseDate` — настоящая дата, верхний раздел
CHANGELOG — это текущая версия с той же датой и непустым списком, версии не
повторяются. `site.yml` пересобирает Pages и на изменение `CHANGELOG.md`.
`.eyebrow` получил `flex-wrap: wrap` (в строке теперь два элемента, на 375 px
иначе был бы горизонтальный скролл), дата поднимается в верхний регистр только
через CSS. `site/check.mjs`: локаторы `details` стали адресными
(`.install-help` / `.release-history`), добавлены проверки версии и даты в
шапке, непустого списка изменений и раскрытия предыдущих выпусков; прогнан
живьём на 375/768/1024/1440 px — без переполнения, 5 ссылок.

**Бамп версии = четыре файла + тег.** `package.json` (`version` и
`releaseDate`), оба поля `package-lock.json`, строка «Current version» в
`README.md`, новый раздел в `CHANGELOG.md` — и следом `git tag twig-v<version>`
с пушем, иначе `release.yml` не сработает и установщики не соберутся.

AppImage вернулся (2026-09-14, вне вех): `build.linux.target` — `deb` (amd64)
**и** `AppImage` (x86_64), рядом с DMG (arm64/x64) и NSIS (x64). AppImage
запускается без установки (`chmod +x`), но userData остаётся стандартным
каталогом Electron: `main/portable.js` не возвращается, автономного режима
состояния нет. `site/build.mjs`: `formats` получил `AppImage: 'AppImage'`,
`archNames` — `AppImage: { x64: 'x86_64' }` (electron-builder переписывает
`${arch}` по таргету: deb → `amd64`, AppImage → `x86_64`; сырой `x64` дал бы
битую ссылку), карточка Linux — вторая кнопка «AppImage · x64». В
`release.yml` ubuntu-раннер грузит `release/*.deb release/*.AppImage`.
`site/check.mjs` считает ссылки из `downloads.json`, правок не потребовал —
теперь их 5. Проверено: `npm run build:site` печатает
`Twig-0.8.3-linux-x86_64.AppImage`, `eslint site/build.mjs` чист, `AppImage`
есть в схеме установленного electron-builder. Реальная Linux-сборка на macOS
не запускалась — её делает раннер релиза. Версия 0.8.3 → **0.8.4** (patch,
по поручению пользователя): тем же тегом уезжают Check for updates и проверка
версии в README, закоммиченные без бампа.

**Релиз по тегу — часть бампа версии.** Каждый подъём версии обязан
сопровождаться тегом `twig-v<version>` на коммите с этой версией и его пушем:
`release.yml` срабатывает только на push тега `twig-v*`, иначе установщики не
собираются и кнопки сайта отдают 404. Тег сверяется с `package.json`, иначе
воркфлоу падает.

Только установщики (2026-09-14): по запросу пользователя удалены ZIP, Windows
portable и AppImage, их ссылки на сайте и публикация в release workflow.
Остаются DMG (arm64/x64), NSIS (x64), DEB (amd64); AppImage позже вернули
(см. запись выше). Удалён main/portable.js:
маркеры рядом с бинарём и переменные портативного режима больше не
перенаправляют userData; используется стандартный каталог Electron.
Изоляция smoke-тестов через --user-data-dir сохраняется.

Историческая запись ниже описывает удалённую функциональность:

Портативные сборки + автономный режим состояния (2026-09-08, вне вех):
`build.mac.target` получил `zip` (обе арки) рядом с `dmg`, `build.win.target` —
`portable` рядом с `nsis`, плюс блок `build.portable.artifactName`
(`Twig-${version}-windows-${arch}-portable.${ext}`), чтобы портативный `.exe`
не столкнулся по имени с nsis-инсталлятором. Linux `AppImage` и так портативный.
«Портативное» = запуск без установки: `.zip` разворачивается куда угодно и
стартует двойным кликом по `🌱 Twig.app`, `-portable.exe` — самодостаточный
без записи в реестр.

**Автономное состояние (`main/portable.js`):** весь `userData` (настройки,
подключённые репозитории, журнал, марки, автоматизации, демо-песочница, кэш
Chromium) переезжает в папку `twig-data` рядом с бинарём, так что копия на
флешке несёт состояние с собой. Чистая функция `resolvePortableDataDir({ env,
platform, packaged, execPath, exists })` решает куда: `TWIG_DATA_DIR` (абсолютный)
побеждает на любой платформе и без упаковки; иначе только упакованная сборка и
только по запросу — `TWIG_PORTABLE=1`, запуск Windows-portable
(`PORTABLE_EXECUTABLE_DIR`), либо уже лежащая рядом папка `twig-data` /
маркер-файл `.twig-portable`. Хост-каталог: рядом с `PORTABLE_EXECUTABLE_DIR`
(win), рядом с `$APPIMAGE` (linux), каталог, содержащий `Twig.app` (macOS —
выход из бандла по `.app/Contents/MacOS/`). `main/index.js` зовёт её на
верхнем уровне модуля (до `app.whenReady()` и любого `getPath('userData')`),
и при непустом ответе делает `mkdirSync` + `app.setPath('userData', …)`.
Обычный dmg/nsis-инсталл и `npm run dev`/smoke (unpackaged, без маркера)
поведения не меняют.

`site/build.mjs`: `formats` расширен `zip`/`portable`, портативный target берёт
имя из `build.portable.artifactName`, на карточках скачивания подписи
«· портативный» / «Портативная версия». `site/check.mjs` и
`site/README.md`/`index.html` — под 8 ссылок вместо 5. Заодно исправлено давнее
расхождение: electron-builder переписывает `${arch}` по таргету — AppImage
получает `x86_64`, deb — `amd64` (проверено реальной сборкой
`Twig-0.8.0-linux-x86_64.AppImage`), а `site/build.mjs` подставлял сырой `x64`,
из-за чего обе Linux-ссылки на сайте были битыми. Добавлена карта `archNames`.
Отдельно: `deb` не собирается без `homepage`/email автора в `package.json`
(`pack:linux` упрётся в это) — не тронуто, нужен URL.

Проверки: `scripts/checks/portable.mjs` (в `npm test`) — `TWIG_DATA_DIR`
absolute/relative, отказ автодетекта в dev, win-portable, nsis остаётся на ОС,
AppImage только с opt-in, macOS выход из бандла и маркер, не-бандловый путь.
`npm test` зелёный. Живьём: `env -u PYTHON_PATH electron-builder --mac zip
--arm64` собрал `release/Twig-0.8.0-macos-arm64.zip`, распакованная копия с
`.twig-portable` рядом создала `twig-data/` с `command-log.jsonl`,
`demo-sandbox*` и кэшем — не в `~/Library/Application Support`. `portable.exe`
на macOS не собрать (нужен wine), target стандартный. Версия остаётся **0.8.0**
(едет в том же незакоммиченном наборе, что и реинит песочницы): пока идёт
проверка «как всё работает», до 1.0.0 не поднимаем — 1.0.0 приберегли на релиз.

Рабочая демо-песочница + реинит (2026-09-07, вне вех): вкладка `workspace-demo`
больше **не** статичный фейк (`DemoGraph.jsx`/`demo.js`/`Workspace.jsx` удалены,
`Panels.jsx` → `Console.jsx` — остался только `Console`). Теперь это **настоящий
git-репозиторий** в `userData/demo-sandbox` с локальным bare-remote
`userData/demo-sandbox-remote.git`; ни одного сетевого вызова. `main/git/sandbox.js`:
`sandboxPlan()` — чистый список из 12 бэкдейт-коммитов (ветки `main` +
`feature/command-log` + `feature/repository-tabs`, merge, теги `v0.0.1`/`v0.0.2`,
`origin/main` на один коммит позади, один стеш, README с несохранённой правкой и
untracked `notes.todo`); `runSeed`/`resetSandbox`/`ensureSandbox` его исполняют.
`ensureSandbox` на старте: если `.git` нет или `demo-sandbox.json` (маркер **вне**
репозитория) с чужим `SEED_VERSION` — снести и пересеять. Песочница —
производная запись репозитория (`{ sandbox: true }`, id = путь), всегда первая в
`repositories`, **не** пишется в `repositories.json`; `createRepositoryService`
инъектит её в каждый снапшот, `remove` для неё отказывает, `resetSandbox()`
чистит Undo (`undo.forget`) и марки (`marks.forget`). `HistoryWorkspace`
переиспользуется как есть — все команды (checkout/merge/rebase/commit/stash/
blame/автоматизации/консоль/Undo/drag-drop) работают, потому что это реальный git.
Реинит: Settings → **Reset demo workspace** → §6.5-подтверждение (`.confirm-dialog`,
`AlertTriangle` + текст, список последствий, danger-кнопка последней в tab-order,
`closeReason` блокирует Esc во время сброса) → канал `sandbox:reset`.
`buildHistoryArgv`/`buildSearchArgv` получили `--exclude=refs/stash`: стеш и так
показан плашкой на своём базовом коммите, сырые `WIP on …`/`index on …` в графе не
нужны. App.jsx: демо-вкладка без крестика, `repository` теперь берётся по активной
вкладке (а не по `activeId`), демо-`HistoryWorkspace` монтируется только когда
активна (реальные вкладки — всегда, ради сохранения DOM), иначе её граф
пересекался бы с локаторами других вкладок в смоук-тестах. `Cmd+B`
(сворачивание сайдбара на уровне App) удалён — работал только для старого демо.
Проверки: `checks/sandbox.mjs` (план + настоящий сев/сброс), `sandbox-smoke.mjs`
(демо-репо, стеш-pop, Reset demo workspace восстанавливает историю, обе темы);
`smoke.mjs` переписан под реальный демо-граф; `browse/profile/repositories-smoke`
поправлены под «старт на реальном демо-репозитории». UI-скилл прогнан по
Settings-диалогу, решения — в `design/TOKENS.md`. Версия 0.7.0 → **0.8.0** (minor).

Упаковка 0.6.1 (2026-09-07): первая реально собранная нативная сборка после M6.
Две правки в `package.json`. `build.files` получил
`renderer/src/features/automations/*.js` — `main/automations-ipc.js`,
`main/automations-store.js` и `main/automation/{engine,actions,discovery}.js`
импортируют эти семь чистых модулей относительным путём (приём, санкционированный
в разделе про M6), но в асар попадали только `main/**` и `dist/**`, поэтому
упакованное приложение падало с `ERR_MODULE_NOT_FOUND` на `event-labels.js`.
Глоб сохраняет путь внутри асар, `../renderer/src/...` резолвится; из `main/`
за пределы `main/` уходят только эти импорты. `pack:mac` и `pack:linux` теперь
`env -u PYTHON_PATH electron-builder …`: `dmg-builder` (`out/dmg.js`) при
кастомизации DMG прямо доверяет `process.env.PYTHON_PATH`, а на машине сборки
она указывала на несуществующий каталог `/Library/Python/3.9/bin` → `spawn ENOENT`.
Без переменной он уходит в штатный `which python3`. `pack:win` не тронут:
`env -u` не работает в cmd, а `dmg-builder` — только macOS.

Сайт-визитка 🌱 Twig (2026-09-07): `site/` — автономный статический лендинг
на русском, без клиентского JavaScript и внешних ресурсов. Оригинальная иконка,
локальные Fira Sans и палитра приложения; адаптация от 375 px. Продвигает
локальные марки, rebase, редактор конфликтов, BugHunter, быстрый граф,
построчный staging, drag-and-drop, журнал и автоматизации внутри 🌱 Twig.
`npm run build:site` → `site/dist/`, `npm run preview:site` → localhost:5190.
Версия и пять ссылок берутся из `package.json` / `build.*.artifactName/target`;
ту же конфигурацию используют новые `pack:mac`, `pack:win`, `pack:linux`.
Установщики из `release/` пользователь размещает в `downloads/` рядом с сайтом.
До загрузки файлов эти ссылки возвращают 404. Нативные сборки/подписи и деплой
в рамках сайта не выполнялись. Инструкция: `site/README.md`; браузерная проверка
с отключённым JS и снимками: `node site/check.mjs` при запущенном preview.
Старые записи «нет установщиков» ниже относятся к фактически выпущенным
и проверенным сборкам; конфигурация упаковки и команды теперь существуют.

Аудит сайта: статические HTML/CSS, без форм и клиентского исполнения;
версия экранируется, имена установщиков проверяются, preview ограничен каталогом
сборки и localhost. Новых IPC, таймеров, подписок и сетевых зависимостей нет.
Ресурсы локальные, иконка уменьшена, снимок загружается лениво, внешних шрифтов нет.
Проверки лендинга: сборка, профильный ESLint, схема electron-builder и `git diff --check`
прошли; Chromium проверил 375/768/1024/1440 px, отсутствие переполнения,
локальные ресурсы, якоря, клавиатуру, раскрытие инструкции и пять ссылок
скачивания с тестовыми ответами. Снимки desktop/mobile просмотрены.
`checks/graph.mjs` повторно прошёл на 100k коммитов (74 мс на текущем Mac);
лендинг явно называет это проверкой раскладки, не бенчмарком всего клиента.

Drag and drop (2026-09-06, вне вех): ветки перетаскиваются из левого сайдбара
и плашек графа на ветки/коммиты; строка без однозначной ветки переносит коммит.
У строки с несколькими ветками выбирается текущая, если она здесь, иначе
нужную ветку указывают её плашкой или в сайдбаре. Источник обозначен пунктиром,
цель сплошной рамкой, обе строки/узла подсвечены, подпись Source → Target
показывает направление без зависимости от цвета. Подпись плавает над графом,
не сдвигая цель во время drag; у края граф автоматически прокручивается.
Клавиатура: Alt+D на ветке/строке, выбор цели, Alt+Enter; Escape отменяет.

Drop только открывает меню: merge/no-ff в целевую локальную ветку, rebase
исходной локальной ветки на цель, remote → local — pull (ff-only/merge/rebase),
local → remote — push одного ref без force. Коммит → local/коммит — cherry-pick
и revert; merge-коммит требует выбора mainline parent. Compare открывает дифф
без мутаций. После выбора действия диалог показывает все команды по порядку,
смену ветки и последствия; коммит-цель без ветки явно означает detached HEAD.
Составной операции нет безопасной инверсии: она обрывает цепочку Undo.

`main/git/drop-plan.js` — общий чистый план меню/предпросмотра/исполнения,
`drop.js` — исполнение через `runGit`. Узкий канал `sync:drop` проверяет
аргументы, sender/frame и сохранённый repository id, использует `undo.perform`
и ту же отмену `sync:cancel`. Перед мутацией проверяет HEAD, oid обеих веток,
чистое дерево, отсутствие операции/bisect и настроенный remote; после switch
повторно сверяет целевую ветку и дерево. Операнды коммитов закреплены oid,
remote-имя разбирается по самому длинному совпадению настроенного имени.
Rebase/pull не делают autostash и не двигают сторонние refs через updateRefs;
push не публикует дополнительные теги через followTags. Конфликт возвращает
состояние существующему баннеру. Это не транзакция с внешними процессами Git:
между финальной проверкой и командой всё ещё возможно внешнее изменение.

Аудит безопасности: argv собирается из фиксированных действий и проверенных
oid/ref, shell не используется, DataTransfer не десериализуется и не даёт
внешнему приложению выполнить Git; любой drag только выбирает действие.
Аудит производительности: Git не вызывается на hover, переиспользуются refs
и виртуализация, обработчики снимаются, requestAnimationFrame работает только
во время drag и отменяется при завершении. Проверки: `checks/drop.mjs` на
реальном Git и `drop-smoke.mjs` с нативным перетаскиванием в Electron.
Сквозной прогон дополнительно проверяет автопрокрутку с удержанием мыши,
открытие графа при старте из сайдбара на экране веток, сравнение, отмену
предпросмотра и обе темы на 1000×640. Подсказка занимает две строки и не
сжимает имя источника в узкую колонку; активация рабочего пространства после
закрытия диалога не отменяет новое перетаскивание.

Git Hooks Automation Pipeline — M6, шаг 1 (2026-09-06): визуальная система
автоматизаций поверх клиентских git-хуков. Ответ на вопрос «когда происходит
это git-событие — что запустить?» без ручных файлов в `.git/hooks`. Модель:
**триггер → условия → действия → результат**. Шаг 1 закрывает движок и весь UI;
пайплайны срабатывают на git-операции, **запущенные внутри 🌱 Twig** (commit, push,
merge, rebase, reword, checkout). Установка диспетчеров в `.git/hooks` и покрытие
git из внешнего терминала — шаг 2 (не сделано). Существующие чужие хуки шаг 1
только **показывает** (read-only), не трогает и не оборачивает.

- Экран: новый пункт левого сайдбара **Automations** (рядом с Branches/Stashes),
  вкладки Pipelines / Run history. Карточка пайплайна: вкл/выкл, Run now, Edit,
  Duplicate, Delete. Редактор — триггер (10 событий), условия, действия с
  переупорядочиванием (drag + Move up/down + Alt+стрелки, как `RebaseDialog`),
  поведение при ошибке (block/warn). Оверлей выполнения: шаги с иконкой+словом
  (не только цветом), тайминги, «Commit/Push blocked», кнопки Fix and retry /
  Run again / Bypass once. `Bypass once` — разовый, не сохраняется, пишет
  «checks skipped» в лог и заметку.
- Действия: `command` / `custom` (только имя программы из PATH, argv,
  **никогда shell** — `command-parse.js` отвергает `& | ; < > $ \``, переносы
  строк, несбалансированные кавычки; цепочка = новое действие), `script`
  (путь только внутри рабочего дерева, `path.relative`-проверка), `validateMessage`
  (conventional / regex / ticket), `checkBranch`, `checkChangedFiles`,
  `secretScan` (локальные regex'ы `secret-rules.js`, наружу ничего не уходит).
- Хранилище: `automations.json` (пайплайны + settings + trust) и
  `automation-runs.json` (история, до 100, stdout/stderr ≤ 100 КБ/шаг) в
  `userData`, ключ — id репозитория, атомарно по образцу `marks-store.js`.
  Логи в репозиторий не коммитятся.
- Модель доверия (обязательна): `.twig/hooks.json` из репозитория — **данные**,
  не исполняются никогда до явного «Review & Enable» в `TrustPrompt`. Trust =
  `{ digest: sha256(байты файла), approvedCommands, enabledRepoPipelineIds }`.
  Правка файла → digest не совпал → все repo-пайплайны выключены + повторный
  запрос; новые команды не одобряются автоматически. На clone/open ничего не
  запускается. Локальные пайплайны доверенные по построению (их набрал человек).
- Запуск процессов: `main/automation/exec.js`, `spawn(exe, argv, { shell:false })`
  по образцу `main/ssh/exec.js`, журналируется с полем `executable`, таймаут на
  шаг (120 с по умолчанию) и отмена по `AbortController`, как `sync:run`. PATH
  логин-шелла резолвится один раз на старте (`resolveLoginPath`), плюс extraPath
  из настроек. Сеть не используется вовсе; `git` по-прежнему только через
  `main/git/exec.js`.
- Каналы `main/automations-ipc.js`: `automation:config|save|trust|run|cancel|
  runs|run-detail`, стрим шагов `automation:step`. Каждый проверяет
  sender/frame/число аргументов и резолвит репозиторий только по сохранённому
  списку; невалидный запрос **отклоняется**. `automation:run` с `bypass:true`
  ничего не исполняет — только пишет запись `bypassed`.
- Чистые модули (без импортов кроме соседних, грузят Vite и Node):
  `renderer/src/features/automations/{event-labels,command-parse,condition-eval,
  message-rules,secret-rules,schema,templates}.js`. `main/automation/{engine,
  actions,discovery,exec,path}.js` импортируют их относительным путём — как это
  уже делает `HistoryWorkspace` с `main/git/drop-plan.js` и `scripts/checks/*`.
- Проверки: `checks/automation.mjs` (события, парсер команд, условия, правила
  сообщений, схема, шаблоны), `checks/secret-rules.mjs`, `checks/automation-run.mjs`
  (**настоящий spawn** и настоящий git: коды выхода/вывод/таймаут/отмена,
  guard пути скрипта, последовательность движка, gating по условиям).
  `scripts/automations-smoke.mjs` — Electron: пайплайн из шаблона, заблокированный
  коммит, bypass once, история прогонов, 4 отказа IPC, обе темы. Скриншоты
  `artifacts/m6-automations-{blocked,dark,light}.png`.

Глобальный поиск по коммитам (2026-09-07, вне вех): поле в левом сайдбаре
теперь один общий поиск. Раньше оно фильтровало только имена ref'ов; при
запросе от двух символов оно вдобавок ищет по сообщениям коммитов (subject +
body) и по хэшу **по всей истории, а не только по подгруженной странице**, и
сворачивает граф в плоский список совпадений (новыми сверху, без дорожек —
предки скрыты). Плашка сверху: «N commits match «query»» (или «N+», если
упёрлись в потолок 200) и кнопка Clear search results. Клик по строке
открывает панель коммита; правый клик даёт то же контекстное меню операций,
что и в графе (ветка/чекаут/merge/cherry-pick/…), — можно найти и сразу
действовать. Рефы в сайдбаре фильтруются тем же полем как и прежде.
`main/git/history.js`: `buildSearchArgv` → `git log --all -i --fixed-strings
--grep=<q> -z --format=… --max-count=200` (литеральный запрос, регэксп/флаг не
интерпретируется, стоит одним argv-токеном после `--grep=`); `searchHistory`
дополнительно резолвит hex-запрос как commit id через `git rev-parse --verify
--quiet <q>^{commit}` и подтягивает этот коммит, даже если в сообщении цифр
нет. Новый канал `history:search` резолвит репозиторий только по сохранённому
списку, отклоняет пустой/длиннее 200/с NUL запрос. Запрос дебаунсится на
250 мс — один вызов git на серию нажатий; новых таймеров опроса, подписок и
сети нет. Проверки: `buildSearchArgv` в `scripts/checks/history.mjs` (argv,
trim, литеральность, отказы), `history-smoke.mjs` ищет по сообщению (2
совпадения), по префиксу хэша (резолв в коммит), открывает результат,
очищает поиск и добавляет 2 отказа IPC. Версия рабочего дерева 0.6.0.

Blame, Blame History и Reverse Blame (2026-09-07, вне вех): построчный
последний-изменивший для **зафиксированной** версии файла. Пункт «Blame history»
в контекстном меню файла в панели коммита и кнопка **Blame** в шапке просмотра
диффа / File history. Открывается всегда по реальному oid (той версии, которую
показывала панель), рабочее дерево не подмешивается — каждое чтение это
`git blame <oid>` либо `--reverse <start>..<end>`, ничего не чекаутится и не
стейджится. Экран (`renderer/src/features/blame/BlameView.jsx`): заголовок
`путь at <sha>`, переключатель Blame / Reverse blame, локальные Back/Forward со
счётчиком шагов, виртуализованный список строк (окно как у `CommitGraph`, 22 px
на строку). Плашка коммита печатается один раз на серию соседних строк одного
коммита, дальше идёт цветной корешок — соседние строки читаются одним блоком;
цвет не единственный носитель (в плашке короткий хэш, автор, дата, тема).
Выбор строки/блока (клик, Shift-клик, стрелки, Shift+стрелки) открывает справа
`BlameDetail` — коммит + дифф этого файла в нём + «Go to commit» (переводит граф
через `jump`). «Blame before this change» (кнопка, пункт меню строки, клавиша
`[`) открывает blame версии **перед** коммитом выбранной строки: путь и номер
берутся из porcelain-поля `previous` (git уже прошёл переименования), строки
сопоставляются через дифф-ханк (`main/git/blame-map.js`), а не по совпадению
номера; неточное соответствие честно помечается и поясняется, добавленная строка
показывает окружение. Первый коммит / впервые добавленный файл → «нет предыдущей
версии»; shallow → «за пределами клона»; merge → выбор родителя (по умолчанию
тот, в который спустился git). Reverse blame: Start (по умолчанию открытая
версия) и End (по умолчанию HEAD) — обе ссылки резолвятся в полные oid, main
проверяет `merge-base --is-ancestor` и наличие файла в Start; Start = End —
отдельный валидный случай. «Present at end» (строка дошла до End, attributed ==
End) и «Last present in …» (последний коммит существования) различаются явно; git
`--reverse` A→B→C с удалением в C возвращает B и **не** называет его удаляющим.
Недопустимый диапазон показывает причину, не догадку. Кэш
(`blame-cache.js`, ключ = repo+режим+oid+путь+endOid, до 16 записей) и один
in-flight blame на репозиторий: новый запрос отменяет прежний через
`AbortController` → `signal` в `runGit`, `blame:cancel` — при закрытии экрана.
Git-слой: чистые `buildBlameArgv` / `buildReverseBlameArgv` (путь **сырым**
после `--`, не `:(literal)` — у `git blame` другой контракт путей, чем у
`log`/`diff`), `parseBlamePorcelain` (метаданные, boundary, previous, filename с
C-раскавычиванием, строки с ведущим табом сохраняются, NUL → бинарный),
`--no-textconv` запрещает внешние textconv. Каналы `main/blame-ipc.js`
(`blame:file|reverse|before|cancel`) проверяют sender/frame/число аргументов,
резолвят репозиторий только по сохранённому списку, валидируют oid/ref/путь/
номера строк; невалидный запрос **отклоняется**, неудобный, но валидный ответ
(нет предка, файла нет в Start) возвращается как причина. Навигация Back/Forward
не вмешивается в Undo/Redo Git-операций (blame ничего не мутирует). Проверки:
`scripts/checks/blame.mjs` (argv, парсер, `mapLineBack`, и на настоящем Git —
добавление/изменение/удаление строк, шаги в прошлое, переименование, root,
reverse A→B→C, Start=End, имена с пробелами/Unicode/ведущим дефисом),
`scripts/blame-smoke.mjs` (Electron: открытие из меню, навигация клавиатурой,
шаг в прошлое, Back/Forward, reverse blame, недопустимый диапазон, возврат в
граф, Unicode-имя, неизменность HEAD/индекса/дерева, 6 отказов IPC, обе темы
1000×640; снимки `artifacts/blame-{dark,light}.png`). Версия НЕ бампалась
(отдельного поручения не было).

Ввод команд в консоль — read-only (2026-09-07, вне вех): `PROMPT.md` §7 откладывал
ввод произвольных команд «не в первой версии»; пользователь включил его в самом
узком объёме — **только неизменяющий git**. Внизу развёрнутой консоли строка
`$ git …`: набранное токенизируется без шелла (та же логика, что
`command-parse.js` — запрет `; & | < > $ \``, никакого раскрытия, ведущий `git`
отбрасывается) и проверяется по allowlist подкоманд, которые ничего не пишут
(`log show diff status blame reflog rev-parse … branch/tag/remote/stash/worktree`
только в листинговой форме). Разрешённая команда идёт тем же `runGit` с
`operation: 'Console command'` и попадает в журнал как обычная запись (видна в
фильтре «My actions»), её вывод сразу разворачивается. Мутирующая или опасная
(`commit`, `reset --hard`, `push`, `branch -D`, `git branch <имя>`, `stash drop`,
`worktree add`, `remote add`, `symbolic-ref <name> <ref>`, `reflog delete`),
глобальные опции (`-c`, `-C`, `--exec-path`, `--git-dir`), `--output`/`-o`,
`--ext-diff`, `--textconv` (кроме `cat-file`), `--upload-pack`/`--receive-pack`,
а также `config` и `help` целиком — **отклоняются** с пояснением под полем;
`config` исключён намеренно (у приложения есть экран Git profile, `--list` слил
бы токены из URL — то же решение, что в `profile-ipc`). История ввода — стрелки
вверх/вниз, в памяти. Поле выключено без открытого репозитория. Канал
`console:run-command` проверяет sender/frame/2 строковых аргумента, резолвит
репозиторий только по сохранённому списку и **сам** гоняет токенайзер и
allowlist — вердикт renderer не в счёт; ошибка парсера или allowlist отклоняет
запрос, а не отвечает «ok:false». Чистый модуль `main/git/read-only-command.js`
без импортов (по образцу `drop-plan.js`), его грузят и renderer, и Node-проверка;
новых токенов CSS, таймеров, подписок и сети нет. Проверки:
`scripts/checks/read-only-command.mjs` (токенайзер, ~35 разрешённых и ~55
отклонённых команд, guard'ы подкоманд) в `npm test`; `history-smoke.mjs` вводит
`log --oneline -3` (запись в журнале + раскрытый вывод), отклоняет `commit -m nope`
в UI (журнал не меняется), рекол истории по ↑ и 4 отказа IPC. Снимки —
`artifacts/console-input-{dark,light,error}.png`. Версия 0.6.1 → 0.7.0
(minor, по поручению пользователя; тем же коммитом уехала ранее не
закоммиченная упаковочная правка 0.6.1).

Текущая веха: **M5 в работе: профиль, remotes, список репозиториев и clone;
версия рабочего дерева 0.6.0**.
Сверка M2–M4 с полным брифом и оставшиеся пробелы/риски находятся в
`tasks/M4-HISTORY-OPS-RESULT.md` (независимая проверка 2026-09-05).
Пользователь поручил пока не исправлять их и перейти к M5.

История файла (2026-09-06, вне вех): контекстное меню на изменённом файле в
панели коммита (правый клик, Shift+F10 или клавиша Menu на строке) — пункт
«File history». Он открывает в центральной панели список всех коммитов, которые
трогали этот файл, новыми сверху, с проходом по переименованиям (`git log
--follow`). Клик по строке оставляет список открытым и показывает справа только
дифф этого файла в выбранном коммите относительно первого родителя (для root —
добавление файла); выбор диапазона в графе на этот дифф не влияет. Строка
выделяется и получает `aria-pressed`, Enter/Space доступны через обычную кнопку.
«Go to commit» над диффом отдельно переводит граф на полный коммит через `jump`.
Закрытие диффа сохраняет список, закрытие истории возвращает граф и его выбор.
Правый разделитель у истории файла тянет отдельное состояние `fileHistoryWidth`
с размером `FILE_HISTORY_PANEL_SIZE` (max = `PANEL_MAX`×2 = 1120): дифф файла
занимает панель целиком, соседнего ряда графа рядом нет, поэтому лишняя ширина
полезна только здесь; пол графа в `panelWidthLimits` по-прежнему останавливает
раньше, чем граф схлопнется. У обычной панели коммита ширина прежняя.
Argv строит `buildFileHistoryArgv` в `main/git/history.js`
(single pathspec как `:(literal)<path>` после `--`), выполняет `loadFileHistory`
через тот же `runGit`; `--name-status -z` сохраняет прежние пути при переименовании.
`parseFileHistory` переиспользует `parseHistoryV1` для заголовков и добавляет
путь файла в каждом коммите, чтобы старые версии открывались по старому имени.
Новый канал `history:file-log` резолвит репозиторий только по сохранённому
списку и валидирует путь (`validateFile`: без `..`, без ведущего `/`, без NUL) —
невалидный путь **отклоняет** запрос, а не отвечает пустым списком. Новых
таймеров, подписок и сетевых вызовов нет; один `git log` на открытие панели,
один запрос диффа на выбор строки. Счётчик запросов отсекает устаревшие ответы.
Проверки: `buildFileHistoryArgv` в `scripts/checks/history.mjs`, а сквозной
`history-smoke.mjs` проверяет две версии, отсутствие чужого файла в диффе,
выбор клавиатурой, путь до переименования, отдельный переход к полному коммиту,
обе темы на 1000×640 и два отказа IPC на traversal/абсолютном пути.

Ссылки на фордж и автора (2026-09-06, вне вех): панель коммита показывает
кликабельную ссылку на страницу коммита в GitHub / GitLab / Bitbucket (иконка +
имя форджа рядом с коротким sha в заголовке), ссылку на список коммитов автора
на фордже (GitHub/GitLab, `?author=<email>`; у Bitbucket фильтра по email нет)
и `mailto:` на email автора в карточке. URL собирает чистая функция
`renderer/src/features/commit/forge-url.js` (без импортов, грузит и Vite, и Node)
из уже читаемого `remotes:read`: `HistoryWorkspace` тянет remotes одним вызовом
на `reload` вместе с refs и стешами и передаёт их в `CommitPanel`. Распознаются
только три публичных хоста; self-hosted GitLab — по префиксу `gitlab.`. Адрес с
credentials, неизвестным транспортом или локальный путь ссылки не даёт вовсе —
панель тогда показывает простой текст. Ссылку открывает существующий
`will-navigate` → `shell.openExternal`; ради `mailto:` в `main/security.js`
`isExternalLink` теперь пропускает схему `mailto:` для голого адреса без query
(тема/тело из данных репозитория подставить нельзя). Новых IPC-каналов, запусков
Git, таймеров и сетевых вызовов нет. Проверка `scripts/checks/forge-url.mjs`
(разбор всех форм remote, отказы, построение commit/author URL, `pickRemoteUrl`),
`foundation.mjs` дополнена кейсами `mailto:`. Версия рабочего дерева 0.3.2.

Локальные марки коммитов (2026-09-06, вне вех): в контекстном меню коммита —
«Mark this commit…» / «Edit mark and note…» и «Remove mark». Марка = один из
шести фиксированных цветов (`red`/`amber`/`green`/`blue`/`violet`/`slate`,
токены `--mark-*` в обеих темах) плюс необязательная текстовая заметка. Цвет и
заметка выбираются в блоке «Mark» — он идёт первым в панели коммита, перед
сообщением (свотчи + textarea + «Save note»); пункт меню только открывает
панель на нужном коммите. Помеченная строка в графе:
узел коммита залит цветом марки (халка в `--bg`), слева цветная полоса
(`::before`), фон строки — `color-mix` с цветом марки (крепче, когда строка
ещё и выбрана), плюс иконка-закладка первой в колонке ref'ов с заметкой в
тултипе — поверх любого режима «Commit colors» (age/lanes). Цвет — не
единственный носитель смысла: есть иконка и `aria-label`. Хранится в `marks.json` в `userData`, ключ — id репозитория (это
абсолютный путь к его корню) и полный oid; запись атомарна и сериализована,
память меняется только после `rename`. Git не запускается вовсе, консоль не
трогается, новых таймеров/подписок/сетевых вызовов нет; марки грузятся одним
IPC на `reload` вместе с refs/стешами/remotes и обновляются без перезагрузки
истории. Канал `marks:set` прогоняет `validateMark` (oid hex 40/64, цвет из
allowlist, заметка ≤ 2000 без NUL) и **отклоняет** невалидный запрос.
Проверки: `scripts/checks/marks.mjs` (паритет палитры renderer↔main, валидация,
атомарный per-repo стор), кейсы меню в `history-ops.mjs`, `foundation.mjs`
сверяет контраст `--mark-*` ≥ 3:1, `history-smoke.mjs` ставит марку из меню,
пишет заметку, переживает reload и снимает марку, плюс три отказа IPC.

Цвет по возрасту коммита (2026-09-06, вне вех): в Settings добавлена опция
«Commit colors» — «Commit age» (по умолчанию) или прежние «Branch lanes».
В режиме возраста дорожки, точка коммита, колонка Date и дата в панели коммита
красятся рампой из пяти токенов `--age-fresh`…`--age-root`: зелёное — сегодняшнее,
коричневое — корни; строка «Uncommitted changes» берёт самый свежий зелёный.
Шкала абсолютная (сегодня/неделя/месяц/год/старше), а не относительно
загруженной страницы: относительная перекрашивала бы уже показанные строки при
подгрузке старых коммитов, и «старый» значил бы разное в разных репозиториях.
Дата неизвестного формата не получает цвета вовсе — строка остаётся на цветах
веток. Выбор лежит в localStorage (`twig:commit-colors`), как и тема; новых
IPC-каналов, запусков Git, таймеров и сетевых вызовов нет, `Date.now()` читается
один раз на отрисовку и только для видимых строк.

Инициалы автора в узле графа (2026-09-06, вне вех): кружок коммита увеличен
(r=8) и несёт инициалы автора — первые буквы двух слов имени или первые две
буквы односложного имени (`authorInitials` в `features/graph/layout.js`, чистая
функция, её грузит и Vite, и Node). Обводка кружка по-прежнему кодирует
ветку/возраст, марка рисуется тем же кольцом поверх (`circle.mark-node` теперь
`fill: none`). Настоящих аватарок нет и быть не может: это сетевой запрос
(Gravatar/фордж) и внешнее изображение — оба запрещены. Инициалы показаны и в
демо-графе. Новых токенов нет (`.commit-initials` на `--text`/`--font-ui`),
новых IPC/Git/таймеров/сети нет.
Коммиты вех (ветка
`feat/git-desk`): M0 `add desktop workspace shell`, M1 `add M1 Git executor,
journal and repository picker`, M2 `add M2 real commit graph, refs sidebar and
diff panel`, M3 `add M3 staging, commit, stash and sync`.
M5 пока не завершена: SSH, Undo/Redo §8.1, установщики и финальная проверка
на трёх ОС остаются следующими частями.

Переименование коммита (reword) — в контекстном меню §8.2. Вершину переписывает
`git commit --amend --only --file=-`: без `--only` amend втянул бы в чужой
коммит всё, что лежит в индексе, и человек, правивший опечатку, молча отправил
бы туда свою работу. Коммит внутри истории переписывается тем же интерактивным
rebase: renderer строит план, где ровно одна строка `reword`, остальные `pick`
(`features/ops/reword-plan.js`), и передаёт его в уже существующий `ops:rebase`.
Диалог §6.5 показывает точную команду и сколько коммитов сменит object id.
Меню объясняет каждый отказ вместо того, чтобы прятать пункт: у вершины условий
нет вовсе (грязное дерево ей не мешает), а коммиту внутри истории нужны чистое
дерево, родитель и не-merge — условия самого rebase. Undo вершины — тот же
`reset --soft`, что у обычного коммита; reword через rebase, как любой rebase,
обрывает цепочку Undo честно. Невалидное сообщение или oid отклоняют канал,
а сдвинувшийся HEAD и идущая операция возвращают `ok: false` с состоянием.

Третий шаг M5 (просмотр и bisect): `main/git/stash.js`, `main/git/bisect.js`,
`features/refs/RefsScreen.jsx`, `features/stash/StashScreen.jsx`,
`features/ops/BisectBanner.jsx`. В сайдбаре два новых экрана: «Branches and
tags» — поиск, checkout, переименование, upstream, удаление, публикация тега и
удаление ветки/тега на remote — и «Stashes» — список, файлы стеша, дифф,
apply/pop/branch/drop.

Стеш читается по oid коммита, а мутируется только по `stash@{n}`:
`git stash drop <sha>` отвергается («is not a stash reference»), а индекс
съезжает после любого drop. Поэтому renderer присылает индекс **и** oid, который
он показывал, main перечитывает список и отказывает, если пара разошлась.
Untracked-часть стеша лежит в третьем родителе: файлы читаются из `^3`, а их
дифф — как `^1..^3`, иначе нового файла не видно вовсе.

🌱 BugHunter (bisect): старт из контекстного меню коммита с багом или кнопкой
рядом с Terminal от выбранного коммита. Кнопку тулбара рендерит активный
HistoryWorkspace через React portal, поэтому состояние скрытой вкладки не
может подменить цель запуска. При недоступности hover на обёртке показывает
причину: нет репозитория/выбранного коммита, история или состояние ещё не
проверены, есть изменения, идёт другая операция либо BugHunter уже запущен.
Дополнительных запросов состояния ради тулбара нет. Панель
проводит через выбор диапазона, проверку версий и результат. Старый коммит
без бага выбирается в истории и отмечается кнопкой прямо в панели; дальше
Bug absent / Bug present / Cannot test · Skip относятся к показанному тестовому
oid, даже если в истории выбран другой коммит. Есть раскрываемая инструкция,
оценка числа проверок после текущей, Show test commit и Stop/Finish and return
с пояснением возврата к исходной ветке. Неизвестная оценка не подменяется нулём;
пропуски могут увеличить число проверок или оставить несколько кандидатов.
Состояние читается из маркеров
`BISECT_START`, `BISECT_TERMS`, `BISECT_EXPECTED_REV` и `refs/bisect/*`, а
сколько осталось — из `git rev-list --bisect-vars`, машинной формы той самой
фразы, которую Git печатает; человеческий вывод `git bisect` не парсится (§6.3).
Термины берутся из репозитория, а не зашиты: bisect, начатый в терминале с
`--term-old/--term-new`, отвечает только на свои слова. `git bisect run`
сознательно отсутствует — он исполняет произвольную команду, а приложение
запускает только `git`. Отдельного баннера хватает: bisect ничего не
конфликтует и не блокирует остальные команды, в отличие от прерванного merge.

Проверка BugHunter: production build, профильный ESLint и `browse-smoke.mjs`
прошли. Сквозной тест проверяет инструкцию, выбор границы кнопкой, просмотр
другого коммита без смены тестовой цели, skip, stop/reset и полный поиск
заранее внесённого бага. Проверены обе темы и окно 1000×640; снимки —
`artifacts/m5-bughunter-{help,dark,light,compact}.png`.
Аудит: новых каналов, сетевых вызовов, таймеров и подписок нет; отметки идут
через существующий валидируемый IPC с явным oid. Выбранный коммит берётся
из готового индекса истории за O(1); высота панели ограничена и прокручивается.

Публикация тега и удаление ветки/тега на remote идут через `sync:push-ref` —
там же, где pull/push, поэтому у них та же отмена. Ref пишется полным
(`refs/heads/…`, `refs/tags/…`) и стоит после `--`. Какому remote принадлежит
`origin/feature`, решает список настроенных remotes с самым длинным совпадением,
а не первый слэш: имя remote само может содержать слэш. Текст команды в диалоге
§6.5 собирает `features/refs/remote-ref.js`, и проверка сверяет его с argv из
`sync.js`, чтобы показанное не разошлось с исполняемым.

Удаление слитой ветки выполняется сразу — `branch -d` Git сам отвергает, когда
что-то потерялось бы, — и только отказ открывает `-D` через диалог §6.5. Все
новые мутации проходят через `undo.perform`: безопасной инверсии у них нет,
поэтому они честно обрывают цепочку Undo вместо того, чтобы изображать откат.

Проверка третьего шага M5 на macOS arm64 / Node 20.20.0 / git 2.54.0: `npm test`
зелёный (lint + 19 Node-проверок, включая новые `stash.mjs` и `bisect.mjs` на
настоящем Git), production build, `browse-smoke.mjs` целиком — включая полный
bisect, который обязан найти именно тот коммит, который фикстура сломала.
Оба экрана просмотрены в обеих темах на снимках с непустыми списками;
`git diff --check` чист. Аудит: все новые каналы проверяют sender/frame/число
аргументов и резолвят репозиторий по сохранённому списку; oid, имена ref'ов,
индекс стеша и bisect-термины валидируются до argv, имена стоят после `--`.
Новых таймеров, опроса и сетевых вызовов, кроме `push` одного ref, нет;
`git stash list` добавлен к перечитыванию истории — один дешёвый вызов на
обновление, не на каждый ряд.

Второй шаг M5: `main/repository-ipc.js`, `main/git/remotes.js`,
`main/git/clone.js`, `features/settings/{Repositories,Remotes,CloneRepository}.jsx`.
В Settings — Manage repositories / Manage remotes; на новой вкладке — Clone
repository / Connected repositories. Remotes: список адресов, add, изменение
основного fetch URL, remove с пояснением последствий, fetch --prune с отменой.
Дополнительные fetch URL и явные push URL показаны без редактирования.
После изменения refs граф и сайдбар выбранного репозитория перечитываются.
Удаление из списка сохраняет файлы на диске; мутации списка сериализованы,
запись store меняет память только после успешного rename файла.

Clone: выбор родителя нативным диалогом даёт renderer временный opaque token
(15 минут), а не право передать путь назначения. Имя — единственный новый
компонент пути с проверкой Windows reserved names; существующий каталог
отвергается. Git работает через `exec.js` с `--progress`, вывод живёт в консоли
и в диалоге; отмена не добавляет запись репозитория. После сбоя удаляется только
пустой созданный каталог; непустые остатки сохраняются. Ограничение остановки
потомков Git остаётся тем, что зарегистрировано в отчёте M2–M4.

Аудит второго шага M5: sender/frame/число аргументов, известный id и токен
назначения проверяются main. URL с credentials/query, ext:: и неизвестные
транспорты запрещены; shell не используется. Чтение существующих remote URL
буферизует короткий ответ и скрывает недопустимые/credential-bearing адреса
перед отправкой в журнал (включая finish); argv остаётся точным. Это явное
исключение для вывода с секретами. Перед изменением remote сверяется снимок
адресов. Новых таймеров/опроса нет; подписки/effects очищаются. Межпроцессная
гонка после проверки снимка не превращается в транзакцию Git config.
`checks/repositories.mjs` проверяет настоящие remotes, fetch, clone, отмену,
refusal существующего каталога, отсутствие удаления файлов, параллельные
операции списка и восстановление. `repositories-smoke.mjs` проводит те же
основные пользовательские сценарии в Electron, включая повторный запуск.
Проверено на macOS arm64: `npm test` (15 Node-проверок и ESLint), затем после
финальных изменений — профильные проверки и lint, полный `npm run test:smoke`
(все шесть скриптов) и `git diff --check`. Снимки новых экранов —
`artifacts/m5-{clone,repositories,remotes-dark,remotes-light}.png`.

Первый шаг M5: `main/git/profile.js`, `main/profile-ipc.js`,
`features/settings/GitProfile.jsx`. Кнопка профиля открывает реальные настройки
`user.name`, `user.email`, `core.editor`, `pull.rebase`, `init.defaultBranch`.
Выбор local/global, эффективные значения, сохранение/удаление каждого поля,
защита от устаревшего значения и Reload. Все чтения/записи — через `runGit`;
читается только allowlist из пяти ключей, не весь конфиг с credentials.
Тесты `checks/profile.mjs` и `profile-smoke.mjs` изолируют global config во
временном каталоге. Версия для следующего коммита M5 ещё не выбрана пользователем;
текущий бамп относится к работе M4.

Проверка первого шага M5: `npm test` (lint + 14 Node-проверок) зелёный,
production build, базовый Electron smoke и `profile-smoke.mjs` зелёные.
До правок M5 повторно прошли все четыре прежних Electron smoke M0–M4.
UI-профиль просмотрен в обеих темах на 1000×640, доступен с клавиатуры.
Аудит M5: sender/frame, число аргументов, scope и известный repository id
проверяются в main; запись разрешена только для пяти ключей, значения остаются
отдельными argv. Два ограниченных чтения вместо полного дампа конфигурации;
нет новых сетевых вызовов, таймеров или подписок. Проверка устаревшего значения
защищает от изменений до Save, но не является межпроцессной транзакцией между
проверкой и `git config`; сам Git блокирует запись своего конфигурационного файла.

Сделано:
- Изолированное окно Electron, сборка preload и Vite, запуск dev одной командой.
- Табы, тулбар, сайдбар, правая панель, раскрываемая консоль. Вкладка
  `workspace-demo` — реальная git-песочница (`main/git/sandbox.js`), не фейк;
  сохранение состояния DOM при переключении вкладок — для реальных репозиториев
  (демо монтируется только когда активна).
- System/dark/light с сохранением выбора, локальные Fira Sans / Fira Code,
  Lucide SVG. Темы применяются до загрузки React без светлой вспышки.
- Клавиатурная навигация, хоткеи Cmd/Ctrl, сворачивание сайдбара, закрытие и
  изменение ширины деталей перетаскиванием разделителя (мышь и клавиатура).
- `nodexInstall: false`; общий установщик проверяет это поле, пишет причину
  пропуска, отдельно сообщает невалидный package.json и продолжает другие модули.
- Полный `PROMPT.md`, токены и документация, ESLint, Node self-check и Electron smoke.
- M1: `main/git/exec.js` — единственный запуск Git с `spawn`, `shell: false`,
  `--no-pager`, отключённым цветом и неинтерактивным askpass. stdout/stderr
  стримятся в журнал вместе с argv, cwd, кодом, длительностью и временем старта.
- M1: append-only JSONL-журнал в `userData`, последние 2000 записей переживают
  перезапуск. Консоль показывает точный argv/cwd/статус/длительность, поток
  вывода, поиск, фильтр «all / my actions» и копирование записи.
- M1: проверка системного Git при старте, открытие каталога нативным диалогом,
  хранение подключённых репозиториев в `userData` и проверка доступности при
  следующем старте. Ветка и изменения читаются только porcelain-v2 в тулбаре.
- M1: `status-parser.js` разбирает porcelain-v2 без запуска Git: SHA-1/SHA-256,
  detached/unborn HEAD, upstream/ahead/behind, rename/copy, конфликт, игнор,
  вложенные репозитории и NUL-пути.
- M2: `history-parser.js`/`history.js` — постраничный `git log --all
  --topo-order -z` с собственным NUL-форматом (oid/parents/author/dates/
  subject/body), `parseHistoryV1` без запуска Git; `refs.js` — `git
  for-each-ref` (local/remote/tag, upstream+ahead/behind, дереференс
  annotated-тегов, отбрасывание символической `origin/HEAD`).
- M2: `main/git/commit.js` — детали коммита (`git show --no-patch`), список
  изменённых файлов (`diff-tree`/`ls-tree`), дифф файла (`show`/`diff` с
  `:(literal)`) и сравнение диапазона (`diff --name-status`); `history-ipc.js`
  проверяет sender/frame/аргументы и резолвит id репозитория только по уже
  сохранённому списку — путь из renderer никогда не приходит напрямую.
- M2: реальный виртуализованный граф (`features/graph/CommitGraph.jsx`) поверх
  инкрементальной раскладки дорожек (`features/graph/layout.js`, без
  графовой библиотеки) — окно видимых строк считается от `scrollTop`,
  проверено на 100k линейных коммитов (`scripts/checks/graph.mjs`).
- M2: сайдбар LOCAL/REMOTE/TAGS из `refs.js`, ветки с `/` группируются в
  папки (`feat/x/y`), ahead/behind как бейдж; строка «Uncommitted changes»
  первой в дереве открывает рабочее дерево только на чтение; правая панель —
  сообщение, автор, клик по родителю, список файлов и дифф; Shift-клик —
  диапазон между двумя коммитами.

- M3: `diff-parser.js` разбирает однофайловый патч в hunk'и и строки;
  `patch-builder.js` собирает из выбранных строк патч для
  `git apply --cached [--reverse]`; `worktree.js` отдаёт staged/unstaged/
  untracked и дифф файла с отпечатком (`digest`).
- M3: `stage.js` (add/restore/rm --cached/intent-to-add/apply),
  `commit-ops.js` (commit через stdin, stash push/pop/list),
  `sync.js` (fetch/pull/push, только `--force-with-lease`, отмена по
  AbortSignal). `exec.js` получил необязательные `stdin` и `signal`.
- M3: экран рабочего дерева — списки staged/unstaged/untracked, дифф с
  выбором отдельных строк и hunk'ов, окно коммита с проверкой сообщения;
  в тулбаре Pull/Push с бейджами расхождения, Stash и Pop.
- Массовые кнопки в заголовках секций рабочего дерева: «Stage all» отдельно
  для отслеживаемых изменений (`add --update`) и для новых файлов, «Unstage
  all» в Staged. Pathspec'а «только untracked» у Git нет, а `--all` смёл бы
  оба списка в один, поэтому новые пути перечисляются явно и уходят в
  `add --pathspec-from-file=- --pathspec-file-nul` через stdin: список не
  упирается в длину командной строки и не попадает в argv вовсе. Unstage all —
  `reset`: единственная форма, которая работает и до первого коммита, где
  `restore --staged` падает. Список секции читает main из свежего `git status`
  (renderer не присылает пути): массовое действие означает «всё, что в секции
  сейчас». Конфликтный файл запрещает любое из них — `add` пометил бы конфликт
  разрешённым как есть, — а `reset` во время merge/cherry-pick/revert/rebase
  удалил бы маркер операции и молча её отменил, поэтому Unstage all отказан до
  её завершения; в UI кнопка при этом отключена с объяснением.
- Амменд последнего коммита в панели предкоммита (2026-09-06, вне вех):
  чекбокс «Amend last commit» в окне сообщения. Включение подтягивает сообщение
  вершины (`getCommit` по `status.branch.oid`), даёт его отредактировать и меняет
  кнопку на «Amend last commit»; коммит идёт через тот же `worktree:commit` с
  `amend: true`. `createCommit` при amend сверяет HEAD с oid, который показывал
  renderer (`expectedHead`), и отказывается, если ветка уехала — как `rewordHead`;
  argv остаётся `commit --file=- --cleanup=strip --amend`, сообщение по-прежнему
  через stdin. Undo — существующий `reset --soft before.head` для `worktree:commit`:
  он и так восстанавливает исходную вершину и оставляет добавленные файлы в
  индексе. Чекбокс выключен при unborn-ветке и во время merge/rebase/cherry-pick/
  revert; когда вершина уже на upstream (`ahead == 0`), под полем показывается
  предупреждение о переписывании общей истории и необходимости force-push. Amend
  прогоняет те же автоматизации, что commit (`pre-commit`, `commit-msg`,
  `post-commit`), плюс `post-rewrite`. Канал `worktree:commit` теперь принимает
  4 аргумента и **отклоняет** запрос, где `amend` есть, а `expectedHead` не
  строка (или наоборот). Проверки: amend + guard устаревшего HEAD в
  `scripts/checks/stage.mjs` на настоящем Git, сквозной сценарий в
  `worktree-smoke.mjs` (стейдж файла, префилл сообщения, предупреждение об
  upstream, переписанная вершина с неизменным родителем, отказ на устаревшем oid).
- Мультивыбор коммитов и squash (2026-09-06, вне вех): в графе Cmd/Ctrl-клик
  добавляет/убирает коммит из выделения, Shift-клик выделяет непрерывный диапазон
  от якоря; ровно два выделенных по-прежнему открывают дифф-сравнение как раньше.
  Правый клик по выделенному коммиту (когда их ≥2) открывает отдельное меню
  `buildMultiCommitMenu`: пункт «Squash N commits into one…» показывается **только**
  если выделены смежные немерджевые коммиты текущей ветки (`squashable` +
  ancestor-of-HEAD по загруженной истории); при грязном дереве или идущей операции
  пункт остаётся, но выключен с причиной — как у reword. Не подряд / не этой ветки
  → пункта нет вовсе. Squash — это интерактивный rebase (как reword внутри истории):
  `openSquash` читает диапазон `getRebaseCandidates(base)`, отказывает, если
  коммиты не на ветке, и показывает `MessageDialog` (новый проп `allowUnchanged`)
  с уже собранным сообщением. План строит чистый `features/ops/squash-plan.js`:
  самый старый коммит серии → `reword` с объединённым сообщением, остальные серии
  → `fixup`, всё после — `pick`; идёт в тот же `ops:rebase`. Так существующая
  карта сообщений (только `reword`) доносит текст без второго запроса редактора.
  Undo обрывается честно, как у любого rebase. Git на hover/выделение не
  запускается; новых IPC-каналов нет. Проверки: `squash-plan`/`buildMultiCommitMenu`
  в `scripts/checks/history-ops.mjs`, настоящий squash-replay в
  `history-ops-live.mjs`, сквозной сценарий в `ops-smoke.mjs` (мультивыбор,
  скрытый пункт на разрыве, диалог, свёрнутая серия, +1 отказ IPC на плане
  с первым `fixup`).
- M4: контекстное меню коммита (§8.2) целиком — ветка, тег, checkout, merge с
  `--no-ff` и без, rebase, интерактивный rebase, cherry-pick, revert, reset в
  трёх режимах, копирование sha и сообщения. Пункты строит чистая функция
  `features/ops/commit-menu.js`, поэтому применимость проверяется тестом.
- M4: интерактивный rebase выполняет Git, приложение только подставляет себя
  как `GIT_SEQUENCE_EDITOR`/`GIT_EDITOR`. Диалог плана:
  `pick/reword/edit/squash/fixup/drop`, перестановка перетаскиванием, кнопками
  и Alt+стрелками.
- M4: редактор конфликтов — три стадии индекса, редактируемый результат,
  построчный выбор с порядком сторон, свой undo/redo, предупреждение об
  оставшихся маркерах, сверка mtime/размера перед записью, выбор стороны
  целиком для бинарных.
- M4: баннер прерванной операции (вид, шаг N из M, ветка, конфликтные файлы,
  continue/skip/abort) и диалоги подтверждения §6.5 с точным текстом команды.

Не сделано (осознанно вне M4):
- Undo/Redo приложения (§8.1), SSH, remotes, сборка — это M5; первый экран
  Git-профиля уже реализован в текущем рабочем дереве (см. состояние выше).
- Перенос строк мышью между колонками редактора конфликтов (§8.5) не сделан:
  построчный выбор с порядком сторон и свободное редактирование дают тот же
  результат и работают с клавиатуры.
- Отдельного экрана для остановки на `edit` в rebase нет: Git останавливается,
  баннер это показывает, правки делаются на экране рабочего дерева.
- Discard сделан (2026-09-24, см. «Отмена изменений (Discard)» выше); `stash drop`
  есть на экране стешей.
- Дифф-режим «слово в слово» и подсветка синтаксиса сделаны (2026-09-24, см. выше).
- Ввод команд в консоль есть, но только read-only git (см. «Ввод команд в
  консоль — read-only» выше); мутирующие команды и шелл-пайплайны — нет.
- Blame по файлу сделан (см. «Blame, Blame History и Reverse Blame» выше).
  Поиск по истории: по сообщению и хэшу, автору, пути и содержимому (`-S`/`-G`)
  сделан (см. «Поиск по автору, файлу и содержимому» выше).
- Пометки good/bad/skip в графе сделаны (2026-09-24, см. запись выше).
- Worktrees, сабмодули, подписи, патчи, диапазоны cherry-pick/revert и LFS
  сделаны (2026-09-24, см. запись выше).
- Селектор репозитория пока без поиска. Clone есть (M5), фоновый fetch есть
  по согласию (2026-09-24, см. «Фоновый fetch по расписанию»).
  Аватары — инициалы автора коммита (в узле графа и в панели), не изображение:
  Gravatar/фордж — это сеть и внешняя картинка, обе запрещены.
- Нет инсталляторов и ключей SSH; M5 по брифу.
- Проверки конфликтов и инверсий операций появляются вместе с реализацией
  соответствующей вехи; не подменять их тестами заглушек.

## Запуск и проверка

```sh
cd modules/git_desk
npm ci
npm run dev
npm test
npm run build
npm start
npm run test:smoke
```

Нужен Node 20.19+ (LTS 20). Рендерер dev: `127.0.0.1:5188`, без сервера nodex.
Electron 41.7.1 закреплён точно: следующие версии установщика требуют Node 22.12,
что противоречит обязательному Node 20. Перед M5 пересмотреть этот конфликт;
не обновлять Electron через `^` молча. Lock-файл включён локальным `.gitignore`.

`npm run dev` и `npm start` без `--user-data-dir` работают с
`~/Library/Application Support/twig-dev`, не с данными установленного 🌱 Twig;
второй запуск на тех же данных только выводит вперёд открытое окно.

Smoke запускает реальный Electron через Playwright и временный userData; при старте
он проверяет установленный Git и показывает эту запись в консоли.
Скриншоты в `artifacts/` (не коммитятся). Удаляет временный профиль при завершении.
Для headless Linux нужен рабочий дисплей/Xvfb, sandbox не отключать.

## Ключевые файлы и решения

- `main/index.js` — окно, локальная политика ресурсов, внешние ссылки и меню ОС.
- `main/ipc.js` — узкие app/workspace/repository/console-каналы; проверяет окно,
  главный frame, точный URL и форму аргументов. Не добавлять универсальный exec.
- `main/history-ipc.js` — история/refs/commit/files/diff/compare/rebase-todo-
  каналы; id репозитория резолвится только по уже сохранённому списку, путь из
  renderer никогда не приходит напрямую.
- `main/console-ipc.js` — единственный канал `console:run-command` для строки
  ввода консоли. Резолвит репозиторий по сохранённому списку, сам гоняет
  `tokenize` + `checkReadOnly` (вердикт renderer не в счёт), отклоняет всё, что
  не read-only git, и запускает разрешённое через тот же `runGit`. Не
  универсальный exec: первый токен обязан быть подкомандой из allowlist.
- `main/git/read-only-command.js` — чистый модуль без импортов (грузят renderer
  и Node-проверка): `tokenize` (шелл-операторы запрещены, раскрытия нет, ведущий
  `git` отбрасывается), `READ_ONLY` (allowlist подкоманд) и `checkReadOnly`
  (guard'ы `branch`/`tag`/`remote`/`stash`/`worktree`/`symbolic-ref`/`reflog`,
  запрет `--output`/`--ext-diff`/`--upload-pack`/… и глобальных опций).
- `main/repo-watch.js` — авторефреш при изменениях извне. Чистый модуль без
  импортов `electron` (Node-проверка гоняет напрямую): `resolveGitDir`,
  `isWatchedPath` (ref'ы/`HEAD`/маркеры — да; `index` и `*.lock` — нет),
  `createRepositoryWatcher(getWindow)` — один `fs.watch` (`persistent:false`,
  дебаунс 300 мс) на git-каталог, шлёт `repo:external-change {cwd}`. Канал
  `repo:watch` живёт в `main/ipc.js` (резолвит репозиторий по сохранённому
  списку, один watcher следует за активной вкладкой). Renderer: `App.jsx`
  выбирает цель, `HistoryWorkspace` перечитывает граф по событию (и по
  `blur`→`focus` > 1.5 с), пропуская собственные операции и эхо своего reload
  (`lastReload` < 1.2 с). Не опрос: `setInterval` нет.
- `main/history-ops-ipc.js` — merge/cherry-pick/revert/reset/rebase/sequencer,
  ветки и теги, конфликты. Каждая мутация отвечает состоянием операции,
  прочитанным **после** запуска: ненулевой код у merge или rebase обычно
  означает конфликт, а не отказ, и отличить их можно только по состоянию.
  `TypeError` из билдеров argv не превращается в ответ «не получилось», а
  отклоняет запрос — иначе заведомо неверный вызов выглядел бы как рабочий.
- `main/worktree-ipc.js` — рабочее дерево, staging, commit, stash и sync.
  Renderer **не присылает содержимое патча**: он отдаёт отпечаток диффа,
  который видел, и индексы строк, а main перечитывает дифф сам и отказывает,
  если файл успел измениться. В индекс не может попасть содержимое, которого
  Git только что сам не выдал.
- `main/security.js` — чистые проверки URL для повторного использования и тестов.
  `isExternalLink` пропускает `https:`/`http:` без credentials и `mailto:` для
  голого адреса без query (ссылка на email автора коммита).
- `main/command-log.js`, `main/store.js` — журнал и атомарное хранилище списка
  репозиториев в `userData`; renderer не получает доступа к файловой системе.
- `main/marks.js` — allowlist цветов марок и `validateMark`/`validateOid` (без
  импортов, грузит и Node-проверка). `main/marks-store.js` — атомарный
  `marks.json` по образцу `store.js`, сериализованные записи, ключ репозитория
  чистится после последней марки. `main/marks-ipc.js` — `marks:list/set/clear`,
  Git не запускает; невалидный запрос отклоняется, а не отвечает.
- `main/git/stash.js` — список стешей, обе их стороны и apply/pop/drop/branch.
  Чтение адресует стеш по oid, мутация — по `stash@{n}` с проверкой oid на этом
  индексе: Git отказывается принимать sha в `stash drop`, а индексы съезжают.
- `main/git/commit-ops.js` — `createCommit`, стеш и `rewordHead`. Reword и
  `createCommit({ amend: true })` сверяют HEAD с oid, который показывал renderer
  (`expectedHead`), и отказываются, если ветка успела уехать: сообщение и
  застейдженные файлы написаны для одного коммита, а `--amend` переписал бы тот,
  которым HEAD стал.
- `renderer/src/features/ops/reword-plan.js` — план rebase для переименования
  коммита внутри истории. Импортов нет: его грузит и Vite, и Node в проверке.
- `renderer/src/features/ops/squash-plan.js` — `squashable` (смежность серии,
  немердж, ≥2) и `buildSquashPlan` (reword старейшего + fixup остальных + pick
  хвоста). Импортов нет; `commit-menu.js` берёт из него `squashable`.
- `main/git/bisect.js` — argv и состояние bisect: маркеры под git-каталогом,
  `refs/bisect/*` и `rev-list --bisect-vars` вместо разбора фразы Git.
  Термины (`bad`/`good` или свои) читаются из `BISECT_TERMS` и валидируются
  перед попаданием в argv.
- `renderer/src/ui/Splitter.jsx` + `ui/panel-width.js` — вертикальный разделитель
  между графом и панелью коммита вместо прежнего ползунка «Panel width»,
  а также справа от левого сайдбара (160–400 px, по умолчанию 212 px).
  Оба разделителя работают в демо и реальном репозитории; ширина сайдбара
  сохраняется при сворачивании и переключении вкладок в текущей сессии.
  Отдельная колонка grid'а, `role="separator"`, drag через pointer capture,
  стрелки/Home/End с клавиатуры, двойной клик — сброс. Ширина клампится
  чистой функцией с полом для графа: доступное место меряется в момент
  действия (две соседние панели, без ширины разделителя), без ResizeObserver и таймеров.
  `panel-width.js` без импортов: его грузит и Vite, и Node в проверке.
- `renderer/src/features/graph/ref-lines.js` — перенос плашек столбца
  `Branch / tag` по строкам: `badgeWidth`, `packRefLines` (жадная укладка,
  `lead` под галку HEAD и марку), `extraHeight`, `REF_LINE_HEIGHT`. Импортов
  нет: его грузит и Vite, и Node в проверке. Ширину имён меряет `CommitGraph`
  через `canvas.measureText` тем же шрифтом; высоты строк складывает
  `createRowMetrics` из `layout.js` (разреженные добавки + бинарный поиск).
- `renderer/src/features/graph/column-widths.js` — регулируемые ширины столбцов
  истории (`branch`/`graph`/`message`/`author`/`date`; все фиксированные, слабину
  добирает хвостовой `1fr`-трек грида, `graph` default `null` = авторазмер по
  дорожкам):
  `HISTORY_COLUMNS`, клампы, нормализация, `read/writeColumnWidths`
  (`twig:history-columns` в `localStorage`), `dragColumnWidth`/`nudgeColumnWidth`.
  Импортов нет: его грузит и Vite, и Node в проверке. `CommitGraph` рендерит
  маркеры `role="separator"` на правом краю ячеек шапки, проставляет `--col-*`
  инлайном и держит шапку в синхроне со скроллером по `scrollLeft`; `history.css`
  держит дефолты и `--table-min-width`.
- `renderer/src/features/worktree/worktree-summary.js` — деление
  `repository.status.entries` на staged/changed/untracked без запуска Git:
  `summarizeStatus` (то же правило, что `loadWorktree` в `main/git/worktree.js`;
  `paths` считает пути, а не строки списков), `summaryChips`, `summaryLabel`,
  `conflictCount`, `SECTIONS`. Импортов нет: его грузят и Vite, и Node-проверка.
  `WorktreePanel.jsx` рисует по нему правый блок для строки `Uncommitted
  changes` — списки, фильтр, плюс/минус на файле и Stage all / Unstage all;
  сам он `window.twig.*` не зовёт, действия приходят из `HistoryWorkspace`
  (`stagingActions`) и идут теми же каналами, что экран staging.
  `CommitGraph.jsx` — чипы на самой строке и константу `UNCOMMITTED`.
- `renderer/src/features/refs/remote-ref.js` — к какому remote относится
  `refs/remotes/...`. Импортов нет: его грузит и Vite, и Node в проверке.
- `renderer/src/features/commit/forge-url.js` — remote URL → веб-ссылки на
  коммит и коммиты автора в GitHub/GitLab/Bitbucket. Импортов нет: его грузит и
  Vite, и Node в проверке. Credential-bearing и неизвестные адреса дают null.
- `main/git/blame.js` — `buildBlameArgv` / `buildReverseBlameArgv` (путь сырым
  после `--`), `parseBlamePorcelain` (`--line-porcelain`: метаданные, boundary,
  previous, filename с C-раскавычиванием, ведущий таб строки сохраняется, NUL →
  `BlameError` code `binary`), `loadBlame` / `loadReverseBlame` / `loadBlameBefore`
  (последний читает `previous` авторитетно, для merge отдаёт выбор родителя).
- `main/git/blame-map.js` — `mapLineBack(patch, newLine)`: строка на новой
  стороне дифф-ханка → диапазон на старой + `exact` + пояснение. Импортов нет:
  грузит и Vite, и Node; используется и в `main`, и в проверке.
- `main/blame-ipc.js` — `blame:file|reverse|before|cancel`. Один in-flight blame
  на репозиторий (новый запрос рвёт прежний через `AbortController`), репозиторий
  только из сохранённого списка, oid/ref/путь/строки валидируются; невалидный
  запрос отклоняется, валидный-но-неудобный ответ (нет предка, файла нет в Start)
  возвращается как `{ kind: 'error', … }`.
- `renderer/src/features/blame/{BlameView,BlameDetail}.jsx` + `blame-cache.js`
  (кэш до 16 записей, ключ repo+режим+oid+путь+endOid). BlameView — центр,
  BlameDetail — правая панель, оба монтируются в `HistoryWorkspace` рядом с
  `fileHistory` (state `blame`/`blameSel`, ширина через `fileHistoryWidth`).
- `renderer/src/features/graph/age-color.js` — возраст коммита → ступень рампы
  (`AGE_STOPS`, `ageStop`, классы `graph-age-N`/`age-text-N`). Импортов нет:
  его грузит и Vite, и Node в проверке. Шкала абсолютная, а не относительно
  загруженной истории.
- `renderer/src/features/graph/mark-color.js` — палитра марок (`MARK_COLORS`,
  `MARK_LABELS`, `markClass`). Импортов нет; `marks.mjs` сверяет её с allowlist
  в `main/marks.js`.
- `main/git/exec.js` — единственное место `spawn('git', ...)`; принимает
  необязательные `stdin` (патч и сообщение коммита не пишутся на диск и не
  попадают в журнал — в подписи операции только их размер), `signal`
  (отмена pull/push) и `env` (редакторы rebase на один запуск; глобально их
  выставлять нельзя, а консоль показывает argv, не окружение — поэтому
  вызывающий обязан сказать про редактор в подписи операции). `repository.js`, `history.js`, `refs.js`, `commit.js`,
  `worktree.js`, `stage.js`, `commit-ops.js`, `sync.js` строят безопасные argv;
  `status-parser.js`/`history-parser.js`/`diff-parser.js`/`patch-builder.js`
  ничего не исполняют.
- `main/git/rebase.js` + `sequence-editor.cjs` / `message-editor.cjs` — ядро
  интерактивного rebase. Git зовёт редактор сообщения **один раз на цепочку**
  squash/fixup, а не на строку, и ещё раз на каждом `--continue` после
  конфликта, поэтому сообщения привязаны к oid из `rebase-merge/done`, а не к
  номеру вызова: позиционная очередь разъезжается на первом же конфликте.
  План лежит в `userData`, никогда внутри репозитория, и стирается, как только
  операция закончилась.
- `main/git/operation-state.js` — какая операция идёт. Читает маркеры под
  git-каталогом (`MERGE_HEAD`, `CHERRY_PICK_HEAD`, `REVERT_HEAD`,
  `rebase-merge/{msgnum,end,head-name}`): машинного формата для этого у Git
  нет, а человеческий вывод `git status` парсить запрещено §6.3.
- `main/git/history-ops.js` — merge/cherry-pick/revert/reset/continue-skip-abort.
  `git merge --continue` не принимает **никаких** других аргументов, `--no-edit`
  отвергается, поэтому свой `GIT_EDITOR` ставится на каждую операцию — иначе
  Git молча уходит в vi и висит без вывода.
- `renderer/src/features/conflicts/conflict-parser.js` — разбор маркеров обоих
  стилей (`merge` и `diff3`/`zdiff3`) и замена одного региона по номерам строк.
  Живёт в рендерере, а не в `main/git/`: редактор перечитывает текст на каждое
  нажатие клавиши, IPC на это абсурден; импортов нет вовсе, его грузит и Vite,
  и Node в проверке.
- `main/git/patch-builder.js` — ядро staging'а по строкам. Классификация и
  нумерация строк **зеркальны** для staging и unstaging: `git apply` при
  `--reverse` сопоставляет с индексом новую сторону патча, а не старую.
- `renderer/src/features/diff/intraline.js` — построчный дифф изменённых
  символов: `segmentPair` (символьный LCS → `same/del/add`, `null` при
  равенстве / длине > 400 / общего < 30 %), `segmentHunkLines`, `annotatePatch`.
  Импортов нет: грузят и Vite, и Node-проверка. `renderer/src/features/diff/
  DiffLines.jsx` — общий рендер тела диффа (панель коммита, стеши, blame);
  `StageDiff` подключает сегменты напрямую.
- `renderer/src/features/diff/file-status.js` — `FILE_STATUS` (буква статуса →
  `{label, className}`) и `fileStatus` (нормализация ведущей буквы, `R100`→`R`,
  `?`, пробел/неизвестное → нейтральный бейдж). Импортов нет: грузят Vite и
  `scripts/checks/file-status.mjs`. Компонент `FileStatus.jsx` — цветной
  квадратик с буквой (панель коммита, рабочее дерево, файлы стеша).
- `preload/index.js` — ESM-исходник; esbuild → `dist/preload/index.cjs` для sandbox.
  Это требование Electron: sandboxed preload не поддерживает ESM напрямую.
- `renderer/src/app` — окно, вкладки и панели; `Console.jsx` — только развёрнутая
  консоль (бывший `Panels.jsx`, демо-компоненты удалены). Статичного демо больше
  нет: вкладка `workspace-demo` — реальная песочница (см. `main/git/sandbox.js`).
- `main/git/sandbox.js` — `sandboxPlan()` (чистый список коммитов),
  `runSeed`/`resetSandbox`/`ensureSandbox` для `userData/demo-sandbox` и локального
  bare-remote. `createRepositoryService` инъектит песочницу первой в снапшот, не
  персистит; `resetSandbox()` (канал `sandbox:reset`) чистит Undo и марки.
- `features/graph/HistoryWorkspace.jsx` — экран открытого репозитория: сайдбар,
  граф, правая панель, рабочее дерево. `CommitGraph.jsx` — виртуализация и
  клавиатура. `layout.js` — инкрементальная раскладка дорожек (без библиотеки).
  `features/commit/CommitPanel.jsx` — детали коммита, файлы, дифф.
- `ui/tokens.css` — точная копия CSS из `design/TOKENS.md`, паритет проверяет npm test.
  `ui/history.css` — стили реального графа/сайдбара/панели на тех же токенах.
- `scripts/checks/foundation.mjs` — URL-политика, контраст, паритет токенов,
  opt-out/default/error установщика в изолированном temp с подставным npm.
- `scripts/checks/status-parser.mjs`, `git-exec.mjs` — porcelain-v2 и
  исполнитель/журнал/временный реальный репозиторий без shell-команд.
- `scripts/checks/history.mjs`, `refs.mjs` — парсеры `git log`/`for-each-ref`
  и их argv-билдеры, без запуска Git.
- `scripts/checks/commit.mjs` — `main/git/commit.js` (детали/файлы/дифф/сравнение).
- `scripts/checks/graph.mjs` — раскладка дорожек: слияния, root-коммиты,
  непрерывность между страницами, 100k линейных коммитов; плюс геометрия строк
  разной высоты (`createRowMetrics` против наивной префиксной суммы, окно
  видимых строк, `segmentPath` от высоты) и перенос плашек `packRefLines`.
- `scripts/checks/age-color.mjs` — границы ступеней возраста, дата в будущем,
  нечитаемая дата и паритет: у каждой ступени есть токен в обеих темах и оба
  класса в `history.css`. Контраст всех десяти цветов со всеми поверхностями
  проверяет `foundation.mjs`.
- `scripts/checks/panel-width.mjs` — клампинг ширины панели коммита и
  направление перетаскивания (панель справа, движение влево её расширяет),
  а также удвоенный максимум `FILE_HISTORY_PANEL_SIZE` для истории файла.
- `scripts/checks/column-widths.mjs` — регулируемые столбцы истории: набор из
  пяти столбцов, клампы и округление, `graph`-null (нет drag → авторазмер),
  `dragColumnWidth`/`nudgeColumnWidth`, нормализация мусора и выхода за диапазон,
  round-trip через фейковый storage (graph auto и graph pinned) и откат к
  дефолтам на падающем/битом storage.
- `scripts/checks/marks.mjs` — паритет палитры марок renderer↔main, `validateMark`
  (плохой цвет/oid, длина и NUL заметки), атомарный `MarksStore` (изоляция по
  репозиториям, параллельные записи, чистка ключа, persist во временном каталоге).
- `scripts/checks/forge-url.mjs` — разбор всех форм remote URL, отказ на
  локальных/credential/неизвестных адресах, построение commit- и author-ссылок
  для GitHub/GitLab/Bitbucket, `pickRemoteUrl` (origin → upstream → любой фордж).
- `scripts/checks/diff-parser.mjs`, `conflict-parser.mjs` — разбор патча и
  маркеров конфликта, без запуска Git.
- `scripts/checks/intraline.mjs` — построчный дифф символов: реконструкция обеих
  сторон из сегментов, guard'ы длины и похожести, парность в хунке и в патче,
  строки-заголовки патча не парятся, паритет имён классов с `history.css`.
- `scripts/checks/worktree-summary.mjs` — деление статуса на три списка:
  путь в обоих списках, `paths` по путям, игнор вне счёта, мусор на входе, чипы
  и подпись, **паритет с `loadWorktree`** на настоящем `porcelain=v2` и сверка
  пяти строк его кода, паритет классов с `history.css`, и что `uncommitted`
  остался выбором, а не экраном.
- `scripts/checks/file-status.mjs` — бейдж статуса файла: нормализация
  `fileStatus`, паритет имён классов с `history.css` (каждый залит токеном
  марки), контраст `--bg` на каждой заливке `--mark-*` ≥ 3:1 в обеих темах.
- `scripts/checks/blame.mjs` — argv-билдеры (путь после `--`, не `:(literal)`),
  `parseBlamePorcelain` (таб в коде, boundary, previous, C-кавычки, NUL→binary),
  `mapLineBack`, и **на настоящем Git**: атрибуция при add/change/delete строк,
  `loadBlameBefore` (previous-цепочка, root, переименование), reverse blame
  A→B→C (удаление в C → B), Start=End guard, имена с пробелами/Unicode/дефисом.
- `scripts/checks/history-ops.mjs` — argv merge/cherry-pick/revert/reset/
  rebase/веток/тегов/конфликтов, валидация имён по git-check-ref-format,
  план rebase и применимость пунктов контекстного меню. Без запуска Git.
- `scripts/checks/history-ops-live.mjs` — **запускает настоящий Git**:
  конфликтующий merge, разрешение, continue и abort, взятие стороны целиком,
  cherry-pick, revert, `reset --hard`, интерактивный rebase с перестановкой,
  reword, squash и drop, конфликт внутри rebase, бинарный файл. Иначе
  недоказуемо главное: что rebase проигрывает **наш** план, а не собственный
  todo Git.
- `scripts/checks/stash.mjs` — **запускает настоящий Git**: список и его
  порядок, обе стороны стеша (tracked-дифф и дерево `^3`), дифф untracked-файла,
  отказ по устаревшему oid, apply/drop/branch и перенумерация индексов.
- `scripts/checks/bisect.mjs` — **запускает настоящий Git**: полный поиск на 12
  коммитах, седьмой из которых сломан, — и проверяет, что найден именно он;
  skip, чужие термины, reset и валидация argv.
- `scripts/checks/patch-builder.mjs`, `stage.mjs` — **запускают настоящий Git**
  во временном репозитории, в отличие от парсерных проверок. Иначе корректность
  патча недоказуема: единственное доказательство — что его принял
  `git apply --cached` и в индексе ровно выбранное. `stage.mjs` дополнительно
  проверяет unborn-ветку, стеш и pull/push против локального bare-репозитория,
  а для массовых действий — что `add --update` не трогает новые файлы, что
  untracked-каталог и имя с glob-символами доходят до индекса, что Unstage all
  не трогает рабочее дерево, и что конфликтный merge отвергает оба действия и
  переживает отказ (`MERGE_HEAD` на месте).
- `scripts/checks/repo-watch.mjs` — авторефреш: `isWatchedPath` (ref'ы/маркеры
  да, `index`/`*.lock` нет), `resolveGitDir` на настоящем temp-`.git` (каталог,
  `gitdir:`-файл, отсутствие) и **реальный `fs.watch`** — событие на смену ref'а,
  дебаунс одной пачки, молчание на `.lock`, `watch(null)` глушит.
- `scripts/smoke.mjs` — сквозная проверка окна M0/M1 (демо, sandbox, темы),
  включая перетаскивание разделителя мышью, стрелку с клавиатуры и сброс
  двойным кликом — измеряется настоящая ширина панели, не значение состояния.
  Список ключей моста в нём сверяется точно — новый метод preload обязан
  осознанно пройти через эту проверку (`watchRepository`, `onRepositoryChange`).
- `scripts/history-smoke.mjs` — сквозная проверка M2 на настоящем временном
  Git-репозитории: две страницы истории, слияние, annotated-тег, клавиатура,
  вкладки, дифф файла, рабочее дерево, отказ IPC на некорректных аргументах,
  а также цвет по возрасту: фикстура датирована задним числом (корни 2019 года,
  линейная история 45 дней, вершина — сегодня), проверяются ступени рампы на
  экране, переключение на цвета веток, легенда и то, что выбор переживает
  перезагрузку. Локальные марки: постановка из контекстного меню, выбор цвета и
  заметка в панели, подсветка строки, устойчивость к reload, снятие марки и три
  отказа IPC (плохой oid/цвет, чужой репозиторий). Построчный дифф символов:
  правка hello.txt на вершине даёт `.diff-seg-add` и `.diff-seg-del` в реальном DOM.
  Регулируемые столбцы: маркеры `Branch / tag`, `Commit message` и `Graph`
  тянутся шире, `--col-branch`/`--col-message`/`--graph-width` растут и
  переживают перезагрузку, двойной клик по `Graph` возвращает авторазмер.
  Авторефреш: коммит, сделанный внешним `git` уже после запуска приложения,
  появляется в графе сам, без кнопки Refresh.
- `scripts/ops-smoke.mjs` — сквозная проверка M4: контекстное меню мышью и с
  клавиатуры (Shift+F10), конфликтующий merge, редактор конфликтов с выбором
  строк и своим undo/redo, баннер, диалог подтверждения `reset --hard` с
  точным текстом команды, интерактивный rebase с перестановкой и reword,
  переименование вершины (индекс при этом не втягивается в коммит) и коммита
  внутри истории, отказ IPC на неверном режиме/имени/шаге/пути/oid/сообщении. Скриншоты новых экранов —
  `artifacts/m4-{menu,conflict,confirm,rebase,dark,light,menu-dark,menu-light}.png`.
- `scripts/blame-smoke.mjs` — реальный Electron: «Blame history» из меню файла,
  заголовок `путь at <sha>`, навигация строк с клавиатуры, «Blame before this
  change» (шаг в прошлое), Back/Forward, Reverse blame Start→End с «present at
  end» / «last present in», недопустимый диапазон с причиной, «Go to commit»
  возвращает в граф, Unicode-имя файла, **HEAD/индекс/дерево не изменились**,
  6 отказов IPC (плохой oid, traversal, чужой репозиторий, номер строки 0,
  ref с пробелом, абсолютный путь), обе темы 1000×640
  (`artifacts/blame-{dark,light}.png`).
- `scripts/browse-smoke.mjs` — пятый реальный Electron: экран веток (поиск,
  удаление слитой ветки, отказ на неслитой и `-D` через §6.5, upstream из
  списка remote-веток), удаление ветки на настоящем локальном bare-remote и
  публикация тега — оба с точным текстом команды, полный bisect до посаженного
  сломанного коммита, экран стешей с untracked-файлом, drop и pop, двенадцать
  видов неверного ввода IPC и обе темы. Скриншоты — `artifacts/m5-{branches,
  bisect,bisect-done,stash}*.png`.
- `scripts/worktree-smoke.mjs` — сквозная проверка M3: staging отдельных
  строк, unstaging, коммит, бейдж push и сам push против локального bare,
  массовые Stage all по каждой секции отдельно и Unstage all (индекс сверяется
  настоящим `git diff --cached`, новый файл после этого остаётся untracked, а
  не удалённым), отказ IPC на устаревшем отпечатке, traversal-пути и
  неизвестной секции. Снимки со свёрнутой консолью —
  `artifacts/m3-bulk-{dark,light}.png`. При таймауте печатает текст ошибки со
  страницы, а не только «локатор не найден».
- `scripts/app-identity.mjs` — имя и иконка приложения в Dock и меню macOS при
  запуске из исходников. Без упаковки macOS берёт их из запущенного бандла
  `node_modules/electron/dist/Electron.app`, поэтому `app.setName` не помогает —
  проверено отдельным мини-приложением. Лаунчеры `dev.mjs` и `start.mjs` правят
  `CFBundleName`, `CFBundleDisplayName` и `CFBundleIconFile` этого бандла через
  `plutil`. Шаг идемпотентен и переживает `npm ci`, потому что выполняется на
  каждом запуске. Он безопасен, пока ad-hoc подпись Electron не покрывает
  Info.plist (`Info.plist=not bound`); если покроет — шаг пропускается с
  предупреждением, а не ломает подпись. Упакованное приложение берёт имя из
  `build.productName` и этой правки не требует.

- `main/automation/engine.js` — `triggerPipeline({ event, ... })`: собирает
  контекст (ветка, изменённые/staged файлы, добавленные строки) **в main из
  самого git**, отбирает пайплайны события, проверяет условия, гоняет действия
  по порядку, стримит шаги, пишет запись в стор. `selectPipelines` пускает
  repo-пайплайн только если digest совпал и все его команды одобрены.
- `main/automation/actions.js` — диспетчер действий; процесс запускают только
  `command`/`custom`/`script` через `runStep`, остальные — чистые проверки.
- `main/automation/exec.js` — единственное место `spawn` не-git процесса;
  `shell: false`, журнал с `executable`, таймаут, отмена, cap вывода 1 МБ.
- `main/automation/discovery.js` — чтение `.git/hooks/*` (absent/twig/foreign) и
  `.twig/hooks.json` + `digestBytes`. Ничего не исполняет.
- `main/automations-store.js` / `main/automation-runs-store.js` — атомарные
  per-repo JSON по образцу `marks-store.js`.
- `renderer/src/features/automations/*.js` — чистые модули (см. выше). `*.jsx`:
  `AutomationsScreen` (список+редактор+логи), `PipelineEditor`, `ExecutionPanel`
  (оверлей и тело записи лога), `ExecutionLog`, `TrustPrompt`.
- `renderer/src/features/graph/HistoryWorkspace.jsx` — `runAutomation(event)`
  возвращает «можно продолжать»; `performGated(pre, post, run, success)`
  оборачивает мутации истории. Экран `automations` добавлен в `SCREENS`.
- `renderer/src/features/worktree/WorktreeScreen.jsx` — гейт pre-commit →
  commit-msg перед `createCommit`, post-commit после.
- `renderer/src/app/App.jsx` — гейт pre-push перед `runSync` push, свой оверлей.

UI/UX-скилл прочитан и выполнен перед M0; принятые/отклонённые рекомендации
в `design/TOKENS.md`. Новый экран требует повторного прогона скилла по брифу.

## Запреты

Не читать реальные репозитории через renderer; единственный запуск Git —
`main/git/exec.js`, `spawn('git', argv, { cwd, shell: false })` с журналированием.
Не запускать Git «временно» для заполнения макета: консоль не должна врать.
**Единственное санкционированное исключение из «только git» — автоматизации
(M6):** локальные процессы запускает `main/automation/exec.js`,
`spawn(exe, argv, { shell: false })`, всегда без шелла, с журналированием
(`executable`), таймаутом и отменой. `shell: true` запрещён где угодно; цепочку
команд выражают несколькими действиями, а не строкой. Конфиг из репозитория
(`.twig/hooks.json`) — недоверенные данные: не исполнять до явного включения
человеком через `TrustPrompt`. Ярлык действия не заменяет команду — точная
команда видна в редакторе, оверлее выполнения, консоли и trust-запросе.
Не давать renderer доступ к fs, process, ipcRenderer или произвольным каналам.
Не отключать sandbox/contextIsolation. Запрещены webviews и внешняя навигация.
Никаких сетевых запросов из приложения кроме Git, автоматизаций пользователя
(это его команды: `npm test` и т. п. могут ходить в сеть — это ожидаемо и
показано; сам код автоматизаций в сеть не ходит) и **обновления из
приложения** (см. запись «Обновление из приложения»): запрос к GitHub Releases
по нажатию кнопки и автоматически — через 5 с после запуска и раз в день; в
установленном приложении это по умолчанию включено (решение пользователя
2026-10-06), из исходников — Off, отключается в Settings → «Check
automatically» → «Only when I ask». Установщик
качается **только по нажатию** Update и только с `github.com/kitarasenka/twig/
releases/download/` (+ хранилище `*.githubusercontent.com`), принимается только
при совпадении размера и SHA-256 из релиза. **Сам по себе** 🌱 Twig ходит в сеть
только фоновым fetch и этой проверкой, и только после явного выбора в Settings —
никакой другой фоновой сети добавлять нельзя. MCP-сервер — не сеть: локальный
сокет в приватной папке, только по включению в Settings. Запись — только
`propose_commit`/`await_commit` (решение пользователя 2026-10-06): отдельный
переключатель, Off по умолчанию, ничего не меняется без кнопки человека в окне.
TCP-порт и другие инструменты записи/команд без отдельного решения пользователя
не добавлять.
В dev только localhost Vite.
Никаких внешних шрифтов/изображений. Цвета только из TOKENS.md.
Без подписей и телеметрии. Второе санкционированное исключение из «только git»
— `main/updater.js`: hdiutil/ditto/plutil/codesign/xattr через `runStep` (без
шелла, в журнале) и отсоединённый перезапуск — `/bin/sh -c <константный
RELAUNCH_SCRIPT>` с pid и командой позиционными аргументами (данные в текст
скрипта не подставляются). Не трогать другие модули.

## Проверки M0–M4

Проверено 2026-09-05 на macOS arm64 / Node 20.20.0 / git 2.54.0:
- `npm test` — 13 проверок зелёные: ESLint, foundation, `status-parser`/
  `git-exec`/`history`/`refs`/`commit`/`graph`/`diff-parser`/`patch-builder`/
  `stage`/`conflict-parser`/`history-ops`/`history-ops-live`. `graph.mjs`
  прогоняет раскладку дорожек на 100k линейных коммитов (~70 мс) и проверяет,
  что видимое окно строк ограничено.
- `node scripts/worktree-smoke.mjs` (часть `npm run test:smoke`) — третий
  реальный Electron: выбор строк в диффе и staging только их, unstaging,
  коммит из окна сообщения, бейдж расхождения и push против локального
  bare-репозитория, отказ IPC на устаревшем отпечатке диффа, traversal-пути и
  пустом сообщении. Скриншоты — `artifacts/m3-{dark,light}.png`.
- `npm run build` — preload + production renderer, без предупреждений.
- `node scripts/smoke.mjs` — реальный production Electron, демо M0/M1:
  sandbox/bridge (актуальный список каналов), выбор и клавиатура, табы,
  фильтр, консоль, тёмная/светлая тема, сохранение темы при reload,
  ширина 1000 px, блокировка сети.
- `node scripts/history-smoke.mjs` (часть `npm run test:smoke`) — второй
  реальный Electron с временным настоящим Git-репозиторием: root-коммит,
  ветка, merge с двумя родителями, 259 линейных коммитов, annotated-тег,
  untracked-файл. Проверены обе страницы истории, открытие по клику,
  клавиатура (стрелки), переключение вкладок между репозиториями, дифф файла,
  экран рабочего дерева, переход по ссылке на ветку, отказ IPC на
  отрицательном `skip`/незарегистрированном id/невалидном oid/traversal-пути,
  обе темы и компактная ширина без горизонтального скролла. Скриншоты —
  `artifacts/m2-{dark,light,compact}.png`.
- `node scripts/ops-smoke.mjs` (часть `npm run test:smoke`) — четвёртый
  реальный Electron: контекстное меню правой кнопкой и с клавиатуры,
  конфликтующий merge, редактор конфликтов (выбор строк с обеих сторон, порядок
  сторон, свой undo/redo), баннер с блокировкой Continue до разрешения,
  подтверждение `reset --hard` с точным текстом команды и проверкой, что отмена
  ничего не делает, интерактивный rebase с перестановкой и reword — сверен
  реальный `git log` после него, отказ IPC на пяти видах неверного ввода.
  Скриншоты — `artifacts/m4-*.png`.
- `node scripts/smoke.mjs --dev` — тот же M0/M1-прогон через Vite; HMR работает.
- Визуальный обзор скриншотов M4: меню, редактор конфликтов и диалог rebase
  просмотрены в обеих темах. По итогам обзора исправлено: меню открывалось без
  фокуса (замер идёт при `visibility: hidden`, а скрытый элемент не принимает
  `.focus()`), диалог rebase уезжал за край базовой ширины 480 px, разрушающий
  пункт меню не отличался от остальных. Снимок редактора конфликтов делается со
  свёрнутой консолью — это та высота, которую он реально получает в работе.
- Визуальный обзор скриншотов M2: плотность строки, бейджи веток/тегов,
  раскладка дорожек и правая панель совпадают с референсом `PROMPT.md` §1 в
  обеих темах; контраст токенов по-прежнему проверяет `foundation.mjs`
  (палитра M2 не менялась).
- `git diff --check` — чисто. Windows/Linux физически не запускались; не считать
  наличие кроссплатформенных путей и хоткеев проверкой нативных сборок.

Аудит безопасности: main проверяет sender/frame/аргументы IPC; file URL декодируется
и проверяется через path.relative (включая traversal), внешние схемы отсекаются,
renderer не видит Node. M4 не запускает Git вне `exec.js`; `history-ipc.js`,
`worktree-ipc.js` и `history-ops-ipc.js` резолвят id репозитория только по уже
сохранённому и проверенному списку — произвольный путь из renderer недостижим.
Имена веток и тегов проходят через `validateRefName` (git-check-ref-format) и
идут в argv после `--`, так что имя `--force` остаётся именем; это закреплено
тестом. Ошибка валидации всегда **отклоняет** IPC-запрос, а не превращается в
ответ «не получилось»: иначе заведомо неверный вызов выглядел бы как рабочий —
поймано сквозной проверкой, не ревью. Файл конфликта резолвится через
`path.resolve` + `path.relative` внутри рабочего дерева, содержимое пишется
только после сверки mtime и размера. Переменные окружения редакторов ставятся
на один запуск и не могут перекрыть `GIT_TERMINAL_PROMPT`, `GIT_ASKPASS` и
`ELECTRON_RUN_AS_NODE`, которые `exec.js` применяет последними. `commit.js`,
`worktree.js` и `stage.js` валидируют oid (hex 40/64) и путь файла (без `..`,
без ведущего `/`, без NUL) и передают путь как `:(literal)<path>` после `--`,
так что имя, похожее на флаг или glob, остаётся именем. Содержимое патча в
main из renderer не приходит вовсе — только отпечаток и индексы строк.
Сообщение коммита и патч идут в Git через stdin, не через argv и не через
временный файл, и в журнал попадает только их размер. Парсеры
(`history-parser.js`, `refs.js`, `diff-parser.js`) отвергают некорректный
ввод статической ошибкой без утечки данных репозитория — покрыто тестами.
Из разрушающего доступны `push --force-with-lease` (голый `--force` не
предусмотрен ни одним путём кода, это закреплено тестом) и `reset --hard` —
последний только через диалог §6.5 с точным текстом команды. `branch -D` в
IPC не выведен вовсе.
Аудит производительности: подписки снимаются, переключение вкладок сохраняет DOM,
нет таймеров опроса и запросов/N+1. Журнал хранит в памяти максимум 2000 записей.
История грузится страницами (`--max-count`/`--skip`), виртуализация рендерит
только видимое окно строк; `graph.mjs` подтверждает линейный, не квадратичный
рост раскладки дорожек на 100k коммитов. Живой прогон таких объёмов через
Electron не делался — `history-smoke.mjs` использует 259 коммитов, этого
достаточно для проверки логики пагинации, но не для профилирования UI.
Рабочее дерево читается одним `git status` на весь список (не по файлу) и
одним `git diff` на открытый файл; расхождение для бейджей считается из
`for-each-ref`, без сетевого вызова. Дифф рендерится целиком, без
виртуализации: на файле в десятки тысяч изменённых строк это будет заметно —
предел не измерялся, ориентир — `content-visibility: auto`. То же относится к
редактору конфликтов (файл целиком в textarea, потолок 5 МБ) и к плану rebase
(до 1000 строк без виртуализации; число выбрано с потолка). Состояние
операции — это чтение нескольких мелких файлов плюс один `git status`, оно
запрашивается по событию, а не по таймеру.

Уроки запуска: top-level `await app.whenReady()` блокирует готовность ESM-приложения;
использовать `.then(...)`. Лаунчеры очищают `ELECTRON_RUN_AS_NODE`, которую может
наследовать среда разработки, иначе Electron стартует как Node, без окна.

## Визуальное оформление 🌱 Twig

Пользователь выбрал оригинальный логотип `design/twig-logo.png`. Его исходные
байты сохранены; для UI приготовлена уменьшенная копия 128 px, для ОС — PNG
1024 px, ICNS и ICO в `build/`. Перерисовки нет. Воспроизведение производных
файлов описано в `design/ASSETS.md`. `BrowserWindow.icon` и macOS Dock используют
эти файлы; electron-builder получает пути к платформенным иконкам из package.json.

Палитра TOKENS.md и CSS синхронно обновлены: лесной зелёный, лаймовый, мятный,
кремовый; светлая тема затемняет подписи. Семантические токены дорожек:
`--lane-mint`, `--lane-cream`, `--lane-leaf` вместо старых названий цветов.
Контраст всех текстовых токенов со всеми поверхностями проверяет foundation check.
Логотип присутствует в шапке, на пустой вкладке и в favicon.

Визуальный прогон: production-сборка и Electron smoke прошли на macOS; обе темы
просмотрены на снимках. Smoke завершает CSS-переходы перед снимком, чтобы не
зафиксировать промежуточную смесь тем. Форматы ICNS/ICO созданы, но нативная
упаковка/запуск Windows и Linux по-прежнему не проверены (M5).
Аудит визуальных правок: локальные растровые ресурсы, уменьшенная UI-копия;
новых IPC-каналов, сетевых запросов, слушателей и таймеров нет.
