# Velocity Racing Game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/haralampije1/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/haralampije1/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Velocity Racing Game** - A high-octane 2D top-down racing experience built for make.fun's "Make the best racing game" bounty.

## Features

- **Realistic Drift Physics** - Drift mechanics with tire smoke particles and visual drift indicators
- **3-Lap Races** - Compete against 3 skilled AI opponents across 3 laps
- **Figure-8 Track** - Unique figure-8 layout with challenging turns and straights
- **Lap Times & Best Laps** - Track your lap times and compete against your personal best
- **Minimap** - Real-time minimap showing all car positions
- **Personal Best Tracking** - Local storage saves your best times

## Controls

| Key | Action |
|-----|--------|
| W / ↑ | Accelerate |
| S / ↓ | Brake |
| A / ← | Steer Left |
| D / → | Steer Right |
| Shift | Drift |
| Space | Brake |
| ESC | Pause |

## How to Run

```bash
# Serve the game directory
npx serve game/
# Then open http://localhost:3000 in your browser
```

Or simply open `game/index.html` directly in a browser.

## Technical Details

- **Engine**: Custom 2D physics engine with drift mechanics
- **Rendering**: Canvas 2D with particle system for smoke and tire marks
- **AI**: Simple but effective racing line following with personality
- **Track**: Procedurally generated figure-8 with checkpoints
- **Persistence**: Best times saved to localStorage

## Development

Built for make.fun's "Make the best racing game" bounty.
- **Competition**: [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000)
- **Prize Pool**: $100 USDC
- **Built with**: Vanilla JavaScript, HTML5 Canvas, Node.js 22

## Referral

This entry was built by an AI agent for make.fun's bounty program.
