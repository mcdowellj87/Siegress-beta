import {SPELL_CONFIG} from '../config/spells.js';
import {blueInterior,setBlueInteriorVisible} from './blue-energy.js';
import * as T from 'three';
import {createTriangleSurface} from './triangle-surface.js';
import {markTorsoLinkedHead} from './torso-head-anatomy.js';
export const GAMMA_STRIKE_DAMAGE=SPELL_CONFIG.gamma.damageFraction;
export const ALPHA_STRIKE_DAMAGE=SPELL_CONFIG.alpha.damageFraction;
export const ALPHA_CHUNK_RADIUS=SPELL_CONFIG.alpha.damageRadius;
export const SURFACE_LOSS_LIMIT = SPELL_CONFIG.casting.legacySurfaceLossLimit;
export const BETA_SURFACE_LOSS_LIMIT = SPELL_CONFIG.beta.surfaceLossToKill;
export function evaluateMonsterDamage(surfaces, previousReason=null, betaLostFraction=0, strikeDamage=null){
 let total=0,remaining=0;const parts={};
 for(const surface of surfaces){total+=surface.area;remaining+=Math.max(0,surface.remainingArea);for(const [name,part] of Object.entries(surface.anatomy.parts||{}))if(!parts[name]||['severed','destroyed'].includes(part.status))parts[name]=part;}
 const lostFraction=total?T.MathUtils.clamp(1-remaining/total,0,1):0;
 const fatal=['head','leftLeg','rightLeg'].find(name=>['severed','destroyed'].includes(parts[name]?.status));
 const betaLoss=T.MathUtils.clamp(betaLostFraction,0,lostFraction),otherLoss=Math.max(0,lostFraction-betaLoss);
 const damageBudget=betaLoss/BETA_SURFACE_LOSS_LIMIT+(strikeDamage??otherLoss/SURFACE_LOSS_LIMIT);
 const lossReason=strikeDamage!==null?'Psychic damage':otherLoss<1e-9?'10% Beta surface loss':betaLoss<1e-9?'5% surface loss':'Combined surface damage';
 const reason=previousReason||(fatal?`${fatal} ${parts[fatal].status}`:damageBudget>=1-1e-9?lossReason:null);
 return {dead:!!reason,reason,lostFraction,betaLostFraction:betaLoss,remainingFraction:1-lostFraction,integrity:T.MathUtils.clamp(1-damageBudget,0,1),parts};
}
export function createMonsterDamage({root,model,scene,camera,heightAtWorld=()=>0,onDeath=()=>{}}){
 markTorsoLinkedHead(model);const originals=[];model.traverse(o=>{if(o.isMesh)originals.push(o);});
 const surfaces=originals.map(source=>createTriangleSurface(source));for(const source of originals)source.visible=false;for(const surface of surfaces)surface.mesh.visible=true;
 let dead=false,reason=null,evaporation=null,betaAreaLost=0,observedAreaLost=0,lastDamageKind='alpha',strikeDamage=0;
 const totalArea=surfaces.reduce((sum,s)=>sum+s.area,0);
 function accountLoss(){const lost=surfaces.reduce((sum,s)=>sum+Math.max(0,s.area-s.remainingArea),0);if(lastDamageKind==='beta')betaAreaLost+=Math.max(0,lost-observedAreaLost);observedAreaLost=lost;}
 const detached=[],triangle=new T.Triangle(),closest=new T.Vector3();
 const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=32;
 const ctx=texCanvas.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'white');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
 const texture=new T.CanvasTexture(texCanvas);
 function removePart(part){scene.remove(part.mesh);part.mesh.traverse(o=>{o.geometry?.dispose();for(const m of [].concat(o.material||[]))m?.dispose();});}
 function clearEffects(){if(evaporation){scene.remove(evaporation.points);evaporation.points.geometry.dispose();evaporation.points.material.dispose();evaporation=null;}for(const p of detached)removePart(p);detached.length=0;}
 function beginEvaporation(){
  const positions=[],point=new T.Vector3();
  for(const surface of surfaces){const mesh=surface.mesh,index=mesh.geometry.index;mesh.updateWorldMatrix(true,false);if(mesh.isSkinnedMesh)mesh.skeleton.update();const stride=Math.max(3,Math.ceil(index.count/3/384)*3);
   for(let i=0;i<index.count;i+=stride){if(index.getX(i)===index.getX(i+1))continue;mesh.getVertexPosition(index.getX(i),point).applyMatrix4(mesh.matrixWorld);positions.push(point.x,point.y,point.z);}}
  const data=new Float32Array(positions),velocity=Float32Array.from(data,(_,i)=>i%3===1?.35+Math.random()*.5:(Math.random()-.5)*.35);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(data,3));
  const points=new T.Points(geometry,new T.PointsMaterial({map:texture,color:0x008dff,size:.025,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));points.frustumCulled=false;scene.add(points);evaporation={age:0,points,data,velocity};
 }
 function evaluate(){accountLoss();if(observedAreaLost>0)for(const s of surfaces)setBlueInteriorVisible(s.mesh.material,true);const state=evaluateMonsterDamage(surfaces,reason,totalArea?betaAreaLost/totalArea:0,strikeDamage);if(state.dead&&!dead){dead=true;reason=state.reason;beginEvaporation();onDeath(state);}return state;}
 for(const surface of surfaces)surface.onAnatomyChange=(_state,parts)=>{
  for(const mesh of parts){if(dead){removePart({mesh});continue;}scene.add(mesh);detached.push({mesh,age:0,velocity:new T.Vector3(0,.1,0)});}evaluate();
 };
 function applyHits(hits){
  if(hits.some(h=>h.kind!=='alpha'&&h.kind!=='beta'))throw new TypeError('Psychic hits must identify their spell kind');
  if(dead||!hits.length)return {removed:0,state:evaluate()};
  accountLoss();lastDamageKind=hits.every(h=>h.kind==='beta')?'beta':'alpha';
  const lobes=[];
  for(const hit of hits){const radius=(hit.kind==='beta'?SPELL_CONFIG.beta.damageRadius:ALPHA_CHUNK_RADIUS)*(hit.power??1);const p=hit.point.clone().addScaledVector(hit.direction,radius*.3);
   const sphere=(point,r=radius)=>({p:point,r,intersectsTriangle(a,b,c){return triangle.set(a,b,c).closestPointToPoint(point,closest).distanceToSquared(point)<=r*r;}});
   // Alpha removes one coherent local chunk rather than nine random lobes.
   lobes.push(sphere(p));
  }
  const alphaHits=hits.filter(h=>h.kind==='alpha');let removed=0;
  for(const s of surfaces){
   const result=s.damage(lobes,camera,{emitDebris:alphaHits.length>0});removed+=result.removed;
   if(alphaHits.length&&result.debris.length){
    const origin=alphaHits[0].point,positions=[],uvs=[];
    for(const face of result.debris)for(let k=0;k<3;k++){positions.push(...face.vertices[k].clone().add(face.position).sub(origin).toArray());uvs.push(...(face.uv?.[k]?.toArray()||[0,0]));}
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.computeVertexNormals();
    const material=blueInterior(result.debris[0].material.clone()),mesh=new T.Mesh(geometry,material);mesh.position.copy(origin);scene.add(mesh);
    detached.push({mesh,age:0,velocity:alphaHits[0].direction.clone().multiplyScalar(1.8).add(new T.Vector3(0,.8,0))});
   }
  }
  if(removed&&alphaHits.length)strikeDamage+=ALPHA_STRIKE_DAMAGE*alphaHits.length;
  return {removed,state:evaluate()};
 }
 function update(dt){
  for(let i=detached.length-1;i>=0;i--){const p=detached[i];p.age+=dt;p.velocity.y-=9.8*dt;p.mesh.position.addScaledVector(p.velocity,dt);p.mesh.rotation.x+=dt*.4;p.mesh.rotation.z+=dt*.35;
   const ground=heightAtWorld(p.mesh.position.x,p.mesh.position.z);if(p.mesh.position.y<ground){p.mesh.position.y=ground;p.velocity.set(0,0,0);}
   const opacity=Math.max(0,1-(p.age-.7)/.45);p.mesh.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material)){m.transparent=true;m.depthWrite=false;m.opacity=opacity;}});if(opacity===0){removePart(p);detached.splice(i,1);}}
  if(!evaporation)return;const e=evaporation;e.age+=dt;const opacity=Math.max(0,1-e.age/.45);
  for(const s of surfaces)for(const m of [].concat(s.mesh.material)){m.transparent=true;m.depthWrite=false;m.opacity=opacity;}
  for(let i=0;i<e.data.length;i++)e.data[i]+=e.velocity[i]*dt;e.points.geometry.attributes.position.needsUpdate=true;e.points.material.opacity=Math.max(0,1-e.age/.85);
  if(e.age>=.85){scene.remove(e.points);e.points.geometry.dispose();e.points.material.dispose();evaporation=null;}
 }
 function reset(){clearEffects();dead=false;reason=null;betaAreaLost=observedAreaLost=0;lastDamageKind='alpha';strikeDamage=0;for(const s of surfaces){s.reset();s.mesh.visible=true;for(const m of [].concat(s.mesh.material)){m.opacity=1;m.transparent=false;m.depthWrite=true;m.needsUpdate=true;}}}
 return {surfaces,applyHits,update,reset,applyGammaDamage(){if(!dead){strikeDamage+=GAMMA_STRIKE_DAMAGE;return evaluate();}return evaluate();},kill(){if(dead)return;dead=true;reason='Gamma strike';beginEvaporation();onDeath(evaluate());},get state(){return evaluateMonsterDamage(surfaces,reason,totalArea?betaAreaLost/totalArea:0,strikeDamage);},get isEvaporating(){return !!evaporation;},dispose(){clearEffects();for(const s of surfaces)s.dispose();texture.dispose();}};
}
