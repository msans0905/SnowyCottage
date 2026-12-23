# Mass' Cottage: how to start it

Open the **Terminal** app and paste the command you need. Both always run the newest version.

## Play with friends

```
cd ~/SnowyCottage && npm run party
```

1. The game opens in your browser. If macOS asks about incoming connections, click **Allow**.
2. Friends join the **same Wi-Fi** and type the address shown at the bottom of your screen into their browser, including the `http://`.
3. Everyone picks a racer and presses **Space** to lock it in (on a phone, tap the racer again). Once everyone has, you press **Space** again, choose a map with the arrows, and press **Space** to start.

The full steps, with what to tell your friend, are in `Online play instructions.md`.

Keep Terminal open, the lid open and your Mac plugged in. If you close it, the party ends for everyone.

## Play alone

```
cd ~/SnowyCottage && npm run play
```

## Send the game to a friend

```
cd ~/SnowyCottage && npm run share
```

Finder opens with the file **Mass' Cottage.html**. Send it to them. They double-click it and play alone, on any computer, with nothing to install. If the file is too big to send, send the zip beside it, and they open that first.

It is a copy of the game as it is now. After changing the game, run this again and send the new file.

## Get to the end quickly

Pick **Dev**, start, and press **Shift** to fly. Arrows steer, and Shift again lands. In a party, only your Mac can pick Dev.

When playing alone with `npm run dev`, you can add these to the address, joined with `&`:

- `?time=day`, `evening` or `night`
- `?weather=clear`, `snow`, `rain` or `storm`
- `?map=cuba` to have Cuba chosen already
- `?losses=1` to smell as if you came last

For example: `?time=night&weather=storm`

## Listen to the sound effects

```
open ~/SnowyCottage/sounds
```

Click a file and press the **space bar**. To change one, replace it with your own `wav`, `mp3` or `m4a` of the same name.

## Stop

Click the Terminal window and press **Ctrl + C**.

## If it does not work

| Problem | Fix |
| --- | --- |
| It says it is already running | Press Ctrl + C in the other Terminal window, then try again |
| Friends cannot open the address | Check they are on the same Wi-Fi with any VPN off. School and public Wi-Fi often block this, so try a phone hotspot |
| `Cannot find module` or `command not found: vite` | Run `cd ~/SnowyCottage && npm install`, then try again |
