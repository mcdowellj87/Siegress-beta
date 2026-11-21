import {sweepSphereTriangle} from './sweptSphere.js';
import * as T from 'three';
import {blueInterior,addBlueCaps,setBlueInteriorVisible} from './blue-energy.js';
import {createAnatomy} from './anatomy-client.js';
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
export function createTriangleSurface(source){
 const geometry=new T.BufferGeometry();
 for(const [name,attribute] of Object.entries(source.geometry.attributes))geometry.setAttribute(name,attribute);
 // Blue is opt-in per wounded surface region, never inferred from back-facing alone.
 const cutExposure=new T.BufferAttribute(new Float32Array(geometry.attributes.position.count),1).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('cutExposure',cutExposure);
 const canonical=new Map(),seamGroups=[],cornerGroup=new Uint32Array(cutExposure.count),bindPositions=geometry.attributes.position;
 for(let i=0;i<cutExposure.count;i++){
  const key=[bindPositions.getX(i),bindPositions.getY(i),bindPositions.getZ(i)].map(v=>Math.round(v*1e6)).join(',');
  let id=canonical.get(key);if(id===undefined){id=seamGroups.length;canonical.set(key,id);seamGroups.push([]);}cornerGroup[i]=id;seamGroups[id].push(i);
 }
 canonical.clear();
 function exposeWound(corners){for(const index of corners)for(const corner of seamGroups[cornerGroup[index]])cutExposure.array[corner]=1;cutExposure.needsUpdate=true;}
 const original=source.geometry.index?.array.slice()||Uint32Array.from({length:geometry.attributes.position.count},(_,i)=>i);
 geometry.setIndex(new T.BufferAttribute(original.slice(),1).setUsage(T.DynamicDrawUsage));
 const mesh=source.clone(false);mesh.geometry=geometry;mesh.frustumCulled=false;
 mesh.material=Array.isArray(source.material)?source.material.map(m=>m.clone()):source.material.clone();
 for(const mat of [].concat(mesh.material)){blueInterior(mat,{woundMask:true});mat.flatShading=true;mat.needsUpdate=true;}
 source.parent.add(mesh);mesh.visible=false;
 const count=original.length/3,gone=new Uint8Array(count),areas=new Float32Array(count),head=new Uint8Array(count);
 const positions=new Float32Array(geometry.attributes.position.count*3),inside=new Uint8Array(geometry.attributes.position.count);
 const headBones=new Set();source.skeleton?.bones.forEach((bone,i)=>{if(/head|skull|face|jaw|eye/i.test(bone.name))headBones.add(i);});
 const joints=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight;
 let totalArea=0,headArea=0,remainingArea=0,remainingHead=0,remaining=count;
 function pose(){source.updateWorldMatrix(true,false);if(source.isSkinnedMesh)source.skeleton.update();for(let i=0;i<inside.length;i++){source.getVertexPosition(i,a).applyMatrix4(source.matrixWorld);a.toArray(positions,i*3);}}
 pose();
 for(let face=0;face<count;face++){
  const i=face*3,ids=[original[i],original[i+1],original[i+2]];
  a.fromArray(positions,ids[0]*3);b.fromArray(positions,ids[1]*3);c.fromArray(positions,ids[2]*3);
  const area=ab.subVectors(b,a).cross(ac.subVectors(c,a)).length()*.5;areas[face]=area;totalArea+=area;
  let headWeight=0;if(joints&&weights)for(const index of ids)for(let k=0;k<4;k++)if(headBones.has(joints.getComponent(index,k)))headWeight+=weights.getComponent(index,k)/3;
  const explicitHead=geometry.attributes.impactHead;if(explicitHead)headWeight=ids.reduce((sum,index)=>sum+explicitHead.getX(index),0)/3;head[face]=headWeight>=.5||(!explicitHead&&!headBones.size&&(a.y+b.y+c.y)/3>=1.64)?1:0;if(head[face])headArea+=area;
 }
 remainingArea=totalArea;remainingHead=headArea;
 // Conservative skinning bounds keep irrelevant body regions out of impact work.
 const chunks=[],bind=source.bindMatrix||new T.Matrix4(),vertex=new T.Vector3();
 const bindTransforms=source.skeleton?.boneInverses.map(m=>new T.Matrix4().multiplyMatrices(m,bind));
 for(let start=0;start<count;start+=256){const end=Math.min(count,start+256),boxes=new Map(),seen=new Set();
  for(let face=start;face<end;face++)for(let k=0;k<3;k++){const index=original[face*3+k];if(seen.has(index))continue;seen.add(index);
   const base=new T.Vector3().fromBufferAttribute(geometry.attributes.position,index);
   if(joints&&weights){for(let j=0;j<4;j++){if(weights.getComponent(index,j)<=0)continue;const bone=joints.getComponent(index,j);if(!boxes.has(bone))boxes.set(bone,new T.Box3());boxes.get(bone).expandByPoint(vertex.copy(base).applyMatrix4(bindTransforms[bone]));}}
   else {if(!boxes.has(-1))boxes.set(-1,new T.Box3());boxes.get(-1).expandByPoint(base);}
  }chunks.push({start,end,boxes});
 }
 const stamp=new Uint32Array(inside.length);let generation=0;
 const worldBoxes=new T.Box3(),partBox=new T.Box3(),baseMatrix=new T.Matrix4(),normal=new T.Vector3(),towardCamera=new T.Vector3(),center=new T.Vector3();
 let lastStats={candidateFaces:0,posedVertices:0,frontFaces:0,visibleFaces:0,removed:0,ms:0};
 function reindex(){geometry.index.array.set(original);geometry.index.needsUpdate=true;geometry.index.clearUpdateRanges();geometry.setDrawRange(0,original.length);geometry.boundingSphere=null;mesh.boundingSphere=null;}
 function poseVertex(index){if(stamp[index]===generation)return;stamp[index]=generation;lastStats.posedVertices++;source.getVertexPosition(index,a).applyMatrix4(source.matrixWorld);a.toArray(positions,index*3);inside[index]=0;}
 let rayFrame=null,rayTransforms=null;
 const rayBoxes=chunks.map(()=>new T.Box3()),rayBounds=new T.Box3();
 let anatomyCallback=()=>{};
 function extractDetached(ids){
  generation++;source.updateWorldMatrix(true,false);if(source.isSkinnedMesh)source.skeleton.update();const valid=[];
  for(const face of ids){if(gone[face])continue;valid.push(face);gone[face]=1;remaining--;remainingArea-=areas[face];if(head[face])remainingHead-=areas[face];const i=face*3;geometry.index.array[i+1]=geometry.index.array[i+2]=geometry.index.array[i];}
  if(!valid.length)return null;setBlueInteriorVisible(mesh.material,true);for(const face of valid)exposeWound([original[face*3],original[face*3+1],original[face*3+2]]);
  const pos=new Float32Array(valid.length*9),uvs=new Float32Array(valid.length*6),uv=geometry.attributes.uv;let offset=0;
  for(const face of valid)for(let k=0;k<3;k++){const index=original[face*3+k];poseVertex(index);a.fromArray(positions,index*3).toArray(pos,offset*3);if(uv){uvs[offset*2]=uv.getX(index);uvs[offset*2+1]=uv.getY(index);}offset++;}
  geometry.index.clearUpdateRanges();geometry.index.needsUpdate=true;geometry.boundingSphere=null;mesh.boundingSphere=null;
  const detachedGeometry=new T.BufferGeometry();detachedGeometry.setAttribute('position',new T.BufferAttribute(pos,3));detachedGeometry.setAttribute('uv',new T.BufferAttribute(uvs,2));detachedGeometry.computeBoundingBox();const origin=detachedGeometry.boundingBox.getCenter(new T.Vector3());detachedGeometry.translate(-origin.x,-origin.y,-origin.z);detachedGeometry.computeVertexNormals();detachedGeometry.computeBoundingBox();
  const material=(Array.isArray(source.material)?source.material[0]:source.material).clone();blueInterior(material);material.flatShading=true;
  const detachedMesh=new T.Mesh(detachedGeometry,material);detachedMesh.position.copy(origin);addBlueCaps(detachedMesh);return detachedMesh;
 }
 const anatomy=createAnatomy(source,original,areas,(state,components)=>{const detached=components.map(component=>extractDetached(component.faces)).filter(Boolean);anatomyCallback(state,detached);});
 return {dispose(){anatomy.dispose();mesh.removeFromParent();geometry.dispose();for(const m of [].concat(mesh.material))m.dispose();},source,mesh,count,get anatomy(){return anatomy.state;},set onAnatomyChange(callback){anatomyCallback=callback;},get stats(){return lastStats;},get remaining(){return remaining;},get area(){return totalArea;},get headArea(){return headArea;},get remainingArea(){return remainingArea;},get remainingHead(){return remainingHead;},
  reset(){setBlueInteriorVisible(mesh.material,false);anatomy.reset();cutExposure.array.fill(0);cutExposure.needsUpdate=true;gone.fill(0);remaining=count;remainingArea=totalArea;remainingHead=headArea;reindex();},
  damage(lobes,camera,{emitDebris=false}={}){const started=performance.now();generation++;lastStats={candidateFaces:0,posedVertices:0,frontFaces:0,visibleFaces:0,removed:0,ms:0};
   source.updateWorldMatrix(true,false);if(source.isSkinnedMesh)source.skeleton.update();
   const transforms=source.skeleton?.bones.map(bone=>new T.Matrix4().multiplyMatrices(source.matrixWorld,source.bindMatrixInverse).multiply(bone.matrixWorld));
   const candidates=[];
   for(const chunk of chunks){worldBoxes.makeEmpty();for(const [bone,box]of chunk.boxes)worldBoxes.union(partBox.copy(box).applyMatrix4(bone===-1?source.matrixWorld:transforms[bone]));
    if(!lobes.some(l=>l.intersectsBox?l.intersectsBox(worldBoxes):worldBoxes.distanceToPoint(l.p)<=l.r))continue;candidates.push(chunk);
   }
   const debris=[],removedFaces=[];let removed=0,minIndex=Infinity,maxIndex=-1;const uv=geometry.attributes.uv;
   for(const chunk of candidates)for(let face=chunk.start;face<chunk.end;face++){
    if(gone[face])continue;lastStats.candidateFaces++;const i=face*3,ia=original[i],ib=original[i+1],ic=original[i+2];
    poseVertex(ia);poseVertex(ib);poseVertex(ic);a.fromArray(positions,ia*3);b.fromArray(positions,ib*3);c.fromArray(positions,ic*3);
    normal.subVectors(b,a).cross(ac.subVectors(c,a));center.copy(a).add(b).add(c).multiplyScalar(1/3);towardCamera.subVectors(camera.position,center);lastStats.frontFaces++;
    if(!lobes.some(l=>l.intersectsTriangle?l.intersectsTriangle(a,b,c):(a.distanceToSquared(l.p)<l.r*l.r||b.distanceToSquared(l.p)<l.r*l.r||c.distanceToSquared(l.p)<l.r*l.r)))continue;
    lastStats.visibleFaces++;
    exposeWound([ia,ib,ic]);gone[face]=1;removedFaces.push(face);remaining--;removed++;remainingArea-=areas[face];if(head[face])remainingHead-=areas[face];
    geometry.index.array[i+1]=geometry.index.array[i+2]=geometry.index.array[i];minIndex=Math.min(minIndex,i);maxIndex=Math.max(maxIndex,i+2);
    if(!emitDebris)continue;
    const pick=removed<=1500?removed-1:Math.floor(Math.random()*removed);if(pick>=1500)continue;
    debris[pick]={position:center.clone(),vertices:[a.clone().sub(center),b.clone().sub(center),c.clone().sub(center)],uv:uv?[ia,ib,ic].map(index=>new T.Vector2().fromBufferAttribute(uv,index)):null,material:Array.isArray(source.material)?source.material[0]:source.material};
   }
   if(removed){setBlueInteriorVisible(mesh.material,true);geometry.index.clearUpdateRanges();geometry.index.addUpdateRange(minIndex,maxIndex-minIndex+1);geometry.index.needsUpdate=true;geometry.boundingSphere=null;mesh.boundingSphere=null;}
   anatomy.remove(removedFaces);lastStats.removed=removed;lastStats.ms=performance.now()-started;return {removed,debris};
  },
  // Reuse the conservative animated region bounds already used by damage.
  // Only skin vertices in regions crossed by this projectile segment.
  raycastSegment(ray,maxDistance,frame=null,radius=0){
   if(frame===null||rayFrame!==frame){
    generation++;rayFrame=frame;source.updateWorldMatrix(true,false);if(source.isSkinnedMesh)source.skeleton.update();
    rayTransforms=source.skeleton?.bones.map(bone=>new T.Matrix4().multiplyMatrices(source.matrixWorld,source.bindMatrixInverse).multiply(bone.matrixWorld));
    rayBounds.makeEmpty();
    for(let j=0;j<chunks.length;j++){
     const bounds=rayBoxes[j];bounds.makeEmpty();for(const [bone,box]of chunks[j].boxes)bounds.union(partBox.copy(box).applyMatrix4(bone===-1?source.matrixWorld:rayTransforms[bone]));rayBounds.union(bounds);
    }
   }
   worldBoxes.copy(rayBounds).expandByScalar(radius);
   if(!worldBoxes.containsPoint(ray.origin)&&(!ray.intersectBox(worldBoxes,center)||center.distanceToSquared(ray.origin)>maxDistance*maxDistance))return null;
   let nearest=maxDistance,point=null;
   for(let j=0;j<chunks.length;j++){
    const chunk=chunks[j],bounds=worldBoxes.copy(rayBoxes[j]).expandByScalar(radius);
    if(!bounds.containsPoint(ray.origin)){
     if(!ray.intersectBox(bounds,center)||center.distanceToSquared(ray.origin)>nearest*nearest)continue;
    }
    for(let face=chunk.start;face<chunk.end;face++){
     if(gone[face])continue;const i=face*3,ia=original[i],ib=original[i+1],ic=original[i+2];
     poseVertex(ia);poseVertex(ib);poseVertex(ic);
     a.fromArray(positions,ia*3);b.fromArray(positions,ib*3);c.fromArray(positions,ic*3);
     if(radius>0){const hit=sweepSphereTriangle(ray,nearest,radius,a,b,c);if(hit&&hit.distance<=nearest){nearest=hit.distance;point=hit.point;}}
     else {if(!ray.intersectTriangle(a,b,c,false,center))continue;
      const distance=center.distanceTo(ray.origin);
      if(distance>0&&distance<=nearest){nearest=distance;point=center.clone();}}
    }
   }
   return point?{point,distance:nearest}:null;
  },
  snapshot(){pose();const list=[];for(let face=0;face<count;face++){if(gone[face])continue;const ids=[original[face*3],original[face*3+1],original[face*3+2]],vertices=ids.map(index=>new T.Vector3().fromArray(positions,index*3));const uv=geometry.attributes.uv;list.push({vertices,uv:uv?ids.map(index=>new T.Vector2().fromBufferAttribute(uv,index)):null,material:Array.isArray(source.material)?source.material[0]:source.material});}return list;},
  invalidateBounds(){mesh.boundingSphere=null;}
 };
}
