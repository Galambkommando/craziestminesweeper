# AKNA! Overdrive

The extraordinarily unreasonable Minesweeper experience for `craziestminesweeper`: a dependency-free browser game with a neon interface, original vector caricatures, synthesized sound, confetti, power-ups, and an actually hidden Hungarian slogan.

## Run locally

```sh
npm run dev
```

Open `http://127.0.0.1:5173`. The development server binds to loopback only. Any static web server can serve the same files; there is no build step and there are no runtime packages.

## Verify

```sh
npm run verify
```

This runs JavaScript syntax checks and the Node test suite covering game rules, deterministic mine placement, first-click safety, flood reveals, flags, chording, shields, scans, timers, local assets, portraits, and easter-egg wiring.

## Controls

- **Reveal:** left-click, tap, or focus a cell and press `Enter`.
- **Flag:** right-click, long-press, or focus a cell and press `F`.
- **Chord:** click a revealed number when its adjacent flags exactly match that number.
- **Move:** arrow keys; `Home` and `End` jump within a row.
- **New game:** `R` or either new-game button.
- **Help:** `?`.
- **Disco:** use the header button. It is scientifically unnecessary.

The first revealed cell and its neighbors are always mine-free. Boards use a seeded generator, and the result dialog includes the seed for reproducibility.

## Field kit

- **Veto Shield:** arm it before a risky reveal. The next mine is defused instead of ending the game.
- **Deep Scan:** after the first move, choose a hidden cell to count mines in the surrounding 5×5 area. Scan results stay on the board as small cyan badges.

Best times, the selected companion, difficulty, and sound preference are stored locally in the browser.

## Secret protocol

Type **Bűnvadászok Van** anywhere on the keyboard. Accent-insensitive input works too. The easter egg presents an original vector portrait of **Toroczkai László** and a rare chaos achievement.

## Vector companions

The selectable cosmetic companions are **Orbán Viktor**, **Seszták Miklós**, **Gyurcsány Ferenc**, and **Magyar Péter**. They change the portrait and color palette only; they do not alter game odds or abilities.

All portraits are original inline SVG caricatures drawn for this project. The game contains fictional satire only, with no real-world quotes, claims, external images, or endorsement.

## Project structure

```text
index.html          Accessible application shell and dialogs
favicon.svg         Original bomb icon
src/game.js         Deterministic Minesweeper engine
src/portraits.js    Character data and original SVG portraits
src/app.js          DOM, input, audio, animation, storage, and easter egg
src/styles.css      Responsive neon visual system
tests/              Node engine and static integration tests
```
