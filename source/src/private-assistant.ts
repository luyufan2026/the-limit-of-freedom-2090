import type { PersonalMode } from './perception';
import type { Language } from './locale';

type Conversation = { prompt: string; walk: string; fault: string; choices: { label: string; blend: number; reply: string }[] };
export const assistantNames = { rainforest: 'Mora', cyberpunk: 'Pulse', french: 'Lumi' };
// Each localized choice has a fixed reply and blend value.
export const assistants: Record<Language, Record<PersonalMode, Conversation>> = {
  en: {
    rainforest: { prompt: 'The waterfront is getting crowded. Want me to quiet the street?',
      walk: 'The little bursts are only a preview. I can give them the glow of the forest.',
      fault: 'Hold on. I’m losing the…',
      choices: [{ label: 'Soften it', blend: 88, reply: 'Quiet street. I’ll leave the wind and the birds.' },
        { label: 'Let the street in', blend: 36, reply: 'Some of the street is coming back.' }] },
    cyberpunk: { prompt: 'The firework channel is open. Want to turn it up?',
      walk: 'Harbor feed acquired. I can raise the density for the next burst.',
      fault: 'Channel unsta— reconnecting…',
      choices: [{ label: 'Full signal', blend: 100, reply: 'Full signal. I’ll hold it there.' },
        { label: 'Dim the overlay', blend: 43, reply: 'Overlay dimmed. Harbor feed is still live.' }] },
    french: { prompt: 'I’ve brought back your preferred evening light. Shall I keep it?',
      walk: 'I can give the next burst a little more gold. Like an old celebration.',
      fault: 'Something’s wrong. Can you hear…',
      choices: [{ label: 'Bring up the gold', blend: 94, reply: 'There. The gold will linger a little longer.' },
        { label: 'Leave it faint', blend: 40, reply: 'Just enough to see it in the distance.' }] },
  },
  'zh-Hant': {
    rainforest: { prompt: '海邊人有點多。要把街上的聲音調小嗎？', walk: '這幾發只是試放。下一發可以像森林裡的光。', fault: '等一下，連線快斷⋯⋯',
      choices: [{ label: '柔和一點', blend: 88, reply: '街上安靜多了。風聲和鳥鳴還在。' }, { label: '聽見街道', blend: 36, reply: '把街道的聲音調回來一點了。' }] },
    cyberpunk: { prompt: '煙火頻道已開啟。要把光效調強一點嗎？', walk: '已接入海岸訊號。下一發可以提高光效密度。', fault: '頻道不穩⋯⋯重新連⋯⋯',
      choices: [{ label: '全強度', blend: 100, reply: '已開到全強度。' }, { label: '調暗介面', blend: 43, reply: '介面已調暗。海岸訊號仍在線。' }] },
    french: { prompt: '已經調回你喜歡的夜景。今晚要保留嗎？', walk: '下一發可以多一點金色，像從前的慶典。', fault: '好像出了點問題。你聽得見⋯⋯',
      choices: [{ label: '多一點金色', blend: 94, reply: '好了，金色會在空中多停一會兒。' }, { label: '淡一點', blend: 40, reply: '在遠處剛好看得見。' }] },
  },
};

export type VoiceCue = 'prompt' | 'walk' | 'choice-0' | 'choice-1' | 'fault';

// An optional self-hosted recording is fetched only when its cue is used.
export function createAssistantVoice(preview = false) {
  const player = new Audio();
  let token = 0;
  let muted = false;
  let stopTimer = 0;
  type Tracks = Partial<Record<Language, Partial<Record<PersonalMode, Partial<Record<VoiceCue,string>>>>>>;
  const tracks: Promise<Tracks> = fetch(import.meta.env.BASE_URL + 'media/assistant-voices.json')
    .then(async response => response.ok ? await response.json() as Tracks : {})
    .catch(() => ({}));
  function stop() {
    token++;
    window.clearTimeout(stopTimer);
    player.pause();
  }
  return {
    stop,
    mute(value: boolean) { muted = value; if (value) stop(); },
    play(language: Language, mode: PersonalMode, cue: VoiceCue) {
      stop();
      // Ignore an asynchronous result if the viewer has already changed perspective or muted sound.
      const current = token;
      void tracks.then(manifest => {
        // Keep the new Mandarin street dialogue out of the published classic cut.
        const bank = { rainforest: 0, cyberpunk: 5, french: 10 }[mode];
        const take = { prompt: 0, walk: 1, 'choice-0': 2, 'choice-1': 3, fault: 4 }[cue];
        const path = preview && language === 'zh-Hant'
          ? '../audio/visual-q/street-' + (bank + take) + '.mp3'
          : manifest[language]?.[mode]?.[cue];
        if (!path || muted || token !== current || document.hidden) return;
        player.src = new URL(path, new URL(import.meta.env.BASE_URL + 'media/', location.href)).href;
        void player.play().then(() => {
          if (current === token && cue === 'fault') stopTimer = window.setTimeout(stop, 1100);
        }).catch(() => {});
      });
    },
  };
}
