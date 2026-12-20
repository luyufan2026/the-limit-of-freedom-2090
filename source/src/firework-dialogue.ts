import type { Language } from './locale';
import type { PersonalMode } from './perception';
import { STORY_RATE } from './story';

type Reflection = {
  at: number;
  speaker: PersonalMode;
  duration: Record<Language, number>;
  en: string;
  'zh-Hant': string;
};

export const reflections: readonly Reflection[] = [
  {
    at: 23.3, speaker: 'french', duration: { en: 5.21, 'zh-Hant': 3.83 },
    en: "I really don't know how long it's been since I saw the real world.", 'zh-Hant': '我真的不知道，我有多久沒看過真實的世界了。',
  },
  {
    at: 28.4, speaker: 'cyberpunk', duration: { en: 3.04, 'zh-Hant': 3.11 },
    en: 'Is the world I see with my own eyes really real?', 'zh-Hant': '我眼中看到的這個世界，真的是真實的嗎？',
  },
  {
    at: 33.1, speaker: 'rainforest', duration: { en: 2.69, 'zh-Hant': 3.27 },
    en: 'The world we see in dreams is the real one.', 'zh-Hant': '夢裡看到的世界，才是真正的世界。',
  },
  {
    at: 37.7, speaker: 'french', duration: { en: 4.18, 'zh-Hant': 3.48 },
    en: "Maybe I've been living in this fantasy for too long.", 'zh-Hant': '可能我真的在這個幻想裡生活太久了。',
  },
];

export function reflectionFile(language: Language, index: number) {
  return `reflection-${language === 'en' ? 'en' : 'zh'}-${index + 1}`;
}

export function reflectionAt(time: number, language: Language) {
  const line = reflections.find(cue => time >= cue.at && time < cue.at + (cue.duration[language] + .28) * STORY_RATE);
  return line && { speaker: line.speaker, text: line[language] };
}

// V2 reprises the fountain dialogue. Timings leave a quiet hold before the tower ascent.
export const closingDialogue: readonly Reflection[] = [
  { at: 34.2, speaker: 'french', duration: { en: 2.2, 'zh-Hant': 2.2 }, en: "Isn't it beautiful?", 'zh-Hant': '它真美，不是嗎？' },
  { at: 37.1, speaker: 'rainforest', duration: { en: 1.1, 'zh-Hant': 1.1 }, en: 'Yes.', 'zh-Hant': '是啊。' },
  { at: 40.1, speaker: 'cyberpunk', duration: { en: 1.1, 'zh-Hant': 1.1 }, en: 'Yes.', 'zh-Hant': '是的。' },
];
export function closingLineAt(time: number, language: Language) {
  const line = closingDialogue.find(cue => time >= cue.at && time < cue.at + (cue.duration[language]+.28)*STORY_RATE);
  return line && {speaker:line.speaker,text:line[language]};
}
