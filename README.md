# Linger in the Most Beautiful Night

An interactive 3D film made for the Parsons School of Design Core Lab Systems final project.

[Open the live website](https://luyufan2026.github.io/the-limit-of-freedom-2090/) · [Browse the editable source](source/src)

## Project

It is Christmas in 2090. In a future city by the water, people use a system that changes how they see and hear the same place. Three strangers walk toward a fireworks show. Their routes cross, but each person sees a different city. A sudden power failure takes away their private settings. The film asks what it feels like to share a world again after getting used to a version made for yourself.

The city, people, roads, and waterfront form one shared 3D scene. The three perspectives change the way that scene looks and sounds.

| Perspective | What changes |
| --- | --- |
| Amazon Rainforest | Tropical plants, warm mist, and sounds of the forest |
| Hyper Cyberpunk | Cool light, neon surfaces, holograms, and electronic sounds |
| French Classicism | Pale stone, arches, ironwork, and warm light |

## How to play

1. Choose **English** or **繁體中文**. A news presenter on the tower announces the fireworks, then the film introduces the three people.
2. In the city overview, drag to orbit and scroll to zoom. Click a person or their perspective button, or press **1**, **2**, or **3**. Drag to look around in first person. Use **Back to City**, **0**, or **Esc** to return to the overview while exploring.
3. Use **Perception Blend** to move from the physical city at 0% to the selected person's full view at 100%. At 50%, the two views mix. The slider changes the light, materials, clothing, and sound. Use the assistant's scripted choices to set a specific blend or pause and continue the walk to the waterfront.
4. Visit all three perspectives and open **Perception Network**. When the walkers arrive near the waterfront, the countdown starts. **City Plan** offers a view of the streets from above while you explore.
5. At zero, the grid goes down and the story takes control of the camera. It moves from the street to three stacked portraits, then to the characters' own views of the fireworks. The camera rises to the tower and turns toward the final fireworks. **Replay** returns to the language screen.

Use the speaker button or **M** to change the sound. A fullscreen button is available in browsers that support it. The film follows the system's reduced-motion setting for camera moves and flashes.

## How it works

- **React and TypeScript** handle the interface, settings, captions, and controls. **Vite** runs the development server and builds the website. The browser renders the city with **Three.js** directly.
- The city combines procedural buildings and streets with textures and rigged glTF character models. **OrbitControls** handles the overview camera, and **GLTFLoader** with a **meshoptimizer** decoder reads the character models. The larger models and detailed perception layers load when needed. Repeated objects use shared geometry or instancing to reduce drawing work.
- A state machine controls the opening, exploration, countdown, outage, and ending. The camera, fireworks, and sound follow the story's timing. One WebGL canvas renders three views for the closing split screen. The views keep their own effects, such as the tear blur and blinking.
- **Web Audio** mixes ambience, crowd sounds, dialogue, music, and firework sounds. The local tracks reduce music while people are speaking. The news and the reflections are available in English and Mandarin, with Traditional Chinese captions for the Chinese version.
- Mora, Pulse, and Lumi are the characters' fictional private assistants. They display scripted choices and replies, so the experience can run without an AI service or an API key.

## Repository structure

The root contains the published GitHub Pages files. The editable project is in `source/`. Start with these files to read the code.

| Path | Purpose |
| --- | --- |
| `source/index.html`, `source/src/main.tsx`, `source/src/style.css` | Browser entry, interface, and styles |
| `source/src/experience.ts`, `source/src/story.ts`, `source/src/story-camera.ts` | Connect the scene, story, controls, and camera |
| `source/src/world.ts`, `source/src/city-plan.ts`, `source/src/skyline-structure.ts` | Build the city and prepare its street life |
| `source/src/perception.ts`, `source/src/perception-layers.ts`, `source/src/wardrobe.ts` | Blend the physical city with each personal view |
| `source/src/cinematic.ts`, `source/src/split-view.ts`, `source/src/eyesight.ts` | Draw the scene, split-screen views, and eye effects |
| `source/src/broadcast.ts`, `source/src/soundscape.ts`, `source/src/fireworks.ts` | Run the tower broadcast and sync the sound and fireworks |
| `source/src/locale.ts`, `source/src/firework-dialogue.ts`, `source/src/private-assistant.ts` | Keep dialogue, captions, and assistant choices together |
| `source/public/` | Audio, models, fonts, textures, and license notices used by the build |
| `source/tests/experience.mjs` | Playwright browser checks for the city, controls, and story |
| `source/package.json`, `source/package-lock.json`, `source/vite.config.ts`, `source/tsconfig.json` | Dependencies, build settings, and TypeScript settings |

## Run locally

Use Node.js 22.12 or later, npm, and a current desktop browser with WebGL. Run these commands after cloning the repository.

```bash
git clone https://github.com/luyufan2026/the-limit-of-freedom-2090.git
cd the-limit-of-freedom-2090/source
npm ci
npm run dev
```

Open [http://127.0.0.1:5174/](http://127.0.0.1:5174/). The lockfile pins the installed versions. The necessary media are included in the repository.

### Build and test

- Run `npm run build` to check TypeScript and build into `source/dist/`.
- Run `npm run preview` to open the built version at [http://127.0.0.1:4174/](http://127.0.0.1:4174/).
- With the development server running, open another terminal in `source/` and run `npm test`. The test uses Playwright and an installed Google Chrome. It follows the full story, so allow a few minutes. Set `DEMO_URL` if the dev server uses a different port. The test writes screenshots into `source/artifacts/`.

GitHub Pages serves the root of `main` at the [live website](https://luyufan2026.github.io/the-limit-of-freedom-2090/). The Vite build uses relative asset paths so it can run under the project URL. A local build writes to `source/dist/` and leaves the deployed root files in place.

## References and resources

- Maps of Paris and Mexico City supplied during the project informed the circular junction and the streets that spread out from it.
- The street and skyline details drew on the Empire State Building, the United Nations complex, and the SoHo Cast-Iron Historic District.
- The two late-story music cues, “Photograph” and “Some Other Place,” come from the supplied recordings of the film score for *Her*. [Milan Records](https://www.milanrecords.com/release/her/)
- The project uses Microsoft Rocketbox character models, Poly Haven material maps, the Courier Prime font, and recorded crowd sounds from Freesound. [Full credits and license notes](ASSETS.md)

## AI-assisted development

- **OpenAI Codex** helped implement and revise the TypeScript, Three.js scenes, tests, and audio cues. It also helped verify the GitHub Pages release.
- **HeyGen Voice** generated the English and Mandarin recordings for the tower news bulletin.
- **Kokoro-82M** generated the English and Mandarin reflections heard in the split-screen fireworks scene. These were rendered locally and saved as audio files.
- An **Ultimate Vocal Remover MDX-Net model** helped isolate the opening accompaniment from the supplied recording of “圣诞结.”

See [ASSETS.md](ASSETS.md) for the asset sources, development tools, and architecture references.
