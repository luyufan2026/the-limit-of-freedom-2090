import type { PersonalMode } from '../perception';
import type { Language } from '../locale';

export type Localized = Record<Language, string>;
export const bilingual = (en: string, zh: string): Localized => ({ en, 'zh-Hant': zh });
export const leads = ['rainforest', 'cyberpunk', 'french'] as const;
export type Profile = {
  name: string; age: number; birth: number; job: Localized; employer: string; class: Localized;
  device: 'external' | 'neural'; agent: string; alignment: string; autonomy: number;
  background: Localized; morning: Localized; choices: Localized[]; blends: number[];
  conflict: Localized; career: Localized;
};
export const profiles: Record<PersonalMode, Profile> = {
  rainforest: {
    name: 'Elias Morgan', age: 45, birth: 2045, job: bilingual('Urban ecological engineer', '城市生態工程師'),
    employer: 'Terra Institute', class: bilingual('Middle income · lives alone', '中產階級 · 獨居'),
    device: 'external', agent: 'Mora', alignment: 'Protective Alignment', autonomy: 2,
    background: bilingual('Raised by a field ecologist and botanist, Elias visited nature reserves with his father. He designs physical habitats, yet investment is shifting to digital ecology. After an eight-year marriage ended peacefully, he lives alone with real plants and his father’s field notes. Rational and reserved, he values nature and remains cautious about technological dependence.', 'Elias 在野外調查員與植物學家的家庭長大，童年跟隨父親進入自然保護區。成年後設計實體生態空間，卻看到資金逐漸轉向數位生態。八年婚姻和平結束後，他獨居並保留真實植物與父親的調查資料。他理性克制，熱愛自然，也警惕技術依賴。'),
    morning: bilingual('Good morning, Elias. The air quality outside has declined slightly. Would you like me to restore your forest environment?', '早。外面空氣不太好。要不要把你熟悉的那片森林，調回來？'),
    choices: [bilingual('Restore the forest', '恢復森林環境'), bilingual('Keep physical reality', '保留物理現實')],
    blends: [100, 0],
    conflict: bilingual('He loves real nature, yet finds belonging in generated nature.', '他熱愛真實自然，卻在人造自然中找到歸屬。'),
    career: bilingual('This was a physical ecology project you helped design. Restore its former landscape?', '這裡曾是你參與設計的實體生態項目。要恢復從前的景觀嗎？'),
  },
  cyberpunk: {
    name: 'Adrian Lin', age: 26, birth: 2064, job: bilingual('Perception algorithm engineer', '感知演算法工程師'),
    employer: 'Axiom Systems', class: bilingual('High-income technologist · lives alone', '高收入技術從業者 · 獨居'),
    device: 'neural', agent: 'Pulse', alignment: 'Intent Alignment', autonomy: 4,
    background: bilingual('Adrian grew up as perception technology matured. He studied computer science and cognitive systems and builds personalization algorithms. Curious, efficient and confident, he sees no reason to treat biological senses as the only standard of reality and trusts Pulse deeply.', 'Adrian 成長於感知技術成熟的時代，學習電腦科學及認知系統工程，參與個人化演算法開發。他高效、好奇、信任技術與 Pulse，認為生理感官並非衡量現實的唯一標準。'),
    morning: bilingual('Good morning, Adrian. The new perception model is ready. Shall I enable the experimental configuration?', '早上好。你一直在等的那個新版本，今早到了。想試試嗎？'),
    choices: [bilingual('Enable experimental configuration', '啟用實驗配置'), bilingual('Keep current configuration', '保持目前配置')],
    blends: [100, 45],
    conflict: bilingual('Greater freedom makes it harder to understand other people’s experiences.', '更大的感知自由讓他愈來愈難理解其他人的體驗。'),
    career: bilingual('Your new model is connected to the firework channel. Enable high-precision perception?', '你參與開發的新版已接入煙火頻道。啟用高精度感知嗎？'),
  },
  french: {
    name: 'Camille Laurent', age: 34, birth: 2056, job: bilingual('Digital cultural archive restoration specialist', '數位文化檔案修復師'),
    employer: 'Continuum Archive', class: bilingual('Middle income · lives alone', '中產階級 · 獨居'),
    device: 'external', agent: 'Lumi', alignment: 'Adaptive Alignment', autonomy: 3,
    background: bilingual('Camille grew up among artists and cultural workers, close to her grandmother. After her death she preserved family photographs, films and voices. She reconstructs lost historic spaces, and retains perception settings from a former relationship. Sensitive to light and sound, she refuses to reconstruct another person’s identity or rewrite memories.', 'Camille 出生於藝術文化家庭，與祖母親近。祖母去世後，她保存家庭照片、影片及聲音。她修復消失的歷史空間，也保存上一段親密關係的感知配置。她對光線與聲音敏感，拒絕重建他人身份或篡改記憶。'),
    morning: bilingual('Today is Christmas. Your perception record from last year is still available. Would you like to revisit it, or create something new?', '聖誕快樂。去年的那個晚上，我還替你留著呢。想再看一遍嗎？'),
    choices: [bilingual('Load last Christmas', '載入去年聖誕節'), bilingual('Keep current environment', '使用目前環境'), bilingual('Create a new configuration', '建立新的感知配置')],
    blends: [88, 0, 100],
    conflict: bilingual('Trying to resist time, she risks missing the present.', '她試圖抵抗時間，卻可能錯過當下。'),
    career: bilingual('The theatre’s historic reconstruction is ready. Save this perception to your archive?', '劇院的歷史重建已完成。要保存這段感知體驗嗎？'),
  },
};

