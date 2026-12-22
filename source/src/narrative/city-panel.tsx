import { useEffect, useState } from 'react';
import type { Language } from '../locale';
import type { Mode, PersonalMode } from '../perception';
import { bilingual, history, leads, profiles } from './characters';
import type { Narrative } from './state';

type Archive = 'world'|'characters'|'memory'|'technical';
const archiveNames = { world:bilingual('World Archive','世界檔案'), characters:bilingual('Character Archive','人物檔案'), memory:bilingual('Agent Memory','智能體記憶'), technical:bilingual('Technical Demo','技術展示') };
const dialogue = [
  ['Camille',bilingual("Isn’t it beautiful?",'你看，真美啊。')],
  ['Elias',bilingual("Yes. I haven’t seen anything like this for a long time.",'是啊。好久沒見過這樣的景色了。')],
  ['Adrian',bilingual('Is this part of the new update?','這是剛更新的效果嗎？')],
  ['Camille',bilingual('What update?','什麼更新？')],
] as const;
export function CityPanel({paused,cueLine,narrative,language,mode,visited,finale,applyBlend,focus,view,listen,finish,onStage}: {paused:boolean;cueLine:(index:number)=>()=>void;narrative:Narrative;language:Language;mode:Mode;visited:Mode[];finale:boolean;applyBlend:(v:number)=>void;focus:()=>boolean;view:(mode:PersonalMode|null,blend:number)=>void;listen:(mode:Mode,blend:number)=>void;finish:()=>void;onStage:()=>void}) {
  const [archive,setArchive]=useState<Archive|null>(null);
  const [step,setStep]=useState(0);
  const [revision,refresh]=useState(0);
  const [owner,setOwner]=useState<PersonalMode>('rainforest');
  const [target,setTarget]=useState<PersonalMode>('french');
  const [duration,setDuration]=useState(30);
  const [visual,setVisual]=useState(true);
  const [audio,setAudio]=useState(true);
  const [blend,setBlend]=useState(100);
  const [request,setRequest]=useState(false);
  const [status,setStatus]=useState('');
  const [clear,setClear]=useState(false);
  const t=(item:Record<Language,string>)=>item[language];
  const tr=(en:string,zh:string)=>language==='en'?en:zh;
  const stage=narrative.chapter;
  useEffect(() => {
    if (stage === 'fountainEncounter') return cueLine(10 + step);
  }, [cueLine, stage, step]);
  // Let the four lines play as a conversation. Never advance into consent.
  // The Continue button still lets the viewer cut to the next speaker.
  useEffect(() => {
    if (stage !== 'fountainEncounter' || paused || step >= 3) return;
    const hold = [3.25, 5.5, 3.65][step];
    let elapsed = 0;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      elapsed += .1;
      if (elapsed >= hold) {
        window.clearInterval(timer);
        setStep(step + 1);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [stage, paused, step]);
  const restore=()=>{view(owner,narrative.configurations[owner]);listen(owner,narrative.configurations[owner]);};
  useEffect(()=>{
    if(stage!=='perceptionSharing')return;
    const timer=window.setInterval(()=>{
      if(narrative.share===null&&status=== 'connected'){setStatus('ended');restore();}
    },250);
    return()=>window.clearInterval(timer);
  },[stage,status,owner]);
  function chooseCareer(value:boolean) {
    if(mode==='physical')return;
    const amount=value?100:0;
    narrative.completeCareer(mode,value?'Accepted career perception':'Kept physical reality');
    narrative.configure(mode,amount);
    if(value&&mode==='french')narrative.record(mode,'snapshot','Historic theatre perception snapshot',true);
    applyBlend(amount);refresh(revision+1);
  }
  function startEncounter() {
    if(!focus()){setStatus('unavailable');return;}
    narrative.advance('fountainEncounter');onStage();setStep(0);view(null,0);listen('physical',0);refresh(revision+1);
  }
  function advanceDialogue() {
    if(step<dialogue.length-1){setStep(step+1);return;}
    narrative.advance('perceptionSharing');onStage();narrative.record(owner,'conversation','Three strangers noticed different versions of the fountain.');restore();refresh(revision+1);
  }
  function respond(accepted:boolean) {
    setRequest(false);
    if(!narrative.requestShare({from:owner,to:target,duration,visual,audio,blend},accepted)){
      setStatus('declined');narrative.record(owner,'sharing','Sharing request declined or invalid.');return;
    }
    setStatus('connected');
    if(visual)view(target,blend);
    if(audio)listen(target,blend);
  }
  function disconnect(){narrative.disconnectShare();setStatus('ended');restore();}
  function proceed(){disconnect();narrative.advance('countdown');onStage();finish();refresh(revision+1);}
  const person=mode==='physical'?null:profiles[mode];
  const choosing=stage==='cityExploration';
  const encounter=stage==='fountainEncounter';
  const sharing=stage==='perceptionSharing';
  return <>
    {(choosing||finale)&&<button className="story-button v2-archive-button" onClick={()=>setArchive(archive?null:'characters')}>{tr('Archives','檔案')}</button>}
    {archive&&<section className="v2-panel" aria-label={t(archiveNames[archive])}>
      <div className="v2-actions">{(Object.keys(archiveNames) as Archive[]).map(id=><button key={id} onClick={()=>{setArchive(id);setClear(false);}}>{t(archiveNames[id])}</button>)}<button onClick={()=>setArchive(null)}>×</button></div>
      {archive==='world'&&<><h2>{t(archiveNames.world)}</h2>{history.map(([year,title,description])=><article key={year}><h3>{year} — {t(title)}</h3><p>{t(description)}</p></article>)}<h3>PI External</h3><p>{tr('Lens, Audio Node and portable Core. Recharge and clean the lens each day. Fictional battery, tear-fluid assistance and wireless supply.','鏡片、聽覺節點及隨身核心。每日摘下清潔及充電。虛構電池、淚液輔助及無線供電。')}</p><h3>PI Neural</h3><p>{tr('An experimental implant with an explicit off switch. Both devices are fictional 2090 technologies.','具有主動關閉功能的實驗植入接口。兩者皆為 2090 年虛構科技。')}</p><p>{tr('Shared geometry, identity, traffic safety, emergency signals, consent, original memory integrity and a safe fallback are protected.','共同幾何、身份、交通安全、緊急警報、授權、原始記憶與安全模式均受保障。')}</p></>}
      {archive==='characters'&&<><h2>{t(archiveNames.characters)}</h2>{leads.map(id=><article key={id}><h3>{profiles[id].name} · {profiles[id].age} ({profiles[id].birth})</h3><p>{t(profiles[id].job)} · {profiles[id].employer}<br/>{t(profiles[id].class)}</p><p>{t(profiles[id].background)}</p><p>{t(profiles[id].conflict)}</p><small>{profiles[id].agent} / {profiles[id].alignment} / L{narrative.autonomy[id]}</small></article>)}</>}
      {archive==='memory'&&<><h2>{t(archiveNames.memory)}</h2><p>{tr('Browser-local memory. Retained when the story is replayed.','本機瀏覽器記憶。重播時保留。')}</p>{narrative.memory.length===0&&<p>{tr('No records yet.','尚未有記錄。')}</p>}{narrative.memory.map((item,i)=><article key={i}><h3>{profiles[item.owner]?.agent} · {item.kind}</h3><p>{item.summary}</p><small>{item.reconstructed?tr('Reconstructed content','重建內容'):tr('Recorded event','記錄事件')} · {new Date(item.timestamp).toLocaleString()}</small></article>)}<button onClick={()=>clear?(narrative.clearMemory(),setClear(false),refresh(revision+1)):setClear(true)}>{clear?tr('Confirm permanent memory reset','確認永久清除記憶'):tr('Reset memory','清除記憶')}</button></>}
      {archive==='technical'&&<><h2>{t(archiveNames.technical)}</h2><p>{tr('Physical Reality / Perception Network / Personal Reality','物理現實 / 感知網路 / 個人現實')}</p><p>{tr('One Three.js scene. The blend controls appearance; consent controls sharing. The network fails at a fixed story cue.','同一 Three.js 場景。融合控制外觀；授權控制共享；網路在固定劇情點失效。')}</p><p>{tr('Agent adapter: simulated. Memory: local browser storage. LLM and ZIV integration are development interfaces. Visual Q uses the original tower bulletin and locally rendered Kokoro voice tracks.','智能體接口：模擬。記憶：瀏覽器本機。LLM 與 ZIV 為開發預留。Visual Q 沿用原版新聞及本機製作的 Kokoro 語音。')}</p><p>{tr('Network','網路')}: {narrative.network?'online':'safe mode'}</p></>}
    </section>}
    {!archive&&choosing&&person&&!narrative.career.includes(mode as PersonalMode)&&<section className="v2-panel v2-career">
      <small>02 / {person.name} · {person.employer}</small><h2>{person.agent}</h2><p>{t(person.career)}</p><div className="v2-actions"><button onClick={()=>chooseCareer(true)}>{tr('Accept','接受')}</button><button onClick={()=>chooseCareer(false)}>{tr('Keep physical reality','保留物理現實')}</button></div>
    </section>}
    {!archive&&choosing&&narrative.career.length===3&&visited.length===3&&<section className="v2-panel v2-career"><h2>{tr('The same city','同一座城市')}</h2><button onClick={startEncounter}>{tr('Go to the fountain','前往噴泉')} →</button>{status==='unavailable'&&<p>{tr('Fountain unavailable in this scene.','目前場景無法使用噴泉。')}</p>}</section>}
    {(encounter||sharing)&&<section className={encounter ? "v2-panel q-encounter" : "v2-panel"} aria-label={tr('Fountain encounter','噴泉相遇')}>
      <small>03 / {tr('What Are You Seeing?','你看見的是什麼？')}</small>
      {encounter?<><h2>{dialogue[step][0]}</h2><p>{t(dialogue[step][1])}</p><div className="v2-actions">{leads.map(id=><button key={id} onClick={()=>{setOwner(id);view(id,narrative.configurations[id]);listen(id,narrative.configurations[id]);}}>{profiles[id].name.split(' ')[0]}</button>)}<button onClick={()=>{view(null,0);listen('physical',0);}}>{tr('Physical','物理現實')}</button></div><button onClick={advanceDialogue}>{step===3?tr('What are you seeing?','你看到了什麼？'):tr('Continue','繼續')} →</button></>:<>
        <h2>{tr('Perception sharing','感知共享')}</h2><p>{tr('Both people must consent. Your physical position stays the same.','雙方必須授權。物理位置保持不變。')}</p>
        <label className="v2-field">{tr('Your perspective','你的視角')}<select value={owner} disabled={request||status==='connected'} onChange={e=>{setOwner(e.target.value as PersonalMode);view(e.target.value as PersonalMode,narrative.configurations[e.target.value as PersonalMode]);}}>{leads.map(id=><option key={id} value={id}>{profiles[id].name}</option>)}</select></label>
        <label className="v2-field">{tr('Request','請求對象')}<select value={target} disabled={request||status==='connected'} onChange={e=>setTarget(e.target.value as PersonalMode)}>{leads.map(id=><option key={id} value={id}>{profiles[id].name}</option>)}</select></label>
        <label className="v2-field">{tr('Duration (seconds)','持續時間（秒）')}<select value={duration} onChange={e=>setDuration(+e.target.value)} disabled={request||status==='connected'}>{[15,30,60,120].map(v=><option key={v}>{v}</option>)}</select></label>
        <label><input type="checkbox" checked={visual} onChange={e=>setVisual(e.target.checked)} disabled={request||status==='connected'}/>{tr('Visual','視覺')}</label> <label><input type="checkbox" checked={audio} onChange={e=>setAudio(e.target.checked)} disabled={request||status==='connected'}/>{tr('Audio','聽覺')}</label>
        <label className="v2-field">{tr('Blend','感知融合')} {blend}%<input type="range" min="0" max="100" value={blend} disabled={request||status==='connected'} onChange={e=>setBlend(+e.target.value)}/></label>
        {request?<div><p>{profiles[target].name}: {tr('Allow this request? (simulated consent)','允許此次請求？（模擬授權）')}</p><div className="v2-actions"><button onClick={()=>respond(true)}>{tr('Accept','接受')}</button><button onClick={()=>respond(false)}>{tr('Decline','拒絕')}</button></div></div>:status==='connected'?<button onClick={disconnect}>{tr('Disconnect','退出連線')}</button>:<button disabled={owner===target||!visual&&!audio} onClick={()=>setRequest(true)}>{tr('Request sharing','請求共享')}</button>}
        <p role="status">{status==='connected'?tr('Connected','已連線'):status==='declined'?tr('Request declined','請求遭拒'):status==='ended'?tr('Connection ended','共享已結束'):''}</p>
        <button onClick={proceed}>{tr('Continue to waterfront','前往海濱')} →</button>
      </>}
    </section>}
  </>;
}
