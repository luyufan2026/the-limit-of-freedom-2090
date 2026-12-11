export type Language = 'en' | 'zh-Hant';

const english = {
  title: 'Linger in the Most Beautiful Night', live: 'Coastal News', people: 'People in the city',
  choose: 'Choose a perception', explore: 'Explore three perspectives', network: 'Perception Network',
  networkOpen: 'Open Perception Network', approaching: 'Fireworks finale approaching', seen: 'perspectives explored',
  private: 'private assistant', blend: 'Perception Blend', physical: 'Physical Reality', personal: 'Personal Perception',
  waterfront: 'Waterfront', walk: 'Walk to Waterfront', pause: 'Pause walk', resume: 'Continue walk',
  city: 'Back to City', reset: 'Reset City View', sound: 'Sound', fullscreen: 'Fullscreen', exit: 'Exit Fullscreen',
  plan: 'City Plan', unavailable: 'Fullscreen is unavailable in this view.', dismiss: 'Dismiss fullscreen notice',
  replay: 'Replay', loading: 'Loading', reload: 'Reload', begin: 'Begin',
  lost: 'Connection…', gone: 'Are you still here?', countdown: 'Harbor finale countdown',
  visual: 'Interactive waterfront city', error: 'The 3D connection was interrupted. Reload to continue.',
  modes: { rainforest: 'Amazon Rainforest', cyberpunk: 'Hyper Cyberpunk', french: 'French Classicism' },
};
export const copy: Record<Language, typeof english> = {
  en: english,
  'zh-Hant': {
    title: '在最美的夜晚停留', live: '海岸新聞', people: '城市行人',
    choose: '選擇感知視角', explore: '走進三個人的視角', network: '感知網路',
    networkOpen: '打開感知網路', approaching: '海岸煙火即將開始', seen: '個視角已體驗',
    private: '私人助理', blend: '感知強度', physical: '物理現實', personal: '個人感知',
    waterfront: '已抵達海岸', walk: '走向海岸', pause: '暫停步行', resume: '繼續步行',
    city: '返回城市', reset: '重設城市視角', sound: '聲音', fullscreen: '全螢幕', exit: '退出全螢幕',
    plan: '城市平面', unavailable: '目前的視窗無法進入全螢幕。', dismiss: '關閉提示',
    replay: '重播', loading: '載入中', reload: '重新載入', begin: '開始',
    lost: '連線⋯⋯', gone: '你還在嗎？', countdown: '海岸煙火倒數',
    visual: '可互動的海岸城市', error: '3D 畫面連線已中斷。請重新載入。',
    modes: { rainforest: '亞馬遜雨林', cyberpunk: '超賽博龐克', french: '法式古典' },
  },
};

export const newsScript: Record<Language, { duration: number; captions: [number, string][]; file: string }> = {
  en: { duration: 16.57, file: 'news-en.m4a', captions: [
    [.356, 'Good evening, from Central Tower.'],
    [2.444, "Tonight, the city's biggest fireworks of the year will light up the coast."],
    [6.601, 'Tune into a personal perception channel for your own colors and sounds.'],
    [10.69, 'One show. Each channel sees it differently.'],
    [13.534, "I hope you'll linger in the most beautiful night."],
  ]},
  'zh-Hant': { duration: 18.184, file: 'news-zh.m4a', captions: [
    [.267, '晚安，這裡是中央塔。'],
    [2.356, '今晚，海岸將迎來本年度最盛大的煙火，與全城一同歡度節慶。'],
    [7.867, '您可以透過私人感知頻道，選擇喜歡的色彩和聲音。'],
    [12.267, '同一場表演，在不同頻道會有不同的樣子。'],
    [15.71, '希望你在最美的夜晚停留。'],
  ]},
};
