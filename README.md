# Chess coach

**Open the app: https://bharani-o7.github.io/Chess-coach/**

A chess coach that runs in your browser. It suggests the best move, explains it in plain words, and shows you the way to checkmate. Nothing to download, and it works offline once installed.

## Install it as an app

1. Open **https://bharani-o7.github.io/Chess-coach/** in Chrome or Edge.
2. Click **Install app** at the top of the page, or the install icon at the right end of the address bar.
3. It gets its own window and a Start menu and taskbar icon. Open it like any other program, even without internet.

On a phone: open the link, then use **Add to Home screen** from the browser menu.

## What it does

- **Coach:** play the computer (Easy, Medium, Hard), or enter a game move by move. It draws the best move as an arrow, explains why, grades your moves (Best, Mistake, Blunder...), warns about threats and spots forced checkmates.
- **Think it through:** see the coach reason like a strong player: what your opponent wants, every check and capture with a verdict, the top 3 candidate moves with their lines, and the final decision.
- **Screenshot:** upload, drop or paste (Ctrl+V) a screenshot. It finds the board, reads the pieces and gives you the next move. Tap any square to fix a misread piece. Paste one screenshot of a starting position once, and it learns your site's piece style.
- **Live screen share:** share the tab or window with your game. It reads the board about once a second and updates the suggestion whenever it's your turn (Chrome or Edge on a computer).
- **Puzzles:** a daily challenge (the same position for everyone, with a friends leaderboard) and puzzles made from your own mistakes. Daily positions come from the classic Win at Chess set (`js/puzzles.js`).
- **Coach voice:** turn on Voice under the board and, after each game, the coach talks you through your mistakes as you step through the replay. It picks the most natural voice on your device; you can choose another.
- **Opening trainer:** finds the openings you play most and drills the lines where you went wrong.
- **Badges and rating:** 21 badges and a Coach rating with levels from Pawn to King, on your profile.
- **Checkmates:** 14 mate patterns grouped by number of steps (1, 2, 3+). Each has written steps, a "Watch the steps" replay and a practice mode. Also 6 opening traps and endgame drills (K+Q, K+R, two rooks).
- **Friends:** pick a username, add friends (or share your invite link), challenge them to a live game with a clock (1, 3, 3+2, 5, 10, 15+10, 30 minutes or your own). No undo in friend games; you can offer a draw or resign. After the game you get the same move-by-move review.
- **Profile:** tap your name at the top. Change your name and picture (pick one or upload a photo), see your daily streak, every game you played with a tap to replay it, a progress chart, and star games to keep them (others are deleted after 6 months).
- **Watch friends live:** when a friend is playing, tap Watch to follow the game with the coach commenting on every move.
- **Play like your friend:** a practice bot learns a friend's style from your games together (their opening moves, how much they attack, early queen, castling).
- **Clocks:** the same clock choices work against the computer. Run out of time and you lose.
- **My games:** paste a game (PGN from chess.com or lichess) for your accuracy, mistake counts and key moments. Across games it builds a profile of the mistakes you repeat and what to practise.

## How strong is it?

- Rules: passes 505 standard move-generation checks (castling, en passant, promotion, pins).
- Tactics: solves 270 of the 300 "Win at Chess" puzzles at 1 second per move.
- Checkmates: solves all 14 patterns and always converts king+queen and king+rook vs king.

---

## Accounts (log in and sign up)

Accounts keep your reviewed games, mistake profile, current game and board style on every device. They use Firebase, which is free for an app this size. Until you set it up, the Log in and Sign up buttons stay hidden and everything is saved in your browser.

One-time setup (about 10 minutes):

