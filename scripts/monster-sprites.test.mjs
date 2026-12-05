import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire,registerHooks} from 'node:module';
import * as THREE from '../vendor/three.module.js';
registerHooks({resolve(specifier,context,next){return next(specifier==='three'?new URL('../vendor/three.module.js',import.meta.url).href:specifier,context);}});
const {createMonsterSpriteVisual}=await import('../src/actors/monsterSprites.js');
const {createMonsterSystem}=await import('../src/actors/monster.js');
const require=createRequire(import.meta.url),{PNG}=require(process.env.SIEGRESS_PNGJS||'pngjs');
const root=new URL('../',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('assets/monster-sprites/manifest.json',root)));
test('272 complete transparent monster frames cover three camera bands and every animation phase',()=>{
 const cache=new Map();let count=0;
 for(const [view,set]of Object.entries(manifest.views)){
  assert.equal(set.standing.length,16);assert.equal(set.walk.length,view==='level'?8:4);assert.equal(set.run.length,4);
  for(const frame of [...set.standing,...set.walk.flat(),...set.run.flat()]){
   if(!cache.has(frame.file))cache.set(frame.file,PNG.sync.read(fs.readFileSync(new URL('assets/monster-sprites/'+frame.file,root))));
   const im=cache.get(frame.file);assert.deepEqual([im.width,im.height],frame.atlas);let opaque=0;
   for(let y=0;y<360;y++)for(let x=0;x<240;x++){const a=im.data[((y+frame.y)*im.width+x+frame.x)*4+3];opaque+=a>180;if(x===0||x===239||y===0||y===359)assert.equal(a,0,'sprite cell bleed');}
   assert(opaque>1000);for(const cuts of Object.values(frame.palette))assert(cuts.length===3&&cuts.every(Number.isFinite));count++;
  }
 }
 assert.equal(count,272);
});
test('red and purple inks use one reference palette, with white teeth outside color classification',()=>{
 for(const kind of ['red','purple']){assert.equal(manifest.palette[kind].length,4);for(const color of manifest.palette[kind])assert(color.length===3&&color.every(x=>x>=0&&x<=1));}
 for(const [r,g,b]of manifest.palette.red)assert(r>g&&r>b);for(const [r,g,b]of manifest.palette.purple)assert(Math.min(r,b)>g);
});
async function mockedTextures(fn){const oldFetch=globalThis.fetch,oldLoad=THREE.TextureLoader.prototype.loadAsync;globalThis.fetch=async()=>({ok:true,json:async()=>manifest});THREE.TextureLoader.prototype.loadAsync=async()=>new THREE.Texture({width:1920,height:2880});try{await fn();}finally{globalThis.fetch=oldFetch;THREE.TextureLoader.prototype.loadAsync=oldLoad;}}
test('the renderer selects all 272 frames, preserves the fixed ground anchor and resets animation on action changes',async()=>mockedTextures(async()=>{
 const actor=new THREE.Group(),camera=new THREE.PerspectiveCamera(),visual=createMonsterSpriteVisual({root:actor,camera});actor.add(visual.root);await visual.load();let count=0;
 assert.equal(visual.root.center.y,1-336/360);
 for(const [set,elevation]of [['level',0],['above',Math.PI/4],['below',-Math.PI/4]]){
  for(const action of ['idle','walk','run']){
   const directions=action==='idle'?16:8,phases=action==='idle'?1:manifest.views[set][action].length;
   for(let d=0;d<directions;d++)for(let phase=0;phase<phases;phase++){
    const yaw=-d*2*Math.PI/directions;camera.position.set(Math.sin(yaw)*8,1.4+Math.tan(elevation)*8,Math.cos(yaw)*8);visual.update(0,{action,progress:phase/phases});assert.equal(visual.view.set,set);assert.equal(visual.view.direction,d);assert.equal(visual.view.action,action);assert.equal(visual.view.phase,phase);assert(Number.isFinite(visual.root.scale.y));count++;
   }
  }
 }
 assert.equal(count,272);visual.setState('run');visual.update(.2);visual.setState('walk');visual.update(0);assert.equal(visual.view.phase,0);
}));
test('sprite integration retains collision radius, combat, death and respawn without loading GLBs',async()=>{
 let states=[],ticks=0;const player=new THREE.Vector3();const sprite=new THREE.Group();const system=createMonsterSystem({scene:new THREE.Scene(),camera:new THREE.PerspectiveCamera(),spriteFactory:()=>({root:sprite,height:2.8,load:async()=>{},setState:s=>{states.push(s);sprite.visible=true;},update:()=>ticks++}),defaultCharacterRadius:.85,bodyRadius:.1,safeLoad:()=>{throw Error('Unexpected legacy GLB request');},getSpawnRegion:()=>null,getPlayerPos:()=>player,getPlayerCharacterRadius:()=>.4,getCameraYaw:()=>0,getWorldBounds:()=>({halfW:100,halfH:100}),getSeaLevel:()=>0,heightAtWorld:()=>0,isWaterAtWorld:()=>false,terrainTraversalSpeedMultiplier:()=>1,getSightOccluders:()=>[],colliderSystem:{resolveTreeCircleCollisions:()=>false,resolvePlayerMonsterCollision:()=>false}});
 await system.loadModel();assert.equal(system.characterRadius,.85);system.update(.1);assert(ticks>1);assert(states.length>0);const at=system.root.position.clone();assert(system.hitByPsionicLightning(at,2));assert.equal(system.health,1);assert(system.hitByPsionicLightning(at,2));assert(system.isDead);assert(!system.root.visible);system.resetEncounter();assert(!system.isDead);assert.equal(system.health,2);assert(system.root.visible&&sprite.visible);
});
