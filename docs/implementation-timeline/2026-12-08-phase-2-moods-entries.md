# 2026-12-08: Phase 2, moods and journal entries

## Built

- **API:** `/moods` (list with entry counts, create, edit, archive, reorder; delete is refused), `/entries` (CRUD, date range, mood, tag and text filters, pagination), `/tags`. Every query filters by the signed-in user; another user's entry or mood is a 404.
- **Master Mood Category page:** add, edit, archive and restore moods, and reorder them with up and down buttons, which work from the keyboard.
- **My Daily Journal:** a list with search, mood, tag and date filters kept in the URL, and Newer and Older pages. "Write today's entry" opens the editor with the cursor in the text box, so starting an entry takes one click.
- **Editor:** saves every 5 seconds while there are unsaved changes, plus Ctrl or Cmd+S, and when you leave the page (with keepalive, so the request finishes after the tab closes). A status line shows saved, saving, unsaved or error. A new entry is created on its first real change, then its URL switches to the entry's id without remounting the editor.
- **Tests:** `apps/api/test/journal.test.js`, 21 tests. Together with the auth tests, 31 of 31 pass.

## Decided

- Several entries per day are allowed (no unique constraint), and future dates are not blocked.
- Lists return a 220-character `excerpt`, so long entries don't bloat the list payload.
- An archived mood stays on its entries and still shows in their editor, but can't be picked for a new one.
- Empty `content` is accepted, so the API also allows a draft that has only a mood. The client doesn't create an entry until something is filled in.

## Fixed during verification

- LIKE escaping: a heredoc dropped a backslash, so `escapeLike` produced the literal text `${ch}`, and a search for "100%" found nothing. The test only checked for zero matches, so it missed this. It now checks that `%` and `_` are matched literally.
- The exit flush marked changes as saved before the server confirmed. If it failed, for example when a page hidden on a phone was later restored, autosave stopped retrying. It now counts a change as saved only after the server confirms it.
- Typing or pasting "a,b" created a single tag `a,b`. Commas now split tags on input as well as on keypress.
- The confirm-delete step lost keyboard focus. It now focuses "Keep it". On narrow screens the add-mood form moved before the list visually but not in focus order, so the reordering was removed.
