import { useEffect, useState } from 'react';
import type { Language } from '../locale';
import { bilingual, history, leads, profiles } from './characters';
import { createNarrative, simulatedAgent, type Narrative } from './state';
import type { Experience } from '../experience';
import type { Mode } from '../perception';
import './narrative.css';

const words = {
  skip: bilingual('Skip prologue', '略過序章'),
  next: bilingual('Continue','繼續'),
  activate: bilingual('Activate perception interface','啟動感知接口'), neural: bilingual('Enable neural interface','啟用神經接口'),
  simulate: bilingual('Simulated assistant · live AI not connected','模擬助理 · 即時 AI 尚未接入'),
  input: bilingual('Describe your preferred blend (e.g. 50%)','描述你希望的感知強度（例如 50%）'),
  send: bilingual('Send','傳送'), confirm: bilingual('Confirm change','確認修改'),
  city: bilingual('Enter the city','進入城市'),
};
interface PreludeProps {
  narrative: Narrative;
  engine: Experience;
  language: Language;
  paused: boolean;
  cueLine: (index: number) => () => void;
  onMix: (mode: Mode, strength: number) => void;
  onComplete: (language: Language) => void;
}

export function Prelude({narrative, engine, language: lang, paused, onMix, cueLine, onComplete}: PreludeProps) {
  const t=(item:Record<Language,string>)=>item[lang];
  const [index,setIndex]=useState(0);
  const [morning,setMorning]=useState(-1);
  const [activated,setActivated]=useState(false);
  const [selected,setSelected]=useState(false);

  const [blend,setBlend]=useState(0);
  const [input,setInput]=useState('');
  const [reply,setReply]=useState('');
  const [proposal,setProposal]=useState<number|null>(null);
  const [authorization,setAuthorization]=useState(4);
  const id=morning>=0?leads[morning]:null;
  const profile=id?profiles[id]:null;
  function beginMorning(){narrative.advance('eliasMorning');setMorning(0);setBlend(0);}
  const shot = morning < 0 ? index : history.length + morning;
  useEffect(() => {
    if (morning < 0 || activated) return cueLine(shot);
  }, [cueLine, shot, morning, activated]);
  useEffect(() => {
    engine.cuePreview(shot, blend / 100);
    onMix(id ?? 'physical',blend / 100);
  }, [engine, shot, id, blend, onMix]);
  useEffect(() => {
    if (morning >= 0 || paused) return;
    const timer = window.setInterval(() => {
      if (engine.previewProgress() < 1) return;
      if (index === history.length - 1) beginMorning();
      else setIndex(index + 1);
    }, 100);
    return () => window.clearInterval(timer);
  }, [engine, index, morning, paused]);
  function choose(value:number,label:string,generated=false) {
    if(!id)return;
    narrative.configure(id,value);narrative.record(id,id==='french'?'snapshot':'choice',label,generated);
    setBlend(value);setSelected(true);setProposal(null);setReply(lang==='en'?'Configuration applied.':'配置已套用。');
  }
  async function send() {
    if(!id||!input.trim())return;
    const result=await simulatedAgent.respond({owner:id,message:input,chapter:narrative.chapter,memory:narrative.memory});
    narrative.record(id,'conversation',input);
    setReply(lang==='en'?result.reply:result.proposal?'已識別感知強度，請確認修改。':'本機模擬：請使用選項或輸入感知強度百分比。');
    setProposal(result.proposal?.amount??null);setInput('');
  }
  function next() {
    if(!selected)return;
    if(morning===2){narrative.advance('cityExploration');onComplete(lang);return;}
    narrative.advance(morning===0?'adrianMorning':'camilleMorning');setMorning(morning+1);
    setInput('');setActivated(false);setSelected(false);setBlend(0);setReply('');setProposal(null);
  }
  return <div className="visual-q-film">
    {morning<0?<section className="v2-scene">
        <p className="v2-kicker">{lang==='en'?'The History of Perception':'感知的歷史'} · {index+1}/7</p>
        <p className="v2-year">{history[index][0]}</p><h2>{t(history[index][1])}</h2><p className="v2-description">{t(history[index][2])}</p>
        <div className="v2-actions"><button onClick={beginMorning}>{t(words.skip)}</button><button onClick={()=>index===6?beginMorning():setIndex(index+1)}>{t(words.next)} →</button></div>
      </section>:profile&&id&&<section className="v2-scene v2-morning">
        <p className="v2-kicker">{lang==='en'?'Three Different Mornings':'三個不同的早晨'} · {['08:00','09:30','10:15'][morning]}</p>
        <h2>{profile.name}</h2><p>{t(profile.job)} · {profile.employer}</p>
        {!activated?<button className="v2-primary" onClick={()=>setActivated(true)}>{t(profile.device==='neural'?words.neural:words.activate)} →</button>:<>
          <p className="v2-kicker">{profile.agent} / {t(words.simulate)}</p><p className="v2-description">{t(profile.morning)}</p>
          <div className="v2-actions">{profile.choices.map((choice,i)=><button key={i} onClick={()=>choose(profile.blends[i],choice.en,id==='french'&&i===2)}>{t(choice)}</button>)}</div>
          {id==='cyberpunk'&&<label className="v2-field">{lang==='en'?'Autonomy':'自主權限'} L{authorization}<input type="range" min="1" max="4" value={authorization} onChange={e=>{setAuthorization(+e.target.value);narrative.autonomy[id]=+e.target.value;}}/></label>}
          <details><summary>{lang==='en'?'Adjust manually':'手動調整'}</summary>
          <form className="v2-actions" onSubmit={e=>{e.preventDefault();void send();}}><input aria-label={t(words.input)} placeholder={t(words.input)} value={input} onChange={e=>setInput(e.target.value)}/><button>{t(words.send)}</button></form>
          {reply&&<p role="status">{reply}</p>}{proposal!==null&&<button onClick={()=>choose(proposal,`Blend ${proposal}%`)}>{t(words.confirm)}</button>}
          </details>
          <label className="v2-field">{lang==='en'?'Perception Blend':'感知強度'} · {blend}%<input type="range" min="0" max="100" value={blend} onChange={e=>choose(+e.target.value,`Blend ${e.target.value}%`)}/></label>
          {selected&&<button className="v2-primary" onClick={next}>{t(morning===2?words.city:words.next)} →</button>}
        </>}
      </section>}
  </div>;
}

export function newNarrative(){try{return createNarrative(window.localStorage);}catch{return createNarrative();}}
