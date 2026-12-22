# Mass' Cottage
platformer combat game

So far: a character select screen and one map. You run and jump from a snowy cottage lane to Mass's cottage on a hill, and the scenery and the time of day change on the way. You can punch, smash and dash, break ice ledges and bridges, and fall into pits, but there are no rivals yet.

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

On the select screen, use the arrow keys and Space, or click a racer twice. Phones get on-screen buttons. Two training dummies wander near the start to practise on.

Add `?x=3000` to the address to start further along the map.

## Where things are

| File | What it holds |
| --- | --- |
| `src/level.ts` | The map as data: zones, ground heights, platforms, houses, props |
| `src/characters.ts` | The racers: names, colours, hair and outfits |
| `src/select.ts` | Layout and movement of the character select screen |
| `src/combat.ts` | Hitboxes, and the stun, slow and push of each attack |
| `server/` | The party host: who is in, and the one true copy of the race |
| `src/party.ts`, `src/predict.ts`, `src/protocol.ts` | A device's side of the party |
| `src/platforms.ts` | Which platforms break, how, and when they return |
| `src/world.ts` | Everyone in the race, advanced one step at a time |
| `src/dummy.ts` | The training dummies' wandering |
| `src/physics.ts` | Movement, dash and attack timing. No drawing or browser code, so it can also run on a server |
| `src/camera.ts` | How the view moves up and down |
| `src/scene.ts` | Drawing, background layers, lighting and the colours of each zone (`MOODS`) |
| `src/art/` | The pixel art, painted by code when the page loads |
| `src/main.ts` | Keyboard, touch and the game loop |

To add a house or a tree, add a line to `HOUSES` or `PROPS` in `src/level.ts`. To swap in hand-drawn art, return an image in place of the painted one in `src/art/`.
