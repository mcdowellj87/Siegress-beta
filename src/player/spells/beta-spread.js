import {SPELL_CONFIG} from '../../config/spells.js';
import * as T from 'three';
export const BETA_CONE_ANGLE = T.MathUtils.degToRad(SPELL_CONFIG.beta.spreadHalfAngleDegrees);
// Uniform solid-angle distribution: every shot starts at the muzzle and flies straight.
export function sampleBetaDirection(forward,random=Math.random){
  const cosTheta=1-random()*(1-Math.cos(BETA_CONE_ANGLE));
  const sinTheta=Math.sqrt(1-cosTheta*cosTheta),phi=random()*Math.PI*2;
  return new T.Vector3(sinTheta*Math.cos(phi),sinTheta*Math.sin(phi),cosTheta)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),forward.clone().normalize()));
}
