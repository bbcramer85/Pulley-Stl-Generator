export const revolution = 2 * Math.PI;
export const cycle = 2 * revolution;

function eventLift(stroke, opening, closing) {
  if (stroke <= opening || stroke >= closing) return 0;
  return Math.sin(Math.PI*(stroke-opening)/(closing-opening))**2;
}

export function motion(angle, mechanics) {
  const {crankingCenter:[x,,z],strokeRadius,rodLength,cylinderAxis,ratio}=mechanics;
  const rotation=angle*(mechanics.direction ?? 1);
  const crankX=x+strokeRadius*Math.cos(rotation);
  const crankZ=z-strokeRadius*Math.sin(rotation);
  const rise=cylinderAxis-crankZ;
  const run=Math.sqrt(rodLength**2-rise**2);
  const cycleAngle=((angle%cycle)+cycle)%cycle;
  const stroke=cycleAngle*180/Math.PI;
  // Flat follower over a 2:1 cam. Solve rocker travel at its actual two contact pads.
  const pushrodOffset=Math.max(0,6+4.55*Math.cos(rotation*ratio+131.75*Math.PI/180)-8.5);
  const sweep=(a,dx,dy)=>dx*(Math.cos(a)-1)-dy*Math.sin(a);
  let lo=-.23,hi=0;
  for(let i=0;i<30;i++){
    const mid=(lo+hi)*.5;
    if(sweep(mid,-2.24,11.9)>Math.max(0,pushrodOffset-.14))lo=mid;else hi=mid;
  }
  const rockerAngle=(lo+hi)*.5;
  const exhaustOffset=Math.min(0,.15+sweep(rockerAngle,11.75,-12.4));
  return {
    crank:rotation,
    pinion:-rotation*ratio,
    rockerAngle,
    pushrodOffset,
    rodPoint:[crankX,0,crankZ],
    rodAngle:-Math.atan2(rise,run),
    pistonPoint:[crankX+run,0,cylinderAxis],
    exhaustOffset,
    springScale:1+exhaustOffset/17.11,
    ignitorAngle:0.36*eventLift(stroke,684,720),
  };
}
export function updatePart(part, pose) {
  const {pivotRole} = part.userData;
  switch (pivotRole) {
    case 'crank': part.rotation.y=pose.crank; break;
    case 'pinion': part.rotation.y=pose.pinion; break;
    case 'rod': part.position.fromArray(pose.rodPoint); part.rotation.y=pose.rodAngle; break;
    case 'piston': part.position.fromArray(pose.pistonPoint); break;
    case 'rocker': part.rotation.z=pose.rockerAngle; break;
    case 'pushrod': part.position.x=pose.pushrodOffset; break;
    case 'exhaust': part.position.x=pose.exhaustOffset; break;
    case 'spring': part.scale.x=pose.springScale; break;
    case 'ignitor': part.rotation.y=pose.ignitorAngle; break;
  }
}
