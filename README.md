# Roamlight

A relaxed, single-player 3D city walk for WebGL 2 browsers. Choose a city and a traveler, then start exploring. No API key or sign-in is required.

[Play Roamlight](https://roamlight.vercel.app/) · [Watch all three travelers walk and run](./public/movement.mp4)

## In-game screenshots

| [Brooklyn Bridge](./docs/brooklyn-bridge.jpg) | [Broadway](./docs/broadway.jpg) | [Tokyo Tower](./docs/tokyo.jpg) |
| --- | --- | --- |
| ![Brooklyn Bridge walkway at sunset](./docs/brooklyn-bridge.jpg) | ![Storefronts and pedestrians on Broadway](./docs/broadway.jpg) | ![Tokyo at night](./docs/tokyo.jpg) |

## Play

| Action                    | Desktop            | Touch                |
| ------------------------- | ------------------ | -------------------- |
| Walk                      | WASD or arrow keys | Left joystick        |
| Look                      | Drag               | Swipe                |
| Run                       | Hold Shift         | Toggle footprints    |
| Jump                      | Space              | —                    |
| Switch first/third person | V                  | Camera button        |
| Open map and travel       | M                  | Minimap              |
| Pause or change city      | Escape             | Pause button         |
| Toggle Zen mode           | H                  | Exit with eye button |

Choose **Portrait**, **Walk** or **Run** in the character picker to compare the three travelers. Walking tops out at 1.82 m/s and running at 7 m/s. First-person hands follow the same shoulder, elbow, wrist and finger poses as the full character. Footstep sounds follow foot contact as the player travels.

Each location has a skippable six-second camera intro. Settings store the traveler, default camera, sensitivity, intro preference and graphics quality locally. Sound starts muted. Use the speaker button for music, ambient noise and footsteps.

## Development

Use Node 22.12+ or 24 and run `npm ci`, then `npm run dev`. Run `npm run build` and `npm run preview` to check the production build. Vercel can use its Vite preset with output directory `dist`.

Run `node --test` to check the shipped rigs, stride timing and hand motion. The animation code in [src/gait.js](./src/gait.js) blends distinct walk and sprint cycles. The game uses the distance the player actually moves to advance each stride. The first-person camera renders the traveler's forearms and hands in a separate pass.

The app uses Three.js, Vite, Manrope and Lucide. The client loads one compressed district at a time and builds the nearby geometry locally. Map files use the browser's DecompressionStream API.

## Districts

| City      | Starting area   | Additional map shortcuts              |
| --------- | --------------- | ------------------------------------- |
| New York  | Brooklyn Bridge | Broadway and Wall Street              |
| Tokyo     | Tokyo Tower     | Roppongi-dori and Sotobori-dori       |
| Paris     | Eiffel Tower    | Avenue Kléber and Champs-Élysées      |
| Dubai     | Burj Khalifa    | Sheikh Zayed Road and Downtown        |
| London    | Westminster     | Piccadilly Circus and Victoria Street |
| Singapore | Marina Bay      | Raffles Place and The Esplanade       |

Each map spans approximately 4 × 4 km including waterways. The menu uses illustrated scenery. During play the renderer uses animated skeletal models, environment lighting, textured façades and real-time reflections. Street geometry and footprints come from map data. Heights missing from the source are estimated. Exterior materials, storefronts, pedestrian routes and traffic are representative of each district. Landmarks are handcrafted approximations. Elevation, stacked roads, bridges and collisions are simplified. There are no building interiors or live weather. Graphics performance varies by device.

## Graphics

**Auto** adjusts resolution under sustained load and reuses reflection frames when the camera is steady. **High** uses full detail, up to 2× pixel density, shadow maps, and per-frame reflections in waterfront and rainy scenes. **Low** disables real-time reflections and shadow maps and reduces resolution. Select a preset under Settings.

The GLTF loader uses Meshopt and Basis Universal from Three.js to decode the local models and KTX2 materials. Files are fetched from the same deployment as the application and reused across destinations.

## Visual asset credits

- The three travelers are custom-rigged versions of Mint's CC0 [Man in Denim Jacket](https://mint.gg/free-3d-models/man-in-denim-jacket), [Woman in Casual Clothes](https://mint.gg/free-3d-models/woman-in-casual-clothes) and [Man in Winter Jacket](https://mint.gg/free-3d-models/man-in-winter-jacket). Each model has a new skeleton, sleeve seams and skin weights for Roamlight. The movement preview uses these models and the in-game animation code.
- [Tevy](https://tevy.dev/models) provided the CC0 hiking backpack, street lamp, bench, fire hydrant, plane tree, cherry tree, hatchback, SUV, taxi and bus.
- [ambientCG](https://ambientcg.com/) provided the CC0 textures for asphalt, concrete, paving stones, planks, grass and office walls. The filenames in [public/surfaces](./public/surfaces) retain the material identifiers.
- [Poly Haven](https://polyhaven.com/hdris/skies) provided the CC0 Pure Sky panoramas from Belfast Sunset, Qwantani Moonrise, Kloppenheim 06, Qwantani Sunset, Kloofendal Overcast and Qwantani Dusk 2, tone-mapped to WebP.
- The home illustrations and the residential and storefront texture sheets were generated for this project.

## Map credits and data

Map extracts in [public/maps](./public/maps) use [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted map databases are available for reuse under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The six numbered .bin files follow the table order starting at 0. Each is a gzip-compressed JSON document. Coordinates are half-metre offsets east and south of the center. The keys are b (height and exterior building ring), r (road width, polyline, bridge flag), w (water polygons with rings), g (green areas), n (street label coordinates and text). The loader in src/terrain.js converts them to metres.

Centers in longitude/latitude order are (-74.003,40.709), (139.749,35.6586), (2.2945,48.8584), (55.2744,25.1972), (-0.1246,51.5007), (103.8607,1.2834).
