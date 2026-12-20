import type { PersonalMode } from '../perception';
import { leads, profiles } from './characters';

export const chapters = ['historicalPrologue','eliasMorning','adrianMorning','camilleMorning','cityExploration','fountainEncounter','perceptionSharing','countdown','networkFailure','sharedReality','ending','postExperience'] as const;
export type NarrativeChapter = typeof chapters[number];
/** The fixed film controls public events; the agent receives a limited tool list for each chapter. */
export const chapterPolicies: Record<NarrativeChapter,{camera:'cinematic'|'room'|'city'|'fountain'|'locked';audio:'history'|'private'|'city'|'festival'|'safety'|'shared'|'quiet';tools:readonly string[]}> = {
  historicalPrologue:{camera:'cinematic',audio:'history',tools:['skip','pause']},
  eliasMorning:{camera:'room',audio:'private',tools:['activate','setBlend','recordMemory']},
  adrianMorning:{camera:'room',audio:'private',tools:['activate','setBlend','setAutonomy','recordMemory']},
  camilleMorning:{camera:'room',audio:'private',tools:['activate','setBlend','recordMemory']},
  cityExploration:{camera:'city',audio:'city',tools:['setBlend','careerChoice','recordMemory']},
  fountainEncounter:{camera:'fountain',audio:'city',tools:['inspectPerspective','ask']},
  perceptionSharing:{camera:'fountain',audio:'city',tools:['requestShare','disconnectShare']},
  countdown:{camera:'cinematic',audio:'festival',tools:['setBlend','recordMemory']},
  networkFailure:{camera:'locked',audio:'safety',tools:['recordMemory','requestReconnect']},
  sharedReality:{camera:'locked',audio:'shared',tools:[]},
  ending:{camera:'cinematic',audio:'quiet',tools:[]},
  postExperience:{camera:'locked',audio:'quiet',tools:['archive','replay','resetMemory']},
};
export type Memory = { timestamp: number; owner: PersonalMode; kind: 'choice'|'snapshot'|'sharing'|'conversation'|'safety'; summary: string; reconstructed: boolean };
export type Share = { from: PersonalMode; to: PersonalMode; duration: number; visual: boolean; audio: boolean; blend: number; expiresAt: number };
export const memoryKey = 'linger.narrative-v2.memory';

export function createNarrative(storage?: Pick<Storage,'getItem'|'setItem'|'removeItem'>) {
  let chapter: NarrativeChapter = 'historicalPrologue';
  let memory: Memory[] = [];
  try { const saved = JSON.parse(storage?.getItem(memoryKey) ?? '[]'); if (Array.isArray(saved)) memory = saved; } catch { /* Storage is optional. */ }
  let share: Share | null = null;
  let network = true;
  const configurations: Record<PersonalMode, number> = { rainforest: 100, cyberpunk: 100, french: 100 };
  const career = new Set<PersonalMode>();
  const autonomy = Object.fromEntries(leads.map(id => [id, profiles[id].autonomy])) as Record<PersonalMode, number>;
  const session: Memory[] = [];
  function record(owner: PersonalMode, kind: Memory['kind'], summary: string, reconstructed = false) {
    const item = { timestamp: Date.now(), owner, kind, summary, reconstructed };
    session.push(item); memory.push(item);
    try { storage?.setItem(memoryKey, JSON.stringify(memory)); } catch { /* Story works in restricted storage. */ }
  }
  function advance(next: NarrativeChapter) {
    if (chapters.indexOf(next) !== chapters.indexOf(chapter) + 1) return false;
    if (next === 'fountainEncounter' && career.size !== leads.length) return false;
    if (next === 'countdown') share = null;
    if (next === 'networkFailure') {
      share = null; network = false;
      for (const id of leads) record(id, 'safety', 'Public spatial services unavailable. Local device active; advanced overlays disabled.');
    }
    chapter = next;
    return true;
  }
  return {
    get chapter() { return chapter; }, get network() { return network; },
    get share() { if (share && Date.now() >= share.expiresAt) share = null; return share; },
    get memory() { return memory.map(item => ({ ...item })); },
    get session() { return session.map(item => ({ ...item })); },
    get career() { return [...career]; },
    configurations, autonomy, advance, record,
    configure(owner: PersonalMode, value: number) {
      if (!network || !Number.isFinite(value)) return false;
      configurations[owner] = Math.min(100,Math.max(0,value));
      return true;
    },
    completeCareer(owner: PersonalMode, summary: string) {
      if (chapter !== 'cityExploration') return false;
      career.add(owner); record(owner,'choice',summary); return true;
    },
    requestShare(request: Omit<Share,'expiresAt'>, accepted: boolean) {
      if (chapter !== 'perceptionSharing' || !network || request.from === request.to || !accepted || (!request.visual && !request.audio)) return false;
      if (!Number.isFinite(request.duration) || !Number.isFinite(request.blend)) return false;
      const duration = Math.min(120, Math.max(5, request.duration));
      const blend = Math.min(100, Math.max(0,request.blend));
      share = { ...request, duration, blend, expiresAt: Date.now() + duration * 1000 };
      record(request.from,'sharing',`Consent granted by ${profiles[request.to].name}; visual=${request.visual}, audio=${request.audio}, duration=${duration}s, blend=${blend}%.`);
      return true;
    },
    disconnectShare() { share = null; },
    resetStory() {
      chapter = 'historicalPrologue'; share = null; network = true;
      career.clear(); session.length = 0;
      for (const id of leads) { configurations[id] = 100; autonomy[id] = profiles[id].autonomy; }
    },
    clearMemory() { memory = []; session.length = 0; try { storage?.removeItem(memoryKey); } catch { /* Optional. */ } },
  };
}
export type Narrative = ReturnType<typeof createNarrative>;

/** Adapter for a future agent service. A proposal never bypasses scene or narrative permission checks. */
export interface AgentEngine {
  readonly kind: 'simulated' | 'llm';
  respond(input: { owner: PersonalMode; message: string; chapter: NarrativeChapter; memory: readonly Memory[] }): Promise<{ reply: string; proposal?: { tool: 'setBlend'; amount: number } }>;
}
export const simulatedAgent: AgentEngine = {
  kind: 'simulated',
  async respond({ message }) {
    const value = message.match(/\b(100|[1-9]?\d)\s*%/);
    return value ? { reply: 'Requested blend recognized. Confirm the proposed change.', proposal: { tool: 'setBlend', amount: Number(value[1]) } }
      : { reply: 'Local simulation: use the choices or type a blend percentage. Live AI is not connected.' };
  },
};
