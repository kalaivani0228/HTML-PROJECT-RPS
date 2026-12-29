# Rock Paper Scissors

A browser game built with HTML, CSS and vanilla JavaScript.

Built by: YOUR NAME, TEAMMATE NAME

## Links
- Netlify: https://YOUR-SITE-NAME.netlify.app
- Vercel: https://YOUR-PROJECT-NAME.vercel.app
- GitHub: https://github.com/YOUR-USERNAME/rps-game

## Screenshot
![Stats page](assets/images/stats.png)

## Features
- Easy (random), Medium (70% random, 30% counters your most frequent move) and Hard (predicts from your last 3 moves)
- Best of 3 / 5 / 7: exactly that many rounds, draws included
- Three-count reveal; the result is decided in code first
- Round log with the AI's reasoning
- Stats saved in localStorage, with reset
- Player name, keyboard controls, sound toggle, aria-live announcements
- Lizard-Spock variant (keys L and K)
- Best-of-5 tournament against Rocky, Mirror and Oracle
- Downloadable result card and a "How AI works" page

## Folder structure
- `index.html`: the game
- `pages/about.html`: AI explainer
- `css/`: main styles and media queries
- `js/app.js`: game logic, tests and game flow
- `js/storage.js`: localStorage
- `js/ui.js`: screen rendering, effects and sound
- `assets/`: images, icons, fonts
- `data/seed.json`: sample data shape (not loaded by the game)

## Run and test
Open `index.html` in a browser. To test, press F12, open Console and type `runTests()`.
