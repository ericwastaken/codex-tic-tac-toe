# Codex Tic-Tac-Toe

Codex Tic-Tac-Toe is a modern React reimagining of the classic game. It focuses on fluid interactions, polished visuals, and gamer-friendly quality-of-life features such as audio feedback, persistent history, and match replays. The app is built with Vite for a lightning-fast dev experience and ships with CSS-crafted styling that adapts gracefully to desktop and mobile screens.

---

## Highlights

- **Responsive, cinematic UI** – Glassmorphism-inspired styling, animated hover states, and fluid typography keep the board front and center on every device.
- **Session-wide persistence** – Player names, color accents, sound preferences, scoreboards, and completed games survive page reloads via `localStorage`.
- **Move-by-move history** – Chronological timeline of every match with timestamps, replay boards, and the ability to resume a game state from any snapshot.
- **Dynamic audio cues** – Web Audio API powers distinct tones for board marks, game start, victories, and ties with a one-click mute toggle.
- **Winning clarity** – The victorious line is highlighted directly on the grid while a side-panel summary delivers outcome details and quick rematch controls.
- **Configurable players** – Custom names and accent colors (locked once a session begins to preserve replays) make it easy to personalize each matchup.
- **Accessibility-conscious** – Logical focus order, button labeling, and aria attributes across the board, history, and dialog surfaces.

---

## Tech Stack

- **Framework:** React 18
- **Bundler/Dev Server:** Vite 5
- **Language:** JavaScript (ESNext, JSX)
- **Styling:** Vanilla CSS with custom properties and responsive layouts
- **Audio:** Web Audio API for procedural tones
- **Persistence:** Browser `localStorage`

---

## Getting Started

### Prerequisites

- Node.js 18 or higher
- npm 9 or higher (ships with Node 18+)

> _If you are using `nvm`, run `nvm use` in the project root to align with the configured version._

### Installation

```bash
git clone https://github.com/your-org/codex-tic-tac-toe.git
cd codex-tic-tac-toe
npm install
```

### Local development

```bash
npm run dev
```

Vite will print a local URL (defaults to `http://127.0.0.1:5173`). The dev server supports hot module replacement, so UI and logic changes appear instantly.

### Production build

```bash
npm run build
```

The optimized assets land in `dist/`. Preview the build locally with:

```bash
npm run preview
```

---

## Gameplay Overview

| Feature | Description |
| --- | --- |
| **Turns & validation** | The interface highlights the active player and rejects invalid moves. |
| **Winning detection** | Horizontal, vertical, and diagonal wins are auto-detected, highlighted, and announced. |
| **Tie handling** | Complete boards without winners are recorded as draws with a distinctive “womp-womp” cue. |
| **Replay timeline** | Every finished match stores a move log with coordinates, timestamps, and a miniature board visual. |
| **Resume from move** | Revisit history, choose any moment, and continue play from that position. |
| **Session management** | Start a new match, restart the board, or clear the entire session with dedicated controls. |

---

## Project Structure

```
.
├── public/               # Static assets (favicon, etc.)
├── src/
│   ├── App.jsx           # Main UI and game logic
│   ├── App.css           # Component styling
│   ├── hooks/
│   │   └── useGameSounds.js  # Web Audio-based sound generator
│   ├── index.css         # Global design tokens and base styles
│   └── main.jsx          # React entry point
├── index.html            # Vite HTML template
├── package.json          # Scripts and dependencies
└── vite.config.js        # Vite configuration
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Launches the Vite dev server with HMR. |
| `npm run build` | Produces a production build in `dist/`. |
| `npm run preview` | Serves the production build locally. |

---

## State & Persistence Notes

- The game automatically saves to `localStorage` under the key `codex-ttt-state/v1`.
- Saved properties include player names/colors, sound preference, scoreboard tallies, and the entire game history.
- Resetting the session clears saved data (while retaining default player markers X and O).

---

## Audio Behavior

All sounds are procedurally generated—no external files required:

- **Start tone:** Triangular arpeggio to signify a fresh match.
- **Mark tone:** Per-player click with a subtle downward pitch glide.
- **Win flourish:** Multi-step celebratory fanfare.
- **Tie cue:** Descending “womp-womp” to underscore stalemates.

Users can toggle the entire soundscape on or off from the header. The Web Audio context is lazily created and suspended when muted to conserve resources.

---

## Testing & Tooling

- Automated tests are not bundled. For regression coverage, add component/unit tests using your preferred runner (Vitest integrates seamlessly with Vite).
- Formatting is managed manually; follow the existing styling conventions (2-space indentation, trailing commas where appropriate).

---

## Roadmap Ideas

- Optional AI opponent with adjustable difficulty.
- Shareable game logs (e.g., JSON export/import).
- Enhanced analytics such as streaks, average game length, and per-player heatmaps.

Have an idea? Open an issue in the repository—feedback is welcome!

---

## License

This project is licensed under the [MIT License](./LICENSE).
