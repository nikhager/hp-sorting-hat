# The Sorting Hat: notes for Claude

A single-file fan quiz, served by GitHub Pages from the root of `main`. Every merge to `main` goes live. The repo is public, and Pages serves the other files in it too.

## Rules

- **No personal information** in any file, commit message or PR: no names, emails, locations or anybody's quiz answers. Call the maintainer "the owner".
- No build step, accounts, tracking or network calls, and no dependencies in the quiz itself. Playwright is the only development dependency. Google Fonts is the only outside host; ask the owner before adding another.
- Everything is original: no text, art or questions copied from official or other quizzes. Keep the unofficial-project notice on the start page and in the README.
- Indent with 4 spaces in every file type. Prettier formats everything.

## Files

- `index.html`: the whole quiz. `<script id="core">` holds the questions, trait profiles, scoring and `cleanState`. It must not touch the DOM, because the tests and scripts run it in Node. The next script draws the page.
- `scripts/load.js`: loads the core script out of `index.html` for the tests and scripts.
- `scripts/balance.js`: answers at random many times and fails if a result has a head start.
- `scripts/calibrate.js`: recomputes the wood offsets.
- `tests/scoring.test.js`: scoring and saved-progress tests.
- `tests/browser/quiz.spec.js`: plays the quiz in Chrome and WebKit with Playwright. Settings are in `playwright.config.js`.

## Changing the quiz

- **Questions** need a clear subject: say who or what the question is about. No answer may point to one house. Check lore against the books.
- **After changing a question, weight or profile,** run `node scripts/calibrate.js`, copy the new wood offsets into `index.html`, then run `node scripts/balance.js`.
- **Saved progress** is keyed by question id. Treat it as untrusted: everything read from local storage goes through `cleanState`.
- **After changing the page,** play it through on a phone-sized screen and with the keyboard only.

## Checks

```
npx --yes prettier@3.10.3 --check .
node --test tests/*.test.js
node scripts/balance.js
npm run test:browser
```

CI runs the same four in `.github/workflows/checks.yml`. Bug fixes start with a failing test.

## Pull requests

- Branch (`type/short-description`), open a PR and squash-merge. `main` is protected, so direct pushes are rejected.
- PR titles use Conventional Commits, and a check enforces it.
- One self-contained change per PR, under about 400 changed lines.
- Before merging: checks are green and the diff has had a fresh-context review.
- Small fixes, tests and docs can be merged once reviewed. These always wait for the owner: CI and repo config, permissions or secrets, new dependencies or outside hosts, licence changes, deletions, and changes to this section.
- The owner is the commit author. Claude appears only as a `Co-Authored-By:` trailer.
- CodeRabbit is advisory. For changes to scoring, saved progress or CI, comment `@coderabbitai review` once checks are green and wait up to 10 minutes. Fix its actionable comments or reply why not. Skip it for wording, styling and docs.
