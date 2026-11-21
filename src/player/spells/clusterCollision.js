import * as T from 'three';
// Broad sphere first, then sweep the actual 21 solid orbs. Decorative glow is excluded.
export function moveOrbCluster(orb,velocity,dt,surfaces,getBlockerDistance,frame){
 const origin=orb.root.position.clone(),step=velocity.clone().multiplyScalar(dt),length=step.length();
 if(length<=0){orb.update(dt);return null;}
 const ray=new T.Ray(origin,step.clone().normalize());
 let candidate=getBlockerDistance(ray,length,orb.collisionEnvelope)<=length;
 if(!candidate)for(const s of surfaces){if(s.raycastSegment(ray,length,frame,orb.collisionEnvelope)){candidate=true;break;}}
 const before=candidate?orb.getCollisionSpheres():null;
 orb.update(dt);orb.root.position.add(step);
 if(!candidate)return null;
 const after=orb.getCollisionSpheres();let earliest=Infinity,result=null;
 for(let i=0;i<before.length;i++){
  const delta=after[i].center.clone().sub(before[i].center),travel=delta.length();if(travel<=1e-12)continue;
  const path=new T.Ray(before[i].center,delta.multiplyScalar(1/travel)),radius=before[i].radius;
  const block=getBlockerDistance(path,travel,radius),limit=Math.min(travel,block,travel*earliest);let hit=null;
  for(const s of surfaces){const h=s.raycastSegment(path,Math.min(hit?.distance??limit,limit),frame,radius);if(h)hit=h;}
  if(hit){const fraction=hit.distance/travel;if(fraction<earliest){earliest=fraction;result={hit};}}
  else if(block<=travel&&block/travel<earliest){earliest=block/travel;result={blocked:true};}
 }
 return result;
}
