<!-- Title: Conventional Commits, e.g. `fix(quiz): keep the second choice when going back`. It becomes the commit on main. -->

## What and why

<!-- What changed, in a sentence or two. Then why, and anything left out on purpose. -->

## How tested

<!-- Tests added or updated, or the steps you took by hand. -->

## Checklist

- [ ] One change only, under about 400 changed lines
- [ ] `npx prettier@3.10.3 --check .` passes
- [ ] `node --test tests/*.test.js` passes
- [ ] `node scripts/balance.js` passes, if a question, weight or profile changed
- [ ] Played through on a phone-sized screen, if the page changed
- [ ] No secrets and no personal information
- [ ] README updated, if behavior changed
