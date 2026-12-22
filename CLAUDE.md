# Snowy Cottage

A brawl platformer. Players race through a snowy village and fight along the way. **The goal is to reach the end first.**

Two rules decide most questions:

1. **It is a race.** Combat exists to gain or cost ground, such as knocking a rival back, stalling them or taking a better route. A fight should never matter more than the finish line.
2. **The art style stays the same everywhere.** Anything new must look like it was always part of this village. See [Art style](#art-style).

## Status

Built: a character select screen with eleven racers, one map in six zones, racers who can run, double jump, drop through ledges, dash, punch, charge a punch (red, then purple), down smash and finish at the lodge, a training dummy near the start, pits with a 1 second respawn, ice ledges and bridge sections that break and grow back, a timer and touch controls.

Also built: Wi-Fi parties for the host and ten friends, with a lobby, countdown, places and results.

Also built: ultimates on Shift for seven racers, with a 5 second cooldown for testing (`TEST_COOLDOWN`). The other four have none yet, and Shift does nothing for them.

- **Aidan, scissors:** cuts the victim's hair for the rest of the race and starts 10 seconds of bleeding. They get slower until they are out. Standing still on any ground for 1 full second stops it.
- **Brad, Huh:** flies level through every racer until it meets a wall or something breakable. Swaps left with right and up with down for 5 seconds.
- **Dan, HATarang:** flies about half a screen and returns. Stuns for 1.5 seconds. The third racer hit breaks it, and the hat returns when the cooldown ends.
- **Deez, rhino:** 5 seconds at 1.35 times running speed. Nothing but pits and falcons can stop it. Stuns whoever it touches for 1 second and throws them behind it. Same hit box as before.
- **Mass, falcons:** 1 to 5, evenly likely, never more than 60% of the players. They hover for 1 second in everyone's sky, then each takes a different racer at random, for one respawn. Each has a 2.5% chance of taking Mass instead.
- **Jewca, group buy:** stands still for half a second to pull the lever, then moves freely while the reel turns on every screen. A hit at the lever stops it. The symbol, 1 to 5, is how many people can be drawn in by running past them within 10 seconds. Each of those freezes for their own half-second pull, moves while their reel turns, seen only by them, then is slowed by what they roll (`DEBT`). The fifth symbol comes up 7.5% of the time and the other four evenly. It differs by reel: on Jewca's it is the **max win** (the 1000X bauble: 5 people and 3 seconds of invincibility), on anyone else's it is the **min win** (IKF: slowed like a 4, then out). IKF must never show on Jewca's reel. The coins round Jewca are the people still to be drawn in.

Also built: a sound effect for every action and ultimate, as files in `sounds/`. N turns them off. The current ones are placeholders the user expects to change, perhaps from reference recordings.

Also built: three background songs that play in turn, starting at the first key or tap. M or the corner button turns them off, and the choice is remembered.
- **Seb, basketball star:** 8 seconds as a star about one and a half times everyone's size (`STAR` for the art, `HOOPS.body` for the hit box) in a gold and purple number 23 jersey, dribbling throughout. Jumps 1.2 times as hard, runs 1.1 times as fast, dashes further. Charging does not slow him. Punches count one stage up, and a purple one is a slam dunk: a leap forward that puts out everyone where it lands. He is easier to hit, and his punch, smash and dunk reach further to match. Only walls and floors still treat him as normal size, so changing never traps him. His grunts are an athlete's effort sounds, never an impression of anyone's race.

Decided: every racer has the same basic abilities, plus one ultimate of their own. Hits stun, slow and push. Charging slows the racer more the longer it is held, and a punch goes the way the racer faces at the moment it lands.

Not built: enemies, ultimates for the other four racers, a cooldown for each character, breakable walls, boxes or ground, other hazards, win/lose by placement.

Not decided. Ask before building anything that depends on these:

- Whether there is also health or knockouts. Bleeding out works like a pit for now: out for 1 second, then dropped back in
- The other four ultimates, final cooldowns, and any pickups
- Whether the camera follows each player or is shared

Update this section when something is built or decided.

## Commands

Needs Node 22.18 or newer.

```
npm install
npm run party    # build, then host for everyone on the Wi-Fi
npm run play     # open the game in the browser
npm run dev      # play locally; add ?x=3000 to the address to start further along
npm run sounds   # make any missing sound files; add a name to remake one
npm test         # map and movement tests, no browser needed
npm run build    # type check, then static site in dist/
```

Before calling a change done, run `npm test` and `npm run build`. For anything visible, also look at it in the browser.

`Rules and lore.md` explains the game to players: the idea, the controls and every racer's ability. Update it whenever a rule, control, racer or ability changes, in plain words with no code. A test checks that every racer is in it.

`DevTools.md` has the user's own steps for opening the game. Keep it correct if the commands change.

## Multiplayer

The host and up to ten friends (`MAX_PLAYERS`, 11) on the same Wi-Fi, each on their own device, hosted from the user's Mac with `npm run party`. Decided: local Wi-Fi hosting, no online service.

- The host (`server/room.ts`) runs the only true race. Devices send buttons and get the race back 30 times a second.
- Each device runs its own copy ahead of the host so its racer reacts at once, then corrects itself (`src/predict.ts`). This only works while the simulation gives the same result everywhere.
- `World` must survive JSON unchanged. No gaps in lists, `undefined`, `Infinity`, `Map` or class instances. Avoid `Math.sin`, `Math.pow` and similar in the simulation, because browsers can round them differently.
- New fields on `Player` are sent automatically if `createPlayer` sets them. New state anywhere else in `World` must be added to `Snapshot` in `src/protocol.ts`.
- Luck in the race comes from `chance(world.seed, ...)`, with a number for what the draw is for. Never share one running sequence, or devices that guess ahead would see different results.
- `scene.me` is the racer this screen follows. Nothing else may assume the local player is number 0.
- One-off effects must come from `world.hits`, `world.breaks` or a change of state, never from an exact frame number, because a device can skip or repeat frames.
- Two people cannot pick the same racer, so the roster needs at least `MAX_PLAYERS` racers. Someone who drops out leaves their racer standing and can rejoin. Latecomers wait for the next race.
- Friends' pages are plain `http`, so browser features that need `https` are not available.
- Check everything from the network in `Room.receive`.
- `npm run play` is solo, with the training dummy. Keep both working.
- `test/multiplayer.test.ts` and `test/party.test.ts` guard this. Keep them passing.

## Code map

| File | Holds |
| --- | --- |
| `src/level.ts` | The map as data: zones, ground, houses, props, platforms |
| `src/buildings.ts` | Building sizes, shared by the level and the art |
| `src/characters.ts` | The racers as data: names, colours, hair, outfits |
| `src/select.ts` | Select screen layout and movement between cards |
| `src/physics.ts` | One fighter: movement, dash, attack timing, all timers |
| `src/combat.ts` | Hitboxes and what each attack does (`EFFECTS`) |
| `src/ultimates.ts` | Each character's ultimate as data: timing, ranges, cooldowns |
| `src/specials.ts` | Falcons and the group buy |
| `src/chance.ts` | Luck that is the same on every device |
| `src/projectiles.ts` | Things ultimates throw: flight, piercing, what stops them |
| `src/platforms.ts` | Breakable platforms: what can break them, and when they return |
| `src/world.ts` | Everyone in the race; `stepWorld` advances one step |
| `src/dummy.ts` | Training dummy control |
| `src/camera.ts` | Vertical camera rules |
| `src/scene.ts` | Horizontal camera, parallax layers, lighting (`MOODS`), particles, on-screen text |
| `sounds/` | The sound effects themselves. `sounds/README.md` says when each plays |
| `src/sounds.ts` | The list of sounds, and what sets each one off |
| `src/speakers.ts` | Plays them, quieter with distance |
| `tools/make-sounds.ts` | Recipes for the made ones. Never replaces a file unless it is named |
| `src/songs.ts` | The music as data: tunes, chords, the order they play |
| `src/music.ts` | Instruments and playback |
| `src/main.ts` | Input and the game loop |
| `src/art/surface.ts` | Pixel buffer, colour mixing, seeded noise |
| `src/art/materials.ts` | Shared palettes and textures |
| `src/art/*.ts` | Player, select screen portraits, buildings, props, terrain and the pixel font |

### Rules for the code

- **Keep the simulation pure.** `physics.ts`, `combat.ts`, `platforms.ts`, `ultimates.ts`, `projectiles.ts`, `specials.ts`, `chance.ts`, `world.ts`, `dummy.ts`, `level.ts`, `buildings.ts`, `characters.ts` and `select.ts` must not touch the DOM, the clock or `Math.random()`. The same inputs must give the same run, so races can be tested, replayed or run on a server. Combat rules follow the same rule: put them in the simulation, not in `scene.ts`.
- **Everyone is a fighter.** Racers, dummies and enemies are all `Player` entries in `World.fighters`, driven by an `Input`. Computer-controlled ones get theirs from a brain, with a seeded random number kept in its state. Never special-case the local player in the simulation.
- **Attacks go through `combat.ts`.** Each step, `World.strikes` lists every attack box that is live. Fighters and breakable platforms are tested against it. Walls, boxes and floors should test against the same list, using `kind` to tell a punch from a smash and `power` (0 to 2) for how charged a punch is. Press H in the game to see the boxes.
- **New actions need a sound.** Add the name to `SOUNDS`, a recipe, a line in `sounds/README.md` and the moment it plays. Take it from a change of state, as `Listener` does, never from the simulation calling out.
- **The scene only draws.** `scene.ts` reads game state and never changes it. `Math.random()` is fine there for effects like dust.
- **Fixed timestep.** The simulation advances by `DT` (1/60 s) per step. Count durations such as stun or cooldowns in frames, as `coyote` and `buffer` do.
- **State per player.** Keep state on the `Player` object, not in module variables, so there can be more than one racer.
- **The map is data.** Add content through `GROUND`, `HOUSES`, `PROPS` and `PLATFORMS`, not special cases in code.
- **No runtime dependencies in the game itself.** It is plain TypeScript and canvas. The party host uses only `ws`. Ask before adding a library.
- Import with the `.ts` extension. Use only erasable TypeScript (no `enum`, no constructor parameter properties), because Node runs the tests directly.

### Rules for the map

- World units are art pixels, and y grows downward. A player's `x, y` is the centre of the feet.
- **Pits** are listed in `PITS`. `groundAt` ignores them and is for drawing and the camera; use `floorAt` for anything about standing or falling. Keep pits clear of houses, props and platform legs, and away from the start and the lodge.
- Falling in costs 1 second, then the racer drops from the sky onto firm ground just before that pit (`returnX`), never ahead of where they were lost. They cannot steer until they land.
- **Ice ledges and bridge sections break** after three punches of any power or one down smash (`TOUGHNESS`), showing cracks on the way, and return after 6 seconds (`REGROW`). Never make a break permanent on the main route, or a leader could end the race for everyone behind. Wood planks, crates, roofs and awnings only shake.
- **Wide chasms** (over 100 px) have a low way across on small stones and a high way on breakable ice, so a racer can drop from one to the other. Stone `pillar`s cannot be broken and stand only in pits.
- The map must be finishable with single jumps only. The test searches for a way, so it may need well-timed jumps. Double jumps are for shortcuts and better routes.
- Every platform except roofs must be reachable by a double jump from something below it, at most 98 px up.
- Houses stand on level ground inside the map.
- Platforms are one-way: jump up through them, hold down to drop.

The tests check all of this except the one-way jump up. Add a test with each new game rule.

## Art style

Cosy, painterly pixel art of a snowy storybook village: timber and stone cottages under deep snow, warm windows against cold blue shade. The journey runs from a bright morning to a starlit night with an aurora.

### How art is made

All art is painted by code into a `Surface` once at load, then drawn as sprites. There are no image files. Music is made the same way, from notes in `songs.ts`, and only original tunes. Sound effects are the exception: they are real files, so the user can listen to them and replace them. Build new art from the existing helpers so it matches: `stone`, `plaster`, `planks`, `logs`, `puff`, `snowCap`, `icicles`.

### Rules for the art

- **One pixel size.** Draw at 1:1 and round positions to whole pixels. Never scale or rotate a sprite. No smoothing, blur or anti-aliased edges. The canvas is scaled up by whole numbers only.
- **Use the shared palettes** in `materials.ts`: `SNOW`, `WARM_STONE`, `COOL_STONE`, `PLASTER`, `WOOD`, `OAK`, `DOORS`, `LEAVES`. If a new colour is truly needed, add a short ramp of 4 to 7 steps.
- **No pure black or neutral grey.** The darkest line is `OUTLINE` (`#2a2140`, deep plum). Snow shades to blue, and other shadows lean blue or purple.
- **Light comes from the top left.** Left and upper edges are lighter, right and lower edges darker.
- **Shade in steps** using `pick` on a ramp with noise. No smooth gradients. The sky uses dithered bands and lamp light uses stepped rings.
- **Texture, not flat fills.** Large surfaces get noise, seams or grain. Small characters may use flat colour with a lit side and a dark side.
- **Snow settles on everything outdoors.** Use `snowCap` on top edges and where objects meet the ground, and `icicles` under eaves and ledges.
- **Seeded variation.** Use `hash`, `noise` or `fbm` with a seed, never `Math.random()`, so art looks the same on every load.
- **Paint in daylight.** `scene.ts` tints art to the hour. Do not paint a night version. Put pixels that shine after dark in `glow`, and add `lights` for the pools around them.
- **Text uses the pixel font** (`drawText`), with its plum outline. Check that `font.ts` has every character you need, because missing ones show as blanks.

### Foreground and background

Players must be able to tell at a glance what they can stand on.

- **A full `OUTLINE` means racer or platform.** Every platform has one, including the snow lip on roofs and awnings. Never outline scenery that cannot be stood on.
- **Scenery is faded.** `scene.ts` hazes houses and props a little, and the street behind them a lot. The ground, platforms and racers keep full colour. Do not weaken this.
- **The camera rests on the ground, not the player.** It rises only when a player nears the top of the screen.

### Characters

There is one racer per picture in `References/Character reference/`, named after the file. To add one, add the picture and an entry in `src/characters.ts`; a test checks that they match. The pictures are references only, so never load them in the game.

All racers share one body (Seb's star is the one exception): about 27 px tall, large head, chunky limbs, thick winter clothes, and a one-pixel `OUTLINE` around the whole figure. Scenery mostly has no full outline, which is what makes characters stand out.

- All racers move the same. Tell them apart by hair, coat and scarf, and give each a different scarf colour. Keep them readable in both the morning and night zones.
- Draw frames facing right and mirror them for left.
- Attacks need a clear silhouette at this size: a wind-up, a hit and a recovery.
- Hit effects are made of snow, ice and sparks in the existing colours. Keep it playful, with no blood or gore.

### Zones

| Zone | Starts at x | Look |
| --- | --- | --- |
| Cottage Row | 0 | Morning, blue sky, cottages and gardens |
| Market Square | 1450 | Golden afternoon, stalls, tall townhouses, strings of bulbs |
| Beaverton | 2900 | Late afternoon, log cabins, the arrival sign, the beaver pond, two villagers caught short in the snow |
| Pinewood Trail | 4100 | Pink and orange sunset, dense pines, cabins |
| Frozen Falls | 5600 | Purple dusk, ice, crystals, cold blue light |
| Lantern Hill | 7000 | Night, stars, aurora, lamps leading up to the lodge |

The order and the passage of time are part of the design. New content should suit the zone it sits in.

### Before finishing any art change

Look at it in the game beside existing art, in daylight (`?x=300`) and at night (`?x=7600`). If it stands out as a different style, fix it before moving on.
