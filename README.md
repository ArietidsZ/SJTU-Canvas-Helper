# Canvas Helper · WebView checks

**[Account switch](https://github.com/Okabe-Rintarou-0/SJTU-Canvas-Helper/pull/139) · [Graph & downloads](https://github.com/Okabe-Rintarou-0/SJTU-Canvas-Helper/pull/140) · [Local preview](https://github.com/Okabe-Rintarou-0/SJTU-Canvas-Helper/pull/141)**

The three changes applied cleanly in that order on `cea8580b`. On the combined tree, **452 tests in 62 files** passed, then the production UI completed the account-switch scenario below. TypeScript and the Vite build passed. Windows · Chromium 160 · synthetic data only.

## Account switch

| Try this | Observed |
| --- | --- |
| Start a token test for Default, then switch to an empty account | The previous form disappears. The late answer doesn't fill in the new account's name or token. |
| Switch from setup to Study and edit the token | One save bar names Study, even on another settings tab. Only Study gets a write. |
| Switch back, simulate a failed switch, retry, then delete Study | Default retains its token and dark theme. Study retains its edit until deletion. Default is active at the end. |

<img src="canvas-account-dirty.png" alt="The settings save bar identifies Study and its unsaved edit" width="720">

[Dark theme](canvas-account-dark.png) · [Setup](canvas-new-account.png) · [740 px setup](canvas-new-account-narrow.png)

Build [bc58e984](https://github.com/ArietidsZ/SJTU-Canvas-Helper/commit/bc58e984b95a0a18663119cea3ad99604adef233) with the project's usual frontend build command. In a separate directory containing [switch-accounts.cjs](switch-accounts.cjs):

```sh
npm install --no-save playwright@1.66.0
npx playwright install chromium
node switch-accounts.cjs /path/to/SJTU-Canvas-Helper/dist
```

The script serves the built files from `canvas.test` via Playwright interception, blocks other page requests and implements the Tauri calls in memory. It asserts `writes: ["Study"]` and `owner: "Default"`. This exercises a single WebView.

## Graph and downloads

On [248c1484](https://github.com/ArietidsZ/SJTU-Canvas-Helper/commit/248c148444e4c37eeb3785142a9aa028dd67e7ab), run `npx vitest run src/components/relationship_graph.test.tsx`. A delayed resize cannot touch the old graph after remount. For the two critical file outcomes, in `src-tauri`:

```sh
cargo test --locked test_invalid_download_responses_preserve_destination
cargo test --locked test_cancelled_download_does_not_publish
```

These tests exercise local responses and temporary files. See [download tests](https://github.com/ArietidsZ/SJTU-Canvas-Helper/blob/248c148444e4c37eeb3785142a9aa028dd67e7ab/src-tauri/src/client/video.rs) and [platform runs](https://github.com/Okabe-Rintarou-0/SJTU-Canvas-Helper/pull/140/checks). The non-blocking LLVM coverage merge failed after the tests on #139 and #140.

## Preview

On [3c100d41](https://github.com/ArietidsZ/SJTU-Canvas-Helper/commit/3c100d4137d7cb80869975d6efcc459a6417f569), run `npx vitest run src/components/__tests__/preview_modal_lifetime.test.tsx`. Two uses of a document in the same preview share one conversion; each new attempt gets its own lifetime. Dismissing a preview releases its own URLs even if conversion completes late. [Mock converter tests](https://github.com/ArietidsZ/SJTU-Canvas-Helper/blob/3c100d4137d7cb80869975d6efcc459a6417f569/src/components/__tests__/preview_modal_lifetime.test.tsx).
