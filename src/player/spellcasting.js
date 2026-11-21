import {SPELL_CONFIG,formatPercent} from '../config/spells.js';
export const BETA_DRAIN_INTERVAL=SPELL_CONFIG.beta.drainIntervalSeconds;
export const SPELL_COSTS=Object.freeze({alpha:SPELL_CONFIG.alpha.psiCost,beta:SPELL_CONFIG.beta.psiCost,gamma:SPELL_CONFIG.gamma.psiCost});
export function createSpellcasting({gamma,projectiles,psi,cameraSystem,hasMonster=()=>true,onHint=()=>{}}){
 let selected='gamma',basicAiming=false,previousView='third',held=false,wasHeld=false;
 function isAiming(){return basicAiming||gamma.isAiming;}
 function cancel(){held=false;wasHeld=false;projectiles.stopBeta();gamma.cancel();if(basicAiming)cameraSystem.setViewMode(previousView);basicAiming=false;}
 function enter(){if(!hasMonster()){onHint('Spawn a monster with Q before casting.');return false;}if(!psi.isCritical){onHint(`Casting mode requires at least ${formatPercent(SPELL_CONFIG.casting.criticalThreshold)} psi.`);return false;}if(selected==='gamma'){const entered=gamma.toggleAiming();if(!entered)onHint(`Gamma aiming requires ${formatPercent(SPELL_CONFIG.casting.criticalThreshold)} psi.`);return entered;}
  previousView=cameraSystem.viewMode;basicAiming=true;cameraSystem.setViewMode('first');return true;}
 function toggleAiming(){if(isAiming()){cancel();return false;}if(!hasMonster()||!psi.isCritical)return enter();if(psi.isRegulating)psi.cancelRegulation();return enter();}
 function select(next){if(!SPELL_COSTS[next]||selected===next)return;if(gamma.isCasting){onHint('Let Gamma finish before switching spells.');return;}
  const aiming=isAiming();cancel();selected=next;if(aiming)enter();}
 function press(){if(!hasMonster()){cancel();onHint('Spawn a monster with Q before casting.');return;}if(!psi.isCritical){cancel();onHint(`Recharge to ${formatPercent(SPELL_CONFIG.casting.criticalThreshold)} psi before firing.`);return;}held=true;if(!isAiming()){onHint('Press F to aim, then 1 Alpha / 2 Beta / 3 Gamma.');return;}
  if(selected==='alpha'){if(!projectiles.castAlpha())onHint(`Alpha needs ${formatPercent(SPELL_COSTS.alpha)} psi or is recharging.`);}
  else if(selected==='gamma'){if(!gamma.cast())onHint('Gamma needs a valid ground target and a ready charge.');}
  if(!psi.isCritical||!hasMonster())cancel();}
 function release(){held=false;projectiles.stopBeta();wasHeld=false;}
 function update(dt,active){
  if(!active||psi.isRegulating||!hasMonster()){if(isAiming())cancel();release();projectiles.update(dt,false);return;}
  if(!psi.isCritical){if(isAiming())cancel();release();projectiles.update(dt,true);return;}
  if(basicAiming)cameraSystem.setViewMode('first');
  const firing=held&&basicAiming&&selected==='beta'&&psi.isCritical;
  if(firing&&!wasHeld)projectiles.startBeta();else if(!firing&&wasHeld)projectiles.stopBeta();wasHeld=firing;
  projectiles.update(dt,true);
  if(!psi.isCritical||!hasMonster())cancel();
 }
 function ensureAiming(){if(!psi.isCritical||!hasMonster()){cancel();return enter();}return isAiming()||toggleAiming();}
 return {select,ensureAiming,toggleAiming,press,release,cancel,update,get selected(){return selected;},get isAiming(){return isAiming();}};
}
