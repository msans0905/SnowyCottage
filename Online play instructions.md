# Mass' Cottage: online play instructions

One person hosts on their Mac. Everyone else joins from a browser on the **same Wi-Fi**, with nothing to install.

## Host

1. Plug in your Mac and keep the lid open.
2. Open the **Terminal** app, paste this and press Enter:

   ```
   cd ~/SnowyCottage && npm run party
   ```

3. The game opens in your browser. If your Mac asks about incoming connections, click **Allow**.
4. Send your friend the address at the bottom of the game, after "Friends open". It is also in Terminal, next to **Friends**, where you can copy it. It looks like `http://10.0.0.25:5180`. Do not send the `localhost` one, which only works on your Mac.
5. Wait until the bottom of the screen says **0 of 2 ready**. That means your friend is in.
6. Choose a racer with the arrows and press **Space** to lock in.
7. Once it says everyone is ready, press **Space**, choose a map with the arrows, and press **Space** to start.

After each race everyone locks in again, and you choose the map again.

- **End a race early:** press **Esc** twice.
- **Finish playing:** click the Terminal window and press **Ctrl + C**. This ends the party for everyone.

## Friend

1. Join the **same Wi-Fi** as the host and turn off any VPN.
2. Type the address the host sent you into Chrome, Safari or any other browser, including the `http://`. If the browser asks to find devices on your local network, click **Allow**.
3. Choose a racer with the arrows and press **Space** to lock in. On a phone, tap a racer, then tap it again.
4. Wait for the host to choose a map and start.

Do not open the **Mass' Cottage.html** file you were sent before. That one is only for playing alone.

If you lose the connection, leave the page open and it rejoins by itself.

## Controls

| Action | Keyboard | Phone |
| --- | --- | --- |
| Move | Left and Right | Arrows |
| Jump, and again in the air | Up | Up arrow |
| Dash | D | Double arrow |
| Punch, or hold to charge it | Space | Fist |
| Smash down | Down in the air | Down arrow in the air |
| Special ability | Shift | Star |

First to the end wins. `Rules and lore.md` has everything else.

## If it does not work

| Problem | Fix |
| --- | --- |
| The page does not open for your friend | Check the address, the `http://`, the Wi-Fi and any VPN |
| It still does not open | School, public and guest Wi-Fi often stop devices from reaching each other. Connect both to a phone hotspot, then stop the party and start it again |
| It worked last time but not today | The address can change. Send the new one |
| "Lost the host, trying again" | The host's Mac went to sleep, left the Wi-Fi or stopped the party |
| "A party is already running" | Press Ctrl + C in the other Terminal window, then try again |
| `Cannot find module` or `command not found: vite` | Run `cd ~/SnowyCottage && npm install`, then try again |
