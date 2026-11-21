import {boneRole} from './connectivity.mjs';
export function createAnatomy(source,indices,areas,onResult){
 const worker=new Worker(new URL('./connectivity-worker.mjs',import.meta.url),{type:'module'});
 const geometry=source.geometry,count=geometry.attributes.position.count,regions=new Uint8Array(count),probes=new Uint8Array(count);
 const roles=source.skeleton?.bones.map(b=>boneRole(b.name))||[],joints=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
 const scores=new Float32Array(6),tips=new Float32Array(6);
 for(let i=0;i<count;i++){
  scores.fill(0);tips.fill(0);if(joints&&weights)for(let k=0;k<4;k++){const role=roles[joints.getComponent(i,k)];if(!role)continue;const weight=weights.getComponent(i,k);scores[role.region]+=weight;if(role.probe)tips[role.region]+=weight;}
  let best=0;for(let role=1;role<6;role++){if(scores[role]>scores[best])best=role;if(tips[role]>=.5)probes[i]|=1<<role;}regions[i]=best;if(geometry.attributes.impactHead?.getX(i)>=.5){regions[i]=1;probes[i]|=1<<1;}
 }
 const positions=Float32Array.from(geometry.attributes.position.array),faces=Uint32Array.from(indices),surfaceAreas=areas.slice();
 let epoch=0,state={pending:true,parts:null,dead:false};
 worker.onmessage=({data})=>{if(data.epoch!==epoch)return;if(data.error){state={pending:false,parts:null,dead:false,error:data.error};onResult(state,[]);return;}state={...data.result,pending:false};onResult(state,state.detached||[]);};
 worker.onerror=event=>{state={pending:false,parts:null,dead:false,error:event.message};onResult(state,[]);};
 worker.postMessage({type:'init',epoch,geometry:{positions,indices:faces,regions,probes,areas:surfaceAreas}},[positions.buffer,faces.buffer,regions.buffer,probes.buffer,surfaceAreas.buffer]);
 return {dispose(){worker.terminate();},get state(){return state;},remove(ids){if(!ids.length)return;state={...state,pending:true};const faces=Uint32Array.from(ids);worker.postMessage({type:'remove',epoch,faces},[faces.buffer]);},reset(){epoch++;state={pending:true,parts:null,dead:false};worker.postMessage({type:'reset',epoch});}};
}
