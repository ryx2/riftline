# Character art

- [Special Forces Soldier](https://mint.gg/free-3d-models/special-forces-soldier) — Mint, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The static model was reoriented, simplified, fitted with a 15-joint skeleton and weighted for this game. Movement, camouflage, optics and equipment are added at runtime.

# Environment art

These [Poly Haven assets](https://polyhaven.com/license) are CC0. The game uses compressed WebP panoramas and surface maps and optimized glTF models. The listed artists retain credit for their original work.

## Panoramas

- [Gqeberha Port](https://polyhaven.com/a/gqeberha_port) — Jenelle van Heerden, Greg Zaal
- [Kloofendal 38d Partly Cloudy](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) — Greg Zaal, Jarod Guest
- [Quarry 01](https://polyhaven.com/a/quarry_01) — Sergej Majboroda
- [Joburg Central Sunset](https://polyhaven.com/a/sunset_jhbcentral) — Greg Zaal, Dimitrios Savva

## Materials

- [Damaged Plaster](https://polyhaven.com/a/damaged_plaster) — Amal Kumar. Redoubt uses the 1K diffuse and OpenGL normal maps.
- [Dry Ground Rocks](https://polyhaven.com/a/dry_ground_rocks) — Rob Tuytel
- [Asphalt 02](https://polyhaven.com/a/asphalt_02) — Rob Tuytel
- [Concrete](https://polyhaven.com/a/concrete) — Rob Tuytel
- [Concrete Floor Damaged 01](https://polyhaven.com/a/concrete_floor_damaged_01) — Rob Tuytel
- [Forest Floor](https://polyhaven.com/a/forest_floor) — eye-candy.xyz
- [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) — Rob Tuytel
- [Rusty Metal 03](https://polyhaven.com/a/rusty_metal_03) — Amal Kumar
- [Sandy Gravel](https://polyhaven.com/a/sandy_gravel) — Charlotte Baglioni
- [Snow 02](https://polyhaven.com/a/snow_02) — Rob Tuytel
- [Wood Planks Grey](https://polyhaven.com/a/wood_planks_grey) — Rob Tuytel

## Models

- [Barrel 03](https://polyhaven.com/a/barrel_03) — Serhii Khromov
- [Concrete Road Barrier](https://polyhaven.com/a/concrete_road_barrier) — Amal Kumar
- [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) — Rob Tuytel, Rico Cilliers
- [Modular Chainlink Fence](https://polyhaven.com/a/modular_chainlink_fence) — James Ray Cock, Amal Kumar
- [Modular Electricity Poles](https://polyhaven.com/a/modular_electricity_poles) — James Ray Cock
- [Namaqualand Boulder 04](https://polyhaven.com/a/namaqualand_boulder_04) — Jenelle van Heerden
- [Old Military Compressor](https://polyhaven.com/a/old_military_compressor) — Brian Speight
- [Power Box 01](https://polyhaven.com/a/power_box_01) — Rico Cilliers, Yann Kervran
- [Rollershutter Door](https://polyhaven.com/a/rollershutter_door) — MP
- [Shrub 02](https://polyhaven.com/a/shrub_02) — Rico Cilliers
- [Wooden Military Crate](https://polyhaven.com/a/wooden_military_crate) — Prabhjinder Singh
- [Large Castle Door](https://polyhaven.com/a/large_castle_door) — Tina
- [Modular Fort 01](https://polyhaven.com/a/modular_fort_01) — Rico Cilliers
- [Namaqualand Cliff 01](https://polyhaven.com/a/namaqualand_cliff_01) — Jenelle van Heerden, Rico Cilliers
- [Namaqualand Stones 01](https://polyhaven.com/a/namaqualand_stones_01) — Greg Zaal, Jenelle van Heerden
- [Quiver Tree 01](https://polyhaven.com/a/quiver_tree_01) — James Ray Cock, Dario Barresi, Rico Cilliers (earlier versions)

## Sound effects

The 32 kHz mono field.wav bank contains edited sounds, normalized, filtered, faded and mixed for the game.

- Footsteps from Fission9’s hiking boot recordings on [grass](https://freesound.org/people/Fission9/sounds/521587/), [gravel](https://freesound.org/people/Fission9/sounds/521588/) and [stone](https://freesound.org/people/Fission9/sounds/521590/), plus [Footsteps on snow](https://freesound.org/people/xkeril/sounds/611277/) by xkeril (CC0). Edited into four takes per surface with a low-frequency boot layer. The stereo preview in docs uses the same clips.
- Gunshots from [The Free Firearm Sound Library](https://github.com/petroulacl/fps-asset-kit/tree/main/sfx/firearm_sfx) by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney (CC0). Near and mid-distance takes are layered according to distance.
- Hit effects from [Pound of Flesh 1](https://freesound.org/people/magnuswaker/sounds/522091/) by magnuswaker (CC0). Wet paper and liquid foley.
- Window break generated with OpenAI Sound for Riftline, trimmed and high-pass filtered.
- Weapon handling and bass reinforcement from two original Sound generations for Riftline.

The passing train in `express.mp3` uses an original OpenAI Sound effect for Riftline. The approach crossfades into a reversed, pitch-shifted tail. The Web Audio mixer pans it with the train.

The Metro rain in `rain.mp3` was generated for Riftline with OpenAI Sound. Low rumble was filtered out and levels adjusted before MP3 encoding. The Web Audio mixer crossfades the loop.

## Menu art

The twelve class portraits in operators.webp were generated for Riftline with OpenAI ImageGen. The game also maps those portraits onto original 3D heads and combines them with modeled headgear. The arena thumbnails are captures from the in-game renderer.

## Weapon art

The 28 arm*.glb files are adaptations of the [Mega Weapon Pack](https://3dassets.dev/packs/mega-weapon-pack) by 3DAssets.dev under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The models were rescaled, fitted for the first-person camera and sight mounts, given vertex colors, grouped by moving part and compressed with meshoptimizer. Riftline adds original stock, magazine and handguard geometry, optics, surface wear, reload and firing motion. The remote.glb weapon set is a further simplified adaptation of these models. Equipment attachments and animation are built in Three.js.

## Metro district

The shopfronts and market-goods texture atlases were generated for this game using OpenAI ImageGen. The signs, paper lanterns, skyline, stall structures, lighting and rain ripples are generated in Three.js. Storefront lettering is decorative.

## Room invitations

[QR Code Generator for JavaScript](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase (MIT) renders invites locally. Tests use [jsQR](https://github.com/cozmo/jsQR) to decode them.

## Harbor

The weathered cargo and dockyard texture sheets were generated for Riftline with OpenAI ImageGen. The cranes, warehouses, freighter, stacked loads and concrete apron markings are built in code. Arena cards are in-engine captures.

## Badlands

The weathered plaster, stone, shutter and gate panels in kasbah.webp were generated for Riftline using OpenAI ImageGen. Buildings, balconies, timber awnings, wires and shade sails are built in Three.js.

## Woodlands

The fir branch cutout in fir.webp and cabin, bark and masonry textures in lodge.webp were generated for Riftline with OpenAI ImageGen. The renderer builds the tree trunks, boughs, undergrowth, logging stacks, cabins and lookout towers in Three.js.

## Alpine

The rescue station texture atlas (`rescue.webp`) and mountain panorama (`range_sky`) were generated for Riftline using OpenAI ImageGen. The cable cars, supports, drifts, tire tracks and boot prints are built in Three.js. Snow and frost use the ground, rock and fir assets credited above.

The [desert scenery notes](docs/desert-art.md) list the three original OpenAI ImageGen textures and prompts used for the ridges and date palms.
