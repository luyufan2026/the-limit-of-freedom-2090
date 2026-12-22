import { useEffect, useRef } from 'react';
import type { Experience } from '../experience';
import type { Language } from '../locale';
import { history, memoir, shotSeconds } from './characters';

// Silent optical studies are intercut with the live city. The window returns
// twice, first as a reflection over the network and then as a fading memory.
const reels = ['trial', 'lens', 'window', 'window', null, 'window', null];

interface FilmProps {
  index: number;
  language: Language;
  engine: Experience;
  paused: boolean;
  skip: () => void;
  advance: () => void;
}

export function ArchiveFilm({index, language, engine, paused, skip, advance}: FilmProps) {
  const film = useRef<HTMLElement>(null);
  const clip = useRef<HTMLVideoElement>(null);
  const reel = reels[index];
  const [year, title] = history[index];
  const en = language === 'en';
  useEffect(() => {
    const video = clip.current;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function sync() {
      if (video) {
        if (paused || document.hidden || reduced) video.pause();
        else void video.play().catch(() => {});
      }
    }
    function frame() {
      const t = engine.previewProgress();
      if (paused || document.hidden) return;
      film.current?.style.setProperty('--elapsed', String((index + t) / history.length));
      const opacity = index === 3 ? .48 * Math.max(0, 1 - 2*t)
        : index === 5 ? Math.min(1, Math.max(0, 1.6 - 2.35*t)) : 1;
      if (!video) return;
      video.style.opacity = String(opacity);
      // Keep the WebGL story clock authoritative after backgrounding a tab.
      if (video.readyState >= 2 && !video.seeking && !reduced &&
        Math.abs(video.currentTime - shotSeconds[index]*t) > .45) {
        video.currentTime = Math.min(shotSeconds[index]*t, video.duration - .05);
      }
    }
    if (video && reduced) video.currentTime = 2;
    sync();
    const timer = window.setInterval(frame, 65);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', sync);
      video?.pause();
    };
  }, [engine, index, paused]);
  return <section ref={film} className="q-film" data-shot={index} data-paused={paused}>
    {reel && <video key={index} ref={clip} muted playsInline preload="auto"
      src={import.meta.env.BASE_URL + 'media/visual-q/' + reel + '.mp4'} aria-hidden="true" />}
    <div className="q-caption" key={year}>
      <header><span>{year}</span><h2>{title[language]}</h2></header>
      <p>{memoir[index][language]}</p>
    </div>
    <footer>
      <button onClick={skip}>{en ? 'Skip prologue' : '略過序章'}</button>
      <div className="q-progress"><i/></div>
      <button onClick={advance}>{en ? 'Continue' : '繼續'} →</button>
    </footer>
  </section>;
}
