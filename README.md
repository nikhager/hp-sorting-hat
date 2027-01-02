# The Sorting Hat

A 46-question fan quiz that works out your Hogwarts house, wand, Patronus and more. It's one HTML file with no build step, no accounts and no tracking.

## Why it exists

Most sorting quizzes offer four answers for four houses, so it's easy to see which answer belongs to which house. Here, no answer stands for a house. Each one nudges a few of 14 hidden traits, and the result comes from the whole pattern.

## What you get

- **House**, with the answers that weighed most. A near-tie triggers one extra question, and your choice settles it.
- **Wand**, from 38 woods and three cores, with length and flexibility, drawn to scale.
- **Everything else:** Patronus, Animagus form, Boggart, Hallow, Amortentia, predicted grades, Quidditch position, pet and career.
- **Percentage fits** for houses, traits, woods, cores, Patronuses, Animagus forms, careers, subjects, Quidditch positions, pets, Boggarts, Hallows and scents, behind toggles.

## How the scoring works

1. Each answer adds to some of 14 traits, such as nerve, patience or curiosity. You can also rank your answers, and each rank counts half as much as the one before.
2. Everything you can get, from your house to your Boggart, has its own trait profile. Your score for it is the dot product of your answers and that profile.
3. Each score becomes a z-score against somebody answering at random. The mean and variance are worked out exactly from the questions you answered, so skipping questions doesn't skew the result.
4. Woods get a small calibrated offset so that they're about equally likely. Elder and silver lime are rare on purpose.

The trait weights are judgment calls and haven't been validated as a personality test.

## Tests and balance

Needs Node. The first three need nothing installed.

```
node --test tests/*.test.js  # scoring and saved-progress tests
node scripts/balance.js      # random runs, with pass/fail checks (about a minute)
node scripts/calibrate.js    # recompute the wood offsets after changing questions
```

The browser tests also need Python 3, which serves the page. They play the quiz in Chrome and WebKit (Safari's engine) with [Playwright](https://playwright.dev). It's a development tool only, so the quiz itself still has no dependencies.

```
npm ci && npx playwright install chromium webkit  # first time only
npm run test:browser
```

With random answers, each house comes up about a quarter of the time. Real people don't answer at random, so real results will be less even.

## Run it locally

Open `index.html` in a browser.

## Privacy

Your answers and theme choice are saved in your browser's local storage and never sent anywhere. The results link to HarryPotter.com, which opens only if you follow a link. The page loads its two typefaces from Google Fonts, so Google receives the usual request details, such as your IP address.

## Credits

Largely written by Claude (Anthropic), from a human's brief, testing and feedback.

## Disclaimer

This is an unofficial, free, non-commercial fan project. It isn't affiliated with, endorsed by or connected to Warner Bros., J.K. Rowling or their licensees. Harry Potter names belong to their respective owners. The questions, scoring and result text are original. The wand woods draw on the series' lore, in this project's own words.

## Licence

The code and original text are under the [MIT licence](LICENSE). That doesn't cover Harry Potter names, characters or lore, which aren't this project's to license.
