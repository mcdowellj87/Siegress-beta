import {validateProject} from './model.js';
const validSlabs=slabs=>validateProject({format:'siegress-slab-architect',version:1,slabs});
// All saves retain the original flat slabs array. The optional tree only records
// membership, so original readers still see the complete building.
export function readAssemblyFile(data,fallbackName='Assembly'){
 if(!data||data.version!==1)throw Error('Unsupported assembly file version.');
 if(data.outlines!==undefined&&typeof data.outlines!=='boolean')throw Error('Invalid outline setting.');
 let count=0,nodes=0;
 const lock=g=>{if(g.locked!==undefined&&typeof g.locked!=='boolean')throw Error('Invalid assembly lock.');return g.locked?{locked:true}:{};};
 const name=(value,fallback)=>typeof value==='string'&&value.trim()?value.slice(0,120):fallback;
 const check=(g,depth=0)=>{
  if(!g||depth>128||++nodes>10000)throw Error('Assembly nesting is too large.');
  const slabs=validSlabs(g.slabs??[]);count+=slabs.length;if(count>10000)throw Error('Workspace limit: 10,000 slabs.');
  if(g.assemblies!==undefined&&!Array.isArray(g.assemblies))throw Error('Invalid subassemblies.');
  return {name:name(g.name,'Assembly'),...lock(g),slabs,assemblies:(g.assemblies??[]).map(c=>check(c,depth+1))};
 };
 let root;
 if(data.format==='siegress-slab-architect'){
  const flat=validSlabs(data.slabs);
  if(data.assemblyTree!==undefined){
   const used=new Set();
   const decode=(tree,depth=0)=>{
    if(!tree||depth>128||++nodes>10000||!Array.isArray(tree.slabIndices)||!Array.isArray(tree.assemblies))throw Error('Invalid assembly tree.');
    const slabs=tree.slabIndices.map(i=>{if(!Number.isInteger(i)||i<0||i>=flat.length||used.has(i))throw Error('Invalid or duplicate slab reference.');used.add(i);return flat[i];});
    return {name:name(tree.name,'Assembly'),...lock(tree),slabs,assemblies:tree.assemblies.map(c=>decode(c,depth+1))};
   };
   root=decode(data.assemblyTree);if(used.size!==flat.length)throw Error('Assembly tree omits slabs.');
  }else root={name:name(data.name,fallbackName),slabs:flat,assemblies:[]};
 }else if(data.format==='siegress-slab-master'||data.format==='siegress-slab-assembly'){
  root=check({name:name(data.name,fallbackName),...lock(data),slabs:data.slabs??[],assemblies:data.assemblies??[]});
 }else throw Error('Not a Slab Architect JSON file.');
 return {root,outlines:data.outlines??true};
}
export function writeAssemblyFile(root,outlines=true){
 const slabs=[];
 const encode=g=>({name:g.name,...(g.locked?{locked:true}:{}),slabIndices:g.slabs.map(s=>{slabs.push(s);return slabs.length-1;}),assemblies:g.assemblies.map(encode)});
 const assemblyTree=encode(root);
 const result={format:'siegress-slab-architect',version:1,units:'meters',name:root.name,outlines,slabs,assemblyTree};
 readAssemblyFile(result);return result;
}
export function slabCount(root){return root.slabs.length+root.assemblies.reduce((n,g)=>n+slabCount(g),0);}
