import {test} from 'node:test';import assert from 'node:assert/strict';import {resizeFace,validateProject} from './model.js';
import * as T from './vendor/three.module.js';
test('all six faces preserve the opposite world face after arbitrary rotation',()=>{for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){const size=[7,.2,3],q=new T.Quaternion().setFromEuler(new T.Euler(.7,1.1,-.3)),direction=new T.Vector3().setComponent(axis,1).applyQuaternion(q),center=new T.Vector3(3,4,5);const before=center.clone().addScaledVector(direction,-sign*size[axis]/2);for(const delta of [-30,-.13,.27,10])for(const step of [0,.25]){const r=resizeFace(size,axis,sign,delta,step);const after=center.clone().addScaledVector(direction,r.shift-sign*r.dimensions[axis]/2);assert.ok(before.distanceTo(after)<1e-10);assert.ok(r.dimensions[axis]>=.001);}}});
test('JSON round trip and malformed import rejection',()=>{const data={format:'siegress-slab-architect',version:1,slabs:[{name:'wall',size:[.001,15,300],position:[-2,0,3],rotation:[.3,1,2],color:'#abcdef',material:'stone'}]};assert.deepEqual(validateProject(JSON.parse(JSON.stringify(data))),data.slabs);for(const size of [[0,1,1],[-1,1,1],[Infinity,1,1],[1,2]])assert.throws(()=>validateProject({...data,slabs:[{...data.slabs[0],size}]}));assert.throws(()=>validateProject({slabs:[]}));assert.deepEqual(validateProject({...data,slabs:[]}),[]);});

import {validateDocument} from './model.js';
const sampleSlab={name:'Wall',size:[4,3,.2],position:[2,1.5,0],rotation:[0,.4,0],color:'#bdc4b0',material:'stone'};
test('assembly and master saves preserve membership, transforms, and outline preference',()=>{
 const assembly={format:'siegress-slab-assembly',version:1,name:'Room',outlines:false,slabs:[sampleSlab,{...sampleSlab,name:'Roof',position:[2,3,0]}]};
 const parsed=validateDocument(JSON.parse(JSON.stringify(assembly)));assert.equal(parsed.kind,'assembly');assert.equal(parsed.outlines,false);assert.deepEqual(parsed.assembly.slabs,assembly.slabs);
 const master={format:'siegress-slab-master',version:1,outlines:false,assemblies:[parsed.assembly,{...parsed.assembly,name:'Room copy'}],slabs:[sampleSlab]};
 const result=validateDocument(JSON.parse(JSON.stringify(master)));assert.deepEqual(result.assemblies,master.assemblies);assert.deepEqual(result.slabs,master.slabs);assert.equal(result.outlines,false);
 assert.equal(validateDocument({format:'siegress-slab-architect',version:1,slabs:[sampleSlab]}).kind,'legacy');
});
test('invalid assembly/master data is rejected before loading',()=>{
 const assembly={format:'siegress-slab-assembly',version:1,name:'Room',slabs:[sampleSlab]};
 for(const bad of [{...assembly,name:''},{...assembly,slabs:[]},{...assembly,outlines:'false'},{...assembly,slabs:[{...sampleSlab,size:[0,1,1]}]},{format:'siegress-slab-master',version:1,assemblies:[assembly],slabs:[{...sampleSlab,rotation:[null,0,0]}]}])assert.throws(()=>validateDocument(bad));
});
test('whole-assembly move and rotation preserve relative dimensions and clone independence',()=>{
 const pivot=new T.Object3D();pivot.position.set(3,1,2);pivot.updateMatrixWorld();const before=pivot.matrixWorld.clone();
 const originals=[new T.Mesh(),new T.Mesh()];originals[0].position.set(2,1,1);originals[1].position.set(5,2,4);originals.forEach(m=>{m.scale.set(4,.3,2);m.rotation.set(.2,.4,.1);m.updateMatrix();});
 const distance=originals[0].position.distanceTo(originals[1].position);const clones=originals.map(m=>m.clone());
 pivot.position.x+=7;pivot.rotation.y=.8;pivot.updateMatrixWorld();const delta=pivot.matrixWorld.clone().multiply(before.invert());clones.forEach(m=>m.applyMatrix4(delta));
 assert.ok(Math.abs(clones[0].position.distanceTo(clones[1].position)-distance)<1e-9);assert.ok(clones[0].scale.distanceTo(originals[0].scale)<1e-9);assert.deepEqual(originals[0].position.toArray(),[2,1,1]);
});
