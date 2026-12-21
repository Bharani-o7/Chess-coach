# Chess coach

A chess coach that runs entirely in your browser, with no server and no install.

- **Coach:** play the computer (4 levels) or enter a game move by move. It shows the best move as an arrow, explains why in plain words, grades your moves, warns about threats and spots forced checkmates.
- **Think it through:** under each suggestion, see the coach reason like a strong player: what the opponent wants, every check and capture with a verdict, the top 3 candidate moves with lines, and the decision.
- **Screenshot:** upload, drop or paste (Ctrl+V) a screenshot. It finds the board, reads the pieces and gives you the next move. Tap a square to fix any misread piece.
- **Live screen share:** share the window or tab with your game. It reads the board about once a second and updates the suggestion whenever it's your turn. This needs Chrome or Edge on a computer.
- **Checkmates:** 14 mate patterns grouped by number of steps (1, 2, 3+), each with written steps, a "watch the steps" replay and a practice mode; 6 opening traps; endgame drills (K+Q, K+R, two rooks).
- **My games:** paste a PGN (or review the game on the board) to get accuracy, best/mistake/blunder counts and key moments. Across games it builds a profile of the mistakes you repeat, where they happen, and what to practise.

## Run it

**Quickest:** double-click `index.html` to open it in Chrome or Edge.

**VS Code:**
1. Open this folder in VS Code.
2. Install the recommended **Live Server** extension when prompted.
3. Right-click `index.html` and choose **Open with Live Server**.

**Terminal** (Node.js 18 or newer):
```
npm start        # serves on http://localhost:5173
npm test         # checks move generation and mate finding
```

## Put it on GitHub

```
git init
git add .
git commit -m "Chess coach"
git branch -M main
git remote add origin https://github.com/<your-username>/chess-coach.git
git push -u origin main
```

To get a public link, turn on GitHub Pages: open the repository's **Settings**, go to **Pages**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then save. Screen sharing works there too, because Pages uses https.

## Better screenshot reading

The reader knows several common piece styles. For your site's exact pieces, go to the Screenshot tab and use **Teach it your board style** with a screenshot of the starting position. Any screenshot of a starting position also teaches it automatically. The learned style is kept in your browser.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `css/style.css` | Styles |
| `js/engine.js` | Chess rules and search engine (alpha-beta, works in a Web Worker) |
| `js/vision.js` | Finds the board in an image and recognises pieces |
| `js/app.js` | Board, coach panel, drills, screenshot and live screen modes |
| `js/data.js` | Piece images and piece-shape templates |
| `tests/engine.test.js` | Engine tests |

## Credits

Piece artwork: cburnett set by Colin M.L. Burnett (GPLv2+). Shape templates are derived from the cburnett, merida, staunty, california and maestro sets from the lichess project. Some of these are licensed CC BY-NC-SA, so keep this project non-commercial.
