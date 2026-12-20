# Narrative V2 development

The branch starts from the published December 2026 project (Git commit db8edf1). The GitHub Pages root remains the baseline; development happens in `source/`.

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

- Seven bilingual historical beats with skip, pause and optional browser narration. Original simple procedural animatic sets are labeled as development previews.
- Three independent apartments, lens case versus neural terminal, interactive blend, Adrian's autonomy slider, Camille's archive choice and local memory.
- Typed chapter policies, deterministic guard against skipping the career and consent stages, simulated agent input with explicit tool proposal confirmation, browser-local memory and separate reset.
- The existing city renderer, original actors and blend, existing routes, signage/physical ecology fixtures and surface overlays for the three career events. Real 3D fountain has a common basin and four visual states; its footprint is registered in the street collision map.
- A fountain dialogue and interactive simulated sharing authorization, with independent visual and audio selection, a limited duration, explicit accept/decline/exit, and no modification of the underlying body positions. The countdown is gated by completion of the new story events.
- Original procedural ambient score in the V2 route. Classic audio remains available in the classic route; its commercial cue clearance is still unverified. Network loss ramps private visual effects down while local safety-mode choices are recorded. The final split screen uses the new brief dialogue with optional browser synthesized voice.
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

The deterministic and build checks passed; the real Chrome checks passed the prologue skip, all three mornings, city handover, career choices, fountain, consent refusal/acceptance, sharing exit, same city UUID and countdown gate. The complete English V2 browser walkthrough also passed the countdown, local safety fallback, both stacked split views, title, archives and replay memory retention. The room renderer is disposed before the original city mounts; the new fountain and site effects use one city canvas. Hardware GPU profiling remains to be done.

### Remaining production work

- Replace the procedural historical animatics with seven directed visual sequences (including a proper three-way historical split), and refine room furniture, character performances and hardware close-ups. The current sets are staging prototypes.
- Refine the physical career sites and explicit spatial camera choreography; fountain dialogue is caption-led and the lead actors do not yet have dedicated encounter blocking.
- Record the updated public bulletin, historical narration, career dialogues and final responses with approved voice assets; current new voice previews are browser synthesis, and the broadcast still plays the existing recording. Sound and lighting of morning sets need further art direction.
- Extend the narrative so relationship changes and snapshots alter the final character performance; the current memory records are local event records. Improve archive demonstrations with a dedicated sandbox instead of the current technical status panel.
- Add actual agent backend, secure server-side API access, long-term database with user-scoped consent, immutable source records and provenance for generated reconstructions. Do not expose provider credentials in Vite. Validate agent tool proposals server-side and in the client, including chapter eligibility, bounds, identity, ownership, expiration, and safe-mode gating. The system currently makes no real LLM requests.
- Complete both-language full walkthroughs, confirm the final timings and audio, profile representative hardware, and verify no city-regression before approval for production.

## New file map

- `source/src/narrative/characters.ts`: bilingual profiles, history, hardware and dialogue data.
- `source/src/narrative/state.ts`: chapter policy, consent, memory, bounded simulated agent proposal adapter.
- `source/src/narrative/prelude.tsx`, `room.ts`, `narrative.css`: historical and morning interaction previews.
- `source/src/narrative/city-panel.tsx`, `fountain.ts`, `career-sites.ts`, `safety.tsx`: field events, sharing, archive, and safety mode.
- Existing `main.tsx`, `experience.ts`, `broadcast.ts`, `soundscape.ts`, `firework-dialogue.ts`: integration entry points and V2-specific cues.
- `source/tests/narrative.mjs`, `narrative-browser.mjs`: deterministic and browser checks.
