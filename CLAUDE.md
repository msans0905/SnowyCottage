# Mass' Cottage

The game is called **Mass' Cottage**, spelt like that. It was Snowy Cottage, and the folder, repo and package still are.

A brawl platformer. Players race through a snowy village, or through Cuba, and fight along the way. **The goal is to reach the end first.**

Two rules decide most questions:

1. **It is a race.** Combat exists to gain or cost ground, such as knocking a rival back, stalling them or taking a better route. A fight should never matter more than the finish line.
2. **The art style stays the same everywhere.** Anything new must look like it was always part of this game, on either map. See [Art style](#art-style).

## Status

Built: a character select screen with twelve racers, then a map select screen, two maps (the village in six zones and Cuba in seven), racers who can run, double jump, drop through ledges, dash, punch, charge a punch (red, then purple), down smash and finish at Mass's cottage, two training dummies near the start, pits with a 1 second respawn, ice ledges and bridge sections that break and grow back, a timer and touch controls.

Also built: Wi-Fi parties for one person per racer, with a lobby, countdown, places and results.

Also built: ultimates on Shift for all twelve racers, with a 5 second cooldown for testing (`TEST_COOLDOWN`).

- **Aidan, scissors:** cuts the victim's hair for the rest of the race and starts 10 seconds of bleeding. They get slower until they are out. Standing still on any ground for 1 full second stops it.
- **Brad, Huh:** flies level through every racer until it meets a wall or something breakable. Swaps left with right and up with down for 5 seconds.
- **Dan, HATarang:** flies about half a screen and returns. Stuns for 1.5 seconds. The third racer hit breaks it, and the hat returns when the cooldown ends.
- **Deez, rhino:** 5 seconds at 1.35 times running speed. Nothing but pits and falcons can stop it. Stuns whoever it touches for 1 second and throws them behind it. Same hit box as before.
- **Jonathan, Sienna:** he whistles and Sienna comes for 12 seconds (`BUDDY`, rules in `src/game/buddy.ts`). Meanwhile he wears a classic suit with a red tie and no scarf, and he runs 1.15 times as fast. She follows a little behind him and goes for the nearest rival within 140 px (always a little more than Kai's phone reaches), keeping them as her target, even out of range, until someone else is nearer. Lost in any way, she is back beside him in 18 steps, and so is she when 200 px from him, about the edge of his screen. His going into a pit does not end it. If he finishes while she is there, she stays beside him without fighting, and if he has won they go into the cottage together (`goers` in `src/game/finale.ts`). She is a `Player` with `follows` set, in `World.fighters` from the start and `gone` until called, so she is hit, stunned and frozen like anyone, but **she is never a player**: not in `ROSTER` or `MAX_PLAYERS`, never finishes, takes no place, buys nothing, and falcons, JP and the group buy ignore her. Anything new that counts or picks players must skip `follows >= 0`. She and Jonathan cannot hurt each other (`together`), and she cannot break platforms.
- **JP, Slingshot:** his arms stretch to the nearest two ahead (`SLING`, 240 px), whichever way he faces. They come back 60% of how far ahead they were, 90 px at most, and he lands between them. All three move along set arcs (`haul`, in `physics.ts`), never into a pit. One ahead: he lands just past them. Nobody: 1 second until he can try again.
- **Kai, Tough Phone Watching:** 6 seconds (`PHONE`) looking down at his phone. He cannot dash, and everything else is as usual except snowballs. Everyone within 115 px to either side has to face him (`stare`) and drifts towards him at 60 px a second on top of their own movement (`drawn`), so they can fight it or use it. It respects `guard`. Because of `stare`, a dash goes by `dashWay`, never `facing`.
- **Plax, skates:** 6 seconds (`SKATES`) at 1.5 times running speed on anything. He slides on after letting go but turns as well as boots on firm ground, and a dash loses no speed as it ends. Every platform and stretch of road he touches is ice for the rest of the race (`World.ice`, rules in `src/game/ice.ts`), for everyone, with exactly the grip of ice in the snow (`ICE`) and no extra speed. Ice on a platform goes when the platform breaks. Unlike the ice in the snow it may lie right up to a pit.
- **Mass, falcons:** from pressing Shift until the last bird has gone he wears a red Falcons jersey and a brown beanie with a beige pattern (`OUTFITS`, only looks, as is Jonathan's suit). 1 to 5, evenly likely, never more than 60% of the players. They hover for 1 second in everyone's sky, then each takes a different racer at random, for one respawn. Each has a 2.5% chance of taking Mass instead.
- **Jewca, group buy:** stands still for half a second to pull the lever, then moves freely while the reel turns on every screen. A hit at the lever stops it. The symbol, 1 to 5, is how many people can be drawn in by running past them within 10 seconds. Each of those freezes for their own half-second pull, moves while their reel turns, seen only by them, then is slowed by what they roll (`DEBT`). The fifth symbol comes up 7.5% of the time and the other four evenly. It differs by reel: on Jewca's it is the **max win** (the 1000X bauble: 5 people and 3 seconds of invincibility), on anyone else's it is the **min win** (IKF: slowed like a 4, then out). IKF must never show on Jewca's reel. The coins round Jewca are the people still to be drawn in.

Also built: a sound effect for every action and ultimate, as files in `sounds/`. N turns them off. The current ones are placeholders the user expects to change, perhaps from reference recordings.

Also built: three background songs that play in turn, starting at the first key or tap. M or the corner button turns them off, and the choice is remembered.
- **Gio, pen:** a quick puff, then 6 seconds at 1.35 times running speed. Whoever he passes has to puff too: 3 seconds unable to attack or dash, 5 seconds at 0.4 speed and 10 seconds of a blurred screen, all counted from being passed (`PEN`). They cannot be caught again until the blur ends. A hit knocks the pen away but not the rest. Only their own screen blurs (`paintHaze`), and the text on it stays clear.
- **Seb, basketball star:** 8 seconds as a star about one and a half times everyone's size (`STAR` for the art, `HOOPS.body` for the hit box) in a gold and purple number 23 jersey, dribbling throughout. Jumps 1.2 times as hard, runs 1.1 times as fast, dashes further. Charging does not slow him. Punches count one stage up, and a purple one is a slam dunk: a leap forward that puts out everyone where it lands. He is easier to hit, and his punch, smash and dunk reach further to match. Only walls and floors still treat him as normal size, so changing never traps him. His grunts are an athlete's effort sounds, never an impression of anyone's race.

Also built: **two maps** and a screen to choose between them after the racer, `Mass' Cottage` and `Cuba` (`MapId`: `cottage`, `cuba`). The game is still called Mass' Cottage. In a party only the host chooses, once everyone has locked in, and everyone sees which. Add `?map=cuba` to the address to have it chosen already.

- **A race carries its map** (`World.map`). `src/maps/level.ts` always describes one map at a time, through live bindings (`PLATFORMS`, `GOAL_X` and so on). `useMap` swaps them, and `createWorld` and `stepWorld` call it first. Never copy one of them into a constant when a module loads: use `perMap`, or it will be the village's for ever.
- **Cuba** (`src/maps/cuba.ts`), asked for by the user zone by zone: resort lobby, lobby bar, outdoor lounge with a glass bridge over water, the pool, the jungle boardwalk, the beach bar and the beach. Each zone has platforms no other has; a test checks it.
- **Indoors** (`ROOMS`, `indoors`): no rain, lightning, fires or Muttley. The walls have real holes for windows (`cuba/rooms.ts`).
- **Water:** `WATER` is for wading and swimming (`SWIM`): slower the deeper it is, sinking slowly once over the head, and every press of jump is another stroke up. It never hurts. A pit with `wet` only looks like water; falling in still costs a respawn. `src/screen/water.ts` draws both over the racers.
- **The man selling chicken and rice** (`Vendor`, in `extras`) stands by the pool. He only waves and shouts for now. **The user wants something added to him later; ask what.**
- **The ending in Cuba** is the water's edge. The winner runs down a jetty and dives into the ocean while the others watch from the sand (`dive` in `src/game/finale.ts`).
- **No snow in Cuba:** paint its art inside `inClimate(true, ...)`, where `snowCap` and `icicles` draw nothing and roofs are clay tiles. `skyOf` turns its snowy days into clear ones.

Also built: the finish. `GOAL_X` is the line, under an arch in front of Mass's cottage (`src/art/places/cottage.ts`, after the two photos in `References/Image References`). Being past it finishes, in the air or not.

Also built: a scoreboard after each race, before the offer to play again. First place adds a mark to the character, not the person. The host keeps the tally (`Room.tally`) until it stops, and solo play keeps its own in `sessionStorage`.

Also built: what follows a race (`src/game/finale.ts`): a 3 second pause once everyone is home (`CLOSING`, alone too; the user did not want a countdown shown or heard), a moment of result, then every screen shows the winner walking into the cottage and "(name) has entered the cottage!", then the scoreboard, then choosing again. It is a separate `World` posed for show, so nothing in it is raced. The host moves everyone on after `FINALE_TIME`, or sooner with Space.

Also built: win streaks (`src/game/tally.ts`). From 3 wins in a row a character has a flame on the scoreboard and select screen, glows (`paintGlow`; the user did not want flames drawn on the racer), and runs 1.1 times as fast (`STREAK`, on top of anything else) until they lose. It belongs to the character, and sitting out does not end it. Nobody can lose when playing alone, so there it lasts until the tab closes.

Also built: the opposite of a streak, for whoever comes last (`Tally.losses`, `cameLast`, `stinks`, art in `src/art/people/stink.ts`). It belongs to the character and lasts until they race without coming last. The pile on the select screen and scoreboard grows at 2 and turns crusty at 3; the effect in the race never scales. Any shopkeeper may throw them out (`STINK`): after 15 steps, without shutting the shop, or after the police have come if it was going to be a raid. **The smell must stop during any ultimate that changes the racer's body**, the rhino and the star so far. Add later ones to `stinks`. Nobody can come last alone; add `?losses=1` to the address to see it.

Also built: the hour and the weather (`src/game/weather.ts` for the rules, `src/screen/sky.ts` for the look). `skyOf(seed)` picks one of each per race: day, evening and night a third each; clear half the time, and snow, rain and storms a sixth each. `createWorld` gives fair weather unless told otherwise, so tests and the select screen are not affected. Add `?time=night&weather=storm` to the address to choose.

- **Snow:** `icePatches` on level road, never on the run-up to a pit. `ICE` is the grip left.
- **Lightning** (`LIGHTNING`, `World.storm`): a bolt is drawn, crackles for 48 steps, then lands. A racer is stunned (it respects `guard`), wood in `WOOD` burns, a shopkeeper is lost for the race (1%), or it is far off and does nothing.
- **Fire** (`FIRE`): 6 seconds, always low enough to jump and never near a pit. Touching one is a hit (`fire` in `EFFECTS`): stunned like lightning, thrown back the way they came, then sooty with glowing embers for a while (`burnt`). It never kills; the user changed that. Only the low flames in front (`paintFlames`) burn, so they must stay easy to see. A crate burns down its sides too (`deep`).
- **Thunder:** besides the strikes, it rolls in the background all through a storm (`Speakers.rumble`).

Also built: Muttley, a pirate dog (`src/game/dog.ts`, art in `src/art/people/dog.ts`, after `MuttleyDog.png`). Only when rain is falling, storms included: 1 to 3 of him, evenly likely, sitting, lying or asleep. He is only scenery, so he has no outline, and he barks once as this screen's racer passes. In the scene after a race in that weather he is always there, asleep by the cottage steps until the winner's name wakes him. After each strike in a storm there is a separate 10% chance (`LIGHTNING.dog`) of one more bolt just for him, which takes nothing from the odds of the others and hurts nobody else. Struck, he is singed and sad for the rest of the race, whimpers instead of barking, and cannot be struck again (`storm.singed`, `dogsNow`).

**Temporary: the Dev racer.** Shift turns flying on and off. In a party only the host's computer can pick it. The user will ask for it to be removed: delete everything marked `DEV` and its tests.

**Temporary: racing the bots** (`src/game/rivals.ts`). Alone, standing still for a second at the stand behind the start turns the two training dummies into `Bot 1` and `Bot 2`. They run back to the stand, 3, 2, 1, and race to the end, trying out jumps ahead of time with the real `step` (`plan`). They dash and throw plain punches, and have no ultimate. Losing to one ends a streak, a bot that wins gets the ending, and bots are never on the scoreboard. Everything is kept in the dummies' `Brain`, so parties have no stand. The user will ask for it to be removed: delete `rivals.ts`, `botStand.ts`, `rivals.test.ts` and everything marked `RIVALS`.

Decided: a race opens with only the title, no controls or rules on screen. They are in `Rules and lore.md`.

Decided: the select screen says "Choose BSTL member".

Decided: in a party everyone locks in a racer before every race (`Member.ready`), and the host can only start once all have. Changing racer unlocks.

Decided: movement has a little momentum. Letting go slides about 23 px (`GROUND_STOP`), a dash ends at 0.7 times running speed (`DASH.keep`; the user twice found more too fast), and jumping out of one leaves running speed at most, and a dash is faster the faster the racer was already going (`DASH.carry`). Turning round stays quick. Dash is its own button, D or the double arrow on phones, so A and D no longer move.

Decided: every racer has the same basic abilities, plus one ultimate of their own. Hits stun, slow and push. Charging slows the racer more the longer it is held, and a punch goes the way the racer faces at the moment it lands.

Also built: four shops along the road (`SHOPS`, from any house whose spec has `sells`), one each in the first four zones. There were six; the user found that too many.

- **Looks:** every shop, and any added later, comes in three (`shopSpec`): a log cottage with its counter at the road, a plaster house selling on the second floor, and a tall stone one selling at the top. Each race picks one for each shop from the seed (`shopLook`). `PLATFORMS` holds the steps and roofs of all of them, marked with `part`, and `broken` is -1 for those not in this race.
- **Buying:** standing still at the counter for half a second (`SERVE`), free, once per shop per racer per race. `spotOf` says where.
- **Waiting:** a sale shuts the shop for 4 seconds (`SHUT`, `World.shut`) for everyone, with a shutter and a countdown on the sign. Whoever is waiting when it opens is served together, and people served together get the same luck.
- **Dress:** a shop must show at a glance what it sells: sign, colours, awning and garden, all from `goodIcon` and `GOOD_COLOURS`. The one shopkeeper is a stand-in; the user wants different ones later.

What they sell:

- **Movement Boost** (green arrow up; `jump` in the code): 10 seconds of jumping 1.1 times as hard, which is about a fifth higher, and running 1.2 times as fast to match. Both drop to 1.06 while the rhino, the star or the pen is already going. It multiplies slowness as usual, so it only takes the edge off.
- **Ghost dash:** for 15 seconds, nothing can hit a racer in the middle of a dash. Speed, length and wait of the dash stay the same. It uses `guard`, so anything new that hits people must respect `guard` too.
- **Snowballs** (snowflake, an ice-block shop): kept for the whole race. A tapped punch throws one, at most every 3 seconds, and is a plain punch otherwise; charged punches are unchanged. It flies a little faster than running and freezes the first racer it meets, even in mid-air, for 3 seconds, then they drop and are safe for 1 second. Any other hit breaks the ice early. Not usable while a mode changes what the hands do: the star, the rhino and Kai's phone so far, and any later one like them.
- **Zyn Bandits** (`BANDITS`, a bad one): every purchase has a 10% chance of turning the shop, in front of everyone, into a police station while it is shut, with an officer in place of the shopkeeper. The buyer gets no power-up. Border patrol then pats them down for 3 seconds the first time they stand past each of the next 2 borders between zones. Nobody can hit them meanwhile except falcons, and a rhino is only stopped once it ends. It must never show before the purchase, or people would walk past.

Not built: enemies, a cooldown for each character, breakable walls, boxes or ground, other hazards, win/lose by placement.

Not decided. Ask before building anything that depends on these:

- Whether there is also health or knockouts. Bleeding out works like a pit for now: out for 1 second, then dropped back in
- Final cooldowns, and what else the shops sell
- Whether the camera follows each player or is shared

Update this section when something is built or decided.

## Commands

Needs Node 22.18 or newer.

```
npm install
npm run party    # build, then host for everyone on the Wi-Fi
npm run play     # open the game in the browser
npm run dev      # play locally; add ?x=3000 to the address to start further along
npm run share    # pack it all into one page in share/, to send to a friend who plays alone
npm run sounds   # make any missing sound files; add a name to remake one
npm test         # map and movement tests, no browser needed
npm run build    # type check, then static site in dist/
```

Before calling a change done, run `npm test` and `npm run build`. For anything visible, also look at it in the browser.

`Rules and lore.md` explains the game to players: the idea, the controls and every racer's ability. Update it whenever a rule, control, racer or ability changes, in plain words with no code. A test checks that every racer is in it.

`DevTools.md` has the user's own steps for opening the game, and `Online play instructions.md` the steps for the host and for friends in a party. Keep both correct if the commands or the menus change.

## Multiplayer

The host and friends, one for every racer except Dev, on the same Wi-Fi (`MAX_PLAYERS`, worked out from `ROSTER`, 12 now; anything laid out per player must keep fitting as it grows), each on their own device, hosted from the user's Mac with `npm run party`. Decided: local Wi-Fi hosting, no online service.

- The host (`server/room.ts`) runs the only true race. Devices send buttons and get the race back 30 times a second.
- Each device runs its own copy ahead of the host so its racer reacts at once, then corrects itself (`src/net/predict.ts`). This only works while the simulation gives the same result everywhere.
- `World` must survive JSON unchanged. No gaps in lists, `undefined`, `Infinity`, `Map` or class instances. Avoid `Math.sin`, `Math.pow` and similar in the simulation, because browsers can round them differently.
- New fields on `Player` are sent automatically if `createPlayer` sets them. New state anywhere else in `World` must be added to `Snapshot` in `src/net/protocol.ts`.
- Luck in the race comes from `chance(world.seed, ...)`, with a number for what the draw is for. Never share one running sequence, or devices that guess ahead would see different results.
- `scene.me` is the racer this screen follows. Nothing else may assume the local player is number 0.
- One-off effects must come from `world.hits`, `world.breaks` or a change of state, never from an exact frame number, because a device can skip or repeat frames.
- The host's `map` message is only taken in the lobby. The choice is in `Lobby.map`, and each race's own in `Snapshot.map`.
- Two people cannot pick the same racer, which is why the limit comes from the roster. Someone who drops out leaves their racer standing and can rejoin. Latecomers wait for the next race.
- Friends' pages are plain `http`, so browser features that need `https` are not available.
- Check everything from the network in `Room.receive`.
- `npm run play` is solo, with the training dummies. Keep both working.
- `test/multiplayer.test.ts` and `test/party.test.ts` guard this. Keep them passing.

## Code map

| File | Holds |
| --- | --- |
| `src/main.ts` | Input, the menus and the game loop |
| **`src/maps/`** | **The maps as data** |
| `types.ts` | What a map is made of |
| `village.ts`, `cuba.ts` | The two maps: zones, ground, pits, houses, props, platforms |
| `level.ts` | The one being raced on, and questions about it: what is underfoot, how deep the water is |
| `buildings.ts` | Building sizes, shared by the maps and the art |
| **`src/game/`** | **The rules. Everything here is the pure simulation** |
| `world.ts` | Everyone in the race; `stepWorld` advances one step |
| `physics.ts` | One fighter: movement, swimming, dash, attack timing, all timers |
| `combat.ts` | Hitboxes and what each attack does (`EFFECTS`) |
| `characters.ts` | The racers as data: names, colours, hair, outfits, and everyone who is only drawn |
| `ultimates.ts` | Each character's ultimate as data: timing, ranges, cooldowns |
| `specials.ts` | Falcons and the group buy |
| `projectiles.ts` | Things ultimates throw: flight, piercing, what stops them |
| `platforms.ts` | Breakable platforms: what can break them, and when they return |
| `goods.ts`, `shops.ts` | What the shops sell, and buying from them |
| `weather.ts` | The hour, ice, lightning and fire |
| `ice.ts` | What is slippery: ice in the snow, and what Plax freezes |
| `buddy.ts` | Sienna: following, choosing a target, coming back |
| `patrol.ts` | The border patrol agent running off after a search. Only for show, but he falls, trips and gets hit like anyone |
| `dog.ts` | Where Muttley is |
| `dummy.ts` | Training dummies' control |
| `rivals.ts` | Temporary: the dummies as opponents, and how they find their way |
| `tally.ts` | Wins and streaks |
| `finale.ts` | The winner going into the cottage or the sea |
| `chance.ts` | Luck that is the same on every device |
| **`src/screen/`** | **What is drawn, and where** |
| `scene.ts` | Horizontal camera, parallax layers, particles, on-screen text. Paints each map once, the first time it is needed (`wear`) |
| `water.ts` | Water over whoever is in it |
| `camera.ts` | Vertical camera rules |
| `sky.ts` | Colours of each hour and weather, for each map |
| `select.ts` | Layout of the racer and map select screens |
| **`src/net/`** | **A device's side of a party:** `party.ts`, `predict.ts`, `protocol.ts` |
| **`src/audio/`** | **Sound:** `sounds.ts` lists them and what sets each off, `speakers.ts` plays them, `songs.ts` is the music as data, `music.ts` plays it |
| **`src/art/`** | **All the painting** |
| `tools/` | `surface.ts` (pixel buffer, colour mixing, seeded noise), `materials.ts` (shared palettes and textures), `font.ts` |
| `people/` | Racers, their portraits, Muttley, the stink |
| `places/` | Buildings, the cottage, lanterns, props, terrain, and `postcards.ts` for the map select screen |
| `places/cuba/` | Cuba's ground, backdrop, indoor walls, props and platforms |
| `effects/` | Hits, goods, slot machine, weather |
| `server/` | The party host |
| `sounds/` | The sound effects themselves. `sounds/README.md` says when each plays |
| `tools/share.ts` | Packs the game into one page that runs from disk, so nothing may be loaded from a separate file |
| `tools/make-sounds.ts` | Recipes for the made ones. Never replaces a file unless it is named |

New files go in the folder they belong to, never loose in `src/`. The user asked for a tidy tree; `.vscode/settings.json` also hides what they never open.

### Rules for the code

- **Keep the simulation pure.** Everything in `src/game/` and `src/maps/`, and `src/screen/select.ts`, must not touch the DOM, the clock or `Math.random()`. The same inputs must give the same run, so races can be tested, replayed or run on a server. Combat rules follow the same rule: put them in the simulation, not in `scene.ts`.
- **Everyone is a fighter.** Racers, dummies and enemies are all `Player` entries in `World.fighters`, driven by an `Input`. Computer-controlled ones get theirs from a brain, with a seeded random number kept in its state. Never special-case the local player in the simulation.
- **Attacks go through `combat.ts`.** Each step, `World.strikes` lists every attack box that is live. Fighters and breakable platforms are tested against it. Walls, boxes and floors should test against the same list, using `kind` to tell a punch from a smash and `power` (0 to 2) for how charged a punch is. Press H in the game to see the boxes.
- **New actions need a sound.** Add the name to `SOUNDS`, a recipe, a line in `sounds/README.md` and the moment it plays. Take it from a change of state, as `Listener` does, never from the simulation calling out.
- **The scene only draws.** `scene.ts` reads game state and never changes it. `Math.random()` is fine there for effects like dust.
- **Fixed timestep.** The simulation advances by `DT` (1/60 s) per step. Count durations such as stun or cooldowns in frames, as `coyote` and `buffer` do.
- **State per player.** Keep state on the `Player` object, not in module variables, so there can be more than one racer.
- **The maps are data.** Add content to `village.ts` or `cuba.ts`, not special cases in code. A new map is a new file there, an entry in `MAPS` and a postcard.
- **No runtime dependencies in the game itself.** It is plain TypeScript and canvas. The party host uses only `ws`. Ask before adding a library.
- Import with the `.ts` extension. Use only erasable TypeScript (no `enum`, no constructor parameter properties), because Node runs the tests directly.

### Rules for the map

- The tests run these for every map.
- World units are art pixels, and y grows downward. A player's `x, y` is the centre of the feet.
- **Pits** are listed in `PITS`. `groundAt` ignores them and is for drawing and the camera; use `floorAt` for anything about standing or falling. Keep pits clear of houses, props and platform legs, and away from the start and the finish.
- Falling in costs 1 second, then the racer drops from the sky onto firm ground just before that pit (`returnX`), never ahead of where they were lost. They cannot steer until they land.
- **Ice ledges, bridge sections and panes of glass break** after three punches of any power or one down smash (`TOUGHNESS`), showing cracks on the way, and return after 6 seconds (`REGROW`). Never make a break permanent on the main route, or a leader could end the race for everyone behind. Wood planks, crates, roofs, awnings and big lanterns only shake.
- **Wide chasms** (over 100 px) have a low way across on small stones and a high way on breakable ice, so a racer can drop from one to the other. Stone `pillar`s cannot be broken and stand only in pits.
- The map must be finishable with single jumps only. The test searches for a way, so it may need well-timed jumps. Double jumps are for shortcuts and better routes.
- Every platform except roofs must be reachable by a double jump from something below it, at most 98 px up.
- Houses stand on level ground inside the map.
- Platforms are one-way: jump up through them, hold down to drop.

The tests check all of this except the one-way jump up. Add a test with each new game rule.

## Art style

Cosy, painterly pixel art. The village is a snowy storybook: timber and stone cottages under deep snow, warm windows against cold blue shade. Cuba is the same hand in the sun: clay roofs, thatch, palms, tiles and clear green water. A race is by bright day, at sunset or on a starlit night with an aurora.

### How art is made

All art is painted by code into a `Surface` once at load, then drawn as sprites. There are no image files. Music is made the same way, from notes in `songs.ts`, and only original tunes. Sound effects are the exception: they are real files, so the user can listen to them and replace them. Build new art from the existing helpers so it matches: `stone`, `plaster`, `planks`, `logs`, `puff`, `snowCap`, `icicles`.

### Rules for the art

- **One pixel size.** Draw at 1:1 and round positions to whole pixels. Never scale or rotate a sprite. No smoothing, blur or anti-aliased edges. The one exception is `paintHaze`, which the user asked for, and it is made of whole-pixel copies. The canvas is scaled up by whole numbers only.
- **Use the shared palettes** in `materials.ts`: `SNOW`, `WARM_STONE`, `COOL_STONE`, `PLASTER`, `WOOD`, `OAK`, `DOORS`, `LEAVES`, and for Cuba `SAND`, `PALM`, `THATCH`, `CLAY`, `MARBLE`, `SEA_GREEN`. If a new colour is truly needed, add a short ramp of 4 to 7 steps.
- **No pure black or neutral grey.** The darkest line is `OUTLINE` (`#2a2140`, deep plum). Snow shades to blue, and other shadows lean blue or purple.
- **Light comes from the top left.** Left and upper edges are lighter, right and lower edges darker.
- **Shade in steps** using `pick` on a ramp with noise. No smooth gradients. The sky uses dithered bands and lamp light uses stepped rings.
- **Texture, not flat fills.** Large surfaces get noise, seams or grain. Small characters may use flat colour with a lit side and a dark side.
- **Snow settles on everything outdoors in the village.** Use `snowCap` on top edges and where objects meet the ground, and `icicles` under eaves and ledges.
- **Seeded variation.** Use `hash`, `noise` or `fbm` with a seed, never `Math.random()`, so art looks the same on every load.
- **Paint in daylight.** `scene.ts` tints art to the hour. Do not paint a night version. Put pixels that shine after dark in `glow`, and add `lights` for the pools around them.
- **Text uses the pixel font** (`drawText`), with its plum outline. Check that `font.ts` has every character you need, because missing ones show as blanks.

### Foreground and background

Players must be able to tell at a glance what they can stand on.

- **A full `OUTLINE` means racer or platform.** Every platform has one, including the snow lip on roofs and awnings. Never outline scenery that cannot be stood on.
- **Scenery is faded.** `scene.ts` hazes houses and props a little, and the street behind them a lot. The ground, platforms and racers keep full colour. Do not weaken this.
- **The camera rests on the ground, not the player.** It rises only when a player nears the top of the screen.

### Characters

There is one racer per picture in `References/Character reference/`, named after the file, except pictures ending in `Buddy`, which are for helpers nobody can choose. To add one, add the picture and an entry in `src/game/characters.ts`; a test checks that they match. The pictures are references only, so never load them in the game.

All racers share one body (Seb's star is one exception, and Sienna's red dress and long hair the other; she has no scarf): about 27 px tall, large head, chunky limbs, thick winter clothes, and a one-pixel `OUTLINE` around the whole figure. Scenery mostly has no full outline, which is what makes characters stand out.

- All racers move the same. Tell them apart by hair, coat and scarf, and give each a different scarf colour. Keep them readable by day and by night.
- Draw frames facing right and mirror them for left.
- Attacks need a clear silhouette at this size: a wind-up, a hit and a recovery.
- Hit effects are made of snow, ice and sparks in the existing colours. Keep it playful, with no blood or gore.

### Zones

| Zone | Starts at x | Look |
| --- | --- | --- |
| Cottage Row | 0 | Cottages and gardens |
| Market Square | 1450 | Stalls, tall townhouses, strings of bulbs |
| Beaverton | 2900 | The arrival sign, two restaurants next to each other (Pirates and Crusty's, `named` in `src/maps/buildings.ts`), the beaver pond, two villagers caught short in the snow |
| Pinewood Trail | 4100 | Dense pines, cabins |
| Frozen Falls | 5600 | Ice, crystals, cold blue light, the M&M statue after the lake (a bit taller than a racer, as the user asked) |
| Lantern Hill | 7000 | A landmark on every level, one after another (`src/art/places/lanterns.ts`): the gate, the lantern maker's, the lantern tree, the beacon with its turning light, the Christmas tree. Above them a route over big hanging lanterns (platform kind `lantern`, on `ROPES`), and sky lanterns rising behind when it is clear or snowing |

In Cuba:

| Zone | Starts at x | Look | Its own platforms |
| --- | --- | --- | --- |
| Resort Lobby | 0 | Cream walls, tall arched windows, marble, reception | Suitcases, front desk, galleries, chandeliers, a trolley |
| Lobby Bar | 1250 | Dark wood, lit bottles, a band | The bar, glass racks, ceiling fans |
| Outdoor Lounge | 2300 | Terracotta terrace over a lagoon | Glass bridge, over stepping stones |
| The Pool | 3500 | Four depths, a pool bar, the chicken and rice stand | Floats, diving boards, thatched shades |
| Jungle Boardwalk | 5120 | Big trees, creepers, a ravine | Wooden decks, swinging logs, a fallen tree |
| Beach Bar | 6620 | Sand, torches, an old car | Surfboards, hammocks |
| The Beach | 7570 | Palms, a volleyball net, the jetty and the sea | Boats, lifeguard stands, sandcastles |

The order is part of the design. The hour is the same all along the road (`src/screen/sky.ts`), with a slight tint of its own for each zone. New content should suit the zone it sits in.

### Before finishing any art change

Look at it in the game beside existing art, in daylight (`?time=day&weather=clear`) and at night (`?time=night`), and in a storm. If it stands out as a different style, fix it before moving on.
