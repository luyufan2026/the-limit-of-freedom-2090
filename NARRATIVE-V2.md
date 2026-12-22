# Linger in the Most Beautiful Night · Visual Q Preview

The branch starts from the published December 2026 project (Git commit db8edf1). The GitHub Pages root remains the baseline; development happens in `source/`.

Visual Q uses the original harbor, tower, street layout and character models from the language screen onward. The prologue and morning interactions direct the existing camera. Choosing a language does not load a second city.

## Initial architecture review

- `experience.ts` owns the renderer, city scene, picking, camera, view transitions and story clock. Keep it as the city runtime.
- `story.ts` owns the existing opening, broadcast, exploration, countdown, outage and finale timing. The V2 chapter controller should coordinate it without duplicating the cinematic clock.
- `world.ts` and the street/collision modules retain the shared positions, traffic, pedestrian models and geometry. `perception.ts` provides a single normalized blend model; `perception-layers.ts` and audio use the same weights.
- `private-assistant.ts` currently supplies scripted options and optional recordings. A separate typed agent adapter allows future service integration without access to the physical scene or fixed narrative events.
- `locale.ts`, `split-view.ts`, `story-camera.ts`, `cinematic.ts` and `soundscape.ts` provide bilingual text, one-canvas stacked portraits, shots, lighting and audio.
- Existing Playwright tests cover the city and baseline story. Their accelerated clock still depends on rendering and recorded audio, so V2 chapter tests should exercise logic separately.

Risks: additional WebGL contexts increase memory load, timed story and audio cues may diverge if the browser throttles, legacy route selection automatically advances to the festival, perception layers and clothing are tightly tied to the existing view owner, and original commercial score permissions are not verified. Keep preliminary sets clearly marked, defer genuine agent calls until a secured service and authorization contract exist, and keep the published build separate.

## Development order

1. Review and typed profiles, chapter controller, authorization and memory store.
2. Historical prologue and interactive mornings; integrate with the existing city entry.
3. Career events, fountain encounter, consent-based perception sharing, revised failure and ending.
4. Post-experience archives, technical demo, tests, performance review, and agent integration.

The local adapter is deterministic and explicitly simulated. Memory is browser-local, is independent of replay, and can be cleared separately. A future LLM may return proposals through the typed adapter, but the controller must validate chapter, scope and consent before applying any action.

## Preview (this branch only)

```sh
git clone --branch feature/narrative-v2 https://github.com/luyufan2026/the-limit-of-freedom-2090.git
cd the-limit-of-freedom-2090/source
npm ci
npm run dev
```

Open `http://127.0.0.1:5174/` for V2. Add `?classic=1` to use the baseline city experience and original audio. The production Pages URL is still served from main. For the existing browser suites use `DEMO_URL='http://127.0.0.1:5174/?classic=1'`.

### Current implementation

- Seven bilingual historical beats with skip and pause. A personal diary about a mother and her view of the trees links original optical animations to the live city. The full prologue runs about 59 seconds. The entry screen identifies this build as Visual Q · Preview.
- Three on-location portraits of the original characters, device choices, interactive blend, Adrian's autonomy slider, Camille's archive choice and local memory.
- Typed chapter policies, deterministic guard against skipping the career and consent stages, simulated agent input with explicit tool proposal confirmation, browser-local memory and separate reset.
- The existing city renderer, original actors and blend, existing routes, signage/physical ecology fixtures and surface overlays for the three career events. Real 3D fountain has a common basin and four visual states; its footprint is registered in the street collision map.
- A fountain conversation that plays automatically until the sharing decision and interactive simulated sharing authorization, with independent visual and audio selection, a limited duration, explicit accept/decline/exit, and no modification of the underlying body positions. The countdown is gated by completion of the new story events.
- The original entrance, countdown and closing tracks play in both routes. Their commercial clearance is still unverified. Network loss ramps private visual effects down while local safety-mode choices are recorded. The final split screen uses the original four harbor reflections. Camille, Adrian, Elias and Camille speak in that order. Both cuts share the same subtitle and audio timeline. The preview uses the original broadcast recordings at their natural playback rate.
- World, Character, Agent Memory and Technical Demo panels. Replay clears narrative progress but preserves browser memory.

### Tests and performance

```sh
npm run test:narrative
npm run build
# With the development server running:
npm run test:narrative:browser
FULL_CITY=1 npm run test:narrative:browser
FULL_CITY=1 FULL_ENDING=1 npm run test:narrative:browser
```

The deterministic and build checks passed; the real Chrome checks passed the prologue skip, all three mornings, city handover, career choices, fountain, consent refusal/acceptance, sharing exit, same city UUID and countdown gate. The complete English V2 browser walkthrough also passed the countdown, local safety fallback, both stacked split views, title, archives and replay memory retention. The browser test checks the same city ID from the language screen through the prologue, morning portraits and city handover. In a separate Mandarin check, pause, resume, skip, mute and the first morning interaction passed. Chrome played the seven Mandarin diary lines in order, decoded all 49 voice files and detected a signal in each. Hardware GPU profiling remains to be done.

### Remaining production work

- Refine the historical camera sequences, performances and hardware close-ups while keeping the original city. The current sets are staging prototypes.
- Refine the physical career sites and explicit spatial camera choreography; fountain dialogue is caption-led and the lead actors do not yet have dedicated encounter blocking.
- Direct and record human performances for final dialogue. The current preview uses local Kokoro voice renders and the existing news recording. The new clips are synthetic.
- Extend the narrative so relationship changes and snapshots alter the final character performance; the current memory records are local event records. Improve archive demonstrations with a dedicated sandbox instead of the current technical status panel.
- Add actual agent backend, secure server-side API access, long-term database with user-scoped consent, immutable source records and provenance for generated reconstructions. Do not expose provider credentials in Vite. Validate agent tool proposals server-side and in the client, including chapter eligibility, bounds, identity, ownership, expiration, and safe-mode gating. The system currently makes no real LLM requests.
- Complete both-language full walkthroughs, confirm the final timings and audio, profile representative hardware, and verify no city-regression before approval for production.

## New file map

- `source/public/audio/visual-q/` contains 17 clips per language, plus 15 Mandarin street lines. Numbers 0–6 cover history, 7–9 cover the assistants, 10–13 cover the fountain, and 14–16 are unused early closing takes. Both cuts play the published `reflection-en-1` through `reflection-en-4` or corresponding Mandarin tracks.

- `source/src/narrative/characters.ts`: bilingual profiles, history, hardware and dialogue data.
- `source/src/narrative/state.ts`: chapter policy, consent, memory, bounded simulated agent proposal adapter.
- `source/src/narrative/prelude.tsx`, `narrative.css`: historical and morning interaction previews. `archive-film.tsx` synchronizes silent MP4s and subtitles with the city clock.
- `source/src/narrative/city-panel.tsx`, `fountain.ts`, `career-sites.ts`, `safety.tsx`: field events, sharing, archive, and safety mode.
- Existing `main.tsx`, `experience.ts`, `broadcast.ts`, `soundscape.ts`, `firework-dialogue.ts`: integration entry points and V2-specific cues.
- `source/tests/narrative.mjs`, `narrative-browser.mjs`: deterministic and browser checks.
