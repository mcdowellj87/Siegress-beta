# Siegress Beta

Run with Node.js 22.12+ (`npm ci`, then `npm run dev -- --port 5187`).

## Psychic strikes

At least 60% psi is required to enter spell mode or cast. Beta is selected by default. Left-click enters spell mode and casts; hold the button to stream Beta. Scroll up or down to enter spell mode and cycle Alpha, Beta, and Gamma. The HUD highlights the selected spell and shows readiness and energy costs. Combat stays in third person. Left-click casts and scroll selects spells; there is no F mode toggle. Space and 1/2/3 remain alternate casting/selection controls. Casting stops when psi falls below the threshold. Press Q to restore and spawn a fresh Muffin Man for testing.

- Alpha: fractal Cherenkov orb; 10% psi per launch, 0.5-second cooldown, 0.12-radius localized chunk. Each ordinary damaging hit contributes 25% lethal damage (one-half of Gamma). All 21 solid orbs participate in collision.
- Beta: cone-spread 3D chevrons, 10 per second with an 8-meter maximum range; 2.5% psi per 500 ms of cumulative held firing, 0.07 puncture radius. Firing stops when psi is insufficient.
- Gamma: existing lightning attack, timing, cooldown, critical-charge requirement and 40% discharge-on-hit behavior.

Muffin Man retains the optimized torso-linked skeleton and painted texture. Damage removes real animated triangles; bone regions and connectivity determine severed parts. Head/leg loss is fatal. Beta-only damage requires 10% original surface-area loss; Alpha contributes fixed strike damage; Gamma contributes 50% per successful hit. Mixed spell damage combines toward the same lethal budget. Resummoning and respawning restore the original mesh. Gamma retains its existing two-hit kill rule.

Xbox-style controller: right bumper cycles spells, A fires (hold for Beta), Y regulates, B exits aiming. WASD / Shift movement and R regulation are unchanged.

`npm run build` builds the browser version; `npm run desktop:build` builds the desktop version. See DESKTOP.md for packaging.

## Editing spell balance

Edit `src/config/spells.json` to tune spell costs, damage, radii, range, projectile speed, spread, firing rate, cooldowns, Gamma timings, the critical threshold, and starting psi. Alpha, Beta, and Gamma have independent values.

Psi/damage fractions use 0–1 (`0.10` means 10%). Times are seconds; range, speed and radii use game world units except Gamma's existing scaled `maxRangeMeters`. Beta's `psiCost` is charged once per `drainIntervalSeconds`, not per projectile. `damageFraction` is damage per ordinary connected strike; Beta instead uses `surfaceLossToKill`.

The local development server reloads when the JSON changes. Rebuild browser/desktop distributions after edits intended for those builds. The HUD reads the same JSON. Invalid values are reported at startup.

Spell selection remains available while sprinting and recharging, including Shift-wheel scrolling. Successful casting summons Muffin Man only when absent or farther than 50 meters away. A nearby living monster keeps its position and damage; bringing a distant monster back preserves its damage. Death blocks summons for 30 seconds; expiration alone does not respawn him. Regulation also respects that cooldown.
