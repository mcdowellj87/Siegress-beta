export const PARTS=['torso','head','leftArm','rightArm','leftLeg','rightLeg'];
export function boneRole(name){
 const n=name.toLowerCase(),side=n.includes('left')?'left':n.includes('right')?'right':null;
 if(/head|neck/.test(n))return {region:1,probe:/head/.test(n)};
 if(side&&/arm|hand|finger|thumb/.test(n))return {region:side==='left'?2:3,probe:/forearm|hand|finger|thumb/.test(n)};
 if(side&&/leg|foot|toe/.test(n))return {region:side==='left'?4:5,probe:!n.includes('upleg')};
 return {region:0,probe:false};
}
export function createConnectivity({positions,indices,regions,probes,areas}){
 const count=indices.length/3,vertices=positions.length/3,canonical=new Uint32Array(vertices),weld=new Map();
 let span=0;for(let axis=0;axis<3;axis++){let lo=Infinity,hi=-Infinity;for(let i=axis;i<positions.length;i+=3){lo=Math.min(lo,positions[i]);hi=Math.max(hi,positions[i]);}span=Math.max(span,hi-lo);}
 const epsilon=Math.max(span*1e-7,1e-9);let unique=0;
 for(let i=0;i<vertices;i++){const key=[0,1,2].map(k=>Math.round(positions[i*3+k]/epsilon)).join(',');if(!weld.has(key))weld.set(key,unique++);canonical[i]=weld.get(key);}weld.clear();
 const neighbors=new Int32Array(count*3);neighbors.fill(-1);const edges=new Map(),faceRegion=new Uint8Array(count),faceProbe=new Uint8Array(count),baseline=new Float64Array(6);
 let pairedEdges=0;
 for(let face=0;face<count;face++){
  const offset=face*3,ids=[indices[offset],indices[offset+1],indices[offset+2]],r=ids.map(i=>regions[i]);
  faceRegion[face]=r[0]===r[1]||r[0]===r[2]?r[0]:r[1]===r[2]?r[1]:0;
  for(let role=1;role<6;role++)if(ids.reduce((n,i)=>n+((probes[i]&(1<<role))?1:0),0)>=2){faceProbe[face]|=1<<role;baseline[role]+=areas[face];}
  for(let k=0;k<3;k++){const a=canonical[ids[k]],b=canonical[ids[(k+1)%3]];if(a===b)continue;const key=Math.min(a,b)*unique+Math.max(a,b),slot=offset+k;
   if(edges.has(key)){const other=edges.get(key);if(neighbors[other]===-1){neighbors[slot]=Math.floor(other/3);neighbors[other]=face;pairedEdges++;}}
   else edges.set(key,slot);
  }
 }edges.clear();
 const gone=new Uint8Array(count),labels=new Int32Array(count),queue=new Int32Array(count),lost={};
 return {count,uniqueVertices:unique,pairedEdges,
  remove(ids){for(const id of ids)gone[id]=1;},
  restore(){gone.fill(0);for(const key of Object.keys(lost))delete lost[key];},
  analyze(){
   labels.fill(-1);const components=[];
   for(let seed=0;seed<count;seed++){
    if(gone[seed]||labels[seed]!==-1)continue;const label=components.length,component={torso:0,area:0,probe:new Float64Array(6),count:0};let head=0,tail=0;queue[tail++]=seed;labels[seed]=label;
    while(head<tail){const face=queue[head++],area=areas[face];component.count++;component.area+=area;if(faceRegion[face]===0)component.torso+=area;for(let role=1;role<6;role++)if(faceProbe[face]&(1<<role))component.probe[role]+=area;
     for(let k=0;k<3;k++){const next=neighbors[face*3+k];if(next<0||gone[next]||labels[next]!==-1)continue;labels[next]=label;queue[tail++]=next;}
    }components.push(component);
   }
   let root=-1;for(let i=0;i<components.length;i++)if(root===-1||components[i].torso>components[root].torso||(components[i].torso===components[root].torso&&components[i].area>components[root].area))root=i;
   const parts={};for(let role=1;role<6;role++){
    const name=PARTS[role],initial=baseline[role];let remaining=0;for(const c of components)remaining+=c.probe[role];const attached=root<0?0:components[root].probe[role];
    let status=initial<=0?'unknown':remaining<=initial*.05?'destroyed':attached>=remaining*.5?'attached':'severed';
    if(lost[name])status=lost[name];else if(status==='severed'||status==='destroyed')lost[name]=status;
    parts[name]={status,remainingFraction:initial?remaining/initial:null,attachedFraction:initial?attached/initial:null};
   }
   const fatal=['head','leftLeg','rightLeg'].find(name=>['severed','destroyed'].includes(parts[name].status));
   const detached=[];for(let i=0;i<components.length;i++){if(i===root||components[i].count<4)continue;let meaningful=false;for(let role=1;role<6;role++)if(components[i].probe[role]>baseline[role]*.05&&parts[PARTS[role]].status==='severed')meaningful=true;if(meaningful)detached.push({component:i,faces:new Int32Array(components[i].count)});}
   const offsets=new Map(detached.map(d=>[d.component,0])),byComponent=new Map(detached.map(d=>[d.component,d]));for(let face=0;face<count;face++){const d=byComponent.get(labels[face]);if(d){const i=offsets.get(d.component);d.faces[i]=face;offsets.set(d.component,i+1);}}
   return {parts,dead:!!fatal,reason:fatal?`${fatal} ${parts[fatal].status}`:null,componentCount:components.length,detached,uniqueVertices:unique};
  }
 };
}
