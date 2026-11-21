import * as T from 'three';
// Head hit detection is anatomical and must survive removal of head/neck bones.
export function markTorsoLinkedHead(root){
 root.updateMatrixWorld(true);const reports=[];
 root.traverse(mesh=>{if(!mesh.isSkinnedMesh)return;
  const g=mesh.geometry,p=g.attributes.position,j=g.attributes.skinIndex,w=g.attributes.skinWeight;
  let lo=Infinity,hi=-Infinity,minX=Infinity,maxX=-Infinity;const point=new T.Vector3();
  for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);lo=Math.min(lo,point.y);hi=Math.max(hi,point.y);minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);}
  const height=hi-lo,cx=(minX+maxX)/2,arms=new Set(mesh.skeleton.bones.map((b,i)=>/arm|shoulder|hand/i.test(b.name)?i:-1)),mask=new Float32Array(p.count);let headCorners=0;
  for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);const y=(point.y-lo)/height;let armWeight=0;for(let k=0;k<4;k++)if(arms.has(j.getComponent(i,k)))armWeight+=w.getComponent(i,k);
   const central=Math.abs(point.x-cx)/height<.105;
   if(y>=.845||(y>=.78&&central&&armWeight<.25)){mask[i]=1;headCorners++;}
  }
  g.setAttribute('impactHead',new T.BufferAttribute(mask,1));
  reports.push({mode:'upper-spine; head/neck removed',headCorners,bones:mesh.skeleton.bones.length,headOrNeckBones:mesh.skeleton.bones.filter(b=>/head|neck/i.test(b.name)).map(b=>b.name)});
 });return reports;
}
