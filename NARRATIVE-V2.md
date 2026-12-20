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
