import { useState } from 'react';
import type { Language } from '../locale';
import { leads, profiles } from './characters';
import type { Narrative } from './state';

/** Local emergency devices retain power. Answers are recorded but cannot override the network fallback. */
export function SafetyChoices({narrative,language}:{narrative:Narrative;language:Language}) {
  const [choices,setChoices]=useState<string[]>([]);
  const tr=(en:string,zh:string)=>language==='en'?en:zh;
  const options=[
    [tr('Restore physical reality','恢復物理現實'),tr('Try to retain forest','嘗試保留森林')],
    [tr('Stop reconnecting','停止重連'),tr('Keep trying','繼續嘗試')],
    [tr('Save existing data','保存已有資料'),tr('Wait for complete record','等待完整記錄')],
  ];
  const labels=[tr('Spatial layers are losing registration.','空間覆蓋層正失去定位。'),tr('Public spatial service unavailable.','公共空間服務無法連線。'),tr('The snapshot is incomplete.','感知快照尚未完成。')];
  return <section className="v2-panel v2-safety" aria-label={tr('Local safety mode','本機安全模式')}>
    <small>04 / {tr('Public Network Offline · Local Power Active','公共網路離線 · 本機電源仍正常')}</small>
    {leads.map((id,i)=><article key={id}><h3>{profiles[id].agent}</h3><p>{choices[i]||labels[i]}</p>{!choices[i]&&<div className="v2-actions">{options[i].map((label,j)=><button key={label} onClick={()=>{
      narrative.record(id,'safety',label);
      setChoices(current=>{const copy=[...current];copy[i]=j===0?tr('Local safety mode confirmed.','已確認本機安全模式。'):tr('Request recorded. Advanced overlays are unavailable.','已記錄請求。進階覆蓋層無法使用。');return copy;});
    }}>{label}</button>)}</div>}</article>)}
  </section>;
}
