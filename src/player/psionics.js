import {SPELL_CONFIG} from '../config/spells.js';
const DEFAULT_THRESHOLD = SPELL_CONFIG.casting.criticalThreshold;
const DEFAULT_FILL_SECONDS = SPELL_CONFIG.casting.psiFillSeconds;
const DEFAULT_REGULATION_SECONDS = SPELL_CONFIG.casting.regulationSeconds;

export function createPsionicSystem({
  rootEl,
  fillEl,
  valueEl,
  cameraSystem,
  monsterSystem,
  threshold = DEFAULT_THRESHOLD,
  startingCriticality = 0,
  fillSeconds = DEFAULT_FILL_SECONDS,
  regulationSeconds = DEFAULT_REGULATION_SECONDS
}) {
  let godMode = false;
  const initialCriticality = Math.max(0, Math.min(1, Number(startingCriticality) || 0));
  let criticality = initialCriticality;
  let regulating = false;
  let regulationTimer = 0;
  let regulationStartCriticality = 0;

  function render() {
    const percent = Math.round(criticality * 100);
    rootEl.style.setProperty('--psionic-level', `${percent}%`);
    rootEl.style.setProperty('--psionic-threshold', `${threshold * 100}%`);
    rootEl.classList.toggle('is-critical', criticality >= threshold);
    rootEl.classList.toggle('is-overloading', criticality >= 0.90);
    rootEl.classList.toggle('is-regulating', regulating);
    fillEl.style.width = `${percent}%`;
    valueEl.textContent = `${percent}`;
    rootEl.setAttribute('aria-valuenow', String(percent));
  }

  function setCriticality(value) {
    if (godMode) { criticality = threshold; render(); return; }
    criticality = Math.max(0, Math.min(1, Number(value) || 0));
    render();
  }

  function startRegulation() {
    if (godMode || regulating || criticality <= 0.005) return false;
    regulating = true;
    regulationTimer = regulationSeconds;
    regulationStartCriticality = criticality;
    monsterSystem.beginMushroomAmbush();
    cameraSystem.setViewMode('third');
    render();
    return true;
  }

  function toggleRegulation() {
    if (regulating) {
      cancelRegulation();
      return false;
    }
    return startRegulation();
  }

  function finishRegulation({ restoreView = true } = {}) {
    if (!regulating) return;
    regulating = false;
    regulationTimer = 0;
    criticality = 0;
    if (restoreView) cameraSystem.setViewMode('third');
    render();
  }

  function cancelRegulation() {
    if (!regulating) return;
    regulating = false;
    regulationTimer = 0;
    monsterSystem.setMushroomLureActive(false);
    cameraSystem.setViewMode('third');
    render();
  }

  function reset() {
    cancelRegulation();
    monsterSystem.setMushroomLureActive(false);
    criticality = godMode ? threshold : initialCriticality;
    render();
  }

  function update(dt, active) {
    if (godMode) { criticality = threshold; render(); return; }
    if (regulating) {
      cameraSystem.setViewMode('third');
      regulationTimer -= dt;
      const remaining = Math.max(0, regulationTimer / regulationSeconds);
      criticality = regulationStartCriticality * remaining;
      if (regulationTimer <= 0) finishRegulation();
      else render();
    } else if (active) {
      criticality = Math.min(1, criticality + dt / fillSeconds);
      render();
    }
  }

  function getSpeedMultiplier() {
    return 1;
  }

  render();

  return {
    update,
    toggleGodMode() {
      cancelRegulation();
      godMode = !godMode;
        if (godMode) criticality = threshold;
      render();
      return godMode;
    },
    get isGodMode() { return godMode; },
    reset,
    cancelRegulation,
    startRegulation,
    toggleRegulation,
    setCriticality,
    spendPsi(amount) {
      if(regulating||!Number.isFinite(amount)||amount<=0)return false;
      if(godMode)return true;
      if(criticality+1e-9<threshold||criticality+1e-9<amount)return false;
      criticality=Math.max(0,criticality-amount);render();return true;
    },
    dischargeStrike() {
      setCriticality(criticality - SPELL_CONFIG.gamma.psiCost);
    },
    get canCastStrike() { return godMode || criticality + 1e-9 >= threshold; },
    get criticality() {
      return criticality;
    },
    get isCritical() {
      return criticality + 1e-9 >= threshold;
    },
    get isRegulating() {
      return regulating;
    },
    get speedMultiplier() {
      return getSpeedMultiplier();
    }
  };
}
