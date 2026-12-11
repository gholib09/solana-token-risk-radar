# Independent QA

## Offline contracts and math

Run from the repository root with Node.js 22+ (no dependencies, keys, wallet, or network):

```sh
node --test tests/*.test.mjs
```

The contract tests inject synthetic provider HTTP responses into the **real request handler**;
math tests independently derive expected values. Test-only balances, prices and identifiers
in `tests/upstreams.mjs` are not financial observations, production fallbacks, screenshots
or judging evidence. Nothing in the application imports this fixture.

## Optional real-browser smoke test

Where Playwright and its Chromium browser are installed:

```sh
node tests/browser-smoke.cjs
```

If using an existing compatible Chromium build, set the optional `RADAR_BROWSER_BIN` to
its executable. Playwright is an optional **QA harness**, not a production dependency.
The script starts and stops the real app on a local ephemeral port, using actual free
provider requests for USDC. It verifies opt-in on a deep link, invalid-input behavior,
desktop and mobile overflow, data-source coverage labels, JSON export consistency, privacy
page availability, and back/forward. PNGs are saved in a fresh temporary directory.
Refetching the same mint can reuse the backend's short-lived cache.

Live coverage depends on upstream access, throttles and freshness. A browser pass means
the UI successfully handled a real report; it does **not** certify a token or imply that
every metric was available. No screenshot uses an offline test fixture.
