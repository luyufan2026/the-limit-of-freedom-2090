import * as T from 'three';
import type { PedestrianSpacing } from './pedestrian-spacing';

export type ActorRig = { group: T.Group; body: T.Group; head: T.Group; arms: T.Group[]; legs: T.Group[] };
const reactions = ['freeze', 'look', 'retreat', 'check', 'run', 'run', 'look', 'run'] as const;

export function createCrowdReaction(actors: ActorRig[], spacing: PedestrianSpacing, permitted: (x: number, z: number) => boolean) {
  const entries = actors.map((actor, index) => ({
    actor, index, response: reactions[index % reactions.length],
    position: new T.Vector3(), heading: 0, arm: 0, leg: 0, axis: new T.Vector3(), delay: index < 3 ? .49 + index*.28 : .29 + (index % 9)*.56 + (index%4)*.16,
  }));

  const destination = new T.Vector3();
  return {
    begin() {
      for (const item of entries) {
        const { actor } = item;
        item.position.copy(actor.group.position);
        item.heading = actor.group.rotation.y;
        item.arm = actor.arms[0].rotation.x;
        item.leg = actor.legs[0].rotation.x;
        const alongX = Math.abs(item.position.x) > 9 && Math.abs(item.position.z) < 8.6;
        const facing = alongX ? Math.sin(item.heading) : Math.cos(item.heading);
        const lane = alongX ? item.position.x : item.position.z;
        const sign = item.response === 'run' && Math.abs(lane) < 16 ? Math.sign(lane || 1) : Math.sign(facing || 1);
        item.axis.set(alongX ? sign : 0, 0, alongX ? 0 : sign);
      }
    },
    update(time: number, reduced: boolean, dt = 0) {
      for (const { actor, response, position, heading, axis, arm, leg, index, delay } of entries) {
        const age = Math.max(0, time - delay);
        const motion = reduced ? 0 : T.MathUtils.smoothstep(age, 0, .28);
        const urgency = response === 'run' ? 1 : response === 'retreat' ? -.31 : 0;
        const trip = T.MathUtils.smoothstep(age, .15, response === 'run' ? 3.65 : 1.58);
        let moved = 0;
        const retreating = response === 'retreat';
        if (!reduced && urgency !== 0 && age < (retreating ? 1.78 : 3.85)) {
          destination.copy(position).addScaledVector(axis,urgency*trip*(retreating ? 4.95 : 8.1));
          moved = spacing.advance(actor.group.position,destination,dt*(retreating ? 1.8 : 4.5),(x,z)=>
            permitted(x,z) && Math.abs(axis.x ? z-position.z : x-position.x) < 1.12);
        }
        const pace = T.MathUtils.clamp(moved/Math.max(dt,.001)/(retreating ? 1 : 3.2),0,1)*Math.sign(urgency);
        const swing = Math.sin(age*(response === 'run' ? 17 : 11))*pace;
        const attention = (index % 2 === 0 ? 1 : -1) * motion;
        const scan = (response === 'look' || response === 'check') ? (.66 * Math.sin(age * 1.81 + index*.27) + .38) : .31;
        const forward = Math.atan2(axis.x, axis.z);
        const turn = Math.atan2(Math.sin(forward-heading),Math.cos(forward-heading));
        actor.group.rotation.y = heading + (response === 'run' ? motion * turn : attention * scan * .29);
        actor.head.rotation.y = attention * scan;
        actor.head.rotation.x = motion * (response === 'check' ? -.19 : .055 * Math.sin(age * 2.3));
        const reach = response === 'check' ? motion * (T.MathUtils.smoothstep(age, .1, .85) - .72 * T.MathUtils.smoothstep(age, 2.8, 4.05)) : 0;
        const shock = (response === 'freeze' || response === 'retreat') ? motion * Math.exp(-age*.92) * .55 : 0;
        actor.arms[0].rotation.x = arm * (1-motion) - swing * .89 - reach * 2.21 - shock;
        actor.arms[1].rotation.x = -arm * (1-motion) + swing * .89 - shock * .64;
        actor.arms[0].rotation.z = -.16 - reach * .40;
        actor.legs[0].rotation.x = leg * (1-motion) + swing*1.02;
        actor.legs[1].rotation.x = -leg * (1-motion) - swing*1.02;
        actor.body.rotation.x = pace * .32;
        actor.body.position.y = Math.abs(pace) * (.052 + .062 * Math.abs(swing));
      }
    },
    state: () => entries.map(({ response, actor }) => ({ response, head: actor.head.rotation.y, position: actor.group.position.toArray(), visible: actor.group.visible })),
  };
}
