# simple put.io

A small Chrome extension for [put.io](https://put.io/): browse and manage your files, watch transfers, and send links to put.io from any page.

Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/simple-putio/ndplpdcmieejddbajolphphlbgfgjmho).

## Features

- **Send to put.io**: right-click a link or magnet, or select text that contains magnets/URLs, and send them all to put.io (into a folder of your choice).
- **Files**: browse folders, create, move and delete files, download single files, zip folders, and generate shareable download links.
- **Transfers**: progress, speed and ETA; cancel, retry, stop seeding and clear finished transfers.
- **Toolbar badge**: active/completed transfer counts, refreshed in the background.
- **Settings**: default save folder, refresh intervals, badge mode and notifications.
- Light and dark themes (follows your system), and full keyboard support.

## Privacy & security

- Your put.io access token is stored only on this device (`chrome.storage.local`), and is sent to `api.put.io` in the `Authorization` header only, never in URLs.
- Download links are created by put.io's download-links API and do **not** contain your token, so they are safe to paste into a download manager or share.
- The extension only talks to `https://api.put.io`. Log out at any time from the account menu.

## Development

Requires Node.js 22+ and [pnpm](https://pnpm.io/) (the version is pinned in `package.json`).

```sh
pnpm install
pnpm dev        # launches Chrome with the extension loaded and hot reload
```

An unpacked extension gets a different ID from the store version, so put.io's OAuth redirect will not match it. For local development, create a `.env` file with a token from [app.put.io/oauth](https://app.put.io/oauth):

```sh
VITE_ACCESS_TOKEN=XXXXXXXX
```

This token is only used by `pnpm dev`; builds and tests ignore it, and `pnpm check:build` fails if it ever ends up in the bundle.

### Scripts

| Command            | Description                                   |
| ------------------ | --------------------------------------------- |
| `pnpm dev`         | Run in development mode                       |
| `pnpm build`       | Production build in `.output/chrome-mv3`      |
| `pnpm zip`         | Build a zip for the Chrome Web Store          |
| `pnpm check:build` | Scan the build for leaked tokens              |
| `pnpm test`        | Run the tests (`test:coverage` for coverage)  |
| `pnpm e2e`         | Build, then run the end-to-end tests          |
| `pnpm screenshots` | Regenerate the images in `assets/screenshots` |
| `pnpm typecheck`   | Type-check with TypeScript                    |
| `pnpm lint`        | Lint with ESLint                              |
| `pnpm format`      | Format with Prettier                          |

### Project layout

```
src/
  entrypoints/   popup, options page and background service worker (WXT)
  features/      files, transfers and account UI with their data hooks
  lib/           put.io API client, auth, storage, badge and link parsing
  app/           providers shared by the popup and options page
  ui/            design-system primitives (buttons, dialog, toasts…)
```

Built with [WXT](https://wxt.dev/), React, TanStack Query and Tailwind CSS.

### End-to-end tests

The Playwright tests in `e2e/` load the production build into Chromium and drive the real popup, options page and service worker. No put.io account is needed: every request to `api.put.io` is answered by an in-memory fake (`e2e/mock/putio.ts`) that keeps state between calls, and all other network traffic is blocked.

```sh
pnpm e2e:install  # once: download Chromium
pnpm e2e          # build and run headless
pnpm e2e:ui       # build and open Playwright's UI mode
```

Tests start logged in with a fake token; use `test.use({ loggedIn: false })` to start logged out. Seed or inspect the fake account through the `putio` fixture (`putio.state`, `putio.callsTo(path)`, `putio.failNext(path, …)`).

### Releases

Releases are automated with [semantic-release](https://semantic-release.gitbook.io/) from [Conventional Commits](https://www.conventionalcommits.org/). Work happens on short-lived branches merged into `main` through pull requests. Merging a `feat`, `fix` or `chore` commit (or a breaking change) publishes a release: the zip is attached to the GitHub release and submitted to the Chrome Web Store, where it waits to be published from the dashboard. Other types, such as `ci`, `docs`, `test` and `build`, don't release.

## Screenshots

### Files

![Extension showing files](https://github.com/jmugliston/simple-putio/raw/main/assets/screenshots/open-files.png)

### Transfers

![Extension showing transfers](https://github.com/jmugliston/simple-putio/raw/main/assets/screenshots/open-transfers.png)

### Settings

![Extension settings](https://github.com/jmugliston/simple-putio/raw/main/assets/screenshots/settings.png)

### Send to put.io from the context menu

![Context menu](https://github.com/jmugliston/simple-putio/raw/main/assets/screenshots/context-menu.png)
