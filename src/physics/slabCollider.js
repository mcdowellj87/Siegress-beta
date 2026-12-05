import * as T from '../../vendor/three.module.js';
const a=new T.Vector3(),b=new T.Vector3(),direction=new T.Vector3(),p=new T.Vector3(),q=new T.Vector3(),normal=new T.Vector3(),worldNormal=new T.Vector3(),sweepNormal=new T.Vector3(),previous=new T.Vector3(),end=new T.Vector3(),hit=new T.Vector3(),ray=new T.Ray();
function closestSegmentBox(start,finish,box){
 const d=direction.subVectors(finish,start),cuts=[0,1];
 for(let axis=0;axis<3;axis++){const v=d.getComponent(axis);if(Math.abs(v)<1e-12)continue;for(const edge of [box.min.getComponent(axis),box.max.getComponent(axis)]){const t=(edge-start.getComponent(axis))/v;if(t>0&&t<1)cuts.push(t);}}
 cuts.sort((x,y)=>x-y);let best=Infinity,bestT=0;
 for(let i=0;i<cuts.length-1;i++){const lo=cuts[i],hi=cuts[i+1],mid=(lo+hi)/2;let aa=0,bb=0;for(let axis=0;axis<3;axis++){const v=d.getComponent(axis),s=start.getComponent(axis),m=s+v*mid;const limit=m<box.min.getComponent(axis)?box.min.getComponent(axis):m>box.max.getComponent(axis)?box.max.getComponent(axis):null;if(limit!==null){aa+=v*v;bb+=v*(s-limit);}}const t=aa?T.MathUtils.clamp(-bb/aa,lo,hi):lo;p.copy(start).addScaledVector(d,t);q.copy(p).clamp(box.min,box.max);const distance=p.distanceToSquared(q);if(distance<best){best=distance;bestT=t;}}
 p.copy(start).addScaledVector(d,bestT);q.copy(p).clamp(box.min,box.max);return best;
}
export function makeSlabCollider(mesh,owner){mesh.updateWorldMatrix(true,false);const rotation=mesh.getWorldQuaternion(new T.Quaternion()),center=mesh.getWorldPosition(new T.Vector3()),halfSize=mesh.getWorldScale(new T.Vector3()).multiplyScalar(.5),bounds=new T.Box3().setFromObject(mesh);return {type:'slab',tag:'slab-building',owner,center,rotation,inverseRotation:rotation.clone().invert(),box:new T.Box3(halfSize.clone().negate(),halfSize),min:bounds.min,max:bounds.max};}
export function resolveSlabCapsule(position,capsule,c,previousPosition=null){
 a.copy(capsule.a).sub(c.center).applyQuaternion(c.inverseRotation);b.copy(capsule.b).sub(c.center).applyQuaternion(c.inverseRotation);
 const distance2=closestSegmentBox(a,b,c.box),radius=capsule.r;
 if(distance2>=radius*radius){
  // Catch thin floors/walls crossed within a physics substep, using a conservative
  // swept sphere for the bottom, middle and top of the visible body capsule.
  if(!previousPosition)return null;const movement=end.subVectors(position,previousPosition);if(movement.lengthSq()<1e-12)return null;
  const expanded=c.box.clone().expandByScalar(radius);let earliest=1;
  for(const t of [0,.5,1]){hit.copy(capsule.a).lerp(capsule.b,t);previous.copy(hit).sub(movement).sub(c.center).applyQuaternion(c.inverseRotation);hit.sub(c.center).applyQuaternion(c.inverseRotation);const length=hit.distanceTo(previous);if(!length||expanded.containsPoint(previous))continue;ray.origin.copy(previous);ray.direction.subVectors(hit,previous).normalize();if(ray.intersectBox(expanded,hit)){const fraction=hit.distanceTo(previous)/length;if(fraction>=0&&fraction<earliest){earliest=fraction;let nearest=Infinity;sweepNormal.set(0,0,0);for(let axis=0;axis<3;axis++)for(const [boundary,sign] of [[expanded.min.getComponent(axis),-1],[expanded.max.getComponent(axis),1]]){const gap=Math.abs(hit.getComponent(axis)-boundary);if(gap<nearest){nearest=gap;sweepNormal.set(0,0,0).setComponent(axis,sign);}}}}}
  if(earliest>=1)return null;position.copy(previousPosition).addScaledVector(movement,Math.max(0,earliest-1e-5));return worldNormal.copy(sweepNormal).applyQuaternion(c.rotation);
 }
 let penetration;
 if(distance2>1e-14){const distance=Math.sqrt(distance2);normal.subVectors(p,q).multiplyScalar(1/distance);penetration=radius-distance;}
 else{let best=Infinity;normal.set(0,0,0);for(let axis=0;axis<3;axis++){const towardMin=Math.max(a.getComponent(axis),b.getComponent(axis))-c.box.min.getComponent(axis)+radius,towardMax=c.box.max.getComponent(axis)-Math.min(a.getComponent(axis),b.getComponent(axis))+radius;for(const [depth,sign] of [[towardMin,-1],[towardMax,1]])if(depth<best){best=depth;normal.set(0,0,0).setComponent(axis,sign);}}penetration=best;}
 worldNormal.copy(normal).applyQuaternion(c.rotation);position.addScaledVector(worldNormal,penetration+1e-7);return worldNormal;
}
export function slabRayDistance(worldRay,maxDistance,radius,c){const localRay=worldRay.clone();localRay.origin.sub(c.center).applyQuaternion(c.inverseRotation);localRay.direction.applyQuaternion(c.inverseRotation);const box=c.box.clone().expandByScalar(radius);if(box.containsPoint(localRay.origin))return 0;const point=localRay.intersectBox(box,new T.Vector3());if(!point)return Infinity;const distance=point.distanceTo(localRay.origin);return distance<=maxDistance?distance:Infinity;}
