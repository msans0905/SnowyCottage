# SnowyCottage
platformer combat game

So far: one map. You run and jump from a snowy cottage lane to a lodge on a hill, and the scenery and the time of day change on the way. There are no enemies or hazards yet.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run dev      # play at the address it prints
npm test         # checks the map can be finished
npm run build    # static site in dist/
```

Move with the arrow keys or A/D, jump with Space (again in the air for a second jump), hold Down to drop through a ledge, R to restart. Phones get on-screen buttons.

Add `?x=3000` to the address to start further along the map.

## Where things are

| File | What it holds |
| --- | --- |
| `src/level.ts` | The map as data: zones, ground heights, platforms, houses, props |
| `src/physics.ts` | Movement rules. No drawing or browser code, so it can also run on a server |
| `src/scene.ts` | Camera, background layers, lighting and the colours of each zone (`MOODS`) |
| `src/art/` | The pixel art, painted by code when the page loads |
| `src/main.ts` | Keyboard, touch and the game loop |

To add a house or a tree, add a line to `HOUSES` or `PROPS` in `src/level.ts`. To swap in hand-drawn art, return an image in place of the painted one in `src/art/`.