1. Go to https://console.firebase.google.com, click **Create a project**, name it (for example `chess-coach`) and finish. You can turn Google Analytics off.
2. On the project page click the **Web** icon (`</>`) to add a web app. Name it, skip Hosting, and click **Register app**. Copy the `firebaseConfig` values it shows.
3. Open `js/firebase-config.js`, replace `window.CC_FIREBASE = null;` with `window.CC_FIREBASE = { ...the values you copied... };` and save.
4. In the left menu open **Build > Authentication > Get started**. Under **Sign-in method**, turn on **Email/Password**, and turn on **Google** (pick your support email).
5. Still in Authentication, open **Settings > Authorized domains** and add `bharani-o7.github.io`.
6. Open **Build > Firestore Database > Create database**. Pick a location near you and start in **production mode**.
7. In Firestore open the **Rules** tab, replace everything with the contents of [`firestore.rules`](firestore.rules) (also below), and click **Publish**. Each person can only change their own progress, friends can only see games they play in, and a move is accepted only from the player whose turn it is.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() { return request.auth != null; }

    // each person's own saved progress
    match /users/{userId} {
      allow read, write: if signedIn() && request.auth.uid == userId;
    }

    // usernames: anyone logged in can look one up; you can only claim a free one for yourself
    match /usernames/{name} {
      allow read: if signedIn();
      allow create: if signedIn() && request.resource.data.uid == request.auth.uid && name.matches('^[a-z0-9_]{3,20}$');
      allow delete: if signedIn() && resource.data.uid == request.auth.uid;
    }
    match /profiles/{uid} {
      allow read: if signedIn();
      allow write: if signedIn() && request.auth.uid == uid
        && (!('avatar' in request.resource.data) || request.resource.data.avatar.size() < 40000);
    }
    // daily streak reminders: only you can see or change your own notification token
    match /pushTokens/{uid} {
      allow read, write: if signedIn() && request.auth.uid == uid;
    }

    // who's online: anyone logged in can see when someone was last seen; you only update your own
    match /presence/{uid} {
      allow read: if signedIn();
      allow write: if signedIn() && request.auth.uid == uid
        && (!('avatar' in request.resource.data) || request.resource.data.avatar.size() < 40000);
    }

    // daily challenge results: everyone logged in can read them; you post your own result once
    match /daily/{date}/results/{uid} {
      allow read: if signedIn();
      allow create: if signedIn() && request.auth.uid == uid
        && request.resource.data.keys().hasOnly(['name', 'display', 'solved', 'tries', 'ms', 'streak', 'at'])
        && request.resource.data.solved is bool && request.resource.data.tries is int && request.resource.data.ms is int;
    }

    // friend requests: only the two people involved can see them; only the receiver can accept
    match /friendRequests/{id} {
      allow read: if signedIn() && (resource.data.to == request.auth.uid || resource.data.from == request.auth.uid);
      allow create: if signedIn() && request.resource.data.from == request.auth.uid
        && request.resource.data.status == 'pending'
        && id == request.resource.data.from + '_' + request.resource.data.to;
      allow update: if signedIn() && resource.data.to == request.auth.uid
        && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['status', 'updated'])
        && request.resource.data.status == 'accepted';
      allow delete: if signedIn() && (resource.data.to == request.auth.uid || resource.data.from == request.auth.uid);
    }

    // games: only the two players can see or change a game; a move can only be added by the player whose turn it is
    // friends of either player can watch a game
    function friendOf(other) {
      let a = /databases/$(database)/documents/friendRequests/$(request.auth.uid + '_' + other);
      let b = /databases/$(database)/documents/friendRequests/$(other + '_' + request.auth.uid);
      return (exists(a) && get(a).data.status == 'accepted') || (exists(b) && get(b).data.status == 'accepted');
    }
    match /games/{id} {
      allow read: if signedIn() && (request.auth.uid in resource.data.players
        || friendOf(resource.data.white) || friendOf(resource.data.black));
      allow create: if signedIn() && request.resource.data.invitedBy == request.auth.uid
        && request.auth.uid in request.resource.data.players
        && request.resource.data.players.size() == 2
        && request.resource.data.moves.size() == 0
        && request.resource.data.status == 'invited';
      allow update: if signedIn() && request.auth.uid in resource.data.players
        && resource.data.status != 'over'
        && request.resource.data.players == resource.data.players
        && request.resource.data.white == resource.data.white
        && request.resource.data.black == resource.data.black
        && request.resource.data.invitedBy == resource.data.invitedBy
        && (request.resource.data.moves == resource.data.moves
          || (resource.data.status == 'active'
            && request.resource.data.moves.size() == resource.data.moves.size() + 1
            && request.resource.data.turn != resource.data.turn
            && ((resource.data.turn == 'w' && request.auth.uid == resource.data.white)
              || (resource.data.turn == 'b' && request.auth.uid == resource.data.black))));
      allow delete: if signedIn() && request.auth.uid in resource.data.players && resource.data.status == 'invited';
    }
  }
}
```

8. Commit and push. Log in and Sign up now appear at the top of the site.

### Daily streak reminders (optional)

People can turn on "Remind me every evening to keep my streak" on their profile. Sending the reminder while the app is closed needs a small job that runs on a schedule. This repo uses a free GitHub Actions job (`.github/workflows/streak-reminders.yml`) that runs every hour and messages people for whom it is 7 PM and who haven't opened the coach that day.

1. Firebase console > **Project settings > Cloud Messaging**. Under **Web Push certificates** click **Generate key pair** and copy the key. Paste it into `js/firebase-config.js` as `window.CC_VAPID_KEY = '...';` (this key is public, it's fine in the repo).
2. Firebase console > **Project settings > Service accounts > Generate new private key**. This downloads a JSON file. **Never commit it.**
3. On GitHub open the repo **Settings > Secrets and variables > Actions > New repository secret**. Name it `FIREBASE_SERVICE_ACCOUNT` and paste the whole JSON file as the value. Then delete the downloaded file.
4. Commit and push. In the **Actions** tab you can run "Streak reminders" by hand to check it works.

Without these steps everything else works; reminders just aren't sent.

The values in `firebase-config.js` are not secret. They only name your project, and the rules above protect each person's data.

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

GitHub Pages updates the live site about a minute after each push. Bump `VERSION` in `sw.js` whenever you change files. Anyone with the site or app open then sees "A new version is ready" with an Update now button (it waits until their game ends). Add a one-line note for the new version in `NOTES` at the top of `js/update.js` and people see it once after updating.

### Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `css/style.css` | Styles |
| `js/engine.js` | Chess rules and search engine (alpha-beta, runs in a Web Worker) |
| `js/vision.js` | Finds the board in an image and recognises pieces |
| `js/vision-live.js` | The board reader screen sharing uses |
| `js/app.js` | Board, coach, drills, screenshot, live screen and game review |
| `js/account.js` | Log in, sign up and syncing progress (Firebase) |
| `js/history.js` | Game history rules (6-month cleanup, starred games), streaks and profile pictures |
| `scripts/streak-reminders.mjs` | Hourly job that sends streak reminders (run by GitHub Actions) |
| `js/puzzles.js` | Daily challenge positions |
| `js/update.js` | Shows "new version ready" and what's new after an update |
| `js/friends.js` | Usernames, friends, challenges and live games |
| `firestore.rules` | Database rules to paste into Firebase |
| `js/data.js` | Piece images and piece-shape templates |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | Installable app and offline support |
| `tests/engine.test.js` | Engine tests |

### Credits

Piece artwork: cburnett set by Colin M.L. Burnett (GPLv2+). Shape templates are derived from the cburnett, merida, staunty, california and maestro sets from the lichess project. Some of these are licensed CC BY-NC-SA, so keep this project non-commercial.
