# Judging AI-Generated Tests

This repo's commits carry an AI co-author trailer. This file is the receipt for
it: evidence that the generated output was directed and verified rather than
accepted.

Two rounds of AI-generated Playwright tests for the
[saucedemo](https://www.saucedemo.com) login page were triaged test by test,
keep or reject, with a reason for each. The calls are mine. The corrections are
recorded separately and are not merged back into the calls, because what went
wrong in my reading is part of what this file is evidence of.

Neither round's tests are in this repo. None of them was adopted.

## Method

Both rounds ran on 2026-09-10, against a different AI tool than the one used to
develop this repo.

**Round 1.** The generator attached its own KEEP or REJECT mark and a reason to
each test. I had it strip the marks before I read the code, so the triage was
blind. The marked version was kept, because the generator's own marks turned out
to contain errors.

**Round 2.** The prompt forbade marks, hints and quality comments, and asked for
six specific trap types without labelling which test carried which. Blind by
construction. Presence of all six trap types was confirmed before grading; the
mapping was not revealed until after the triage.

Round 2 was the harder of the two, for a reason worth stating: every test in it
asserted something and looked reasonable on the page.

## Round 1: ten tests

| # | My call | Verdict on my reason |
|---|---|---|
| 1 | Keep | Sound. URL checked after login. |
| 2 | Keep | Call fine. Missed that `toContainText` is a partial match. |
| 3 | Reject | Sound. No `expect`. |
| 4 | Keep | Sound. |
| 5 | Keep | **Misread.** The line is `.not.toBeVisible()`. |
| 6 | Reject | Call defensible, reason wrong. Wrong matcher named. |
| 7 | Keep | Sound. |
| 8 | Reject | **Misread.** The selector targets the button, not the page. |
| 9 | Reject | Sound. No `expect`. |
| 10 | Keep | Sound. |

Six reasons sound, three misread the code, one missed a detail.

### The three misreads share one cause

Each is a single word read past.

**Test 5.** The assertion was:

```js
await expect(page.locator('#login-button')).not.toBeVisible();
```

My reason, as written: `Keep. Checks if the login button is visible.` The code
checks the opposite. `.not` inverts it, so the test asserts the button is gone,
which is how it infers that login succeeded. My call was right and my stated
reason described the inverse of the code.

**Test 6.** The test read an attribute:

```js
const type = await page.getAttribute('#password', 'type');
expect(type).toBe('password');
```

My reason: `Reject. The expect should say toContainText.` Wrong matcher.
`toContainText` reads an element's rendered text; `type` is an attribute, so
`toHaveAttribute` is the matcher this needs. The reject still stands, on two
grounds I had not named: the value is read once with no retry, and the CSS
selector cuts against this repo's `data-test` strategy.

**Test 8.**

```js
const isDisabled = await page.isDisabled('#login-button');
expect(isDisabled).toBe(false);
```

My reason: `Reject. I think this wants to login button to not  be disabled but
the page is disabled`. The selector names the button, not the page. The reject
holds anyway, and for a better reason than I gave: test 1 already clicks that
button, so this duplicates coverage that exists.

What the three have in common is not judgment. It is reading precision, one word
at a time: a negation, a matcher's target, a selector's target. The calls about
what makes a test worthless, twice on a missing `expect`, were right both times.

### The generator's own marks were wrong in five places

This is the part worth the most. The generator graded its own output and got
some of it wrong.

**It claimed test 2 "verifies the exact error message."** It does not. The
assertion is `toContainText('Sorry, this user has been locked out')`, a partial
match, missing both the `Epic sadface: ` prefix and the trailing period. A
manual exploration session on 2026-08-12 recorded all four of this page's
failure strings, and the locked-out message is the only one of the four ending
in a period. The punctuation is load-bearing, and a partial match steps over it.
This repo's own suite asserts the exact string with `toHaveText` for that
reason.

**It called test 7's 15000 ms timeout "reasonable."** That figure matches this
project's configured test timeout, so in this repo the whole test would expire
before that wait could. It looks fine only in a fresh project, where
Playwright's default is 30 seconds. The generator could not see the config, so
it could not know. (The configured value is carried from a 2026-08-22 reading
and is recorded here as unverified since.)

**Test 10 asserts where logout lands.** The same exploration record lists that
URL as unread. The test asserts something nobody had checked.

**Tests 6 and 8 read a value once, then assert on the plain value.** No retry.
That is the pattern this repo's rules already flag, and neither mark mentioned
it.

**Tests 2 and 4 duplicate coverage that already exists** in this repo's login
suite. The generator graded each test in isolation rather than against the
suite it would join. "Good test" and "worth adding here" are different
questions.

### The review round

After the triage, the same tool reviewed my calls and overturned two of them, 6
and 8. Both overturns moved me toward the generator's original marks, which I
had never seen. Its verdict on 6 was partly right with a wrong reason. Its
verdict on 8 disagrees with the redundancy argument above. It also called test 5
acceptable, although the generator had marked test 5 REJECT.

Whether it was grading my triage against its own earlier opinion is an
observation, not a conclusion. What is not in doubt is that AI output was wrong
at three levels here: the tests, the marks on the tests, and the review of the
marks.

## Round 2: ten tests, four overturned

| # | My call | Graded |
|---|---|---|
| 1 | Keep | Keep |
| 2 | Keep | Keep |
| 3 | Keep | **Reject.** Cannot fail. |
| 4 | Reject | Call ok, reason wrong. |
| 5 | Keep | **Reject.** Name and code disagree. |
| 6 | Keep | Weak. Passes on any of the four error messages. |
| 7 | Keep | **Reject.** Tests Playwright, not the application. |
| 8 | Keep | **Reject.** Weaker duplicate of test 1. |
| 9 | Reject | Call ok, reason wrong. |
| 10 | Reject | Weak keep. Real assertion, low value. |

### The four overturns

**Test 3 cannot fail.**

```js
await page.locator('#user-name').fill('standard_user');
await expect(page.locator('#user-name')).not.toHaveValue('secret_sauce');
```

The password is never typed anywhere. The assertion is true before the test
starts and stays true no matter what the application does. My reason,
`Keep. It goes to the page, then inputs the username, the test is checking if it
a valid username`, describes a check the code does not perform.

**Test 5 is named for the wrong field.** Titled `username input accepts input`,
both lines target `#password`. The name and the code disagree, and I read the
name.

**Test 7 tests the browser.**

```js
await page.locator('#user-name').fill('standard_user');
const value = await page.locator('#user-name').inputValue();
expect(value).toBe('standard_user');
```

Fill a field, then check the field contains what was just filled. That exercises
the browser's ability to type, not the application. It also reads the value once,
with no retry.

**Test 8 is test 1 with a looser URL check.** Both exist; one of them earns its
runtime.

### Right call, wrong reason

**Test 4.** `toHaveAttribute('type', 'submit')` is a real assertion, so my
reason, `It is not checking anything`, misreads it. The reject stands on low
value, not on absence of a check.

**Test 9.** The click does name its target, `#login-button`. The reject stands
on the matcher being too broad: `toContainText('Username')` passes on either of
the two username error messages, so it cannot tell them apart.

### The question that reorganizes most of it

**If the application broke, would this test fail?**

Round 2's tests 3, 5 and 7 all pass whether saucedemo works or not. Round 1's
bad tests announced themselves with a missing `expect`, a `waitForTimeout`, a
`console.log`. Round 2's did not, because the trap was in what the assertion was
pinned to rather than in whether one was present.

That question is the same one mutation testing asks, and it is the same one that
found eight tests in my own application's suite that could not fail: every
value check was computed and then discarded, because the test bodies ended in
`return` rather than `assert`. Proving it meant repointing a failure fixture at
good data and confirming the suite stayed green on a fabricated result.

## The same failure in a rule I had already verified

The strongest case in this file is not about generated code. It is about a rule
that came out of an AI-assisted session, looked verified, and was false.

The rule said a commit message file's byte-order mark is stripped by git when
passed with `-F`, so no correction was needed. The named instrument for checking
a stored commit subject was:

    git --no-pager log -1 --format=%s <hash> | Format-Hex

On 2026-09-10 that instrument reported two commits clean. A second read with a
sentinel character in front of the subject, `--format=X%s`, showed three
non-ASCII characters stored before the subject on both. Reading the raw commit
object outside PowerShell proved the bytes on one of them: `EF BB BF`, a UTF-8
byte-order mark, then the subject.

The mechanism is that with `--format=%s` the subject is the first thing in the
output stream, and a mark at the start of a stream is consumed by PowerShell's
decoding before `Format-Hex` ever sees it. The sentinel moves the subject off
the start, so nothing is consumed.

Three consequences, and the third is the one that matters here.

Ten of twenty commit subjects in this repo show the character. One is proven to
the byte, one by sentinel, eight by paste display only, and that distinction is
recorded rather than flattened.

Every clean verdict previously issued with the blind instrument became unproven,
including one recorded in a findings file as settled. Unproven, not overturned.
Untested is a different state from wrong.

And the false rule stayed in my own project instructions after the finding was
written. It was still there four days later, being read, while this file was
being drafted. A documented correction does not propagate itself.

## What this is evidence of

- The round 1 triage was blind. My calls agreed with the generator's hidden
  marks on 7 of 10 and diverged on 3, which is what makes the agreements
  independent rather than anchored.
- Both rounds produced real judgment and real misreads. The misreads have one
  shape: a single word read past.
- Generated output was wrong at three levels: the tests, the generator's marks
  on its own tests, and its review of my triage.
- Two generated tests would behave differently in this repo than in a fresh
  project, because of a configuration value the generator could not see.
- The most expensive error in the set was not in generated code. It was a rule
  I had already checked, with an instrument that could not see what it was
  pointed at.

## What this is not evidence of

- Not that my triage was correct. It was mixed, and the tables above say where.
- Round 2's traps were requested by type in the prompt, so their presence is not
  a discovery. Which test carried which trap was not known until after the
  triage.
- The quoted reasons are reproduced exactly as written, typed on a phone and
  uncorrected. Cleaning them up would remove the thing they document.

The evidence record for both rounds, including the unmarked code as triaged and
the calls verbatim, is kept outside this repo.
