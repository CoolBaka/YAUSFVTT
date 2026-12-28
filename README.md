# YAUS — Yet Another Universal System

A beta-stage 2d6 system for Foundry VTT 14.371.

## YAUS 0.16.2

- **Professional skills** in Case File show the full label beneath the skill name. The effect cog stays beside the name, leaving the level, modifiers and warnings clear.
- **Case File actor sheets** still open at 780 × 760 px. The minimum size is 700 × 560 px when space permits. On smaller screens the sheet adapts to the available space.
- Long equipped weapon names wrap, and the portrait stays clear of the character name during resizing. Classic is unchanged.

Back up the world before updating. Reload all connected clients after installation.

## YAUS 0.16.1

- **Case File** is the default world interface for character sheets, the action overlay, battlefield, roll dialogs and chat cards. The GM can choose **Classic** under **Configure YAUS → Interface style (world)**. Saved style selections, colors and actor overrides are preserved.
- **HP, Stress and custom resources** can be changed on the Case File sheet and action overlay by clicking a point. Click the last filled point to lower the value by one. An uncapped resource shows an extra empty point for adding one. You can also type a number. Classic keeps its overlay − and + buttons.
- **Fate stars** in the Case File action overlay open the spending dialog. Click a filled or empty star to review spending options. Cancelling leaves your balance unchanged.

## YAUS 0.16.0

- **Case File** introduced a world interface with a Field Notes color preset and separate appearance settings for Classic and Case File.
- **Fate** opens the spending dialog when you click its label or number in the action overlay. Shift-click the current number to edit it directly. Unnamed NPCs hide Fate on the sheet and overlay. Their saved values and reroll rules stay intact.
- **Battlefield** selection and damage track individual unlinked tokens. Attack previews update when targets move, and hidden or secret tokens stay out of player controls. Bar Brawl users get a short wait for newly placed tokens to draw before combatant creation.
- **Dice So Nice** attacks wait for dice to land before applying damage. Rerolls keep the original audience and respect edit permissions. Damage against unowned targets waits for GM approval.

## YAUS 0.15.2

- New YAUS chat cards use Foundry’s selected visibility mode. Rerolls keep the original audience.
- Roll previews show a single sign for each bonus or penalty, including negative totals.
- Injury explanations use the full card width, with the temporary injury button below.
- Observers see portraits and token art at full brightness. Only users with edit access can change them.

## YAUS 0.15.1

Fixes Foundry's FILE_ENDED error during installation of 0.15.0. Gameplay is unchanged.

## YAUS 0.15.0

- Ordinary attacks matching Defense deal half damage, rounded down per target after damage modifiers. Separate effects still apply. Critical results keep priority.
- Initiative ties favor PCs, then higher effective AGI between PCs. Equal PCs use their randomly assigned combatant IDs as a stable draw shared by all clients.
- The sheet shows both injury thresholds. By default, damage above ¼ max HP calls for STR against 8 + damage. Above ½ max HP, injury is automatic. Both thresholds support independent world settings. Fixed thresholds are inclusive. The existing threshold controls automatic injuries.
- Stress penalties start above the rounded-down threshold.
- English and Russian cards explain dice totals, tied hits, zero damage, critical outcomes and injury checks. Injury checks are rolled manually.
- Fixed npm test on Node 24.

Foundry VTT 14. Install using the existing system manifest. Back up your world before upgrading.

## Development

```powershell
npm test
```

Run `node tools/package.mjs` after committing the version bump to build the ZIP and manifest from HEAD. A plain Git commit archive can include a comment too long for Foundry to read.

The implementation contract and acceptance criteria are in [DESIGN.md](DESIGN.md).

## Features

- Character and NPC sheets.
- Four stable base parameters plus GM-defined additional parameters.
- Character creation points, confirmation, EXP advancement, and refunds.
- Free-form ordinary/professional skills, features, and equipment.
- NPC and Unnamed NPC parameter and skill changes are free and do not consume EXP.
- Configurable default skills for Melee, Ranged, Fists, and Dodge attacks.
- Natural base attack for NPCs and Unnamed NPCs, configurable globally and bulk-applied to existing actors.
- Drag-handle ordering for skills, features, resources, equipped items, and custom attacks.
- Skills can display as compact cards or a two-column inventory-style list, with per-actor overrides.
- Bulk-add missing default skills to all player characters or NPCs without duplicates.
- GMs can rename base skills on individual actor sheets and bulk-apply current default skill names to all characters and NPCs.
- Custom 2d6 rolls with face mapping, critical results, modifiers, and optional difficulty.
- Critical hits on weapons and natural attacks can add on-hit effects, double damage, or add a crit-only damage formula; re-rolls update critical damage and effects.
- Attack rolls accept an optional additional damage formula such as `d12+2`, `1d6+2`, or `4+2d6`.
- Re-rolls revert the actual applied damage, healing, resources, critical EXP, and time changes before applying the new result; re-roll costs are kept.
- Multi-range battlefield attacks share one dice result but calculate each target's own range modifier, total, hit/miss, and on-hit effects.
- Damage against targets the player cannot update is queued on the chat card with a GM-only **Apply damage and effects** button.
- Pending damage application and re-rolls share a per-message lock; recovery rollback is routed through the active GM.
- Per-level skill and feature mechanical changes use stored levels; linked item/resource quantities stay in sync.
- On-hit and on-being-hit mechanical changes for damage, HP, and Stress.
- Skill maximum limits and effective-level changes with separate roll and advancement values.
- Resource maximums can use fixed values, parameter values, or skill levels.
- Battlefield with floating, fixed, and pinned modes plus Foundry Combat integration.
- Players can move their own battlefield tokens between fields with the left/right arrow keys.
- Character action overlay with resource fill bars, quick resource controls, and script-hotbar switching.
- Action overlay quick-roll icon buttons: a two-die mapped 2d6 roll and a single-die raw 1d6 roll beside **Default roll**.
- Action overlay shield toggle applies the Dodge skill to Defense, adds a Dodging token status, and warns on attack rolls while active.
- Temporary-feature icons, injury quick-create, and optional high-stress token markers.
- Inventory transfer, world items, and item/resource conversion.
- Unnamed NPC actor type with the same NPC features and unlinked tokens by default.
- Unnamed NPCs never gain critical success or critical failure EXP.
- GM-only actor type switching from the vanilla sheet configuration dialog (Player Character, NPC, Unnamed NPC).
- Observer permissions can browse the Main, Inventory, Resources, and Biography tabs without edit controls.
- NPC Weak/Normal/Strong random generation.
- Native portrait and token artwork fields.
- Token HUD Wildcard integration: cycle wildcard token images from the character sheet and action overlay, and apply the selected image to the character's tokens on the current scene.
- Optional Phase Clock integration: time-changing non-attack rolls, time-based natural resource replenishment, and YAUS color presets in the Phase Clock theme list.
- Optional Bar Brawl token resource integration.
- Token names default to actor sheet names, with GM bulk-force controls for player characters and NPCs.
- Per-actor and global appearance settings.
- English and Russian localization.

## Installation during development

The repository can be linked or copied into Foundry's `Data/systems/yaus` directory.

## Installation through Foundry

Use this manifest URL in Foundry's **Install System** dialog:

```text
https://raw.githubusercontent.com/CoolBaka/YAUSFVTT/main/system.json
```

The latest packaged release can also be installed from:

```text
https://github.com/CoolBaka/YAUSFVTT/releases/latest/download/system.json
```

Do not use the GitHub repository page or the `blob` URL as the manifest URL;
those return HTML instead of JSON.
