# Asset and dependency sources

Buildings, street furniture, vegetation, cars, people, lighting strips and shop signs use geometry generated in this project. The new tropical vegetation, classical stonework and animated holograms are procedural. Billboard graphics use an original canvas atlas. Clouds and water are rendered in real time, and the four ambient loops, outage pulses, footsteps and firework booms use Web Audio synthesis. Licensed recordings supply the audible gasp, yell, and human dialogue during the outage. The tower’s news ribbon, presenter, and three private assistant portraits are modeled in Three.js and the network miniatures are original canvas artwork. The provisional English bulletin uses HeyGen Voice public voice Annie – Lifelike, and the Traditional Chinese bulletin uses Chihming – Warm & Measured. Their local AAC tracks are 16.57 and 18.18 seconds long. Local scanned material maps and an HDR lighting map are listed below. The HDR map lights surfaces and the visible sky is rendered by the atmosphere shader. The scene compresses the geography of Manhattan. Landmark models and street posters were created for this project.

| Resource | Source | License / usage |
| --- | --- | --- |
| Asphalt 02 by Lennart Demes | https://polyhaven.com/a/asphalt_02 | CC0, resized WebP color, normal and packed roughness maps |
| Concrete Floor 01 | https://polyhaven.com/a/concrete_floor_01 | CC0, resized WebP color, normal and packed roughness maps |
| Tree Small 02 | https://polyhaven.com/a/tree_small_02 | CC0, color and opacity combined into a WebP leaf atlas for the original tree geometry |
| Overcast Soil (Pure Sky) | https://polyhaven.com/a/overcast_soil_puresky | CC0, downsampled 256 × 128 HDR for surface lighting and reflections |
| Gasp 1 with surprise.wav by jayfrosting | https://freesound.org/people/jayfrosting/sounds/333412/ | CC0, local MP3 preview, shortened and placed in stereo |
| Woman Screaming by DanJFilms | https://freesound.org/people/DanJFilms/sounds/845164/ | CC0, local MP3 preview, brief excerpts mixed with the crowd |
| Confused - what was that by Sadiquecat | https://freesound.org/people/Sadiquecat/sounds/801309/ | CC0, local MP3 preview, mixed into the outage |
| hello.ogg by smcameron | https://freesound.org/people/smcameron/sounds/50780/ | CC BY 4.0, local MP3 preview, shortened and mixed into the outage |
| what happened here.wav by tim.kahn | https://freesound.org/people/tim.kahn/sounds/99480/ | CC BY 4.0, local MP3 preview, mixed into the outage |
| 《圣诞结》 performed by Eason Chan | User-supplied screen recording | Edited accompaniment excerpt for the opening. Vocals were reduced with [Ultimate Vocal Remover](https://github.com/Anjok07/ultimatevocalremovergui), and an instrumental phrase reprises for the street montage. |
| “Photograph” and “Some Other Place” by Arcade Fire and Owen Pallett | User-supplied screen recordings of the [Her original score](https://www.milanrecords.com/release/her/) | Audio-only excerpts. “Photograph” scores the countdown and “Some Other Place” scores the three-person sequence through the closing title. |
| Firework reflections in English and Mandarin | [Kokoro-82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M) | Original dialogue rendered locally with an Apache-2.0 voice model. Three distinct voice presets per language, delivered as self-hosted MP3 clips with AAC fallback. |
| Courier Prime by Quote-Unquote Apps | https://github.com/google/fonts/tree/main/ofl/courierprime | SIL Open Font License 1.1, local Regular and Bold WOFF2 |
| Three lead character GLBs | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), prepared in [Avatar Studio](https://github.com/memoriesrohit/avatar-studio) | MIT, © 2020 Microsoft. Files `marcus_formal`, `ryan_smart`, and `aisha_formal` were adapted into the rainforest, cyberpunk, and French leads. Extra outfits and clips were removed. Textures and geometry were compressed, and idle, walk, eye and expression data were retained. See [licence](./people/LICENSE.txt). |
| Three street resident GLBs | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), prepared in [Avatar Studio](https://github.com/memoriesrohit/avatar-studio) | MIT, © 2020 Microsoft. `arjun_smart`, `kenji_formal`, and `olivia_smart` retain compressed skin textures, idle clips, and walk cycles. Models share textures and geometry across residents. See [licence](./people/LICENSE.txt). |
| Character mesh decoder | [meshoptimizer 1.3.0 reference decoder](https://github.com/zeux/meshoptimizer/blob/v1.3/js/meshopt_decoder_reference.js) | MIT. Included in JavaScript form for compatibility with the site’s script policy. See [licence](./people/LICENSE-meshoptimizer.txt). |
| Three.js + OrbitControls | https://github.com/mrdoob/three.js | MIT |
| React + React DOM | https://github.com/facebook/react | MIT |
| Vite | https://github.com/vitejs/vite | MIT |
| TypeScript | https://github.com/microsoft/TypeScript | Apache-2.0 |
| Playwright (development checks) | https://github.com/microsoft/playwright | Apache-2.0 |

The 3D experience has no network asset dependency after the local JavaScript loads. Installed package license notices remain in their respective `node_modules` packages and their upstream repositories. No provider watermarks or licensed project media were removed or reused from the parent project.

Architecture references:

- [Empire State Building architecture](https://www.esbnyc.com/about/architecture-design) for limestone tiers, vertical lines, and the mast.
- [United Nations visitor services](https://www.un.org/en/visit/about-us) and [General Assembly Building](https://www.un.org/ungifts/general-assembly-building) for the glass Secretariat slab and low Assembly Hall.
- [NYC Landmarks Preservation Commission, SoHo-Cast Iron Historic District](https://s-media.nyc.gov/agencies/lpc/arch_reports/1798.pdf) for ground-floor columns, repeated bays, and cornice profiles.
