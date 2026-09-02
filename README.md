# Playwright QA Portfolio

[![Playwright Tests](https://github.com/TyrekePitter/playwright-qa-portfolio/actions/workflows/playwright.yml/badge.svg)](https://github.com/TyrekePitter/playwright-qa-portfolio/actions/workflows/playwright.yml)

Automated browser tests written in TypeScript with Playwright. This repo is a
work in progress — the sections below describe what is actually built and
verified today, not what is planned.

**Current state:** two browser suites. Authentication flows against a public
demo store, and a Streamlit application I built and architected. CI runs the
first across chromium, firefox and webkit on every push. No `waitForTimeout`
anywhere, and there won't be.

## Running it

```bash
npm install
npx playwright install
npm test
```

## Coverage

**Browser E2E — authentication flows against saucedemo.com**

Nine tests covering the happy path and every failure path: locked-out user,
wrong password, nonexistent user, and three empty-field permutations. Assertions
are on exact error text rather than styling, because all four visual error
signals (red underline, ✕ icon, red labels, banner) can change without the
behavior changing. Text is the contract.

Two of the nine pin behavioral properties that came out of a manual exploration
session, not out of reading the page source:

**No user enumeration.** A nonexistent username and a real username with the
wrong password return an identical error string. That sameness is a deliberate
security property — differing messages would let an attacker harvest valid
usernames by watching which error comes back, which is the reconnaissance step
before credential stuffing. A developer improving the error copy would split
them and open that channel without noticing. This test fails the moment that
happens.

**Validation precedence.** An empty username submitted with a password filled
in still reports the username as required, so the validator short-circuits on
username and never evaluates the password. A separate test proves empty input
is rejected; this one proves the *order*. A refactor to a collect-all-errors
validator leaves every other test green and breaks only this one.

**Browser E2E — a Streamlit application I built and architected**

Fifteen tests against the local UI of a paper-trading system I wrote in
Python. Testing an application whose internals I designed is a different
exercise from testing a demo store: the failures are mine, and diagnosing
them means reasoning about the framework's render model rather than
guessing at someone else's markup.

These tests are excluded from CI by design, as a separate Playwright
project with its own `testDir`. A CI runner has no Python environment, no
service, and no credentials to stand the application up. Excluding them
with an environment-conditional ignore would have reported green on tests
that never executed; a separate project fails visibly instead. The CI badge
above covers the saucedemo suite only; these tests are not included in it.

This repo covers the browser layer. The application's own unit and
integration coverage, 46 pytest tests with no network dependency, is not
published.

## Locator strategy

Test IDs, via `getByTestId` with `testIdAttribute: "data-test"`.

Playwright's own documentation ranks role-based locators above test IDs, and
that ranking is right in general. It does not survive contact with this DOM:
`<input type="password">` has no implicit ARIA role, so `getByRole("textbox")`
cannot reach the password field. Verified against the live DOM before choosing.
Saucedemo publishes `data-test` as an automation contract, so the rule bent to
the application rather than the reverse.

## Verification notes

Two moments worth recording, because a passing suite proves less than it looks
like it does.

**A config change proved itself by failing.** Setting `testIdAttribute` turned
the existing smoke test red across all three browsers with `element(s) not
found`. That failure *was* the proof the setting had taken effect — if it
hadn't, the smoke test would have stayed green and told me nothing. One-word
fix, back to green. Red → change → green is a stronger read than green alone.

**A one-character mutation discriminated.** In the saucedemo suite, deleting a character from an
expected string (`Username` → `sername`) turned exactly three cases red and
left 33 green. Predicted before the run, matched exactly, and matched for the
stated reason. An all-red result would have meant the tests were coupled;
all-green would have meant they weren't asserting.

## Debugging write-up: a flaky assertion against a Streamlit UI

**Root cause.** Streamlit serves one session per connection and re-runs its
script for each. Running this project's tests across four parallel workers
starved the server, and what starvation delays first is the widget layer —
widgets are committed to the DOM in a later stage than static markdown
output. Tests asserting on widget content fail with `element(s) not found`
while the page around them looks fine.

**How that was established rather than guessed.**

The first symptom was 1 passed and 15 failed at four workers. Four runs
isolated it — same commit, same application, same locators:

| Run | Configuration | Result |
|---|---|---|
| 1 | 4 workers, full project | 1 passed, 15 failed |
| 2 | 1 worker, headed, single test | 1 passed |
| 3 | 1 worker, headless, single test | 1 passed |
| 4 | 1 worker, full project | 6 passed, 10 failed |

Runs 2 and 3 eliminate display mode. **Run 4 is the one that matters:**
dropping to a single worker did not produce a green suite. It moved the
result from 1 passing to 6, isolating concurrency as the cause of that
difference — and exposed a second, unrelated defect underneath it,
navigation radios present in the DOM but hidden by CSS. Two independent
problems were stacked. Only the controls separated them, and a fix that had
gone straight to green would have concealed the second one.

Two reads then discriminated *what kind* of failure this was. The
accessibility snapshot at failure contained a single node — a banner. Not
an empty page and not the application: a header shell. That is what
separates a page problem from a locator problem, and it is the artifact I
would open first again.

Repeating the failure later against an already-warm server produced a
milder version, and a sharper snapshot. **Present:** the sidebar heading,
"Mode: PAPER", the navigation label, the banner, both `h1` elements, the
Alpaca status box, a complete six-row table. **Absent:** every metric
container and every navigation radio. Everything present is static markdown
output; everything absent is a widget. That partition is the finding.

The trace from that run confirmed the timing. It captured the retry, which
*passed* — the more informative artifact, as it turned out: the assertion
started at 1.3s and ran 4.0s against a 5000ms budget. One second of margin
on a successful run. The filmstrip is blank to roughly 2.0s and complete
only past 5.5s. Twenty-five network requests, none failing. Nothing was
erroring; it was late.

**Fix.** One worker for this project. It costs about fifteen seconds
against a suite that would otherwise report green on a page that never
rendered. Rejected: raising the assertion timeout, which moves a threshold
without addressing the cause and buys silence rather than information — the
next regression would arrive as a slower pass instead of a failure; and
`waitForTimeout`, which is not used anywhere in this repo.

**Verification.** 15 passed at one worker; 1 flaky and 14 passed with the
constraint removed; 15 passed again when restored. Separately, in the Streamlit suite, deleting one
character from an expected string turned exactly one case red and left
fourteen green — the count, which tests would survive, why, and the failure
class all predicted before the run and all matched.

Two limits, stated rather than smoothed. Traces are written only on retry
and this project runs at zero retries, so the first pass had no trace and
one was forced deliberately afterward. And a `workers` key inside a
`projects[]` entry is not a documented Playwright project option — I
predicted it was inert, commenting it out released the count from 1 to 4,
and that falsified the prediction. The key is live. Why it is live is
unverified against the type definitions and is recorded here as unverified
rather than explained away.

### A silently ignored CLI flag

Before editing any configuration I tried to raise the worker count from the
command line, passing `--workers=4`. Twice. Both runs reported fifteen
passed, a plausible duration, and no errors. Both also printed "using 1
worker" in the header, which was the only indication the flag had been
ignored.

A silent flag failure that returns a green suite and a believable runtime
is indistinguishable from success unless the header line is read. This is
the second silently overridden CLI flag in this repo; the first involved
`--testDir`.

## Stack

Playwright, TypeScript, `tsconfig` strict mode. Chromium, Firefox, WebKit.

## Not built yet

API tests are Weeks 4-6. This README will say so until they exist.