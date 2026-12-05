import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as THREE from '../vendor/three.module.js';
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,n){return n(s==='three'?${JSON.stringify(new URL('../vendor/three.module.js',import.meta.url).href)}:s,c);}`),import.meta.url);
const {createPlayerAvatarSystem}=await import('../src/actors/playerAvatar.js');
function fixture(){
 const scene=new THREE.Group(),hips=new THREE.Bone();hips.name='mixamorigHips';hips.position.set(0,1,0);scene.add(hips);
 const material=new THREE.MeshStandardMaterial({color:0xdabbaa});material.map=new THREE.Texture();material.metalnessMap=new THREE.Texture();material.roughnessMap=new THREE.Texture();
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,2,.5),material);mesh.position.y=1;scene.add(mesh);
 const animations=['Idle','Walk','Run'].map(name=>new THREE.AnimationClip(name,1,[new THREE.VectorKeyframeTrack('mixamorigHips.position',[0,.5,1],[0,1,0,1,1.1,2,2,1,4])]));
 return {scene,animations,hips,material};
}
test('Player retains painted materials, plays all movement states, anchors feet and suppresses horizontal root motion',async()=>{
 const asset=fixture();let obscure=false,calls=0;
 const avatar=createPlayerAvatarSystem({hidePlayerGlb:false,scene:new THREE.Scene(),loader:{async loadAsync(){calls++;return asset;}},playerCapsuleH:36.25,playerRadius:9.5,defaultCharacterRadius:.55,getObscurePlayerModel:()=>obscure});
 await Promise.all([avatar.loadModel(),avatar.loadModel()]);assert.equal(calls,1);assert.equal(avatar.view.ready,true);
 const box=new THREE.Box3().setFromObject(avatar.root);assert.ok(Math.abs(box.min.y)<1e-6);assert.ok(Math.abs(box.max.y-1.105)<1e-6);
 assert.equal(asset.scene.children[1].material,asset.material);assert.ok(asset.material.map&&asset.material.roughnessMap&&asset.material.metalnessMap);
 for(const [run,moving,state]of [[false,false,'idle'],[false,true,'walk'],[true,true,'run'],[false,false,'idle']]){avatar.setMode(run,moving);avatar.updateMixers(.25);assert.equal(avatar.view.state,state);assert.equal(asset.hips.position.x,0);assert.equal(asset.hips.position.z,0);assert.ok(asset.hips.position.y>1);}
 avatar.root.position.set(3,5,7);assert.deepEqual(avatar.getOrbitCenter(new THREE.Vector3()).toArray(),[3,5.5525,7]);
 avatar.setVisible(false);assert.equal(avatar.root.visible,false);avatar.setVisible(true);obscure=true;avatar.ensureReady();assert.equal(avatar.root.visible,false);obscure=false;await avatar.loadModel();assert.equal(calls,1);assert.equal(avatar.root.visible,true);
});
test('a failed load retains placeholder and can retry',async()=>{
 let calls=0;const avatar=createPlayerAvatarSystem({hidePlayerGlb:false,scene:new THREE.Scene(),loader:{async loadAsync(){if(++calls===1)throw Error('missing');return fixture();}},playerCapsuleH:36.25,playerRadius:9.5,defaultCharacterRadius:.55});
 await avatar.loadModel();assert.equal(avatar.view.ready,false);assert.equal(avatar.root.children.length,1);const fallback=avatar.root.children[0].children[0];assert.equal(fallback.geometry.type,'BoxGeometry');assert.equal(fallback.material.color.getHex(),0x000000);assert.equal(avatar.root.visible,true);assert.equal(fallback.geometry.parameters.height,1.105);await avatar.loadModel();assert.equal(avatar.view.ready,true);
});

test('Mixamo rotated parent keeps forward motion in place while preserving world vertical bob',async()=>{
 const asset=fixture();asset.scene.rotation.x=Math.PI/2;
 asset.hips.position.set(0,0,-1);
 asset.animations=['Idle','Walk','Run'].map(name=>new THREE.AnimationClip(name,1,[new THREE.VectorKeyframeTrack('mixamorigHips.position',[0,.5,1],[0,0,-1,.01,2.8,-1.1,0,5.6,-1])]));
 const avatar=createPlayerAvatarSystem({hidePlayerGlb:false,scene:new THREE.Scene(),loader:{async loadAsync(){return asset;}},playerCapsuleH:36.25,playerRadius:9.5,defaultCharacterRadius:.55});await avatar.loadModel();
 for(const running of [false,true]){avatar.setMode(running,true);for(let i=0;i<20;i++){avatar.updateMixers(.13);assert.ok(Math.abs(asset.hips.position.x)<1e-6);assert.ok(Math.abs(asset.hips.position.y)<1e-6);assert.ok(asset.hips.position.z<=-1+1e-6);}}
 assert.ok(asset.hips.position.z<-1);
});

test('hiding the local GLB keeps the prism and never requests the model',async()=>{
 let calls=0;const avatar=createPlayerAvatarSystem({hidePlayerGlb:false,scene:new THREE.Scene(),loader:{async loadAsync(){calls++;return fixture();}},playerCapsuleH:36.25,playerRadius:9.5,defaultCharacterRadius:.55,hidePlayerGlb:true});
 await avatar.loadModel();await avatar.loadModel();avatar.setMode(true,true);avatar.updateMixers(.1);
 assert.equal(calls,0);assert.equal(avatar.view.ready,false);assert.equal(avatar.root.visible,true);assert.equal(avatar.root.children[0].children[0].geometry.type,'BoxGeometry');
});
