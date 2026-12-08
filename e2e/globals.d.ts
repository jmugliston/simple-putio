// `chrome` is only used inside `serviceWorker.evaluate()` callbacks, which run
// in the extension's service worker, not in Node.
declare const chrome: typeof import('wxt/browser').browser
