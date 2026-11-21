# Siegress Beta

Play: https://mcdowellj87.github.io/Siegress-beta/

GitHub Pages deploys automatically when `main` is updated.

Run with Node.js 22.12+ (`npm ci`, then `npm run dev -- --port 5187`).

## Psychic strikes

A living loaded monster and at least 60% psi are required to enter aiming mode or fire any spell. Casting mode closes immediately if either condition stops being true. Beta stops emitting as soon as psi drops below this threshold. F enters/leaves aiming mode. Select Alpha, Beta, or Gamma with 1, 2, or 3; Space fires the selected spell. Hold Space for Beta. There are no direct spell shortcuts. Press Q to restore and spawn a fresh Muffin Man about six meters ahead on nearby dry ground for testing, and automatically enter casting mode when psi is critical.

- Alpha: fractal Cherenkov orb; 10% psi per launch, 0.5-second cooldown, 0.12-radius localized chunk. Each ordinary damaging hit contributes 25% lethal damage (one-half of Gamma). All 21 solid orbs participate in collision.
- Beta: cone-spread 3D chevrons, 10 per second with an 8-meter maximum range; 2.5% psi per 500 ms of cumulative held firing, 0.07 puncture radius. Firing stops when psi is insufficient.
- Gamma: existing lightning attack, timing, cooldown, critical-charge requirement and 40% discharge-on-hit behavior.

Muffin Man retains the optimized torso-linked skeleton and painted texture. Damage removes real animated triangles; bone regions and connectivity determine severed parts. Head/leg loss is fatal. Beta-only damage requires 10% original surface-area loss; Alpha contributes fixed strike damage; Gamma contributes 50% per successful hit. Mixed spell damage combines toward the same lethal budget. Resummoning and respawning restore the original mesh. Gamma retains its existing two-hit kill rule.

Xbox-style controller: X aims, right bumper cycles spells, A fires (hold for Beta), Y regulates, B exits aiming. WASD / Shift movement and R regulation are unchanged.

`npm run build` builds the browser version; `npm run desktop:build` builds the desktop version. See DESKTOP.md for packaging.

## Editing spell balance

Edit `src/config/spells.json` to tune spell costs, damage, radii, range, projectile speed, spread, firing rate, cooldowns, Gamma timings, the critical threshold, and starting psi. Alpha, Beta, and Gamma have independent values.

Psi/damage fractions use 0–1 (`0.10` means 10%). Times are seconds; range, speed and radii use game world units except Gamma's existing scaled `maxRangeMeters`. Beta's `psiCost` is charged once per `drainIntervalSeconds`, not per projectile. `damageFraction` is damage per ordinary connected strike; Beta instead uses `surfaceLossToKill`.

The local development server reloads when the JSON changes. Rebuild browser/desktop distributions after edits intended for those builds. The HUD reads the same JSON. Invalid values are reported at startup.
