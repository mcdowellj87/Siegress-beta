import {SPELL_CONFIG} from '../../config/spells.js';
import {moveOrbCluster} from './clusterCollision.js';
import {sampleBetaDirection} from './beta-spread.js';
import {makeAnomalyGlowTexture,CHERENKOV_BLUE} from '../../world/anomalyGlow.js';
import * as T from 'three';
import {createAlphaOrb,ALPHA_CORE_RADIUS} from './alpha-orb.js';
import {SPELL_COSTS,BETA_DRAIN_INTERVAL} from '../spellcasting.js';

export function createPsychicProjectiles({scene,getAim,getSurfaces,onImpact,onBetaImpacts,spendPsi,canFire=()=>true,getBlockerDistance=()=>Infinity}){
  const projectiles=[],ray=new T.Raycaster(),step=new T.Vector3(),direction=new T.Vector3();
  let betaHeld=false,betaTimer=0,betaUsageTime=0,collisionFrame=0,alphaCooldown=0;
  const betaInterval=1/SPELL_CONFIG.beta.shotsPerSecond,betaRange=SPELL_CONFIG.beta.range,betaSpeed=SPELL_CONFIG.beta.projectileSpeed;
  // Extruded V, with its point on local +Z (the direction of travel).
  const chevron=new T.Shape();
  chevron.moveTo(0,.065);chevron.lineTo(.045,-.04);chevron.lineTo(.016,-.027);
  chevron.lineTo(0,.012);chevron.lineTo(-.016,-.027);chevron.lineTo(-.045,-.04);chevron.closePath();
  const betaGeometry=new T.ExtrudeGeometry(chevron,{depth:.018,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:1,steps:1});
  betaGeometry.translate(0,0,-.009);betaGeometry.rotateX(Math.PI/2);
  const betaMaterial=new T.MeshBasicMaterial({color:CHERENKOV_BLUE,toneMapped:false,fog:false});
  const betaTexture=makeAnomalyGlowTexture();
  const betaGlow=new T.PointsMaterial({map:betaTexture,size:.15,transparent:true,opacity:.65,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false});
  const betaInstances=new T.InstancedMesh(betaGeometry,betaMaterial,256);betaInstances.count=0;betaInstances.frustumCulled=false;betaInstances.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(betaInstances);
  const glowPositions=new Float32Array(256*3),glowGeometry=new T.BufferGeometry();glowGeometry.setAttribute('position',new T.BufferAttribute(glowPositions,3).setUsage(T.DynamicDrawUsage));glowGeometry.setDrawRange(0,0);
  const betaGlows=new T.Points(glowGeometry,betaGlow);betaGlows.frustumCulled=false;scene.add(betaGlows);
  function syncBeta(){let i=0;for(const p of projectiles){if(p.kind!=='beta')continue;p.orb.root.updateMatrix();betaInstances.setMatrixAt(i,p.orb.root.matrix);p.orb.root.position.toArray(glowPositions,i*3);i++;}betaInstances.count=i;betaInstances.instanceMatrix.needsUpdate=true;glowGeometry.setDrawRange(0,i);glowGeometry.attributes.position.needsUpdate=true;}

  function launchBeta({start,direction,power=1}){
    if(projectiles.length>=250||!canFire())return false;
    const root=new T.Object3D();root.position.copy(start);
    const heading=sampleBetaDirection(direction);root.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),heading);
    const velocity=heading.multiplyScalar(betaSpeed);
    projectiles.push({kind:'beta',orb:{root,update(){},dispose(){root.removeFromParent();}},velocity,power,age:0,life:betaRange/betaSpeed});return true;
  }
  function startBeta(){betaHeld=true;betaTimer=0;}
  function stopBeta(){betaHeld=false;betaTimer=0;}
  function castAlpha(){
    if(!canFire()||alphaCooldown>1e-9||projectiles.filter(p=>p.kind==='alpha').length>=SPELL_CONFIG.alpha.maxActiveProjectiles)return false;
    const aim=getAim();if(!aim||!spendPsi(SPELL_COSTS.alpha))return false;
    const orb=createAlphaOrb();orb.root.position.copy(aim.start);scene.add(orb.root);
    projectiles.push({kind:'alpha',collisionRadius:ALPHA_CORE_RADIUS,life:SPELL_CONFIG.alpha.range/SPELL_CONFIG.alpha.projectileSpeed,orb,velocity:aim.direction.clone().multiplyScalar(SPELL_CONFIG.alpha.projectileSpeed),power:1,age:0});alphaCooldown=SPELL_CONFIG.alpha.cooldownSeconds;return true;
  }
  function update(dt,active=true){
    alphaCooldown=Math.max(0,alphaCooldown-dt);
    if(!active){clear();return;}collisionFrame++;
    if(betaHeld){
      if(!canFire())stopBeta();
      else {
        // Bill cumulative held firing time, never the number of chevrons.
        // Partial intervals survive release/switching so tapping cannot evade cost.
        betaUsageTime+=dt;
        while(betaUsageTime+1e-9>=BETA_DRAIN_INTERVAL){
          if(!spendPsi(SPELL_COSTS.beta)){stopBeta();break;}
          betaUsageTime=Math.max(0,betaUsageTime-BETA_DRAIN_INTERVAL);
        }
        if(betaHeld&&canFire()){
          betaTimer+=dt;let emitted=0;const aim=getAim();
          while(betaTimer+1e-9>=betaInterval&&emitted<6){betaTimer=Math.max(0,betaTimer-betaInterval);if(!aim||!launchBeta(aim)){betaTimer=0;break;}emitted++;}
        }
      }
    }
    const betaHits=[],surfaces=getSurfaces();
    for(let i=projectiles.length-1;i>=0;i--){
      const p=projectiles[i],travelDt=Math.min(dt,Math.max(0,p.life-p.age));p.age+=dt;
      if(p.kind==='alpha'){
        const collision=moveOrbCluster(p.orb,p.velocity,travelDt,surfaces,getBlockerDistance,'projectile:'+collisionFrame);
        if(collision||p.age>=p.life){p.orb.dispose();projectiles.splice(i,1);if(collision?.hit)onImpact(collision.hit.point,p.velocity.clone().normalize(),'alpha',p.power);}
        continue;
      }
      p.orb.update(dt);step.copy(p.velocity).multiplyScalar(travelDt);
      direction.copy(step).normalize();ray.set(p.orb.root.position,direction);ray.near=0;ray.far=step.length();
      const blocker=getBlockerDistance(ray.ray,ray.far,p.collisionRadius||0);
      let hit=null;
      for(const surface of surfaces){
        const candidate=surface.raycastSegment(ray.ray,Math.min(hit?.distance??ray.far,blocker),'projectile:'+collisionFrame,p.collisionRadius||0);
        if(candidate)hit=candidate;
      }
      p.orb.root.position.add(step);
      if(hit||blocker<=ray.far||p.age>=p.life){
        p.orb.dispose();projectiles.splice(i,1);
        if(hit){if(p.kind==='beta')betaHits.push({kind:'beta',point:hit.point,direction:direction.clone(),power:p.power});else {onImpact(hit.point,direction.clone(),'alpha',p.power);}}
      }
    }
    if(betaHits.length)onBetaImpacts(betaHits);syncBeta();
  }
  function clear(){stopBeta();for(const p of projectiles)p.orb.dispose();projectiles.length=0;syncBeta();}
  function reset(){clear();alphaCooldown=0;betaUsageTime=0;}
  return {castAlpha,update,reset,startBeta,stopBeta,get projectileCount(){return projectiles.length;}};
}
