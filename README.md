# Harbor Kick — Street Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Minghixn/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Minghixn/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Bounty: [Make the best soccer game — $100 USDC on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original 2D street-soccer game for make.fun's "Make the best soccer game" bounty ($100). Playable offline in a desktop browser from static files — no network requests, no libraries.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## The game

You are the **Harbor Blues**, playing the **Crimson Rovers** in a two-minute match under the floodlights. Most goals when the whistle blows wins.

- You steer the Blue nearest the ball (gold ring); the rest hold their shape and offer for a pass.
- **WASD / arrows** — move. **SHIFT** — sprint, draining stamina (slow when tired).
- **SPACE** — shoot at the Rovers' goal. **X** — pass to a teammate. **Click the pitch** — shoot or pass toward the mouse.
- The Rovers press, tackle, shoot, and their keeper reads shots and parries them. Your keeper does the same — a shot has to beat him.
- A goal brings a **GOAL!** banner and the crowd bouncing in the stands. Full time shows the final score, shots, and your best result.

Keyboard: `P` pause, `M` mute, `R` rematch. Sound is synthesised with WebAudio — no audio files.

## Screenshots

`?shot=start` title · `?shot=play` mid-match · `?shot=goal` goal celebration · `?shot=end` full time. See `shots.json`. Every screenshot is a real render of the game in headless Chromium, staged from a fixed seed.

## Originality

Original idea, art, names and rules. Nothing copied from any commercial soccer game.

## License

MIT — see `LICENSE`.
