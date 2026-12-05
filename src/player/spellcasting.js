import {SPELL_CONFIG,formatPercent} from '../config/spells.js';
export const BETA_DRAIN_INTERVAL=SPELL_CONFIG.beta.drainIntervalSeconds;
export const SPELL_COSTS=Object.freeze({alpha:SPELL_CONFIG.alpha.psiCost,beta:SPELL_CONFIG.beta.psiCost,gamma:SPELL_CONFIG.gamma.psiCost});
export const SPELL_ORDER=Object.freeze(['alpha','beta','gamma']);
export function createSpellcasting({gamma,projectiles,psi,cameraSystem,onHint=()=>{},onCast=()=>{}}){
 let selected='beta',basicAiming=false,previousView='third',held=false,wasHeld=false;
 function isAiming(){return basicAiming||gamma.isAiming;}
 function cancel(){held=false;wasHeld=false;projectiles.stopBeta();gamma.cancel();if(basicAiming)cameraSystem.setViewMode(previousView);basicAiming=false;}
 function ready(){if(psi.isCritical)return true;cancel();onHint(`Recharge to ${formatPercent(SPELL_CONFIG.casting.criticalThreshold)} energy to cast.`);return false;}
 function enter(){if(!ready())return false;if(psi.isRegulating)psi.cancelRegulation?.();if(selected==='gamma')return !!gamma.toggleAiming();previousView=cameraSystem.viewMode;basicAiming=true;cameraSystem.setViewMode('first');return true;}
 function ensureAiming(){return ready()&&(isAiming()||enter());}
 function toggleAiming(){if(isAiming()){cancel();return false;}return ensureAiming();}
 function select(next){if(!Object.hasOwn(SPELL_COSTS,next))return false;if(selected===next)return true;if(gamma.isCasting){onHint('Let Gamma finish before switching spells.');return false;}const aiming=isAiming();cancel();selected=next;if(aiming)enter();return true;}
 function cycle(direction=1){const index=SPELL_ORDER.indexOf(selected),next=SPELL_ORDER[(index+(direction<0?-1:1)+SPELL_ORDER.length)%SPELL_ORDER.length];if(!select(next))return false;if(psi.isCritical)ensureAiming();return true;}
 function press(){if(!ensureAiming())return false;held=true;if(selected==='alpha'){if(projectiles.castAlpha())onCast('alpha');else onHint(`Alpha needs ${formatPercent(SPELL_COSTS.alpha)} energy or is recharging.`);}else if(selected==='gamma'){if(gamma.cast())onCast('gamma');else onHint('Gamma needs a valid ground target and a ready charge.');}if(!psi.isCritical)cancel();return true;}
 function release(){held=false;projectiles.stopBeta();wasHeld=false;}
 function update(dt,active){if(!active||psi.isRegulating){if(isAiming())cancel();release();projectiles.update(dt,false);return;}if(!psi.isCritical){if(isAiming())cancel();release();projectiles.update(dt,true);return;}if(basicAiming)cameraSystem.setViewMode('first');const firing=held&&basicAiming&&selected==='beta'&&psi.isCritical;if(firing&&!wasHeld){projectiles.startBeta();onCast('beta');}else if(!firing&&wasHeld)projectiles.stopBeta();wasHeld=firing;projectiles.update(dt,true);if(!psi.isCritical)cancel();}
 return {select,cycle,ensureAiming,toggleAiming,press,release,cancel,update,get selected(){return selected;},get isAiming(){return isAiming();}};
}
