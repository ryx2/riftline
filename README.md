# Riftline

[**Play Riftline in your browser**](https://play-riftline.vercel.app) · [MIT license](LICENSE)

Riftline is an original first-person arena shooter for 1–8 players. Run a private room with friends on phones and computers, fill empty slots with bots, or practice solo.

![Redoubt courtyard in a staged desktop duel with the HUD hidden](docs/courtyard.jpg)

[Desktop practice HUD](docs/redoubt.jpg) · [Earlier Firewatch layout in Relay on emulated touch controls](docs/firewatch-touch.jpg) · [Close-up of two operators in a staged render test](docs/operators.jpg)

[Timberline sawmill](src/assets/map16.webp) · [Watch an earlier Drydock layout](docs/encounter.mp4) · [Aiming, reloading and switching scopes](docs/handling.mp4)

[Redoubt’s outer court](docs/palms.jpg) is a staged desktop view with the HUD hidden. Redoubt and the five Badlands arenas share [windblown date palms and layered cliffs](docs/desert-art.md).

## Quick start

1. Enter a player name. Open **Map & loadout** to preview the 28 arenas and choose from 12 classes, 28 weapons and 12 perks. In [Match](docs/woodlands-menu.jpg), tap a region to narrow the gallery. **Shuffle** picks another map in that region. **All 28** restores the full gallery.
2. Select **Practice with bots** for a solo round. Phone matches open in landscape. If your browser keeps the screen upright, turn the phone sideways with the top edge on the left.
3. For multiplayer, choose **Create room**. Friends can scan the QR code, open a shared link or type the six-character code under **Join room**. Use **Share** on supported devices or **Copy link** anywhere online. Scanning an invite opens the game so friends can pick a loadout before joining. The host controls the arena, mode and bot count.
4. Press **Start match**. If everyone is on the current version, the host waits up to 45 seconds after loading for friends to get ready. A [shared ready screen](docs/staging.jpg) counts down the final three seconds. Late arrivals can replace bots. Keep the host tab open and in front. Closing it ends the session.

| Mode | Goal | Round |
| --- | --- | --- |
| Free-for-all | 15 eliminations | 5 minutes |
| Gun Game | Advance through all 28 guns, one elimination per weapon | 10 minutes |
| One Shot | 20 eliminations, any hit is lethal | 5 minutes |
| Blitz | 30 eliminations with half reload times and instant respawns | 90 seconds |
| Relay | Hold a rotating zone with your team for 100 points | 4 minutes |

The [loading screen](docs/briefing.jpg) shows your start position and facing, the mode objective and your saved controls. Dashed outlines mark overhead cover. In Relay, the orange circle marks the current capture zone. Practice bots and the clock wait until your first frame. Joining a running multiplayer match leaves play uninterrupted.

**Play together** by selecting **Match → Relay** and hosting a room. Tap a name in the lobby to change sides. For two friends against two bots, set the bot count to two and put both friends on the same team. Bots fill the smaller side. They favor different paths into a zone and step away from your line of fire when space allows. Each team fits four players. Switching into a full team swaps seats with its last player.

Follow the arrow to the ring. It moves every 30 seconds. Your side scores one point per second while at least one teammate and no opponents are inside. Entering removes spawn protection. Friendly fire is off. Cyan chevrons identify teammates. An ally crossing your sight at arm’s length fades near the reticle. Opponents keep their diamond markers. Equal team scores at the buzzer are a draw.

The gold radar cone follows the lens and clips against cover at eye height. On the radar, cyan arrows show teammate headings and orange diamonds mark detected enemies. Your score is on the left, with the leading opponent or opposing team on the right. Tap the score or hold Tab to see the standings. [Relay results](docs/relay-standings.jpg) rank each squad by time on the objective. This example uses a staged eight-player finish.

Every third elimination in a life grants an eight-second radar scan. Signal reduces this to two. When time runs out, the highest score wins. In individual modes, fewer deaths break ties. The next round begins after eight seconds.

[Kill replay](docs/kill-replay.jpg) shows the opponent’s view during your usual respawn countdown. Press Space, click or tap **Skip** to exit early. Turn **Kill replay** off under Controls to stay in your own view. Blitz still respawns immediately. Each device reconstructs the action from recent positions and the confirmed shot, so the exact scope movement can differ from what the opponent saw. The screenshot shows a staged duel in emulated touch mode.

[Winning shot](docs/winning-shot.jpg) shows the last elimination in slow motion when someone reaches the individual score limit. Press Space, click or tap Skip to go to the standings. Each device reconstructs the view from recent player positions and the confirmed impact, including a cinematic move into the sights. No video is recorded or sent. Relay, timer finishes and players without enough continuous history go straight to the standings. The screenshot shows a staged duel on an emulated phone.

[Afterglow](src/assets/map14.webp) puts a dance floor between two streets. Use the mixing desks for crouch cover, shoot through either service window or circle behind the speakers. Six stage lights move across the floor, weapons and uniforms. The rotating mirror ball uses angled tiles with simulated reflections.

When Relay lands on the dance floor, the [ceiling rings](docs/afterglow-relay.jpg) turn cyan for your side, orange for opponents, gold for contested or white for empty. Each lit bar on the desks represents one second left. Taller bars mark five seconds. When the objective moves to the street, the desks switch back to animated equalizers. [Watch a staged capture](docs/afterglow.mp4) with the phone renderer, in-game audio and the HUD hidden.

[Shoot through the lodge windows](docs/shatter.mp4) in this staged Canopy duel with phone graphics, game audio and the HUD hidden. The 22 windows in Firewatch, Canopy, Summit Station, Crosswalk and Freight break on the first shot. Bullets keep going. The sound can give away your position and everyone sees the damage until the next round.

[Canopy](src/assets/map18.webp) connects two ranger stations on two levels. Take the ramp beside either side door to reach Rescue loft or Dispatch loft. [Cross the trestle](docs/trestle.mp4) past the strapped cases, then fire through one of four upstairs windows overlooking the trails. The clip shows a staged run with the phone renderer, in-game sound and the HUD hidden.

On the ground floor, cut through the trail doors or run under the bridge. Listen for wood footsteps overhead. Stand to [watch the crossing](docs/canopy.mp4) and crouch behind the sill to reload. The ground-floor clips show an earlier version of Canopy. If a friend has the old layout cached, refresh both browsers before hosting.

[Mayday](src/assets/map27.webp) starts Relay inside a wrecked cargo plane. Sprint through the torn ends, cross between the cargo doors or flank around the two detached engines. The pallets stop low shots. Stand to fire over them. [Watch a scripted run through the hold](docs/mayday.mp4) using the phone renderer with the HUD hidden and sound off.

Start in **Redoubt**, a sandstone fortress with three passable arches and cylindrical watchtowers. The timber gallery and four lanterns mark the center crossing. Try **Summit Station** for the observatory and tracking dish, **Dry Gulch** for lantern-lit shortcuts through two domed courtyards, **Night Market** for short fights between stalls, **Canopy** for close cover among firs and cabins, or **Drydock** for covered crossings.

On [Firewatch](src/assets/map17.webp), climb the east or west ramp to reach the [lookout](docs/fire-lookout.jpg). Circle the survey table to switch between four breakable windows. The low sills give you a steeper angle down the trail. Duck behind the high sills to reload. The covered trail below runs north to south and stays hidden from the lookout. The interior image is a staged desktop view with the HUD hidden.

Cross the covered ridge on **Ridgeline**, cut beneath the [Firewatch tower](src/assets/map17.webp) or the water tank on **Lookout**, and head into the linked lodges on **Canopy**. Watch for pollen under the [Firewatch tower](docs/forest-air.jpg) and windblown dust below the [Redoubt gate](docs/gate-air.jpg). Sunlight catches the particles as they pass through gaps in cover. Both screenshots are staged desktop views with the HUD hidden.

[Under the arches](docs/gulch.jpg) · [Dry Gulch from the street](docs/gulch-street.jpg) — staged desktop views with the HUD hidden. Run through either pair of arches or enter from the sides. The pillars block shots, and high shots can strike the curved stone overhead. If someone has the old layout with closed buildings, refresh both browsers before creating a room.

Cross the fire lane between [Kiln’s furnaces](src/assets/map07.webp), switch lanes under the arches on **Scorpion**, or use the columns on [Sun Dial](src/assets/map09.webp) to break sightlines.

On **Dust Bowl**, climb the ramps to the [aqueduct](docs/aqueduct.jpg) or slide through one of three lantern-lit vaults below it. The middle arch leads straight to the fountain. Low walls protect opposite ends of the outer arches. Radar chevrons indicate when a visible contact is more than 1.8 metres above or below you. [Watch a staged run](docs/aqueduct.mp4) captured with the mobile renderer and the HUD hidden.

Shoot the [fountain pool](docs/fountain.webp) to kick up spray and watch the waves spread. The image shows a staged hit in the touch renderer with the HUD hidden.

![Switchback under the moving lift, staged in-engine with the HUD hidden](src/assets/map03.webp)

Race through the elevated gates on **Switchback**, peek through the tunnel bays on **North Pass**, or crouch behind the snowplow on **Avalanche**. On **Icebreaker**, call out the red A or blue B chiller from either yard. Cross beneath the pipes between them or flank through the service yards. Follow fresh boot prints to find players in the snow. **Whiteout** trades the lift for a dense fir grove and blowing snow. Phones keep the last 144 prints and use fewer particles and a coarser snow surface.

![Staged desktop view from the fruit stall with the HUD hidden](docs/night-market.jpg)

On [Summit Station](docs/summit.jpg), cut through the blue Array lab or amber Operations wing. Each ground floor has two side entrances and a rear door. Crouch under the courtyard window to break sightlines, then stand to fire. In Relay, the lab displays show the active point and a countdown ring. The curved upper floors are scenery. [Watch a staged firefight](docs/summit-labs.mp4) captured with the mobile renderer and HUD hidden.

Choose **Match → Night Market** to fight through the lantern stalls. The five Metro arenas share illuminated storefronts and wet pavement. Look above the stalls for [the city skyline](docs/skyline.jpg), shown here in a staged desktop view. Each arena draws 42 towers with office windows, rooftop beacons and lit rooflines in one batch per view. Reflections use a second, simplified scene at 320 × 180 on mobile and 640 × 360 on desktop. It reflects simplified scenery, lights and nearby players.

All five Metro maps have distinct routes. The staged previews use the touch renderer with the HUD hidden. The Night Market and Skyline clips include game sound effects. The Crosswalk clip is silent.

| Map | Route to try |
| --- | --- |
| [Night Market](src/assets/map12.webp) | Enter [Lantern court](docs/lantern-court.mp4) through one of four offset doors. Use the paintings as full cover and the rails for crouched reloads. The first Relay point sits under the big lantern. |
| [Afterglow](src/assets/map14.webp) | Cut across the dance floor or flank the booths through the service road. |
| [Crosswalk](src/assets/map13.webp) | Take the [aisle through Central](docs/crosswalk.mp4) or Harbour. Shoot through the windows and duck behind the seats to reload. |
| [Skyline](src/assets/map11.webp) | Watch the [E4 express](docs/express.mp4) cross the market every 15 seconds. Both sides of the ticket window count down to its arrival. Crouch behind the counter to reload. |
| [The Grid](src/assets/map15.webp) | Weave between the server racks to break sightlines through the hall. |

[Watch a sprint through the earlier layout of The Grid](docs/wet-street.mp4). The five Metro arenas reflect nearby players on wet pavement, with spray from footsteps and slides. This silent slow-motion shot was staged in desktop Chrome using the mobile rendering path.

[Watch the rain in Night Market](docs/metro-rain.mp4). These two staged camera moves use the phone renderer with the HUD hidden. The clip plays the stereo ambience above its in-game level so you can hear the drops. The game keeps footsteps audible and only loads the rain audio for Metro matches with sound on.

[Watch four seconds of cover hits](docs/cover-hits.mp4) in a scripted mobile render. Shoot into a basket from above to split the fruit or fire at cement bags to kick up powder. These are local effects based on confirmed shot endpoints. Fruit resets at the start of the next round or when you rejoin. Pieces can differ between devices and never change damage or cover.

On [Freight](src/assets/map22.webp), the red R8 mail car connects the north siding to the loading bay. Take either ramp, duck below the six windows and sprint between the [parcel racks](docs/mail-aisle.webp) to the opposite door. The gap in front of the locomotive remains the fastest way across the tracks. [Watch a staged firefight](docs/mail-car.mp4) with the phone renderer and HUD hidden. Listen for steel footfalls up the ramp, then the short indoor reflections as you fire through the window.

On [Pier Nine](src/assets/map24.webp), use the clock to find the concourse and the ticket windows to watch the flanks. The Freight and Pier Nine previews show staged views using the phone renderer.

Take the high route in **Match → High Tide** or **Breakwater**. Follow the chevrons on the radar to climb the seawall under the crane or cross the causeway overlooking the fuel tanks. Crouch behind the taller plates to reload. Watch both ends of the ramp.

[Seawall on High Tide](src/assets/map23.webp) · [Tank farm on Breakwater](src/assets/map25.webp) — staged phone-renderer views with the HUD hidden.

[Drydock on desktop](docs/port-desktop.jpg) · [Fruit baskets](docs/produce.jpg) · [Cement bags](docs/port-cover.jpg) · [Steel drums](docs/drums.jpg) — staged views. The last three use the mobile renderer. The five city maps and five port maps use individual pieces on pallets. Movement and line-of-sight tests use the original cover footprint. Small gaps between pieces still block rounds.

[Lanterns at Night Market](docs/market-stalls.jpg) · [Under the Drydock bridge](docs/under-cover.jpg) · [Out on the quay](docs/quay.jpg) — staged views using the mobile renderer. Watch the glint on the rifle change as you walk out from under the roof.

![Drydock loading shed and container lane, staged in-engine with the HUD hidden](docs/harbor.jpg)

In **Match → Drydock**, take the first Relay point underneath the rescue tug. Enter between the two tool chests or flank along the keel. The yellow stands stop fire at head height. Crouch behind a red chest to reload. The six lights on the tug and each side of the stands show control of the point. One goes dark every five seconds. When the point moves to another lane, the lights go out.

[Watch the staged capture](docs/slipway.mp4) · [Stern view](docs/slipway.jpg). The clip uses the phone renderer with the HUD hidden. The still uses the desktop renderer.

The five Harbor arenas use ribbed cargo containers, loading sheds and a wet concrete apron. Phones use fewer folds in the steel panels. All players share the same cover and collision boundaries.

## Loadouts

![The twelve classes in the armory](docs/classes.jpg)

Choose **Map & loadout → Classes** to start with a weapon and perk. Friends see your class in a match, even after you customize its weapon and perk. The twelve operators share animations and hit detection. In Relay, look for cyan sleeve bands on teammates and orange on opponents. Choose **Perks** for the full list of bonuses.

![All twelve operators in a staged rendering with their default weapons](docs/class-lineup.jpg)

[See the uniform in Redoubt](docs/uniform.jpg) or [watch a sprint across the market](docs/stride.mp4). Both scenes are staged. The silent slow-motion clip uses the mobile renderer in desktop Chrome.

Under **Match**, select an arena photo, tap the preview for a floor plan and choose a game mode. The same 0–7 bot setting applies to practice and private rooms you host. Friends take priority over bots up to eight total players. Select zero to explore alone or to play with just friends.

On the Loadout tab, swipe the weapon to change guns, the perk to change perks, or the preset row to switch saved pairs. On a keyboard, use the left and right arrows for weapons, up and down for perks, and 1 through 9, 0, minus and equals for the 12 classes. Each preset saves locally as you change it. Gun Game overrides your starting weapon.

[Crossfire on an emulated phone](docs/crossfire.jpg) shows a staged hit from two directions. Red arcs mark where the last shots came from and fade over a second. Each stays pointed at the original bearing as you turn. The hip-fire crosshair estimates weapon spread and accounts for Focus. A white X confirms a hit and an orange X confirms an elimination.

[Listen to the stereo footstep demo](docs/footsteps.wav). A player crosses from left to right on gravel, then you hear your own boots on stone, grass, gravel and snow. This staged preview uses the in-game mixer with the final volume raised by 14 dB. Nearby steps follow the other player’s foot animation. Cover muffles them and at 16 metres they fade away. Aiming slows and quiets your own movement.

## Controls

[Crouch behind cover](docs/crouch.jpg) by tapping C or the kneeling button above Aim. Tap again to stand. If C is your saved aim key, use V to crouch. This lowers your eyes and weapon by 54 cm, slows movement and lowers the area enemies can hit. Tall crates can conceal you while shorter barriers may leave your helmet exposed. The screenshot is a staged side view.

[Slide into cover](docs/slide.mp4) by sprinting forward for a meter, then pressing crouch. On touch, keep your thumb on the stick and tap the highlighted Slide button. You can turn, aim and shoot while sliding. You finish crouched. The silent clip shows two staged views in Redoubt.

Controls appear for five seconds after spawning. Change the keyboard aim key and choose toggle or hold in Controls. The browser remembers your choice on this device.

- PC — WASD moves, Shift sprints, mouse looks, left click shoots, Q toggles aiming down sights, holding right click also aims, R reloads, Tab shows scores and Esc opens settings. Starting or resuming leaves your cursor free. Left-click the arena to capture it and press Esc to release it. If pointer lock is unavailable, drag while aiming to turn.
- Touch — use the left stick to move and push forward to the edge to sprint. Drag the right side to look. Hold and drag the cartridge button to shoot and turn. Tap Aim to toggle aiming down sights, the circular arrow to reload, or the score for standings.
- Touch aim assist defaults to **Light**. While aiming down sights, dragging toward a visible enemy within about 2° slows your swipe by up to 15%. There is no automatic tracking, hip-fire assist or pull toward the body. Select **Controls → Aim assist → Off** for unchanged drag speed. Your choice is saved on this device.
- The Kestrel is an all-purpose rifle. The Viper fires quickly at short range. The Talon is a precise marksman rifle. Headshots deal double damage. By default, health regenerates after four seconds out of combat. Cyan markers indicate temporary spawn protection, which ends on firing.

## Weapon handling

Rifles and machine guns use a ring and dot. Pistols and SMGs have a compact red dot, while shotguns have a wider ring. DMR and sniper scopes use graduated crosshairs. The [rear glass](docs/hip-glass.jpg) reflects the sky as you turn. The view through the tube opens up as you line up behind it. Aim to magnify the center while keeping a wider, defocused view around the scope. If frame rate drops enough to lower rendering quality below 86%, the game switches to one zoomed view with shaded edges.

[Walking into shadow](docs/crossing.mp4) shows the light moving over the gloves and receiver during a scripted desktop pass through the Redoubt arch.

[Reflex sight](docs/reflex.jpg) · [Sniper scope](docs/precision.jpg) · [DMR on Freight](docs/rail-scope.jpg) · [Watch the Glacier track a moving target in Redoubt](docs/scope.mp4). The clip uses the phone renderer, a staged encounter and in-game audio with the HUD hidden.

[Watch a slowed Kestrel reload](docs/reload.mp4) staged with the mobile renderer in Redoubt. The firing hand fits each weapon’s grip. The other hand pulls the magazine clear, turns at the wrist and lines up the replacement. Reloading early leaves a round visible in the outgoing magazine on weapons with exposed cartridges.

[Kestrel in the courtyard](docs/kestrel.jpg) · [Comet with a compact sight](docs/comet.jpg)

[The rotating preview](docs/turntable.jpg) and first-person view share 28 compressed models. The 23 shoulder stocks include open frames, cheek rests, folding designs and carved walnut. The loadout view uses a small studio reflection map on supported GPUs. Each weapon loads the first time you select it. The finish shader distinguishes matte polymer, worn metal and walnut. Baked shadows darken recessed areas around the moving parts. A simpler model is available while the asset downloads or if decoding fails.

[Kestrel with a polymer stock](docs/kestrel-finish.jpg) · [Riptide with walnut furniture](docs/riptide-finish.jpg) — staged reloads in Redoubt.

Each weapon class has its own aim speed. The camera follows the raised optic and eases back as the weapon lowers. The support hand swaps magazines or loads shells on the match clock, including Quickdraw and Blitz. Nearby shots are panned relative to your view. Distant shots lose volume and high frequencies.

[Watch a running opponent go down in Redoubt](docs/landing.mp4). The fall follows the hit and the runner’s momentum, adjusting for nearby cover and sloped ground. The rifle drops separately and can’t be picked up. The staged clip uses the phone renderer with game audio and the HUD hidden.

[Surface impacts on Drydock](docs/impact.jpg) show sparks coming off a metal container. Stone throws chips and alpine ground kicks up powder. Marks follow the visible surface and fade over 22 seconds. On phones, the renderer reuses space for 40 marks and 64 moving fragments or clouds. The host still uses the same collision shapes for every player.

[Watch a staged firing sequence at half speed](docs/recoil.mp4) featuring the Kestrel rifle, Riptide shotgun and Glacier sniper. Each class has a different recoil and recovery time. While aiming, the gun pivots around its reticle. Recoil is visual and the existing shot spread still applies. Smoke and spent cases reuse a fixed pool of objects.

## First-person movement

Look down during a [slide](docs/first-person-slide.jpg) to see the leading boot extend. Your legs and gear follow the same stride as the camera. Look away from the sun to see [your shadow](docs/first-person-shadow.jpg). These are staged Redoubt views with the HUD hidden. Phones use a projected silhouette on the ground, and desktop uses the full arena shadow pass. The Metro streets also reflect the local player.

[Sprint and slide through Icebreaker](docs/icebreaker-slide.mp4) in a silent, scripted touch-renderer clip. The six Alpine maps pick up prints at boot contact. Sliding kicks up loose powder and cuts two grooves. The trails are drawn locally, so their exact positions can vary between players.

## Opponents

Other players carry simplified versions of all 28 weapons. The game loads them together in one 525 KiB file. Helmet fittings, headsets, pouches and boots move with the skeleton. On phones, the renderer skips small equipment details at distance and restores them when you aim. [Nearby players cast moving shadows on the ground](docs/silhouette.jpg). Phones draw a simplified body and weapon for each sunlit player into a shared 512 × 256 texture. The silhouettes fade out between 16 and 24 meters. Close contact shading follows each foot at any distance. The linked frame is a staged in-engine capture with the mobile renderer.

## Networking and limitations

Both HTML builds include PeerJS 1.5.5 and initialize it on the first multiplayer action. The public PeerJS service handles signaling. WebRTC carries game messages between the host and each guest. There is no dedicated relay or persistent server. Some cellular, VPN and restrictive NAT networks may fail to connect. Try another network or a different host. Peer connections can reveal network addresses. Share room links only with trusted friends. Rooms have no accounts or anti-cheat.

If a guest disconnects, the host reserves their spot for 30 seconds. Guests retry automatically and can also select **Rejoin** after refreshing the same tab when session storage is available. Once the guest reconnects, the host allows up to 55 seconds of silence while the browser draws the arena, then restores the seven-second connection timeout. The match keeps running. Disconnected players can take damage, cannot score on a Relay point and wait to respawn until they return. Leaving while connected releases the spot immediately. Closing the host ends the room.

The host simulates matches at 60 steps per second and sends up to 24 snapshots per second. Inputs can advance the same clock between rendered frames. The host runs firing, collision checks, bot navigation, health, scoring, spawns and rounds. Guests predict their own movement and weapon feedback. For a delayed update, the guest compares the host’s coordinates and floor with the acknowledged move in a 64-command history. A matching reply preserves later movement. Host corrections still take effect immediately. When several movement updates arrive together, the host shares a limited distance allowance across them and checks each path for walls. If a short, legal step arrives early, it waits for the host clock. After 600 ms of silence the host freezes queued movement. A fresh input lets it check the intervening path in order, skipping old fire, slide and reload requests. The host discards the backlog after 1.5 seconds or 32 pending inputs. Guests echo the correction number so older moves in flight cannot cause repeated resets. A tap immediately plays the shot, moves the gun, ejects a case and updates the ammo display. The host confirms each volley and corrects the display if the shot was refused. Only confirmed shots can produce impact sounds, hit markers or damage. Other players move between recent host positions using a short playback delay that adapts to uneven delivery. Health, scores and hit markers use the latest update. The host skips obsolete positions on a backed-up connection and sends fresh shot events when it drains. Stalls longer than 128 shot events can lose visual or audio cues. Older clients use the previous snapshot format.

Run `node test/stream-benchmark.mjs` to compare the two formats over one simulated minute of Switchback Relay at 20 updates per second, with two idle players and six bots. It measures serialized game messages to one guest. Network overhead and signaling traffic are excluded.

## Development

Use Node.js 22 or newer and a WebGL 2 browser.

```sh
npm ci
npm test
python3 -m http.server 8080 --directory dist
```

Open [localhost](http://localhost:8080). Run `npm run build` after editing the source. Tests rebuild the game, simulate peer traffic and check game rules, spawn connectivity, weapon handling, scene construction and both control schemes. The renderer in the unit tests is a stub.

With Chrome installed, run `npm run test:browser` for a headless Playwright check of the WebGL game. It runs desktop and touch controls in isolated profiles, serves local files in memory, mutes audio and counts pointer lock requests without capturing your mouse.

[Playtest](.github/workflows/playtest.yml) runs the simulation, standalone build, desktop and emulated touch controls, and a two-browser Firewatch match on pull requests. The multiplayer check uses the live site when its HTML matches the build byte for byte. Otherwise it serves the local build. Both paths use public signaling.

After building, run `node test/reconnect.mjs` for an optional two-player test using Chrome and the public PeerJS service. This requires internet access. It interrupts a real WebRTC connection, refreshes the guest tab and verifies that the same player can fire again. Set `RIFT_ARENA=18 RIFT_GLASS=1 RIFT_SCOPE=1` to steer the guest through Canopy, shoot through both lodges and verify the glass and audio on both clients and after rejoining. Add `RIFT_TRESTLE=1` to enter the lower lodge, double back up the ramp, cross the bridge and verify the guest rejoins in Dispatch loft. Set `RIFT_KEEL=1` on Drydock to run a touch guest into the center, confirm capture on the host and rejoin under the boat. Set `RIFT_ARENA=6` to test Dry Gulch. Run `RIFT_ARENA=15 RIFT_SLIDE=1 node test/reconnect.mjs` to exercise the two-thumb slide in the open lanes of The Grid. Add `RIFT_SCOPE=1` to have the guest aim and fire a Glacier. Run `RIFT_ARENA=10 RIFT_VAULT=1 node test/reconnect.mjs` to steer the guest under the aqueduct and verify the same level after a disconnect and a reload. Add `RIFT_LAG=1` to queue host updates during the first 3.2 metres and check for jumps when they arrive. Add `RIFT_BURST=1` to deliver 4.5 metres of guest input in one batch. Add `RIFT_LAPS=1` for three longer loops past the Dust Bowl fountain or four laps through Drydock. Use `RIFT_KEEL=1 RIFT_LAPS=1 RIFT_BURST=1 node test/reconnect.mjs` to repeat the delay on the return runs.

For a self-contained offline practice file, run `npm run standalone` and open `Riftline.html`. Multiplayer requires internet access. To deploy on Vercel, import this repository. The included configuration builds and serves `dist`.

- [maps.mjs](src/maps.mjs) defines level geometry shared by rendering, navigation, collision and radar. Watchtowers and tanks use cylindrical collision. [Ramp planes](src/elevation.mjs) determine elevation on both peers. Most other cover uses bounding boxes, so irregular props may block shots close to their edges.
- [catalog.mjs](src/catalog.mjs) defines weapon parameters, modes and perks.
- [view.mjs](src/view.mjs), [weapon.mjs](src/weapon.mjs), [optics.mjs](src/optics.mjs), [armaments.mjs](src/armaments.mjs) and [props.mjs](src/props.mjs) render the arena, first-person equipment and instanced scenery.
- [hand-light.mjs](src/hand-light.mjs) projects the arena shadow map onto the weapon. Desktop adds a 768-pixel shadow map for hands and weapon parts. [light.mjs](src/light.mjs) applies filmic tone mapping. Compatible desktop GPUs also use depth-based contact shadows and atmospheric scattering. Phones keep the direct rendering path. High-density phones can gradually increase resolution up to 24% per axis after sustaining over 55 FPS.
- [materials.mjs](src/materials.mjs) samples the panorama directly and loads one 22–49 KiB reflection atlas per region. Run `node tools/sky-bake.mjs --probes` to rebuild those atlases after changing the skies. The [probe baker](tools/bake-probe.mjs) uses the installed Three.js PMREM generator in headless Chrome.
- [skylight.mjs](src/skylight.mjs) samples a precomputed lighting grid on PC and phones. Each arena loads one 41–113 KiB WebP. Its first 39 slices store sky visibility at 20 cm intervals, and the last stores direct sunlight at weapon height. Props, uniforms and the first-person camera use the same grid. The field represents static scenery, so moving objects do not change the baked lighting.
- Summit Station, Icebreaker, North Pass, Avalanche, Whiteout, Redoubt, Mayday, Dry Gulch, Kiln, Scorpion, Dust Bowl, Timberline, Firewatch, Canopy, Drydock, Freight, Pier Nine and the five city arenas also load a 2–60 KiB [lighting atlas](src/fixtures.mjs) for fluorescent strips, shop windows, signs and lanterns. Run `node tools/sky-bake.mjs --fixtures` after moving fixtures or cover. The offline baker traces through static scenery at 20 cm resolution and stores the resulting color at 40 cm intervals. Phones sample one 720 KiB texture regardless of the number of lights. Moving players and weapons receive the light but do not cast shadows from these fixtures.
- On all seven Badlands and five Woodlands maps, [air lighting](src/air.mjs) reads the previous world shadow map to measure sunlight over eight distances out to 24 metres. Nearby walls only receive the light in front of them. The shared light texture is 68 rows per band on phones and 112 on desktop. A second draw animates dust or pollen in a moving window around the player.
- The [airframe](src/airframe.mjs) uses original cross-sections. Run `node tools/airframe-paint.mjs` to regenerate its weathered aircraft skin. [Airstrip](src/airstrip.mjs) defines both door clearances and the cover used by navigation and multiplayer.
- To rebuild lighting after editing a map or sun direction, run `node tools/sky-bake.mjs 21` for Drydock or omit the index to rebuild all arenas. The [baker](tools/sky-field.mjs) uses the full scene geometry and 48 sky directions. Chrome runs headlessly for asset loading and WebP encoding.
- [impacts.mjs](src/impacts.mjs) matches shot endpoints to nearby surface geometry and draws marks and debris in a single batch. [slices.mjs](src/slices.mjs) adds a separate draw only while fruit pieces are moving, capped at 16 on phones and 32 on desktop.
- [guest-fire.mjs](src/guest-fire.mjs) tracks pending local shots until the host processes the corresponding input.
- [operator.mjs](src/operator.mjs), [equipment.mjs](src/equipment.mjs), [headgear.mjs](src/headgear.mjs), [stride.mjs](src/stride.mjs) and [contact.mjs](src/contact.mjs) handle character animation, fitted gear, foot placement and mobile shadows.
- After changing garment geometry or limb animation, run `node tools/uniform-occlusion.mjs` to refresh [the uniform lighting data](src/uniform-shade.mjs). The script averages visibility across five poses and stores one byte per vertex.
- [stocks.mjs](tools/stocks.mjs) rebuilds the stocks, magazines and handguards from the previous model set. Run it from a full Git checkout containing commit `e44f41c` with the optional dependencies listed in [remote-weapons.mjs](tools/remote-weapons.mjs). Then run `node tools/weapon-occlusion.mjs` and `node tools/remote-weapons.mjs` to update baked lighting and multiplayer models.
- [weapon-occlusion.mjs](tools/weapon-occlusion.mjs) bakes visibility from 80 directions into the first-person models and classifies the source colors for [receiver.mjs](src/receiver.mjs). To rebuild a model, install `meshoptimizer@1.3.0` with `npm install --no-save --package-lock=false meshoptimizer@1.3.0` and run `node tools/weapon-occlusion.mjs 0` for Kestrel. Omit the number to process the full set.
- [remote-weapons.mjs](tools/remote-weapons.mjs) rebuilds the reduced armory from the checked-in weapon models. Optional dependencies are listed at the top of that script.
- [sim.mjs](src/sim.mjs) and [room.mjs](src/room.mjs) implement the simulation and peer messaging.

## Credits

Riftline code is released under the [MIT license](LICENSE). Three.js ships with its MIT notice in the bundle. The cover was generated for this game. See [asset sources and licenses](CREDITS.md) for the third-party art.
