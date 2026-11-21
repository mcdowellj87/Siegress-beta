import {SPELL_CONFIG} from '../../config/spells.js';
import * as T from 'three';
import {makeAnomalyGlowTexture,CHERENKOV_BLUE} from '../../world/anomalyGlow.js';

// Tetrahedral satellites maximize equal angular separation in three dimensions.
const tetrahedron = [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]];
export const ALPHA_CORE_RADIUS=SPELL_CONFIG.alpha.orbRadius;
export function createAlphaOrb({radius=ALPHA_CORE_RADIUS}={}) {
  const root=new T.Group(),geometry=new T.SphereGeometry(1,16,12);
  const core=new T.MeshBasicMaterial({color:CHERENKOV_BLUE,toneMapped:false,fog:false});
  const texture=makeAnomalyGlowTexture();
  const halo=new T.SpriteMaterial({map:texture,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false});
  const pivots=[],collisionSpheres=[];
  function cluster(parent,r,depth,seed){
    const sphere=new T.Mesh(geometry,core);sphere.scale.setScalar(r);parent.add(sphere);collisionSpheres.push({mesh:sphere,radius:r});
    const glow=new T.Sprite(halo);glow.scale.set(r*4,r*4,1);parent.add(glow);
    if(depth===2)return;
    const orbit=new T.Group();orbit.rotation.set(.65+seed*.37,.3+seed*.51,.4);parent.add(orbit);
    pivots.push({orbit,rate:(depth? -1.8:1.1),phase:seed});
    for(let i=0;i<4;i++){
      const child=new T.Group();
      child.position.fromArray(tetrahedron[i]).normalize().multiplyScalar(r*1.12);
      orbit.add(child);cluster(child,r*.42,depth+1,seed+i+1);
    }
  }
  cluster(root,radius,0,0);
  return {root,orbCount:21,collisionEnvelope:radius*(1.12+1.12*.42+.42*.42),getCollisionSpheres(){root.updateWorldMatrix(true,true);return collisionSpheres.map(s=>({center:new T.Vector3().setFromMatrixPosition(s.mesh.matrixWorld),radius:s.radius}));},update(dt){for(const p of pivots)p.orbit.rotation.y+=p.rate*dt;root.rotation.z+=dt*.35;},dispose(){root.removeFromParent();geometry.dispose();core.dispose();halo.dispose();texture.dispose();}};
}
