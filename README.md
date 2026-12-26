# Riftline

A first-person, free-for-all arena game for 1–8 players. Summit Station is an original alpine outpost. First to 15 eliminations wins, or the best score after five minutes. Deaths break ties. A new round starts after eight seconds.

## Play

Open `dist/index.html` in a recent desktop browser with WebGL 2. **Practice with bots** works offline. For phones, use the deployed HTTPS link and rotate into landscape.

Choose a callsign and weapon, then **Create room**. Choose zero or more bots. Use **Copy link** and share with friends, then **Start match**. A friend can also open the game and type the six-character code under **Join room**. When running the file directly, Copy code replaces Copy link. Every player then needs a copy of the game. Friends arriving late can replace bots in a full room.

The host should stay in the foreground, ideally on a computer with good upload speed. Closing the host ends the match. An online match continues while the settings are open. Offline practice pauses.

## Vercel

Run `vercel --prod` in the project root. Choose a new project and the default root. Alternatively, import this folder as a Git project on Vercel. The included configuration serves the prebuilt dist folder. No database, environment variables or server process are required. Use a deployment URL that your friends can access.

For a minimal deployment, the standalone HTML can also be the only file in a fresh folder, named `index.html`, with Vercel's Other preset.

## Controls

- PC — WASD moves, Shift sprints, mouse looks, left click shoots, right click aims, R reloads, Tab shows scores and Esc opens settings. Click the arena to capture the mouse. If pointer lock is unavailable, drag while aiming to turn.
- Touch — use the left stick to move and push forward to the edge to sprint. Drag the right side to look. Hold and drag Fire to shoot and turn. Tap Aim to toggle zoom, Reload for a new magazine, or the score for standings.
- The Kestrel is an all-purpose rifle. The Viper fires quickly at short range. The Talon is a precise marksman rifle. Headshots deal double damage. Health regenerates after four seconds out of combat. Cyan markers indicate temporary spawn protection, which ends on firing.

## Networking and limitations

The game loads PeerJS 1.5.5 from jsDelivr on the first multiplayer action. The public PeerJS service handles signaling. WebRTC carries game messages between the host and each guest. There is no dedicated relay or persistent server. Some cellular, VPN and restrictive NAT networks may fail to connect. Try another network or a different host. Peer connections can reveal network addresses. Share room links only with trusted friends. Rooms have no accounts or anti-cheat.

The host runs firing, collision checks, bot navigation, health, scoring, spawns and rounds. Guests predict their movement and receive authoritative snapshots. See src/room.mjs and src/sim.mjs.

## Development

Use Node 22 or later. Run `npm install`, then `npm run build` after editing src. Commit the updated dist/index.html before deploying. Run `npm test` to exercise game rules, simulated peer messaging, DOM controls, and scene construction without a GPU. The tests use a simulated transport and do not verify live WebRTC or GPU rendering.

Three.js is bundled with its MIT license. Cover art was generated for this game. The map, models, sound effects and interface are generated or drawn in code.
