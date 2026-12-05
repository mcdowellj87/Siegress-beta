import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readAssemblyFile,writeAssemblyFile,slabCount} from './assembly-files.js';
import {validateProject} from './model.js';
const slab=(name,x=0)=>({name,size:[7.007,.3,7.007],position:[x,4.004,0],rotation:[Math.PI/2,-Math.PI/2,0],color:'#bdc4b0',material:'stone'});
const leaf={name:'Room',slabs:[slab('Wall'),slab('Roof',2)],assemblies:[]};
test('original saved building data survives opening and resaving exactly',()=>{
 const original={format:'siegress-slab-architect',version:1,units:'meters',slabs:[slab('Original',-1.0010000000000003)]};
 const parsed=readAssemblyFile(original,'Saved building');const saved=writeAssemblyFile(parsed.root,false);
 assert.deepEqual(saved.slabs,original.slabs);assert.deepEqual(validateProject(saved),original.slabs);assert.equal(saved.format,original.format);assert.equal(saved.version,original.version);
});
test('recursive assembly retains every level through repeated save/open/add cycles',()=>{
 let root=leaf;for(let i=0;i<12;i++)root={name:'Level '+i,slabs:[slab('Landing '+i,i)],assemblies:[root]};
 for(let i=0;i<3;i++){const document=writeAssemblyFile(root,false);assert.equal(validateProject(document).length,14);const parsed=readAssemblyFile(JSON.parse(JSON.stringify(document)));assert.deepEqual(parsed.root,root);assert.equal(parsed.outlines,false);root=parsed.root;}
 assert.equal(slabCount(root),14);
});
test('both intermediate assembly and master save formats remain readable',()=>{
 const assembly=readAssemblyFile({format:'siegress-slab-assembly',version:1,...leaf});assert.deepEqual(assembly.root,leaf);
 const master=readAssemblyFile({format:'siegress-slab-master',version:1,slabs:[slab('Loose')],assemblies:[leaf]});assert.equal(slabCount(master.root),3);assert.deepEqual(master.root.assemblies,[leaf]);
 const nested=readAssemblyFile(writeAssemblyFile({name:'Larger',slabs:[],assemblies:[master.root]}));assert.deepEqual(nested.root.assemblies[0],master.root);
});
test('tree metadata cannot omit, repeat or invent a slab reference',()=>{
 for(const refs of [[],[0,0],[1],[-1],[.5]]){const data=writeAssemblyFile({name:'One',slabs:[slab('Wall')],assemblies:[]});data.assemblyTree.slabIndices=refs;assert.throws(()=>readAssemblyFile(data));}
});
test('empty workspace saves and independent copies are supported',()=>{
 const empty={name:'Empty',slabs:[],assemblies:[]};assert.deepEqual(readAssemblyFile(writeAssemblyFile(empty)).root,empty);
 const copy=readAssemblyFile(writeAssemblyFile(leaf)).root;copy.slabs[0].position[0]+=20;assert.equal(leaf.slabs[0].position[0],0);
});
