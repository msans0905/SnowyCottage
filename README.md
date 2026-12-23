# Mass' Cottage
platformer combat game

Pick a racer, pick a map and get to the end first. Mass' Cottage runs from a snowy lane to a cottage on a hill, and Cuba runs from a resort lobby across the pool, the jungle and the beach and into the sea. You can punch, smash and dash, break ice ledges and bridges, and fall into pits, but there are no rivals yet.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run party    # hosts a race for up to twelve of you on the same Wi-Fi
npm run play     # opens the game in your browser
npm run dev      # play at the address it prints
npm test         # checks the map can be finished
npm run build    # static site in dist/
```

| Key | Does |
| --- | --- |
| Left / Right | Move |
| D | Dash |
| Up or W | Jump, again in the air for a second jump |
| Space | Punch. Hold to charge: red, then purple, hits harder. Let go to throw it |
| Shift | Ultimate, every 5 seconds. Aidan, Brad, Dan, Deez, Gio, JP, Jonathan, Kai, Mass, Jewca, Plax and Seb |
| Down or S | In the air: smash. On a ledge: drop through |
| R / Esc | Restart / change racer |
| M | Music on or off, also the button in the top right |
| N | Sound effects on or off |
| H | Show hitboxes, for testing |

On the select screens, use the arrow keys and Space, or click a racer or a map twice. Esc goes back from the maps to the racers. Phones get on-screen buttons. Two training dummies wander near the start to practise on.

Add `?x=3000` to the address to start further along the map.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/maps/` | The maps as data: zones, ground heights, water, platforms, houses, props |
| `src/game/` | The rules: racers, movement, attacks, ultimates, shops, weather. No drawing or browser code, so it can also run on a server |
| `src/screen/` | The camera, the sky, the menus' layout and everything drawn on top |
| `src/art/` | The pixel art, painted by code: `people`, `places`, `effects` and the `tools` they share |
| `src/audio/` | Music and what sets each sound off. The sounds themselves are in `sounds/` |
| `src/net/` | A device's side of the party |
| `src/main.ts` | Keyboard, touch and the game loop |
| `server/` | The party host: who is in, and the one true copy of the race |
| `test/` | Checks for all of it, including that both maps can be finished |

To add a house or a tree, add a line to `houses` or `props` in `src/maps/village.ts` or `src/maps/cuba.ts`. To swap in hand-drawn art, return an image in place of the painted one in `src/art/`.
