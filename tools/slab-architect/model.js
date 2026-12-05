export const MIN_SIZE=0.001;
export function resizeFace(size,axis,sign,delta,step=0){
 let next=Math.max(MIN_SIZE,size[axis]+sign*delta);
 if(step>0)next=Math.max(MIN_SIZE,Math.round(next/step)*step);
 const dimensions=[...size];dimensions[axis]=next;
 return {dimensions,shift:sign*(next-size[axis])/2};
}
export function validateProject(data){
 if(data?.format!=='siegress-slab-architect'||data.version!==1||!Array.isArray(data.slabs)||data.slabs.length>10000)throw Error('Expected a Slab Architect version 1 project (maximum 10,000 slabs).');
 const vec=(v,positive=false)=>Array.isArray(v)&&v.length===3&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&(!positive||n>=MIN_SIZE));
 return data.slabs.map((s,i)=>{
 if(!vec(s.size,true)||!vec(s.position)||!vec(s.rotation)||!/^#[0-9a-f]{6}$/i.test(s.color)||!['stone','wood','metal','concrete'].includes(s.material)||typeof s.name!=='string')throw Error(`Invalid slab ${i+1}. Dimensions must be positive and all coordinates finite.`);
 return {name:s.name.slice(0,120),size:[...s.size],position:[...s.position],rotation:[...s.rotation],color:s.color,material:s.material};
 });
}

export function validateDocument(data){
 const slabs=value=>validateProject({format:'siegress-slab-architect',version:1,slabs:value});
 const outlines=data?.outlines===undefined?true:data.outlines;
 if(typeof outlines!=='boolean')throw Error('Invalid outline setting.');
 const group=g=>{if(!g||typeof g.name!=='string'||!g.name.trim())throw Error('Assembly needs a name.');const items=slabs(g.slabs);if(!items.length)throw Error('Assembly contains no slabs.');return {name:g.name.slice(0,120),slabs:items};};
 if(data?.version!==1)throw Error('Unsupported file version.');
 if(data.format==='siegress-slab-assembly')return {kind:'assembly',assembly:group(data),outlines};
 if(data.format==='siegress-slab-master'){
  if(!Array.isArray(data.assemblies)||data.assemblies.length>10000)throw Error('Invalid assembly list.');
  const assemblies=data.assemblies.map(group),loose=slabs(data.slabs);
  if(assemblies.reduce((n,g)=>n+g.slabs.length,loose.length)>10000)throw Error('Workspace limit: 10,000 slabs.');
  return {kind:'master',assemblies,slabs:loose,outlines};
 }
 return {kind:'legacy',assemblies:[],slabs:validateProject(data),outlines};
}
