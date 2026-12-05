import test from 'node:test';import assert from 'node:assert/strict';import {registerHooks} from 'node:module';
import * as T from '../vendor/three.module.js';
registerHooks({resolve(s,c,n){return n(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s,c);}});
const {createPsionicSystem}=await import('../src/player/psionics.js');
const {SPELL_COSTS,createSpellcasting}=await import('../src/player/spellcasting.js');
const {createPsychicProjectiles}=await import('../src/player/spells/projectiles.js');
const {createTriangleSurface}=await import('../src/damage/triangle-surface.js');
const {evaluateMonsterDamage,createMonsterDamage}=await import('../src/damage/monsterDamage.js');
const {createConnectivity}=await import('../src/damage/connectivity.mjs');
const {createColliderSystem}=await import('../src/physics/colliders.js');
const context={createRadialGradient:()=>({addColorStop(){}}),fillRect(){}};
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};
globalThis.Worker=class{postMessage(){}terminate(){}};
function psi(){return createPsionicSystem({rootEl:{style:{setProperty(){}},classList:{toggle(){}},setAttribute(){}},fillEl:{style:{}},valueEl:{},cameraSystem:{setViewMode(){}},monsterSystem:{setMushroomLureActive(){},beginMushroomAmbush(){}}});}
test('Alpha costs one quarter Gamma; Beta costs one sixteenth, with exact exhaustion and godmode',()=>{
 const p=psi();assert.equal(SPELL_COSTS.alpha,SPELL_COSTS.gamma/4);assert.equal(SPELL_COSTS.beta,SPELL_COSTS.gamma/16);
 p.setCriticality(.6);for(let i=0;i<1;i++)assert(p.spendPsi(SPELL_COSTS.beta));assert(!p.spendPsi(SPELL_COSTS.beta));assert(Math.abs(p.criticality-.575)<1e-9);
 p.setCriticality(.6);assert(p.spendPsi(SPELL_COSTS.alpha));assert(Math.abs(p.criticality-.5)<1e-9);p.toggleGodMode();assert(p.spendPsi(.9));assert.equal(p.criticality,.6);
});
test('left-click casting enters with default Beta; release cancels its stream',()=>{
 let view='third',gammaAiming=false,alpha=0,starts=0,stops=0,casts=0;const gamma={get isAiming(){return gammaAiming;},isCasting:false,toggleAiming(){gammaAiming=!gammaAiming;return gammaAiming;},cancel(){gammaAiming=false;},cast(){casts++;return true;}};
 const spells=createSpellcasting({gamma,psi:{isRegulating:false,isCritical:true},cameraSystem:{get viewMode(){return view;},setViewMode(v){view=v;}},projectiles:{castAlpha(){alpha++;return true;},startBeta(){starts++;},stopBeta(){stops++;},update(){}}});
 assert.equal(spells.selected,'beta');assert(spells.press());assert(spells.isAiming);spells.update(.02,true);assert.equal(starts,1);spells.release();spells.select('alpha');spells.press();assert.equal(alpha,1);spells.release();spells.select('beta');spells.press();spells.update(.02,true);spells.update(.02,true);assert.equal(starts,2);spells.release();const stopped=stops;spells.update(.02,true);assert.equal(stops,stopped);spells.update(.02,false);assert(!spells.isAiming);assert.equal(view,'third');
});
test('Beta charges by half-second firing time rather than projectile count, and respects cover',()=>{
 for(const blocked of [false,true]){
  const p=psi();p.setCriticality(.9);let hits=0;const scene=new T.Scene();
  const system=createPsychicProjectiles({scene,getAim:()=>({start:new T.Vector3(0,1,0),direction:new T.Vector3(0,0,1)}),spendPsi:c=>p.spendPsi(c),canFire:()=>p.isCritical,getBlockerDistance:()=>blocked?.2:Infinity,getSurfaces:()=>[{raycastSegment(ray,d){return d>=.5?{distance:.5,point:ray.at(.5,new T.Vector3())}:null;}}],onImpact(){},onBetaImpacts:h=>hits+=h.length});
  system.startBeta();for(let i=0;i<90;i++)system.update(1/60,true);assert.equal(hits,blocked?0:15);assert(Math.abs(p.criticality-.825)<1e-9);system.update(.02,false);assert.equal(system.projectileCount,0);
 }
});
test('5% lost surface or a severed head/leg is fatal; an attached arm loss below threshold is survivable',()=>{
 const f=(left,parts={})=>evaluateMonsterDamage([{area:100,remainingArea:left,anatomy:{parts}}]);
 assert(!f(95.01).dead);assert(f(95).dead);assert(f(94).dead);assert(f(100,{head:{status:'severed'}}).dead);assert(f(100,{leftLeg:{status:'destroyed'}}).dead);assert(!f(99,{leftArm:{status:'severed'}}).dead);
});
test('triangle holes affect swept collision and restore returns original geometry',()=>{
 const scene=new T.Scene(),mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({side:T.DoubleSide}));scene.add(mesh);mesh.updateMatrixWorld(true);const surface=createTriangleSurface(mesh),ray=new T.Ray(new T.Vector3(0,0,1),new T.Vector3(0,0,-1));
 assert(surface.raycastSegment(ray,2));surface.damage([{p:new T.Vector3(),r:2}],new T.PerspectiveCamera());assert.equal(surface.remaining,0);assert.equal(surface.raycastSegment(ray,2),null);surface.reset();assert.equal(surface.remaining,surface.count);assert(surface.raycastSegment(ray,2));surface.dispose();
});
test('damage death evaporates once and reset fully restores the monster',()=>{
 const scene=new T.Scene(),root=new T.Group(),model=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(1,2,1),new T.MeshBasicMaterial());scene.add(root);root.add(model);model.add(mesh);root.updateMatrixWorld(true);let deaths=0;
 const damage=createMonsterDamage({root,model,scene,camera:new T.PerspectiveCamera(),onDeath:()=>deaths++});damage.applyHits([{kind:'beta',point:new T.Vector3(0,0,.5),direction:new T.Vector3(0,0,-1),power:1}]);assert(damage.state.dead);assert(damage.isEvaporating);assert.equal(deaths,1);damage.kill();assert.equal(deaths,1);damage.update(.9);assert(!damage.isEvaporating);damage.reset();assert(!damage.state.dead);assert.equal(damage.state.lostFraction,0);assert(damage.surfaces.every(s=>s.remaining===s.count));damage.dispose();
});
test('bone-region connectivity recognizes a limb severed by holes through its connecting strip',()=>{
 const positions=[],indices=[],areas=[],regions=[],probes=[];for(let y=0;y<=2;y++)for(let x=0;x<=6;x++){positions.push(x,y,0);regions.push(x<=2?0:2);probes.push(x>=5?1<<2:0);}
 const removed=[];for(let y=0;y<2;y++)for(let x=0;x<6;x++){const a=y*7+x;for(const ids of [[a,a+1,a+7],[a+1,a+8,a+7]]){if(x===2)removed.push(indices.length/3);indices.push(...ids);areas.push(.5);}}
 const graph=createConnectivity({positions:new Float32Array(positions),indices:new Uint32Array(indices),areas:new Float32Array(areas),regions:new Uint8Array(regions),probes:new Uint8Array(probes)});assert.equal(graph.analyze().parts.leftArm.status,'attached');graph.remove(removed);const severed=graph.analyze();assert.equal(severed.parts.leftArm.status,'severed');assert(severed.detached.length);graph.restore();assert.equal(graph.analyze().parts.leftArm.status,'attached');
});
test('projectile cover checks block walls and terrain, but permit firing above a mushroom dome',()=>{
 const c=createColliderSystem({getPlayerCapsuleConfig:()=>({}),getTreeTrunkColliderBuffer:()=>0,getWorldBounds:()=>({}),getSeaLevel:()=>-10,heightAtWorld:()=>-5});c.colliders.push({min:new T.Vector3(-1,0,2),max:new T.Vector3(1,2,3)});c.rebuildGrid();const ray=new T.Ray(new T.Vector3(0,1,0),new T.Vector3(0,0,1));assert.equal(c.projectileBlockerDistance(ray,10),2);c.clear();c.colliders.push({type:'mushroom-cap',center:new T.Vector3(),radius:2,height:1});c.rebuildGrid();assert.equal(c.projectileBlockerDistance(new T.Ray(new T.Vector3(0,1.1,0),new T.Vector3(0,0,1)),4),Infinity);assert.equal(c.projectileBlockerDistance(new T.Ray(new T.Vector3(0,.5,0),new T.Vector3(0,0,1)),1),0);
});
test('every spell refuses below-critical aiming and firing; dropping below critical stops a held Beta stream',()=>{
 const p=psi();let aiming=false,entries=0,alpha=0,gammaCasts=0,betaStarts=0,betaStops=0;
 const gamma={get isAiming(){return aiming;},isCasting:false,toggleAiming(){entries++;aiming=!aiming;return aiming;},cancel(){aiming=false;},cast(){gammaCasts++;return true;}};
 const spells=createSpellcasting({gamma,psi:p,cameraSystem:{viewMode:'third',setViewMode(){}},projectiles:{castAlpha(){alpha++;return p.spendPsi(SPELL_COSTS.alpha);},startBeta(){betaStarts++;},stopBeta(){betaStops++;},update(){}}});
 for(const selected of ['alpha','beta','gamma']){spells.select(selected);p.setCriticality(.5999);assert.equal(spells.toggleAiming(),false);spells.press();spells.update(.02,true);assert(!spells.isAiming);}
 assert.equal(entries+alpha+gammaCasts+betaStarts,0);
 spells.select('beta');p.setCriticality(.6);assert(spells.toggleAiming());spells.press();spells.update(.02,true);assert.equal(betaStarts,1);const before=betaStops;p.spendPsi(SPELL_COSTS.beta);spells.update(.02,true);assert(betaStops>before);
 spells.cancel();spells.select('alpha');p.setCriticality(.6);assert(spells.toggleAiming());spells.press();assert.equal(alpha,1);spells.release();spells.press();assert.equal(alpha,1,'second Alpha cannot fire below critical');
});
test('Beta preserves partial firing time across taps, pauses, and stops below critical after a timed charge',()=>{
 const p=psi();p.setCriticality(.6);let hits=0;
 const system=createPsychicProjectiles({scene:new T.Scene(),getAim:()=>({start:new T.Vector3(0,1,0),direction:new T.Vector3(0,0,1)}),spendPsi:c=>p.spendPsi(c),canFire:()=>p.isCritical,getSurfaces:()=>[{raycastSegment(ray,d){return d>=.5?{distance:.5,point:ray.at(.5,new T.Vector3())}:null;}}],onImpact(){},onBetaImpacts:h=>hits+=h.length});
 system.startBeta();for(let i=0;i<15;i++)system.update(1/60,true);assert.equal(p.criticality,.6);assert.equal(hits,2);
 system.stopBeta();system.update(2,true);assert.equal(p.criticality,.6);
 system.startBeta();for(let i=0;i<14;i++)system.update(1/60,true);assert.equal(p.criticality,.6);system.update(1/60,true);assert(Math.abs(p.criticality-.575)<1e-9);const stoppedAt=hits;
 for(let i=0;i<30;i++)system.update(1/60,true);assert.equal(hits,stoppedAt);
 system.reset();p.setCriticality(.6);system.startBeta();for(let i=0;i<15;i++)system.update(1/60,true);system.update(2,false);assert.equal(p.criticality,.6);
});
test('Beta reaches close shotgun targets but cannot hit beyond eight meters, even on its final step',()=>{
 for(const [distance,expected]of [[4,3],[8.1,0]]){
  let hits=0;const system=createPsychicProjectiles({scene:new T.Scene(),getAim:()=>({start:new T.Vector3(),direction:new T.Vector3(0,0,1)}),spendPsi:()=>true,getSurfaces:()=>[{raycastSegment(ray,max){const t=(distance-ray.origin.z)/ray.direction.z;return t>0&&t<=max?{distance:t,point:ray.at(t,new T.Vector3())}:null;}}],onImpact(){},onBetaImpacts:h=>hits+=h.length});
  system.startBeta();for(let i=0;i<18;i++)system.update(1/60,true);system.stopBeta();for(let i=0;i<30;i++)system.update(1/60,true);assert.equal(hits,expected);assert.equal(system.projectileCount,0);
 }
});
test('Beta-only surface loss kills at 10%, Alpha at 5%, and mixed damage combines without changing thresholds',()=>{
 const f=(lost,beta,parts={})=>evaluateMonsterDamage([{area:100,remainingArea:100-lost,anatomy:{parts}}],null,beta/100);
 assert(!f(5,5).dead);assert(!f(9.99,9.99).dead);assert(f(10,10).dead);assert.equal(f(10,10).reason,'10% Beta surface loss');
 assert(f(5,0).dead);assert(!f(7.4,5).dead);assert(f(7.5,5).dead);assert(f(1,1,{head:{status:'severed'}}).dead);
});
test('test spawning awaits one model load, restores a dead monster, and places it within Beta range',async()=>{
 const {createMonsterSystem}=await import('../src/actors/monster.js');
 let loads=0,resets=0,evaporating=false;const player=new T.Vector3(30,2,40),camera=new T.PerspectiveCamera();camera.position.copy(player).add(new T.Vector3(0,1,5));camera.lookAt(player);camera.updateMatrixWorld(true);
 const visual={root:new T.Group(),height:1.8,async load(){loads++;await Promise.resolve();},setState(){},update(){},resetDamage(){resets++;evaporating=false;},kill(){evaporating=true;},get isEvaporating(){return evaporating;}};
 const monster=createMonsterSystem({scene:new T.Scene(),camera,modelFactory:()=>visual,defaultCharacterRadius:.85,bodyRadius:.1,getPlayerPos:()=>player,getSpawnRegion:()=>null,getCameraYaw:()=>0,getWorldBounds:()=>({halfW:100,halfH:100}),getSeaLevel:()=>0,heightAtWorld:()=>0,isWaterAtWorld:()=>false,colliderSystem:{resolveTreeCircleCollisions:()=>false}});
 await Promise.all([monster.loadModel(),monster.spawnForTesting()]);assert.equal(loads,1);assert(monster.root.visible);assert(Math.hypot(monster.root.position.x-player.x,monster.root.position.z-player.z)<=8);
 visual.onFatal();assert(monster.isDead);const before=resets;await monster.spawnForTesting();assert(!monster.isDead);assert.equal(monster.health,2);assert(monster.root.visible);assert(resets>before);assert(monster.root.position.z<player.z);
});
test('Alpha sweeps its visible core through triangle faces, edges and corners without center-line tunneling',async()=>{
 const {sweepSphereTriangle}=await import('../src/damage/sweptSphere.js');
 const a=new T.Vector3(-1,-1,0),b=new T.Vector3(1,-1,0),c=new T.Vector3(1,1,0);
 const headOn=new T.Ray(new T.Vector3(.5,0,1),new T.Vector3(0,0,-1));const hit=sweepSphereTriangle(headOn,2,.19,a,b,c);assert(hit);assert(Math.abs(hit.distance-.81)<1e-8);assert.equal(hit.point.z,0);
 const grazing=new T.Ray(new T.Vector3(1.1,0,1),new T.Vector3(0,0,-1));assert.equal(grazing.intersectTriangle(a,b,c,false,new T.Vector3()),null);assert(sweepSphereTriangle(grazing,2,.19,a,b,c));
 assert(sweepSphereTriangle(new T.Ray(new T.Vector3(1.1,1.1,1),new T.Vector3(0,0,-1)),2,.19,a,b,c));
 assert.equal(sweepSphereTriangle(new T.Ray(new T.Vector3(1.3,0,1),new T.Vector3(0,0,-1)),2,.19,a,b,c),null);
 assert.equal(sweepSphereTriangle(headOn,.7,.19,a,b,c),null);assert.equal(sweepSphereTriangle(new T.Ray(new T.Vector3(.5,0,.1),new T.Vector3(0,0,-1)),1,.19,a,b,c).distance,0);
});
test('the animated surface broad phase admits Alpha grazing hits while Beta remains a point projectile',()=>{
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());new T.Scene().add(mesh);mesh.updateMatrixWorld(true);const surface=createTriangleSurface(mesh),ray=new T.Ray(new T.Vector3(1.1,0,1),new T.Vector3(0,0,-1));
 assert.equal(surface.raycastSegment(ray,2),null);assert(surface.raycastSegment(ray,2,null,.19));surface.dispose();
});
test('Alpha blast cuts a triangle it crosses even when every vertex is outside the blast',()=>{
 const scene=new T.Scene(),root=new T.Group(),model=new T.Group(),geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute([-10,-10,0,10,-10,0,0,10,0],3));geometry.computeVertexNormals();model.add(new T.Mesh(geometry,new T.MeshBasicMaterial()));root.add(model);scene.add(root);root.updateMatrixWorld(true);
 const damage=createMonsterDamage({root,model,scene,camera:new T.PerspectiveCamera()});const hit=damage.applyHits([{kind:'alpha',point:new T.Vector3(),direction:new T.Vector3(0,0,-1),power:1}]);assert.equal(hit.removed,1);damage.dispose();
});
test('Alpha satellite-only visible contact lands even when the central sphere misses',async()=>{
 const {createAlphaOrb,ALPHA_CORE_RADIUS}=await import('../src/player/spells/alpha-orb.js');const {moveOrbCluster}=await import('../src/player/spells/clusterCollision.js');
 const orb=createAlphaOrb();const spheres=orb.getCollisionSpheres();assert.equal(spheres.length,21);
 const satellite=spheres.slice(1).sort((a,b)=>Math.hypot(b.center.x,b.center.y)-Math.hypot(a.center.x,a.center.y))[0];assert(Math.hypot(satellite.center.x,satellite.center.y)>.20);
 const mesh=new T.Mesh(new T.PlaneGeometry(.01,.01),new T.MeshBasicMaterial());new T.Scene().add(mesh);mesh.position.set(satellite.center.x,satellite.center.y,0);mesh.updateMatrixWorld(true);const surface=createTriangleSurface(mesh);
 const centerRay=new T.Ray(new T.Vector3(0,0,1),new T.Vector3(0,0,-1));assert.equal(surface.raycastSegment(centerRay,2,null,ALPHA_CORE_RADIUS),null);
 orb.root.position.z=1;const result=moveOrbCluster(orb,new T.Vector3(0,0,-12),.2,[surface],()=>Infinity,'satellite-test');assert(result?.hit);assert(Math.abs(result.hit.point.z)<1e-8);surface.dispose();orb.dispose();
});
test('Alpha deals 40% damage and a half-second launch cadence at one-quarter price',async()=>{
 const {ALPHA_STRIKE_DAMAGE,GAMMA_STRIKE_DAMAGE}=await import('../src/damage/monsterDamage.js');assert.equal(ALPHA_STRIKE_DAMAGE,.4);assert.equal(SPELL_COSTS.alpha,SPELL_COSTS.gamma/4);
 const f=damage=>evaluateMonsterDamage([{area:100,remainingArea:99,anatomy:{parts:{}}}],null,0,damage);
 assert.ok(Math.abs(f(ALPHA_STRIKE_DAMAGE).integrity-.6)<1e-9);assert(!f(2*ALPHA_STRIKE_DAMAGE).dead);assert(f(3*ALPHA_STRIKE_DAMAGE).dead);assert(f(GAMMA_STRIKE_DAMAGE+2*ALPHA_STRIKE_DAMAGE).dead);
 let spent=0;const system=createPsychicProjectiles({scene:new T.Scene(),getAim:()=>({start:new T.Vector3(0,1,0),direction:new T.Vector3(0,0,-1)}),spendPsi:cost=>{spent+=cost;return true;},getSurfaces:()=>[],onImpact(){},onBetaImpacts(){}});
 assert(system.castAlpha());assert(!system.castAlpha());system.update(.49,true);assert(!system.castAlpha());system.update(.01,true);assert(system.castAlpha());assert.equal(spent,.2);system.reset();
});
test('Alpha blows off a coherent painted piece and restores its strike damage on reset',()=>{
 const scene=new T.Scene(),root=new T.Group(),model=new T.Group();model.add(new T.Mesh(new T.PlaneGeometry(2,2,20,20),new T.MeshBasicMaterial()));root.add(model);scene.add(root);root.updateMatrixWorld(true);
 const damage=createMonsterDamage({root,model,scene,camera:new T.PerspectiveCamera()});const before=scene.children.length;const result=damage.applyHits([{kind:'alpha',point:new T.Vector3(),direction:new T.Vector3(0,0,-1),power:1}]);
 assert(result.removed>0);assert.ok(Math.abs(damage.state.integrity-.6)<1e-9);assert(!damage.state.dead);assert(scene.children.length>before,'ejected painted chunk is present');damage.reset();assert.equal(damage.state.integrity,1);assert.equal(damage.state.lostFraction,0);damage.dispose();
});
test('Cherenkov interiors stay hidden on intact meshes, open behind wounds, and reset with the target',async()=>{
 const {blueInterior,setBlueInteriorVisible,ENERGY_BLUE}=await import('../src/damage/blue-energy.js');
 const mat=blueInterior(new T.MeshBasicMaterial(),{woundMask:true}),shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.cherenkovInterior.value,0);setBlueInteriorVisible(mat,true);assert.equal(shader.uniforms.cherenkovInterior.value,1);assert.equal(shader.uniforms.cherenkovBlue.value.getHex(),ENERGY_BLUE);assert(shader.fragmentShader.includes('!gl_FrontFacing'));assert(shader.fragmentShader.indexOf('vec4(cherenkovBlue, opacity)')<shader.fragmentShader.indexOf('#include <tonemapping_fragment>'));
 const scene=new T.Scene(),mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());scene.add(mesh);mesh.updateMatrixWorld(true);const surface=createTriangleSurface(mesh);assert.equal(surface.mesh.material.userData.cherenkovInterior.value,0);surface.damage([{p:new T.Vector3(),r:2}],new T.PerspectiveCamera());assert.equal(surface.mesh.material.userData.cherenkovInterior.value,1);surface.reset();assert.equal(surface.mesh.material.userData.cherenkovInterior.value,0);surface.dispose();mat.dispose();
});
test('energy alone gates casting, empty scenes allow spells, and entry is idempotent',()=>{
 const p=psi();p.setCriticality(.6);let view='third',gammaAiming=false,alpha=0,betaStarts=0;
 const gamma={get isAiming(){return gammaAiming;},isCasting:false,toggleAiming(){gammaAiming=true;view='first';return true;},cancel(){if(gammaAiming)view='third';gammaAiming=false;},cast(){return true;}};
 const spells=createSpellcasting({gamma,psi:p,cameraSystem:{get viewMode(){return view;},setViewMode(v){view=v;}},projectiles:{castAlpha(){alpha++;return p.spendPsi(SPELL_COSTS.alpha);},startBeta(){betaStarts++;},stopBeta(){},update(){}}});
 assert(spells.press());spells.update(.02,true);assert.equal(betaStarts,1);assert.equal(view,'first');spells.release();spells.cancel();
 spells.select('alpha');assert(spells.ensureAiming());assert(spells.ensureAiming());spells.press();assert.equal(alpha,1);assert(!spells.isAiming);assert.equal(view,'third');
 p.setCriticality(.599);const selected=spells.selected;assert.equal(spells.cycle(1),true);assert.equal(spells.selected,'beta');assert.equal(spells.press(),false);
 p.setCriticality(.6);spells.select('alpha');assert(spells.cycle(1));assert.equal(spells.selected,'beta');assert.equal(view,'first');assert(spells.cycle(-1));assert.equal(spells.selected,'alpha');
});
test('real Beta projectiles retain their spell identity through the shared damage path',()=>{
 const scene=new T.Scene(),root=new T.Group(),model=new T.Group();model.add(new T.Mesh(new T.PlaneGeometry(2,2,40,40),new T.MeshBasicMaterial()));root.add(model);scene.add(root);root.updateMatrixWorld(true);
 const damage=createMonsterDamage({root,model,scene,camera:new T.PerspectiveCamera()});let delivered=0;
 const shots=createPsychicProjectiles({scene,getAim:()=>({start:new T.Vector3(0,0,1),direction:new T.Vector3(0,0,-1)}),spendPsi:()=>true,getSurfaces:()=>damage.surfaces,onImpact(){assert.fail('Beta must use its batched damage callback');},onBetaImpacts:hits=>{assert(hits.every(h=>h.kind==='beta'));delivered+=hits.length;damage.applyHits(hits);}});
 shots.startBeta();const originalRandom=Math.random;try{Math.random=()=>0;shots.update(.2,true);}finally{Math.random=originalRandom;}shots.stopBeta();assert.equal(delivered,2);const state=damage.state;assert(state.lostFraction>0);assert(state.lostFraction<.01,'Beta retains a tiny puncture rather than Alpha chunk radius');assert(Math.abs(state.betaLostFraction-state.lostFraction)<1e-9);assert(Math.abs(state.integrity-(1-state.lostFraction/.1))<1e-9,'Beta damage is measured against its own 10% threshold');
 assert.throws(()=>damage.applyHits([{point:new T.Vector3(),direction:new T.Vector3(0,0,-1)}]),/spell kind/);shots.reset();damage.dispose();
});
test('regulating psi does not secretly heal or repair a living wounded monster',async()=>{
 const {createMonsterSystem}=await import('../src/actors/monster.js');let resets=0;const player=new T.Vector3(0,2,0),camera=new T.PerspectiveCamera();
 const visual={root:new T.Group(),height:1.8,async load(){},setState(){},update(){},resetDamage(){resets++;},kill(){},get isEvaporating(){return false;}};
 const monster=createMonsterSystem({scene:new T.Scene(),camera,modelFactory:()=>visual,defaultCharacterRadius:.85,bodyRadius:.1,getPlayerPos:()=>player,getSpawnRegion:()=>null,getCameraYaw:()=>0,getWorldBounds:()=>({halfW:100,halfH:100}),getSeaLevel:()=>0,heightAtWorld:()=>0,isWaterAtWorld:()=>false,colliderSystem:{resolveTreeCircleCollisions:()=>false}});
 await monster.loadModel();assert(monster.hitByPsionicLightning(monster.root.position.clone(),10));assert.equal(monster.health,1);const before=resets;
 monster.beginMushroomAmbush();assert.equal(monster.health,1);assert.equal(resets,before,'living wound geometry remains damaged');
});
test('spell stats and HUD costs are sourced independently from the JSON balance file',async()=>{
 const {SPELL_CONFIG}=await import('../src/config/spells.js');const {ALPHA_STRIKE_DAMAGE,GAMMA_STRIKE_DAMAGE,ALPHA_CHUNK_RADIUS,BETA_SURFACE_LOSS_LIMIT}=await import('../src/damage/monsterDamage.js');const {ALPHA_CORE_RADIUS}=await import('../src/player/spells/alpha-orb.js');const {BETA_CONE_ANGLE}=await import('../src/player/spells/beta-spread.js');
 for(const name of ['alpha','beta','gamma'])assert.equal(SPELL_COSTS[name],SPELL_CONFIG[name].psiCost);
 assert.equal(ALPHA_STRIKE_DAMAGE,SPELL_CONFIG.alpha.damageFraction);assert.equal(GAMMA_STRIKE_DAMAGE,SPELL_CONFIG.gamma.damageFraction);assert.equal(ALPHA_CHUNK_RADIUS,SPELL_CONFIG.alpha.damageRadius);assert.equal(BETA_SURFACE_LOSS_LIMIT,SPELL_CONFIG.beta.surfaceLossToKill);assert.equal(ALPHA_CORE_RADIUS,SPELL_CONFIG.alpha.orbRadius);assert.equal(BETA_CONE_ANGLE,T.MathUtils.degToRad(SPELL_CONFIG.beta.spreadHalfAngleDegrees));
});
test('spell JSON rejects missing or invalid stats and accepts zero starting psi',async()=>{
 const {SPELL_CONFIG,validateSpellConfig}=await import('../src/config/spells.js');const copy=()=>JSON.parse(JSON.stringify(SPELL_CONFIG));
 let c=copy();c.beta.shotsPerSecond=0;assert.throws(()=>validateSpellConfig(c),/beta.shotsPerSecond/);c=copy();delete c.alpha.damageRadius;assert.throws(()=>validateSpellConfig(c),/alpha.damageRadius/);c=copy();c.gamma.psiCost=40;assert.throws(()=>validateSpellConfig(c),/fraction/);c=copy();c.casting.startingPsi=0;assert.doesNotThrow(()=>validateSpellConfig(c));
});

test('successful casts summon, selection and failed casts do not',()=>{
 let summons=0,starts=0,accept=true;const p=psi();p.setCriticality(.8);
 const spells=createSpellcasting({psi:p,cameraSystem:{viewMode:'third',setViewMode(){}},gamma:{isAiming:false,isCasting:false,cancel(){},toggleAiming(){return true;},cast(){return accept;}},projectiles:{stopBeta(){},startBeta(){starts++;},castAlpha(){return accept;},update(){}},onCast(){summons++;}});
 spells.cycle(-1);assert.equal(summons,0);spells.press();assert.equal(summons,1);accept=false;spells.press();assert.equal(summons,1);
 spells.select('beta');spells.press();spells.update(.1,true);spells.update(.1,true);assert.equal(starts,1);assert.equal(summons,2);
 p.setCriticality(.2);spells.press();assert.equal(summons,2);
});
