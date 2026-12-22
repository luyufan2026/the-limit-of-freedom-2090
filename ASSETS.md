# Asset and dependency sources

The city geometry, street furniture, vehicles, light strips, and signs were generated for the project. The billboard atlas and network miniatures use original canvas artwork. The tower ribbon, presenter, and three assistant portraits were modeled in Three.js. The six detailed character models use the Rocketbox sources listed below.

Clouds and water are rendered in real time. A local HDR map lights the surfaces, and a shader draws the visible sky. Web Audio synthesizes the four ambient loops, outage pulses, footsteps, and firework booms. Local recordings provide the crowd reactions, news, dialogue, and music.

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
| English and Mandarin news bulletin | HeyGen Voice public voices Annie – Lifelike and Chihming – Warm & Measured | Generated for this project and stored locally as `news-en.m4a` and `news-zh.m4a`. |
| Firework reflections in English and Mandarin | [Kokoro-82M v1.0](https://huggingface.co/hexgrad/Kokoro-82M) | Original dialogue rendered locally with an Apache-2.0 voice model. Three distinct voice presets per language, delivered as self-hosted MP3 clips with AAC fallback. |
| Courier Prime by Quote-Unquote Apps | https://github.com/google/fonts/tree/main/ofl/courierprime | SIL Open Font License 1.1, local Regular and Bold WOFF2 |
| Three lead character GLBs | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), prepared in [Avatar Studio](https://github.com/memoriesrohit/avatar-studio) | MIT, © 2020 Microsoft. Files `marcus_formal`, `ryan_smart`, and `aisha_formal` were adapted into the rainforest, cyberpunk, and French leads. Extra outfits and clips were removed. Textures and geometry were compressed, and idle, walk, eye and expression data were retained. See [licence](source/public/people/LICENSE.txt). |
| Three street resident GLBs | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), prepared in [Avatar Studio](https://github.com/memoriesrohit/avatar-studio) | MIT, © 2020 Microsoft. `arjun_smart`, `kenji_formal`, and `olivia_smart` retain compressed skin textures, idle clips, and walk cycles. Models share textures and geometry across residents. See [licence](source/public/people/LICENSE.txt). |
| Character mesh decoder | [meshoptimizer 1.3.0 reference decoder](https://github.com/zeux/meshoptimizer/blob/v1.3/js/meshopt_decoder_reference.js) | MIT. Included in JavaScript form for compatibility with the site’s script policy. See [licence](source/public/people/LICENSE-meshoptimizer.txt). |
| Three.js + OrbitControls | https://github.com/mrdoob/three.js | MIT |
| React + React DOM | https://github.com/facebook/react | MIT |
| Vite and its React plugin | https://github.com/vitejs/vite and https://github.com/vitejs/vite-plugin-react | MIT |
| TypeScript | https://github.com/microsoft/TypeScript | Apache-2.0 |
| Playwright (development checks) | https://github.com/microsoft/playwright | Apache-2.0 |

The website loads its media from the same host. The application and test dependencies are recorded in `source/package.json` and `source/package-lock.json`. npm installs the package license notices with each dependency. Commercial music entries record the source of the excerpts. Music licensing documentation is still to be verified separately.

## Design references

User-supplied maps of Paris and Mexico City informed the circular junction and the radial layout of the fictional city. User-supplied visual references informed the waterfront skyline, the tower's scale, street materials, and the use of haze and soft light.

- [Empire State Building architecture](https://www.esbnyc.com/about/architecture-design) for limestone tiers, vertical lines, and the mast.
- [United Nations visitor services](https://www.un.org/en/visit/about-us) and [General Assembly Building](https://www.un.org/ungifts/general-assembly-building) for the glass Secretariat slab and low Assembly Hall.
- [NYC Landmarks Preservation Commission, SoHo-Cast Iron Historic District](https://s-media.nyc.gov/agencies/lpc/arch_reports/1798.pdf) for ground-floor columns, repeated bays, and cornice profiles.

## Production tools

| Tool | Use in this project |
| --- | --- |
| OpenAI Codex | Assisted with implementation, debugging, browser tests, and release checks. |
| HeyGen Voice | Generated the two local news recordings. |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Rendered the four reflections in English and Mandarin using local inference. |
| [Ultimate Vocal Remover](https://github.com/Anjok07/ultimatevocalremovergui) MDX-Net model | Reduced vocals in the supplied “圣诞结” recording. |
| [ONNX Runtime](https://onnxruntime.ai/) and [FFmpeg](https://ffmpeg.org/) | Ran the local audio models and edited or encoded the audio. The website uses the finished audio files. |

## Narrative V2 branch · Visual Q Preview

Visual Q reuses the original city, tower, waterfront, pedestrians and lead models. Its camera cues, interface, fountain, ecology fixtures and signs are project code. Both routes use the same three user-supplied music edits listed above. Visual Q lowers the opening track under the diary, fades the countdown at the crowd reaction, and brings the closing track in under the portraits. Commercial music clearance remains unverified.

The 49 self-hosted MP3 files in `source/public/audio/visual-q/` are synthetic speech rendered locally with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), ONNX Runtime and FFmpeg. Each language has seven historical lines, three assistant greetings, four fountain lines and three unused alternate closing takes. The final scene uses the same four bilingual recordings as the original release, under `source/public/audio/reflection-*`. Visual Q also has 15 Mandarin street assistant lines. The Mandarin voices use Yunyang, Yunjian and Xiaoxiao with Misaki pronunciation. Michael reads the English diary. Web Audio handles the main dialogue. The street assistant uses a separate HTML audio element and responds to mute, pause and camera changes. It does not download voice models. The original HeyGen bulletin recordings are reused at normal speed in Visual Q. No new HeyGen or human recordings were created for this preview.

The three silent H.264 clips in `source/public/media/visual-q/` are original procedural animations. NumPy and Pillow were used to render the iris, coated lens and layered tree canopy. FFmpeg encoded the frames. These are fictional images for the diary, created without external film footage.

Codex assisted with the TypeScript modules, motion studies and tests. The assistant simulation runs locally and does not connect to an LLM service.
