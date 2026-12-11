import * as T from 'three';
import type { ActorRig } from './crowd-reaction';
import { FACE_CUT, FACE_START, LEAD_LINES, STORY_RATE } from './story';

export function leadReactions(people: (ActorRig & { eyes: T.Group[] })[]) {
  let expressions = people.map(()=>({opening:1,alarm:0,speaking:0}));
  function update(time: number, reduced: boolean) {
    const inPortrait = time >= FACE_START && time < FACE_CUT;
    const elapsed = time-FACE_START;
    expressions = people.map((actor,index)=>{
      const line = LEAD_LINES[index];
      const age = (time-line.at)/STORY_RATE;
      const mouth = T.MathUtils.smoothstep(age,0,.065) * (1-T.MathUtils.smoothstep(age,line.duration-.17,line.duration));
      const speaking = mouth*(.41+.59*Math.abs(Math.sin(age*(index===1 ? 19 : 24))));
      const uncertainty = inPortrait ? T.MathUtils.smoothstep(elapsed,0,.7) : 0;
      const blinkPhase = (Math.max(0,elapsed)+index*.79)%3.9;
      const blink = uncertainty * Math.sin(Math.PI*T.MathUtils.clamp((blinkPhase-2.6)/.22,0,1))**2;
      const opening = 1-.87*blink;
      if (inPortrait) {
        const turn = Math.sin(elapsed*(1.43-index*.21)+index*1.71);
        actor.head.rotation.y = (reduced ? .06 : .34)*turn*uncertainty*(1-.67*mouth);
        actor.head.rotation.x = -.04 + (reduced ? 0 : .10*Math.sin(elapsed*.54+index)*uncertainty);
      }
      for (const eye of actor.eyes) eye.scale.y = opening;
      return {opening, alarm:uncertainty*(.58+index*.13), speaking};
    });
  }
  return { update, state: () => expressions.map(expression=>({...expression})), expressions: () => expressions };
}
