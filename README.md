# Chess coach

**Open the app: https://bharani-o7.github.io/Chess-coach/**

A chess coach that runs in your browser. It suggests the best move, explains it in plain words, and shows you the way to checkmate. Nothing to download, and it works offline once installed.

## Install it as an app

1. Open **https://bharani-o7.github.io/Chess-coach/** in Chrome or Edge.
2. Click **Install app** at the top of the page, or the install icon at the right end of the address bar.
3. It gets its own window and a Start menu and taskbar icon. Open it like any other program, even without internet.

On a phone: open the link, then use **Add to Home screen** from the browser menu.

## What it does

- **Coach:** play the computer at 4 levels, or enter a game move by move. It draws the best move as an arrow, explains why, grades your moves (Best, Mistake, Blunder...), warns about threats and spots forced checkmates.
- **Think it through:** see the coach reason like a strong player: what your opponent wants, every check and capture with a verdict, the top 3 candidate moves with their lines, and the final decision.
- **Screenshot:** upload, drop or paste (Ctrl+V) a screenshot. It finds the board, reads the pieces and gives you the next move. Tap any square to fix a misread piece. Paste one screenshot of a starting position once, and it learns your site's piece style.
- **Live screen share:** share the tab or window with your game. It reads the board about once a second and updates the suggestion whenever it's your turn (Chrome or Edge on a computer).
- **Checkmates:** 14 mate patterns grouped by number of steps (1, 2, 3+). Each has written steps, a "Watch the steps" replay and a practice mode. Also 6 opening traps and endgame drills (K+Q, K+R, two rooks).
- **My games:** paste a game (PGN from chess.com or lichess) for your accuracy, mistake counts and key moments. Across games it builds a profile of the mistakes you repeat and what to practise.

## How strong is it?

- Rules: passes 505 standard move-generation checks (castling, en passant, promotion, pins).
- Tactics: solves 270 of the 300 "Win at Chess" puzzles at 1 second per move.
- Checkmates: solves all 14 patterns and always converts king+queen and king+rook vs king.

---

## For developers

### Run it on your computer

- **Quickest:** double-click `index.html` (install and offline mode need the hosted link, or a local server).
- **VS Code:** install the recommended **Live Server** extension, right-click `index.html` and choose **Open with Live Server**.
- **Terminal** (Node.js 18+):
  ```
  npm start    # serves on http://localhost:5173
  npm test     # checks move generation and mate finding
  ```

### Publish a change

```
git add .
git commit -m "Describe your change"
git push
```

GitHub Pages updates the live site about a minute after each push. Bump `VERSION` in `sw.js` whenever you change files, so installed copies pick up the update.

### Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `css/style.css` | Styles |
| `js/engine.js` | Chess rules and search engine (alpha-beta, runs in a Web Worker) |
| `js/vision.js` | Finds the board in an image and recognises pieces |
| `js/app.js` | Board, coach, drills, screenshot, live screen and game review |
| `js/data.js` | Piece images and piece-shape templates |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | Installable app and offline support |
| `tests/engine.test.js` | Engine tests |

### Credits

Piece artwork: cburnett set by Colin M.L. Burnett (GPLv2+). Shape templates are derived from the cburnett, merida, staunty, california and maestro sets from the lichess project. Some of these are licensed CC BY-NC-SA, so keep this project non-commercial.
