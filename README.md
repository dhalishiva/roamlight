# Roamlight

A relaxed, single-player 3D city walk for WebGL 2 browsers. Choose a city and a traveler, then start exploring. No API key or sign-in is required.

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

Each location has a skippable six-second camera intro. Settings store the traveler, default camera, sensitivity, intro preference and graphics quality locally. Sound starts muted. Use the speaker button for music, ambient noise and footsteps.

## Development

Use Node 22.12+ or 24 and run `npm ci`, then `npm run dev`. Run `npm run build` and `npm run preview` to check the production build. Vercel can use its Vite preset with output directory `dist`.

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

Each map spans approximately 4 × 4 km including waterways. This is a stylized prototype. The menu uses illustrated scenery. Street geometry and footprints come from map data, while façades, unspecified heights, vegetation, lights, characters and traffic are generated. Landmarks are handcrafted approximations. Elevation, stacked roads, bridges and collisions are simplified. There are no building interiors or live weather. Graphics performance varies by device.

## Map credits and data

Map extracts in [public/maps](./public/maps) use [OpenFreeMap](https://openfreemap.org/), [© OpenMapTiles](https://openmaptiles.org/) and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted map databases are available for reuse under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The six numbered .bin files follow the table order starting at 0. Each is a gzip-compressed JSON document. Coordinates are half-metre offsets east and south of the center. The keys are b (height and exterior building ring), r (road width, polyline, bridge flag), w (water polygons with rings), g (green areas), n (street label coordinates and text). The loader in src/terrain.js converts them to metres.

Centers in longitude/latitude order are (-74.003,40.709), (139.749,35.6586), (2.2945,48.8584), (55.2744,25.1972), (-0.1246,51.5007), (103.8607,1.2834).
