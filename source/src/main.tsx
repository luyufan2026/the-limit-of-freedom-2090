import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { createExperience, type Experience } from './experience';
import { createSoundscape, type Soundscape } from './soundscape';
import { PEOPLE } from './world';
import type { Mode } from './perception';
import { NETWORK_BEAT, type Chapter } from './story';
import { assistants, assistantNames, createAssistantVoice } from './private-assistant';
import { copy, type Language } from './locale';
import { reflectionAt, closingLineAt } from './firework-dialogue';
import { SPLIT_ORDER } from './split-view';
import './style.css';
import { Prelude, newNarrative } from './narrative/prelude';
import { SafetyChoices } from './narrative/safety';
import { CityPanel } from './narrative/city-panel';
import type { Narrative } from './narrative/state';

const initialDrama = { split: null as 'faces' | 'harbor' | null, phase: 0, storyTime: 0, mode: 'rainforest' as Mode, countdown: null as number | null };

/** Connects the page controls and localized text to the scene and sound engines. */
function App({ narrative }: { narrative?: Narrative }) {
  const host = useRef<HTMLDivElement>(null);
  const experience = useRef<HTMLElement>(null);
  const engine = useRef<Experience | null>(null);
  const sound = useRef<Soundscape | null>(null);
  const voice = useRef<ReturnType<typeof createAssistantVoice> | null>(null);
  const languageRef = useRef<Language>('en');
  const [language, setLanguage] = useState<Language>('en');
  const [inPrelude, setInPrelude] = useState(false);
  const previewMix = useRef<{mode: Mode; strength: number}>({mode:'physical',strength:0});
  const t = copy[language];
  const [approach, setApproach] = useState(false);
  const [dramatic, setDramatic] = useState(initialDrama);
  const labels = useRef(new Map<Mode, HTMLButtonElement>());
  const mutedRef = useRef(false);
  const audioStarted = useRef(false);
  const [privateReady, setPrivateReady] = useState(false);
  const [walking, setWalking] = useState('idle');
  const [assistantReply, setAssistantReply] = useState('');
  const [chapter, setChapter] = useState<Chapter>('intro');
  const [blend, setBlend] = useState(100);
  const [mode, setMode] = useState<Mode>('physical');
  const [planView, setPlanView] = useState(false);
  const [networkView, setNetworkView] = useState(false);
  const [progress, setProgress] = useState<{ visited: Mode[]; networkVisited: boolean }>({ visited: [], networkVisited: false });
  const { visited, networkVisited } = progress;
  const [caption, setCaption] = useState('');
  const [hover, setHover] = useState<Mode | null>(null);
  const [ready, setReady] = useState(false);
  const [audioActive, setAudioActive] = useState(false);
  const [error, setError] = useState('');
  const [paused,setPaused]=useState(false);
  const [,refreshNarrative]=useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenUnavailable, setFullscreenUnavailable] = useState(false);

  const select = useCallback((next: Mode, showPlan = false, showNetwork = false) => {
    if (!engine.current?.setMode(next, showPlan, showNetwork)) return;
    voice.current?.stop();
    setApproach(false);
    setPrivateReady(false);
    setWalking('idle');
    setAssistantReply('');
    setNetworkView(showNetwork);
    const amount = engine.current.currentBlend();
    setBlend(next === 'physical' ? 100 : amount);
    setMode(next);
    setPlanView(next === 'physical' && showPlan);
    if (!mutedRef.current) {
      audioStarted.current = true;
      setAudioActive(true);
    }
    sound.current?.change(next, !mutedRef.current, amount / 100);
  }, []);

  const chapterChanged = useCallback((next: Chapter) => {
    voice.current?.stop();
    setDramatic(initialDrama);
    setChapter(next);
    if(narrative) {
      if(next==='climax' && narrative.chapter==='countdown') engine.current?.setNarrativeReady(true);
      if(next==='fault') narrative.advance('networkFailure');
      if(next==='outage') narrative.advance('sharedReality');
      if(next==='ascent') narrative.advance('ending');
      if(next==='finale') narrative.advance('postExperience');
    }
    // Raise the opening score again when the film returns from the broadcast to the streets.
    if (next === 'news') sound.current?.setOpeningLevel(.22);
    if (next === 'returning') sound.current?.setOpeningLevel(.64);
    if (next === 'introductions') sound.current?.setOpeningLevel(.44);
    if (next === 'explore') sound.current?.endOpening();
    if (next === 'fault' || next === 'intro') {
      setNetworkView(false);
      setProgress({ visited: [], networkVisited: false });
      setMode('physical');
      setPlanView(false);
      setBlend(100);
      if (next === 'fault') sound.current?.beginFailure();
      else sound.current?.replay(false);
    }
  }, [narrative]);

  useEffect(() => {
    if (chapter !== 'news') return;
    const refresh = () => setCaption(engine.current?.news() ?? '');
    refresh();
    const timer = window.setInterval(refresh, 65);
    return () => window.clearInterval(timer);
  }, [chapter]);

  useEffect(() => {
    if (chapter !== 'explore') return;
    const refresh = () => {
      const next = engine.current?.progress();
      const state = engine.current?.narrative();
      setPrivateReady(engine.current?.personalReady() ?? false);
      setWalking(engine.current?.walkingStatus() ?? 'idle');
      setApproach((state?.approachTime ?? 0) > 10);
      if (next) setProgress(current => current.visited.length === next.visited.length && current.networkVisited === next.networkVisited ? current : next);
    };
    refresh();
    const timer = window.setInterval(refresh, 200);
    return () => window.clearInterval(timer);
  }, [chapter]);

  useEffect(() => {
    if (chapter !== 'climax' && chapter !== 'fault' && chapter !== 'outage') return;
    const refresh = () => {
      const state = engine.current?.narrative();
      if (state) setDramatic({split:state.split,phase:state.phase,storyTime:state.storyTime,mode:state.mode,countdown:state.countdown});
    };
    refresh();
    const timer = window.setInterval(refresh,80);
    if (chapter === 'climax') {
      sound.current?.interrupt();
      const owner = engine.current?.narrative().mode;
      if (owner && owner !== 'physical') voice.current?.play(languageRef.current,owner,'fault');
    }
    return () => window.clearInterval(timer);
  }, [chapter]);

  useEffect(() => {
    if (privateReady && !narrative?.share && narrative?.chapter !== 'fountainEncounter' && chapter === 'explore' && mode !== 'physical') voice.current?.play(language,mode,'prompt');
  }, [mode, privateReady, language, chapter]);

  useEffect(() => {
    if (paused || !privateReady || chapter !== 'explore' || mode === 'physical' || !approach) return;
    const timer = window.setTimeout(() => voice.current?.play(language,mode,'walk'),4000);
    return () => window.clearTimeout(timer);
  }, [approach, privateReady, language, chapter, mode, paused]);

  useEffect(() => {
    sound.current = createSoundscape(Boolean(narrative));
    voice.current = createAssistantVoice(Boolean(narrative));
    const hideVoice = () => { if (document.hidden) voice.current?.stop(); };
    document.addEventListener('visibilitychange',hideVoice);
    try {
      engine.current = createExperience(host.current!, setHover, select, () => setReady(true), setError,
        chapterChanged, (...args) => sound.current?.updateStory(...args), Boolean(narrative));
      if(narrative)engine.current.configureInitial(narrative.configurations);
      labels.current.forEach((button, id) => engine.current?.bindLabel(id, button));
      if (import.meta.env.DEV) {
        Object.assign(window, { __experience: {
          snapshot: () => engine.current?.snapshot(),
          audio: () => sound.current?.snapshot(),
        } });
      }
    } catch (e) {
      console.error(e);
      setError('This experience requires WebGL. Enable hardware acceleration in your browser and reload.');
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
      sound.current?.dispose();
      voice.current?.stop();
      document.removeEventListener('visibilitychange',hideVoice);
    };
  }, [select, chapterChanged, narrative]);

  useEffect(() => {
    function syncFullscreen() {
      setFullscreen(document.fullscreenElement === experience.current);
    }
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  async function toggleFullscreen() {
    const element = experience.current;
    if (!element) return;
    setFullscreenUnavailable(false);
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else if (document.fullscreenEnabled && element.requestFullscreen) await element.requestFullscreen();
      else setFullscreenUnavailable(true);
    } catch {
      setFullscreenUnavailable(true);
    }
  }

  const toggleSound = useCallback(() => {
    if (!ready || error) return;
    if (audioStarted.current && !mutedRef.current && sound.current?.recoverOutput()) return;
    mutedRef.current = audioStarted.current && !mutedRef.current;
    audioStarted.current = true;
    setAudioActive(!mutedRef.current);
    engine.current?.setMuted(mutedRef.current);
    voice.current?.mute(mutedRef.current);
    const current = inPrelude ? previewMix.current : { mode, strength: blend / 100 };
    sound.current?.change(current.mode, !mutedRef.current, current.strength);
  }, [ready, error, mode, blend, inPrelude]);

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === 'Escape') {
        if (fullscreenUnavailable) setFullscreenUnavailable(false);
        else if (!fullscreen && !document.fullscreenElement) select('physical');
        return;
      }
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input:not([type=range]), textarea, select'))) return;
      if (event.key.toLowerCase() === 'm' && !event.repeat) {
        event.preventDefault();
        toggleSound();
        return;
      }
      if (target instanceof HTMLInputElement) return;
      if (event.key === '0') select('physical');
      const person = PEOPLE[Number(event.key) - 1];
      if (person && /^[1-3]$/.test(event.key)) select(person.id);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [select, fullscreen, fullscreenUnavailable, toggleSound]);

  function assistantChoice(choice: { blend: number; reply: string }, index: number) {
    if (mode === 'physical' || !privateReady) return;
    changeBlend(choice.blend);
    engine.current?.gesture();
    setAssistantReply(choice.reply);
    voice.current?.play(language,mode,index ? 'choice-1' : 'choice-0');
  }

  // Send the same normalized blend to the renderer and to the ambient sound mixer.
  function changeBlend(value: number) {
    if (!engine.current?.setBlend(value / 100)) return;
    setBlend(value);
    if(narrative && mode!=='physical') narrative.configure(mode,value);
    if (value === 0) voice.current?.stop();
    sound.current?.change(mode, !mutedRef.current && audioStarted.current, value / 100);
  }
  const mixPrelude = useCallback((mode: Mode, strength: number) => {
    previewMix.current = {mode, strength};
    sound.current?.change(mode, !mutedRef.current, strength);
  }, []);

  const cueLine = useCallback((index: number) => {
    voice.current?.stop();
    if (index === 7) sound.current?.setOpeningLevel(.18);
    sound.current?.speakPreview(index);
    return () => sound.current?.stopPreviewLine();
  }, []);

  function enter(next: Language) {
    if (!narrative) return start(next);
    languageRef.current = next;
    setLanguage(next);
    document.documentElement.lang = next;
    document.title = copy[next].title + ' · Visual Q Preview';
    audioStarted.current = true;
    setAudioActive(!mutedRef.current);
    sound.current?.setLanguage(next);
    sound.current?.change('physical', !mutedRef.current, 0);
    sound.current?.beginOpening();
    sound.current?.setOpeningLevel(.42);
    engine.current?.preparePreview();
    setInPrelude(true);
  }

  function start(next: Language) {
    if (narrative) {
      engine.current?.configureInitial(narrative.configurations);
      sound.current?.stopPreviewLine();
    }
    setInPrelude(false);
    if (!engine.current?.start(next)) return;
    languageRef.current = next;
    setLanguage(next);
    document.documentElement.lang = next;
    document.title = copy[next].title + (narrative ? ' · Visual Q Preview' : '');
    audioStarted.current = true;
    setAudioActive(!mutedRef.current);
    engine.current.setMuted(mutedRef.current);
    sound.current?.setLanguage(next);
    sound.current?.replay(!mutedRef.current);
    sound.current?.beginOpening();
  }
  function replay() {
    if (!engine.current?.replay()) return;
    narrative?.resetStory();
    setAudioActive(false);
    audioStarted.current = false;
    setInPrelude(false);
    setLanguage('en');
    setPrivateReady(false);
    setAssistantReply('');
  }

  const inFountain = narrative?.chapter==='fountainEncounter'||narrative?.chapter==='perceptionSharing';
  const person = PEOPLE.find(person => person.id === mode);
  const assistant = mode === 'physical' ? null : assistants[language][mode];
  const assistantName = mode === 'physical' ? '' : assistantNames[mode];
  const personalFault = chapter === 'climax' && dramatic.phase < NETWORK_BEAT && dramatic.mode !== 'physical';
  const allPerspectivesViewed = visited.length === PEOPLE.length;
  const nextIsNetwork = allPerspectivesViewed && !networkVisited;
  const reflection = dramatic.split === 'harbor' ? (narrative ? closingLineAt : reflectionAt)(dramatic.storyTime, language) : undefined;

  return <main ref={experience} className="experience" aria-label={t.title} data-chapter={chapter} data-narrative={chapter==='intro'&&!inPrelude?'language':narrative?.chapter}>
    <div className="viewport" ref={host} />
    {inPrelude && narrative && engine.current && <Prelude engine={engine.current} narrative={narrative}
      language={language} paused={paused} onMix={mixPrelude} cueLine={cueLine} onComplete={start} />}
    {chapter === 'intro' && !inPrelude && ready && !error && <section className="entry" aria-label="Language · 語言">
      {narrative && <p className="visual-q-label">Visual Q · Preview</p>}
      <h1>{t.title}</h1>
      <div className="language-select">
        <button className="story-button" lang="zh-Hant" onClick={() => enter('zh-Hant')}>繁體中文</button>
        <button className="story-button" lang="en" onClick={() => enter('en')}>English</button>
      </div>
    </section>}
    {chapter === 'news' && <section className="news-closeup" aria-label={t.live}>
      {caption && <p className="news-caption">{caption}</p>}
    </section>}
    {(chapter === 'climax' || chapter === 'fault') && dramatic.countdown !== null &&
      <time className="festival-countdown" aria-label={t.countdown}>
        00:{String(dramatic.countdown).padStart(2,'0')}
      </time>}
    {personalFault && dramatic.mode !== 'physical' && <div className="signal-interruption"
      style={{ '--accent': PEOPLE.find(p => p.id === dramatic.mode)?.color } as CSSProperties}>
      <span className="assistant-portrait fault-portrait" ref={node => {
        if (dramatic.mode !== 'physical') engine.current?.bindPortrait(dramatic.mode,node);
      }} aria-hidden="true" />
      <span>{assistants[language][dramatic.mode].fault}</span>
    </div>}
    {dramatic.split && (chapter === 'fault' || chapter === 'outage') && <div className="split-overlay" data-composition={dramatic.split}>
      {SPLIT_ORDER.map(id => <div className="split-panel" key={id} data-perspective={id}>
        {reflection?.speaker === id && <p className="reflection-caption" data-speaker={id}>{reflection.text}</p>}
      </div>)}
    </div>}
    {chapter === 'explore' && !inFountain && <>
    <div className="world-labels" aria-label={t.people}>
      {PEOPLE.map(person => <button
        key={person.id}
        ref={button => {
          if (button) labels.current.set(person.id, button);
          else labels.current.delete(person.id);
          engine.current?.bindLabel(person.id, button);
        }}
        style={{ '--person': person.color } as CSSProperties}
        className={`world-person ${hover === person.id ? 'is-hovered' : ''}`}
        onClick={() => select(person.id)}
        disabled={!ready || !!error}
        aria-label={t.modes[person.id]}
      ><span /></button>)}
    </div>
    <nav className="perceptions" aria-label={t.choose}>
      {PEOPLE.map(person => <button
        key={person.id}
        className="perception-option"
        onClick={() => select(person.id)}
        aria-label={t.modes[person.id]}
        aria-pressed={mode === person.id}
        data-visited={visited.includes(person.id)}
        title={t.modes[person.id]}
        disabled={!ready || !!error}
      ><span className={`glyph glyph-${person.id}`} aria-hidden="true" /></button>)}
    </nav>
    {!error && (nextIsNetwork ? !networkView && <button className="exploration-hint hint-action" onClick={() => select('physical', false, true)}>
      {t.networkOpen} <span aria-hidden="true">↗</span>
    </button> : <p className="exploration-hint" role="status">
      {allPerspectivesViewed ? t.approaching : visited.length ? `${visited.length} / ${PEOPLE.length} ${t.seen}` : t.explore}
    </p>)}
    {person && !error && <section className="perception-blend" style={{ '--accent': person.color, '--amount': `${blend}%` } as CSSProperties}>
      <p className="perception-name">{t.modes[person.id]}</p>
      {assistant && privateReady && blend > 0 && <div className="private-assistant" style={{opacity:.38+.62*blend/100}} aria-label={`${assistantName}, ${t.private}`}>
        <div className="assistant-row">
          <span className="assistant-portrait" ref={node => {
            if (mode !== 'physical') engine.current?.bindPortrait(mode,node);
          }} aria-hidden="true" />
          <div className="assistant-message">
            <div className="assistant-identity">{assistantName}</div>
            <p aria-live="polite">{assistantReply || (approach ? assistant.walk : assistant.prompt)}</p>
          </div>
        </div>
        <div className="assistant-options">
          {assistant.choices.map((choice,index) => <button key={choice.label} onClick={() => assistantChoice(choice,index)}>{choice.label}</button>)}
        </div>
      </div>}
      <div className="blend-caption"><label htmlFor="blend">{t.blend}</label><output htmlFor="blend" aria-hidden="true">{blend}%</output></div>
      <input id="blend" type="range" min={0} max={100} value={blend} onChange={event => changeBlend(event.currentTarget.valueAsNumber)}
        aria-valuetext={`${blend}% ${t.personal}`} />
      <div className="blend-endpoints" aria-hidden="true"><span>{t.physical}</span><span>{t.personal}</span></div>
      {privateReady && <div className="waterfront-walk">
        {walking === 'shore' ? <p role="status">{t.waterfront}</p> : <button type="button" className="walk-action"
          onClick={() => setWalking(engine.current?.toggleWalk() ?? 'idle')}>
          {walking === 'walking' ? t.pause : walking === 'paused' ? t.resume : t.walk}
        </button>}
      </div>}
    </section>}
    <button className={`corner back ${person || networkView ? 'back-text' : ''}`} onClick={() => select('physical')} aria-label={person || networkView ? t.city : t.reset} disabled={!ready || !!error}>
      <span aria-hidden="true">↶</span>{(person || networkView) && <span>{t.city}</span>}
    </button>
    </>}
    <div className="view-controls">
      {narrative&&(inPrelude||chapter!=='intro')&&chapter!=='finale'&&<button className="corner" aria-label={paused?'Resume story':'Pause story'} onClick={()=>{const next=!paused;setPaused(next);engine.current?.setPaused(next);sound.current?.setPaused(next);if(next)voice.current?.stop();}}>{paused?'▶':'Ⅱ'}</button>}
      <button className="corner sound" onClick={toggleSound} aria-label={t.sound} aria-keyshortcuts="M" title={t.sound+" (M)"} aria-pressed={audioActive} disabled={!ready || !!error}>
        <span className={`glyph glyph-sound ${audioActive ? '' : 'muted'}`} aria-hidden="true" />
      </button>
      {(chapter !== 'finale' || fullscreen) && <button className="corner fullscreen" onClick={toggleFullscreen}
        aria-pressed={fullscreen} aria-label={fullscreen ? t.exit : t.fullscreen} title={fullscreen ? t.exit : t.fullscreen}
        disabled={!ready || !!error}>
        <span className="glyph glyph-fullscreen" aria-hidden="true">{fullscreen ? '↙' : ''}</span>
      </button>}
      {chapter === 'explore' && !inFountain && <button className="corner network-control" onClick={() => select('physical', false, !networkView)}
        aria-label={t.network} aria-pressed={networkView} data-next={nextIsNetwork && !networkView} disabled={!ready || !!error}>
        <span className="network-icon" aria-hidden="true">⌘</span><span>{t.network}</span>
      </button>}
      {chapter === 'explore' && !inFountain && <button className="corner plan" onClick={() => select('physical', !planView)} aria-label={t.plan} title={t.plan} aria-pressed={planView} disabled={!ready || !!error}>
        <span className="glyph glyph-plan" aria-hidden="true" />
      </button>}
    </div>
    {narrative && (chapter==='fault'||chapter==='outage') && dramatic.storyTime<7.5 && <SafetyChoices narrative={narrative} language={language}/>}
    {narrative && (chapter==='explore'||chapter==='finale') && <CityPanel paused={paused} cueLine={cueLine} narrative={narrative} language={language} mode={mode} visited={visited} finale={chapter==='finale'}
      applyBlend={changeBlend} focus={()=>engine.current?.focusFountain(true)??false}
      view={(next,value)=>engine.current?.setSharedView(next,value/100)}
      listen={(next,value)=>sound.current?.change(next,!mutedRef.current&&audioStarted.current,value/100)}
      onStage={()=>refreshNarrative(v=>v+1)} finish={()=>{engine.current?.focusFountain(false);engine.current?.setNarrativeReady(true);select('physical',false,true);}} />}
    {fullscreenUnavailable && <div className="fullscreen-notice" role="status">
      <span>{t.unavailable}</span>
      <button type="button" onClick={() => setFullscreenUnavailable(false)} aria-label={t.dismiss}>×</button>
    </div>}
    {chapter === 'finale' && !error && <section className="ending">
      <h1>{t.title}</h1>
      <button className="story-button" onClick={replay}>{t.replay}</button>
    </section>}
    {!ready && !error && <div className="loading" role="status" aria-label={t.loading}><span /></div>}
    {error && <div className="error-panel" role="alert"><p>{language === 'en' ? error : t.error}</p><button onClick={() => location.reload()}>{t.reload}</button></div>}
  </main>;
}
function NarrativeApp() {
  const [narrative] = useState(newNarrative);

  if(new URLSearchParams(location.search).get('classic')==='1')return <App/>;
  return <App narrative={narrative}/>;
}
createRoot(document.getElementById('root')!).render(<NarrativeApp />);
