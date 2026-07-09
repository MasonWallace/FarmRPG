# 🌾 FarmRPG

A mobile farming RPG built with [Expo](https://expo.dev) and React Native. Plant
seeds, water them, harvest for coins, buy better seeds. Runs on iOS, Android, and
in the browser from one TypeScript codebase.

## Quick start

```bash
npm install
npm start
```

That prints a QR code. How you play from there is up to you:

| Where | How |
| --- | --- |
| **Your phone** | Install **Expo Go** ([iOS](https://apps.apple.com/app/expo-go/id982107779) / [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)), scan the QR code. Phone and Mac must share a Wi-Fi network. |
| **iOS Simulator** | `npm run ios` (needs Xcode) |
| **Android Emulator** | `npm run android` (needs Android Studio) |
| **Browser** | `npm run web` |

Edit a file, hit save, and the running app reloads instantly. Press `r` in the
terminal to force a reload, `m` to open the dev menu.

If your phone can't reach the dev server (common on corporate or guest Wi-Fi),
run `npx expo start --tunnel` to route through Expo's relay.

## How the game works

Twelve plots of soil. Tap one to interact:

- **Empty soil** → plants the seed currently selected below the grid.
- **A growing sprout** → waters it once, skipping the growth clock forward.
- **A ripe crop** → harvests it and pays out coins.

| Crop | Seed | Sells for | Grows in | Watering saves |
| --- | --- | --- | --- | --- |
| 🌰 Turnip | 5 | 12 | 10s | 4s |
| 🌾 Wheat | 15 | 40 | 30s | 10s |
| 🎃 Pumpkin | 40 | 130 | 90s | 25s |

Crops grow against the wall clock, so they keep growing while the app is closed.
Progress saves automatically to device storage. Broke with an empty farm? The
game quietly hands you starting coins back rather than soft-locking.

## Project layout

```
App.tsx              UI: the plot grid, seed picker, stats bar
src/game/
  types.ts           Crop, Plot, GameState
  crops.ts           Crop definitions — the balance table above
  engine.ts          Pure sim: plant / water / harvest / progress
  storage.ts         Save + load via AsyncStorage
assets/              Icons and splash
```

The rule that keeps this codebase pleasant: **`src/game/` never imports from
React.** It's plain functions over plain data, taking `now` as an argument
instead of reading the clock. That makes the whole simulation testable without
rendering anything, and it means the UI can be replaced without touching game
logic.

## Adding a crop

1. Add its id to `CropId` in `src/game/types.ts`.
2. Add its entry to `CROPS` and `CROP_LIST` in `src/game/crops.ts`.

That's the whole change — the grid and the seed picker both read from `CROPS`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server + QR code |
| `npm run ios` / `android` / `web` | Open on a specific target |
| `npm run typecheck` | `tsc --noEmit` |

## Roadmap

- [ ] Days, seasons, and crops that only grow in season
- [ ] An inventory instead of auto-selling on harvest
- [ ] Sprite art in place of emoji
- [ ] Tools and stamina
- [ ] NPCs, dialogue, quests — the RPG half of FarmRPG
- [ ] Unit tests over `src/game/engine.ts`
- [ ] Native builds via EAS (`eas build`)

## Audio assets

- Buy/sell chimes are stored in `assets/sounds/` as `coin_buy.wav` and `coin_sell.wav`.
- To replace them, drop new WAV files into that folder with the same names.
- The app uses `expo-av` for playback. If you update the project dependencies, run:

```bash
npm install
npm install expo-av
```

If `expo-av` isn't installed, the app falls back to `expo-speech` text-to-speech for audible feedback.

When adding or replacing audio files, restart the Expo server (`npm start`).

## License

MIT — see [LICENSE](LICENSE).
