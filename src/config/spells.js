import raw from './spells.json' with { type: 'json' };
const REQUIRED_STATS={"casting":["criticalThreshold","startingPsi","psiFillSeconds","regulationSeconds","aimDistance","legacySurfaceLossLimit"],"alpha":["psiCost","damageFraction","damageRadius","cooldownSeconds","projectileSpeed","range","orbRadius","maxActiveProjectiles"],"beta":["psiCost","drainIntervalSeconds","shotsPerSecond","projectileSpeed","range","spreadHalfAngleDegrees","damageRadius","surfaceLossToKill"],"gamma":["psiCost","damageFraction","cooldownSeconds","maxRangeMeters","effectScaleMultiplier","impactRadiusMultiplier","releaseDelaySeconds","impactDelaySeconds","durationSeconds","arcVisibleSeconds"]};
export function validateSpellConfig(config){
 for(const section of ['casting','alpha','beta','gamma']){
  if(!config[section]||typeof config[section]!=='object')throw new Error(`Missing spell config section: ${section}`);
  for(const key of REQUIRED_STATS[section]){
   const value=config[section][key],allowZero=key==='startingPsi'||key==='spreadHalfAngleDegrees';
   if(typeof value!=='number'||!Number.isFinite(value)||(allowZero?value<0:value<=0))throw new Error(`Invalid spell stat ${section}.${key}: expected a valid ${allowZero?'nonnegative':'positive'} number`);
   if((/Fraction|Threshold|Psi$|Cost$|surfaceLossToKill|legacySurfaceLossLimit/.test(key))&&value>1)throw new Error(`Invalid spell stat ${section}.${key}: use a fraction between 0 and 1`);
  }
 }
 if(config.beta.spreadHalfAngleDegrees>=90)throw new Error('Beta spreadHalfAngleDegrees must be below 90');
 if(!Number.isInteger(config.alpha.maxActiveProjectiles))throw new Error('Alpha maxActiveProjectiles must be an integer');
 if(config.gamma.impactDelaySeconds<config.gamma.releaseDelaySeconds||config.gamma.durationSeconds<=config.gamma.impactDelaySeconds)throw new Error('Gamma timing must release, impact, then finish');
 return config;
}
function freeze(value){for(const child of Object.values(value))if(child&&typeof child==='object')freeze(child);return Object.freeze(value);}
export const SPELL_CONFIG=freeze(validateSpellConfig(raw));
export const formatPercent=value=>`${Number((value*100).toFixed(2))}%`;
