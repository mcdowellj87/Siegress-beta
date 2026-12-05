import * as T from './vendor/three.module.js';
import {MIN_SIZE} from './model.js';
export function uniformScaleMeshes(meshes,center,factor){
 if(!Number.isFinite(factor)||factor<=0)throw Error('Scale must be a positive number.');
 const smallest=Math.min(...meshes.flatMap(m=>m.scale.toArray()));
 const applied=Math.max(factor,MIN_SIZE*(1+1e-10)/smallest);
 for(const m of meshes){m.position.sub(center).multiplyScalar(applied).add(center);m.scale.multiplyScalar(applied);}
 return applied;
}
export function applyRigidSelectionDelta(meshes,previous,next){const delta=new T.Matrix4().multiplyMatrices(next,previous.clone().invert());for(const m of meshes){m.updateMatrix();m.applyMatrix4(delta);}}