export const history = [
  [2035, bilingual('The Birth of Perception Technology', '感知科技的誕生'), bilingual('The first artificial perception interfaces enter clinical research, helping people with sensory impairments and discomfort.', '第一代人工感知接口進入臨床研究，協助改善感官障礙與不適。')],
  [2048, bilingual('Reality Becomes a Service', '現實成為服務'), bilingual('Perception technology enters the consumer market. People can choose, customize and subscribe to their surroundings.', '感知技術進入消費市場。人們可以選擇、定制和訂閱身邊的景觀。')],
  [2062, bilingual('The Rise of Personal Intelligence', '私人智能的崛起'), bilingual('Personal agents begin learning people’s memories, habits and values, understanding the worlds they wish to experience.', '私人智能體開始學習人的記憶、習慣與價值觀，理解他們希望體驗的世界。')],
  [2075, bilingual('The Perception Network', '感知網路'), bilingual('A shared urban network supports public transit, cultural services, spatial data and personal devices, including neural interfaces.', '公共交通、文化服務、城市空間資料與個人設備接入共享網路，神經接口開始出現。')],
  [2081, bilingual('The Perception Rights Act', '感知權利法案'), bilingual('Personal perception becomes a protected right, subject to shared safety, consent and identity rules.', '選擇個人現實的自由寫入法律，同時受公共安全、授權與身份規則保障。')],
  [2085, bilingual('The Divergence of Reality', '現實的分歧'), bilingual('As agents understand their owners, personal realities grow apart. People share a city, but increasingly share fewer experiences.', '智能體愈了解各自主人，個人現實愈不同。人們仍住在同一座城市，共同經驗卻愈來愈少。')],
  [2090, bilingual('December 25, 2090', '2090年12月25日'), bilingual('Humanity can change how it experiences the world. Everyone lives beneath one sky, yet the skies they see are different. Today is Christmas.', '人類不必改變世界就能改變體驗。人們仍生活在同一片天空下，卻看見不同的天空。今天是聖誕節。')],
] as const;

// The archive keeps the public chronology. The film follows one family through it.
export const shotSeconds = [9, 8, 9, 8, 8, 9, 8] as const;
export const memoir = [
  bilingual("In the first trial, she asked us to leave the curtains open. For once, the light didn't hurt.", "第一次試驗結束，她請我們別拉窗簾。那天，陽光照在眼睛裡，不疼了。"),
  bilingual("Thirteen years later, you could buy the same lens on your way home. I bought one for my mother.", "十三年後，街角的商店就能買到那枚鏡片。我給母親買了一副。"),
  bilingual("She missed the trees outside her old window. Soon, her assistant knew exactly where to put them.", "母親總惦記著老家窗外的那排樹。後來，每天一睜眼，她就能看見了。"),
  bilingual("Then the whole city came online. Even on the train, those trees followed her home.", "再後來，整座城都接入了網路。就連回家的列車上，窗外也是那排樹。"),
  bilingual("By law, I had to ask before I could see what she saw. I never thought to ask.", "法律規定，要看她眼裡的世界，得先問她願不願意。可我一次也沒問過。"),
  bilingual("One winter, we stood at the same window. She saw the leaves turn gold. I saw snow.", "有一年冬天，我們站在同一扇窗前。她說，樹葉黃了。我看見的，卻是雪。"),
  bilingual("It's Christmas again. Tonight, the whole city will look up at the same time.", "又到聖誕節了。今晚，整座城市的人，會在同一刻抬起頭。"),
] as const;
