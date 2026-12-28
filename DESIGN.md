# YAUS — Yet Another Universal System

Design and implementation contract for the YAUS beta.

| Field | Value |
| --- | --- |
| System ID | `yaus` |
| Display name | Yet Another Universal System |
| Target | Foundry VTT **14.371 Stable**, generation 14 |
| Rules source | `S:\FVTT\Abyss 2d6 System.txt` |
| Languages | English (`en`), Russian (`ru`) |
| Current release | 0.16.2 beta |
| Design status | Beta testing and 1.0 stabilization |
| Repository | Local Git repository rooted at `S:\FVTT\YAUS` |

## 0.9.9 Release

Implemented in 0.9.9:

- **Parameter limit.** Add a world Parameter Limit setting (default `8`). Base
  parameters may be advanced above `6` with EXP up to the limit; character
  creation remains capped at `6`. The settings parameter table shows the
  effective limit. Additional parameters keep their configured maximum, capped
  by the world limit.
- **Boss NPC randomization.** NPCs have a per-actor **Boss - up to max
  parameter** checkbox (default off). When enabled, NPC randomization may
  allocate base parameters up to the world Parameter Limit; otherwise the normal
  cap of `6` applies.
- **Fate rerolls.** Roll result cards have a **Re-roll** button. The reroll
  window lets the owner or GM spend a chosen resource (Fate by default, amount
  `1`) and reroll the first, second, or both dice. Parameter and skill are
  locked to the original roll. The card records **Re-rolled with [resource]**
  and supports repeated rerolls.
- **Fate spending.** Fate is the first header resource. Owners and GMs can
  refill it by `1` with the header `+` button. Clicking Fate opens the Fate
  spending window with resource, amount, description, and **Escape Death** /
  **Complete check** presets. Spending deducts the resource and posts a chat
  message in the form `[Actor] used [amount] of [resource] to:` followed by the
  description. The window uses the actor's sheet theme.
- **Fate penalty.** World setting: **-1 always** or **progressive**. While
  current Fate is below `3`, rolls take `-1` or the missing-Fate penalty
  respectively. Only the first three Fate points count, so extra maximum Fate
  above `3` never increases the penalty.
- **Injury warnings.** Separate check and automatic thresholds use strict
  fractional comparisons or inclusive fixed values. The sheet displays the
  first triggering damage values. Automatic injury takes priority.
- **Stress warnings and penalty.** World settings for stress threshold (`1/2`
  or `3/4`, rounded down) and stress penalty (default `2`). Current Stress over
  the threshold applies the penalty to rolls. The character sheet shows a
  yellow warning icon after Stress with the threshold/penalty message; over
  `100%` shows a red icon and GM-control message. The action overlay uses the
  same yellow/red treatment on the STRESS label.
- **Critical EXP.** World settings for EXP on critical success, EXP on critical
  failure, and the cooldown before the same character can receive critical EXP
  again (minutes). Critical rolls automatically award EXP, and the roll card
  shows `Got N EXP!` (or a recently-claimed note). Re-rolling a roll refunds any
  EXP it granted; if the actor no longer has enough EXP, a System chat warning
  is posted. Critical success and critical failure cooldowns are tracked
  separately.
- **Roll result mechanical changes.** Skills, features, and equipped items can
  add a **Roll result** mechanical change. Its value is added to all YAUS roll
  totals.


## 0.9.10 Release

Implemented in 0.9.10:

- **Bar Brawl integration.** When the Bar Brawl module is active, the system
  settings include a **Bar Brawl Integration** menu with separate **Player
  default token** and **NPC default token** sections. Each section exposes both
  the native token resource settings (display bars, bar 1 attribute, bar 2
  attribute) and the full Bar Brawl resource-bar configuration.
- **Token presets.** **Save** stores the section as the preset for newly created
  actors of that type. **Apply to existing** applies the current section to every
  existing actor of that type and to placed tokens on the active scene.
- **Discoverable resource bars.** HP, Stress, Fate, and custom resources are
  available as token bar attributes. HP and Stress expose derived maxima, Fate
  exposes its current/max pair, and custom resources expose both bar and value
  paths.
- **Linked actor data.** New prototype tokens default to **Link Actor Data**,
  and existing YAUS prototype tokens are migrated to linked actor data.


## 0.9.11 Release

Implemented in 0.9.11:

- **Readable skill names.** Skill names are left-aligned and wrap instead of
  being clipped in the center of the card.
- **Per-level skill effects.** Skill mechanical changes have a **per level**
  checkbox. Per-level effects multiply their value by the skill level, so
  Endurance 5 with `+1 Max HP (per level)` grants `+5 Max HP`. The built-in
  Endurance skill is migrated to this behavior once per world.
- **Linked item resources.** The item viewer's conversion dialog offers
  **Linked**, which creates or updates an ordinary resource linked to the item
  without deleting it. Item quantity and resource value stay synchronized in
  both directions, and zero quantities do not delete either side.
- **Effect source modifiers.** The **Resources & Modifiers** panel shows a
  read-only modifier chip left of each manual modifier input. The chip totals
  skill, feature, and equipped-item effects; hovering lists each source.
- **Collapsible panels.** The Features and Equipped items & attacks panels have
  minimize/expand buttons left of their Add buttons.
- **Inline resource editing.** Inline custom-resource value/max edits now use
  the resource update service so linked quantities and array data stay valid.


## 0.9.12 Release

Implemented in 0.9.12:

- **Pinned battlefield.** The battlefield header has a pin button before the
  close button. Pinning converts the panel into a map-anchored, movable canvas
  overlay with the same contents and functionality. The close button is hidden
  while pinned. Panning or zooming the canvas moves the pinned overlay with the
  map for each client. The GM can drag the pinned overlay to change its shared
  map position.
- **Pinned lifecycle.** Pinning is shared through the scene battlefield state,
  reveals the battlefield to all clients, and persists across reloads. Unpinning
  restores the floating window and its screen position. Stopping the battlefield
  from the Battle scene control still deletes it, ends the battle, and resets the
  pinned state.
- **Fixed battlefield default.** The global Battlefield setting offers
  **Floating** and **Fixed** display and defaults to **Fixed**. Fixed docks the
  panel directly above the actor action overlay with an 8px gap, matches its
  width and the action overlay colors, cannot be dragged, and has no pin or
  close buttons.
- **Battlefield minimize.** The fixed battlefield can be minimized by any user.
  While minimized it shows **Battlefield minimized - battle is still ongoing**
  and restores when clicked.
- **Battlefield visibility.** Opening the battlefield reveals it to every
  client, including users who previously closed it.
- **End battle confirmation.** Closing an active battlefield from the Battle
  scene control asks **Are you sure you want to end battle?** first. Confirming
  clears every battlefield slot, removes the overlay for all players, resets
  initialization and pinned state, and deletes the Combat created by the
  battlefield.

## 0.9.13 Release

Implemented in 0.9.13:

- **Inventory auto-sorting and reordering.** The inventory header has an
  **Auto-sorting** button. It sorts weapons, armor, clothing, then misc, and
  sorts alphabetically within each type. Dragging an item by its inventory grip
  reorders the actor's own items and persists the new order.
- **Charsheet and settings readability.** Actor-sheet form fields use the actor
  theme colors, base skill table actions align with their rows, and the global
  settings **Save** button uses the Roll button text color.
- **Manual stat modifiers.** Blank modifier inputs persist as `0`, mechanical
  effects never overwrite the manual value, the read-only chip shows the
  combined mechanical and manual total, and derived stats use that combined
  value.
- **Sheet form reliability.** Removed the duplicate Fate value form field and
  normalized empty or invalid numeric inputs before validation.
- **White theme readability.** Actor action overlay HP/Stress labels, max
  values, and actor name use the action overlay theme text colors. Fixed
  battlefield headings, token names, hints, and empty-slot text use the same
  theme text colors instead of hardcoded light text.
- **Dialog text colors.** Fate spending uses the Roll button text color, and
  item range-modifier labels and hints use the dialog theme text color.

## 0.9.14 Release

Implemented in 0.9.14:

- **Name field background.** Character and player name fields have a dedicated
  background color option in global and per-actor appearance settings. Every
  built-in preset defines a readable value.
- **Additional parameter header.** Additional parameters in the character header
  no longer use a distinct dashed border and match default parameters.
- **Attack names on chat cards.** Weapon, natural attack, and Fists names appear
  in large text below the actor header and survive re-rolls.
- **Damage re-roll.** Attack re-roll dialogs include a separate **Re-roll
  damage** checkbox. The card and target damage display update when damage is
  re-rolled.
- **Re-roll history.** Each re-roll row lists the new result of every re-rolled
  die, for example `Re-rolled with Fate, new roll: 4`.
- **Re-roll Fate timing.** Re-roll penalties are calculated before spending the
  re-roll resource, so a re-roll does not create its own Fate penalty.
- **Chat message customization.** Global chat settings cover font, inner card
  background and opacity, Foundry wrapper background and opacity, border color,
  and primary, secondary, header, accent, positive, and negative text colors.
- **Chat wrapper theming.** The Foundry chat message wrapper uses the configured
  theme for normal messages, including player messages. Whisper, blind, and
  emote messages retain Foundry's special styling.
- **Dark default chat theme.** The **Default (Dark Transparent)** chat theme now
  uses dark, translucent colors consistent with the other menus. Every built-in
  preset includes chat and wrapper colors.

## 0.9.15 Release

Implemented in 0.9.15:

- **Configurable professional skill limit.** Added the world setting **Maximum
  professional skills on start** (default `2`, range `0–99`). Character-creation
  controls, confirmation, and advancement services use it. The professional
  skill counter is shown only while character creation is unconfirmed.
- **Critical attack resolution.** A critical success always hits and a critical
  failure always misses, regardless of the target's Defense. Attack cards show
  the critical outcome above the target results.
- **CQB default for attacks without a range table.** Attack dialogs without an
  enabled range table start at CQB; weapons and attacks with an enabled range
  table still start at Normal.
- **Critical EXP re-roll fix.** Re-rolling a critical refunds its EXP and clears
  only that critical type's cooldown, so a new critical success or critical
  failure can earn EXP again in the same session. Critical success and critical
  failure cooldowns remain independent.
- **Dice So Nice integration.** When Dice So Nice is active, newly posted rolls
  use its dice and the chat card stays hidden until the animation finishes.
  Attack dice animate before damage dice. Re-rolls explicitly wait for the newly
  rolled dice to land before updating the card, showing only the re-rolled dice.
  The system falls back to normal chat behavior when the module is inactive,
  disabled, or fails to animate.
- **Dialog and Cream theme readability.** Roll-dialog secondary labels use the
  dialog text color, and range/melee warnings use the dialog negative color.
  Dialog positive and negative colors follow the active theme.

## 0.9.16 Release

Implemented in 0.9.16:

- **Biography HTML and legacy placeholders.** The biography tab renders safe
  Foundry HTML and resolves legacy Simple Worldbuilding placeholders
  (`{{@d.*}}` and `{{@custom.*}}`) for display. Unknown placeholders are left
  untouched, and the stored biography source is never rewritten.
- **Token HUD Wildcard integration.** When the Token HUD Wildcard module is
  active and the prototype token uses a wildcard path, the character sheet and
  action overlay show previous/next controls for cycling the character's token
  images. The selected image is used by new and re-rolled YAUS chat cards.
  Cycling updates only the module's `default` flag; the wildcard path and other
  module flags remain unchanged.
- **Custom attack range tables.** Custom attack creation and edit dialogs can
  opt into the CQB/Close/Normal/Far range table, with a modifier and **Disabled**
  flag per band. The range data is stored on the attack and used by rolls from
  the character sheet and action overlay.
- **Configurable default distance.** Weapons and custom attacks with a range
  table store a default distance, Normal by default. Outside battle, the attack
  roll dialog preselects it while leaving the selector freely changeable;
  battlefield-derived distance still overrides it.
- **Disabled-distance warnings.** A disabled distance is no longer a hard error.
  The roll dialog and chat card show the same warning style as the melee CQB
  warning, and the attack can continue.
- **Fate refill visibility.** The header Fate refill button is hidden while Fate
  is at its maximum and returns when Fate is below maximum.
- **Parameter minima clarification.** Base parameters have a normal minimum of
  `1`; additional parameters have a normal minimum of `0` and may remain at `0`.
  Normal controls, creation confirmation, and NPC randomization enforce these
  minima.
- **Skill panel cleanup.** The professional badge is shown beneath the skill
  level, and the redundant professional-skill hint was removed from the skill
  dialog.

## 0.10.0 Release

This release starts the final pre-1.0 line. Earlier 0.9.16 beta notes remain
above as historical record.

Implemented in 0.10.0:

- **Action overlay resource bars.** Health, Stress, Fate, and visible natural
  custom resources now use fill bars. Health and Stress values are centered
  inside their bars, while Fate and custom resources share an eight-character
  value area with conditional `+`/`-` controls.
- **Action overlay quick controls.** Health and Stress gain full-height `+`/`-`
  buttons flush with their bar edges. Fate and custom resources gain compact
  adjustment controls whenever their formatted value leaves room. All controls
  respect current minima and maxima.
- **Action overlay colors.** Added separate HP, Stress, Fate, and custom-resource
  bar colors plus positive and negative button colors. Global theme presets
  supply values for every new color.
- **Temporary feature icons.** Temporary feature creation and editing supports
  SVG icons. The selected icon appears in the feature card action row to the
  left of Edit, and is rendered on tokens through native Foundry status icons.
- **Feature icon theming.** Added global feature-icon color and opacity settings
  with per-theme defaults.
- **High-stress token marker.** Added the optional **Apply token icon on high
  stress** setting and a selectable high-stress icon. The marker follows the
  actor's Stress warning state and updates on resource changes and world load.
- **Injury quick action.** Attack chat cards with injury warnings include a
  **Make Temp Feat** button that opens temporary-feature creation for the
  injured actor.
- **SVG icon path resolution.** Feature-sheet icons now resolve through Foundry's
  asset route, fixing icons that were previously requested relative to the
  system stylesheet. SVG icons remain compatible with vanilla token status
  icons.
- **Wildcard token controls.** Action-overlay token arrows are transparent and
  the apply-image control updates only `texture.src` on the selected character's
  tokens in the current scene, preserving wildcard defaults and flags.
- **Compact skill names.** Skill names use the feature-name font family and
  weight at `12px`.

## 0.11.0 Release

Implemented in 0.11.0:

- **Dynamic resource maximums.** Custom resources can use a fixed number, an
  actor parameter value, or a skill level as their maximum. Dynamic maxima are
  displayed read-only with their source and are used by the action overlay,
  roll resource checks, token bars, and adjustment controls.
- **On-hit and on-being-hit effects.** Skills, features, and equipped items can
  react to attacks. Each effect chooses Any, Melee, or Ranged and changes the
  attacker's or defender's HP or Stress, outgoing/incoming damage, or the other
  side's HP or Stress. Attack resolution applies these changes per hit and per
  target.
- **Skill limits and modified levels.** Mechanical changes can cap a skill's
  development or change its effective level. The sheet keeps the original level
  as the main value, shows the modified level smaller in the corner, uses the
  original for advancement costs, and uses the modified level for rolls.
- **Skill targets everywhere.** Skill effect targets are available in actor
  feature/item dialogs, world item sheets, default skill definitions, and the
  injury temporary-feature dialog.

## 0.11.1 Release

Implemented in 0.11.1:

- **Bulk missing default skills.** The default-skill settings now provide
  **Add missing skills to all NPCs** and **Add missing skills to all Player
  Characters**. Skills are matched by ID or case-insensitive name, missing
  defaults are appended at level `0`, duplicates are avoided, and the operation
  reports the number of affected actors and skills.
- **Bulk skill regression coverage.** Added tests for matching existing skills
  by ID/name and for applying missing defaults across actor types.

## 0.11.11 Release

Hotfix implemented in 0.11.11:

- **Bulk default-skill settings fix.** The **Add missing skills** buttons now
  run through the settings application instance. The previous static helper
  call lost its `this` binding, caused `this.render is not a function`, and
  aborted after the actor update. The settings window and notifications now
  refresh correctly after the operation.

## 0.12.0 Release

Implemented in 0.12.0:

- **Fists default skill.** Base Skill settings now expose a **Fists** slot
  alongside Melee and Ranged. The built-in Fists attack uses the configured
  skill and falls back to the built-in Hand-to-Hand skill when none is set.
  Only one skill may own each default slot.
- **Drag-handle ordering.** Skills, features, custom resources, custom attacks,
  and equipped items expose dedicated drag handles. Dropping a row onto another
  swaps their stored order without changing their data. Skills and features
  reorder within their own lists, while custom attacks and equipped items share
  one combined order.
- **Resource ordering.** Custom resources reorder within the natural or
  ordinary group, with Fate fixed first. The stored order drives the Resources
  tab, sheet header, and natural-resource placement in the action overlay.
- **Overlay attack order.** The Actor Action Overlay now renders its attack
  buttons from the same combined equipped order as the character sheet. The
  Fists button remains first, up to three custom attacks are shown, and equipped
  weapon attacks follow the configured order.
- **Equipped drag fix.** Attack and item rows now expose the identifiers needed
  for drops, restoring drag reordering in the Equipped items & attacks panel.

## 0.12.1 Release

Implemented in 0.12.1:

- **Phase Clock integration.** Non-attack rolls can change time on any result,
  failure, or success, advancing or reverting by a chosen number of phases.
  Natural custom resources can recover by time using Add +1 or Max out every N
  Days, Phases, or Weeks. YAUS color themes are registered in Phase Clock's theme
  list, and Phase Clock exposes per-day phase counts for weekly and special-day
  schedules.
- **Reroll rollback.** Re-rolls now revert the latest actually applied result
  before resolving and applying the new one. The message records actual
  before/after HP, Stress, and custom-resource changes, so overkill is not
  restored and clamping is respected. Damage, healing, on-hit effects, original
  roll resource costs, critical EXP, cooldowns, and time changes are reverted and
  reapplied. Fate/custom resources spent on re-rolls and previous re-roll costs
  remain spent.
- **Multi-range battlefield attacks.** Multi-target attacks share one dice
  result but calculate each target's own battlefield range modifier, total, and
  hit/miss result. Attack costs are paid once, on-hit effects resolve per hit
  target, disabled-range targets are marked Disabled, and the chat card groups
  results by range with damage shown at the end.
- **Unnamed NPC actor type.** Added an **Unnamed NPC** type that reuses the NPC
  data model and sheet, defaults its tokens to unlinked, and participates in NPC
  bulk operations and Bar Brawl defaults.
- **Bar Brawl resource indexes.** Bar Brawl and native token-bar resource
  attributes are remapped by stable resource ID when resources are added,
  deleted, or reordered. Deleted-resource bars are cleared instead of
  retargeting another resource.
- **Stored-level per-level effects.** Per-level mechanical changes use stored
  skill levels only, preventing effective levels from feeding back into their
  own multipliers.
- **Documentation cleanup.** Corrected the No Difficulty default, base-parameter
  creation/advancement limits, feature/equipment mechanical changes, skill
  edit/delete rules, and duplicate requirement IDs.

## 0.12.2 Release

Fixed in 0.12.2:

- **Time-regeneration rollback.** Natural-resource recovery caused by a time
  change is now recorded as actual before/after gains and reverted when a
  re-roll rolls that time change back. Compensating advances from rolls that
  originally reverted time are handled as well.
- **Reroll transaction safety.** A re-roll now marks its chat message as rolling
  before mutating state. Any failed rollback or application marks the message
  failed, posts a visible warning, and blocks further re-rolls to prevent
  duplicate refunds. Rollback, time reversion, critical EXP refund, and original
  resource-cost restoration failures no longer continue silently.
- **Critical EXP cooldown removal.** Refunding a critical award now replaces the
  stored cooldown object with Foundry v14's forced replacement operator, so the
  deleted cooldown key is actually removed.
- **Regression coverage.** Added tests for time-regeneration rollback, gain-point
  matching, failed rollback propagation, blocked reroll states, and forced
  cooldown replacement. 202 tests pass.

## 0.13.0 Release

Added in 0.13.0:

- **Actor type switching.** The vanilla sheet configuration dialog now exposes a
  GM-only **Actor Type** selector for Player Character, NPC, and Unnamed NPC.
  Changing type preserves shared data and items, manages NPC-only fields, and
  updates the prototype token link default.
- **Observer sheet tabs.** Observer users can browse the Main, Inventory,
  Resources, and Biography tabs on any observed YAUS actor sheet. The Settings
  tab and mutating controls remain unavailable.
- **Attack damage and effects.** Attack cards can queue target-side damage, HP,
  Stress, and defender on-being-hit effects when the roller cannot update the
  target. A GM-only **Apply damage and effects** button applies them with the
  GM's permissions and records the actual changes. Player re-rolls of cards with
  GM-applied target changes require a GM.
- **Additional damage.** Attack roll dialogs accept an optional formula such as
  `d12+2`, `1d6+2`, or `4+2d6`. Bare dice are normalized, formulas are validated
  before state changes, and the combined formula is re-evaluated on damage
  re-rolls.
- **Unnamed NPC critical EXP.** Unnamed NPC attackers no longer receive critical
  success or critical failure EXP and no critical cooldown is stored for them.
- **Battlefield keyboard movement.** Players can select an owned token and use
  the left and right arrow keys to move it between battlefield fields. Movement
  is relayed through the active GM with an ownership check.
- **Action overlay quick rolls.** Two compact icon buttons beside **Default
  roll** provide a mapped 2d6 clear roll and a raw 1d6 roll.
- **Phase Clock compatibility.** API lookup and theme preset IDs now follow
  Phase Clock 0.3.x, and critical EXP refunds use the correct v14 forced
  replacement helper when available.
- **Verification.** 218 tests pass.

## 0.13.1 Release

Added and fixed in 0.13.1:

- **Skills display modes.** The world **Skills display** setting chooses the
  default compact skill cards or a two-column inventory-style list. Each actor
  sheet can override the world setting from its Settings tab (use world setting,
  default, or list). All skill controls and drag reordering remain available.
- **Base NPC attack.** NPC and Unnamed NPC actors receive a natural **Custom**
  attack using STR + Melee with damage `0`. Global settings configure the base
  attack name, parameter, base skill, and damage formula, and a bulk button adds
  or updates the marked base attack on every existing NPC without disturbing
  other attacks.
- **Apply and re-roll locking.** Pending damage application and re-rolls share a
  per-message transaction lock. Duplicate applications, overlapping re-rolls,
  and same-client concurrent operations are rejected, and a failed final chat
  update leaves the card locked instead of allowing duplicate damage.
- **Deferred consequence merging.** Deferred damage merges repeated
  actor/resource changes with the original before value and the final after
  value, matching normal attack application and preserving correct rollback.
- **GM-routed recovery rollback.** Player re-rolls route natural-resource
  regeneration rollback through the active GM. Regeneration operations record
  their time-change endpoints and previous recovery timestamps; rollback
  restores those timestamps without re-anchoring recovery clocks.
- **Serialized updates.** Resource regeneration/reversal and battlefield
  mutations are serialized. Moving tokens between distance fields no longer
  performs unnecessary Foundry Combat synchronization.
- **Verification.** 242 tests pass.

## 0.14.0 Release

Added and fixed in 0.14.0:

- **Critical result options.** Weapons and natural attacks can enable an **On
  crit** result: add on-hit effects, double the rolled damage, or add a
  crit-only damage formula. The item and attack editors expose the matching
  effect or formula controls, and the chat card marks double damage with `×2`.
- **Critical re-roll support.** Critical configuration and damage metadata are
  stored on the roll. Re-rolls recalculate critical damage and effects when the
  critical outcome changes, roll a newly critical add-damage formula, and
  revert/apply crit consequences through the normal rollback path.
- **Dodge skill option.** Base skill weapon-defaults now include **Dodge**.
  The designated Dodge skill is used by the new defense bonus and is inferred
  for existing skills named Dodge.
- **Dodge action toggle.** The action overlay shield is a toggle. It adds a
  **Dodging** shield status icon to the token, adds the designated Dodge skill
  level to Defense, and removes both when pressed again. Attack roll dialogs
  show **“You are dodging! You can not attack.”** without blocking the roll.
- **Rollback ordering and affordability.** Re-roll rollback now reverses time
  regeneration, critical EXP, consequences, and original resource costs in the
  opposite order of application. Reroll affordability is projected from the
  post-rollback state before any actor or clock data changes.
- **Regeneration completion.** Roll-driven time changes wait for their
  regeneration to finish through the active GM before a later rollback can
  reverse them.
- **NPC conversion base attack.** Converting an actor to NPC or Unnamed NPC adds
  the configured base attack without duplicating an existing matching attack.
- **Verification.** 268 tests pass.

## 0.14.1 Release

Fixed in 0.14.1:

- **Phase Clock regeneration acknowledgement.** Players can query the active GM
  for regeneration completion. Waits are tied to a per-change sequence so stale
  completions cannot satisfy repeated time transitions, and failed regeneration
  is reported instead of being treated as success. Roll-driven time changes that
  cannot confirm regeneration warn and retain the applied change for rollback;
  changes are aborted before applying when the sequence baseline is unavailable.
- **Critical damage re-rolls.** When a re-roll turns a critical result into a
  non-critical one, the crit-only formula is removed from the displayed damage,
  not just its numerical contribution. Crit-only damage with no base formula no
  longer displays stale damage, and original and re-rolled totals share one
  normalization path.
- **Effective Dodge Defense.** Dodge Defense now uses the effective skill level
  after skill modifiers and effective-level caps. Per-level mechanical scaling
  continues to use stored levels to avoid circular dependencies.
- **NPC regeneration exclusion.** Time-based natural resource regeneration,
  recovery-clock priming, and recovery-clock anchoring now apply only to player
  characters. NPC and Unnamed NPC actors are excluded, while gains recorded
  before the change remain reversible through rollback.
- **Acrobatics default Dodge skill.** Acrobatics now ships as the default Dodge
  skill. Existing worlds without an assigned Dodge default receive a one-time
  migration, and older definitions named Acrobatics infer the Dodge category.
- **Regression coverage.** Added player-query/GM-handler integration tests,
  stale-completion tests, critical formula normalization tests, effective Dodge
  Defense tests, and NPC regeneration tests. 279 tests pass.

## 0.14.2 Release

Added and fixed in 0.14.2:

- **Per-sheet base skill renaming.** GMs can rename base skills on individual
  actor sheets. Only the display name changes; stable IDs, levels, effects,
  weapon/Dodge defaults, resource and attack references, and other behavior stay
  intact. Players still cannot rename or remove base skills.
- **Bulk base skill name sync.** Base Skills customization adds **Rename base
  skills on all actors**, applying current default-skill names by stable ID to
  characters, NPCs, and Unnamed NPCs. It preserves levels, effects, and custom
  skills while intentionally overwriting per-sheet names.
- **Fists default damage.** The built-in Fists attack now defaults to
  `1d2 + {skill}` for Hand-to-Hand instead of parameter plus skill. Global
  settings show the new default, and worlds still using the old default are
  migrated once while custom formulas are preserved.
- **High-stress icon default.** The default high-stress token icon is now
  `icons/svg/terror.svg`. Existing worlds still using the old hazard default are
  migrated once while custom icons are preserved.
- **Regression coverage.** Added per-sheet rename, bulk rename, default
  formula/icon, and legacy migration tests. 290 tests pass.

## 0.14.3 Release

Fixed in 0.14.3:

- **Free NPC advancement.** NPC and Unnamed NPC parameter and skill changes no
  longer require or spend EXP or creation points. The sheet's plus/minus
  controls, skill edits, and skill deletion now match the existing free NPC
  display; normal minima, maxima, and skill limits still apply. Player characters
  continue to use EXP normally.
- **On crit dialog styling.** The critical-result section in item and attack
  dialogs now uses the active dialog theme instead of Foundry's dark fallback
  panel. The legend, text, and checkboxes are readable and themed, including the
  checked state and focus outline.
- **Regression coverage.** Added NPC parameter/skill advancement tests,
  including both NPC types and creation-phase behavior. 295 tests pass.

## YAUS 0.16.2

- In Case File, display the full localized professional label beneath the skill name even at level zero. Keep the effect cog beside the name, the lock separate and the level clear for warnings and modifiers. Classic retains the short badge.
- Case File actor sheets open at 780 × 760 px with a 700 × 560 px minimum where space permits. Allow smaller viewports to scroll the header and body together when needed. Preserve Foundry’s minimize and restore behavior, all seven inventory columns and readable equipped weapon names.

## YAUS 0.16.1

- Worlds without a saved interface selection start with Case File. Preserve explicit Classic selections.
- Case File HP, Stress and custom resource marks on the sheet and overlay set the value to the clicked point. Clicking the current point reduces it by one. Uncapped resources have an extra empty mark. Preserve direct inputs, linked quantities and read-only access. Keep these step buttons in Classic only.
- In the Case File overlay, filled and empty Fate stars open the same spending dialog as the label and number. Keep the separate Fate step buttons.

## YAUS 0.16.0

- The GM selects Classic or Case File for the world. Keep appearance data independent per style, including actor overrides. Field Notes is the Case File color preset.
- Both interfaces allow Fate spending from the action overlay. Shift-click preserves direct editing. Hide Fate in the header, Resources tab and overlay only for the unnamed NPC actor type.
- Store unlinked selections by synthetic actor UUID. If a target is relinked, pending hits must never affect its base actor. Movement requires token ownership or GM access. Preserve the active selection when a player clicks an unowned token in Select mode.
- Update open attack previews as targets and distances change. Preserve entered modifiers and resource choices. Close stale dialogs when the player loses access to the attacker.
- With Dice So Nice, wait for visible dice groups before applying hits. Keep new cards, rerolls and dice within the original chat audience. Only a GM can approve pending damage. Only allow a reroll if the user can edit the card and undo its applied changes.

## YAUS 0.15.2

- New YAUS chat cards use Foundry’s selected visibility mode. Rerolls keep the original audience.
- Roll previews show a single sign for each bonus or penalty, including negative totals.
- Injury explanations use the full card width, with the temporary injury button below.
- Observers see portraits and token art at full brightness. Only users with edit access can change them.

## YAUS 0.15.0

- Ordinary attacks matching Defense deal half damage, rounded down per target after damage modifiers. Separate effects still apply. Critical results keep priority.
- Initiative ties favor PCs, then higher effective AGI between PCs. Equal PCs use their randomly assigned combatant IDs as a stable draw shared by all clients.
- The sheet shows both injury thresholds. By default, damage above ¼ max HP calls for STR against 8 + damage. Above ½ max HP, injury is automatic. Both thresholds support independent world settings. Fixed thresholds are inclusive. The existing threshold controls automatic injuries.
- Stress penalties start above the rounded-down threshold.
- English and Russian cards explain dice totals, tied hits, zero damage, critical outcomes and injury checks. Injury checks are rolled manually.
- Fixed npm test on Node 24.

Foundry VTT 14. Install using the existing system manifest. Back up your world before upgrading.

## 0.14.4 Release

Added in 0.14.4:

- **Token name inheritance.** New actors default their prototype token name to
  the actor sheet name. Global settings add GM-only force actions for all NPCs
  and Unnamed NPCs and for all Player Characters, updating prototype tokens and
  placed tokens on every scene.
- **Regression coverage.** Added token-name inheritance and bulk-force tests.
  300 tests pass.

## 1.0 Remaining Work

The beta feature set is complete. Only the following work remains before 1.0:

- Live QA.


## 1. Purpose of this document

This is the normative contract for the YAUS beta. It records the implemented
rules, UI behavior, and release history, and it defines the work that remains
before 1.0.

The beta is feature-complete and in active testing. Requirement IDs such as
`ROLL-004` are stable references for commits, tests, and issue tracking. Beta
changes MUST preserve documented behavior unless a requirement is explicitly
revised with the project owner.

When this document and the rules source disagree, this document wins because it
contains decisions confirmed with the project owner. Do not silently invent
rules. If implementation reveals a genuine contradiction or blocker, record it
and ask the project owner before proceeding.

Normative keywords **MUST**, **MUST NOT**, **SHOULD**, and **MAY** are
intentional. Requirement IDs such as `ROLL-004` are stable references for
commits, tests, and issue tracking.

## 2. Phase boundaries

### 2.1 Beta scope

The beta includes:

- Character and NPC actor types with creation, confirmation, EXP advancement,
  and refunds.
- Four stable base parameters plus GM-defined additional parameters.
- Free-form ordinary and professional skills, features, and equipment.
- 2d6 rolls with face conversion, criticals, modifiers, optional difficulty,
  rerolls, and chat cards.
- Derived Health, Stress, Defense, Initiative, EXP, and Fate, plus custom
  resources and attack costs.
- Injury, stress, Fate, and critical-EXP rules and warnings.
- NPC Weak/Normal/Strong random generation and boss randomization.
- Native portrait and prototype-token artwork.
- Global and per-actor appearance, color presets, and theme-aware dialogs.
- Character action overlay with script-hotbar switching.
- Battlefield with floating, fixed, and pinned presentation, plus Foundry Combat
  integration.
- Inventory transfers, world items, linked item resources, and per-level skill
  effects.
- Optional Bar Brawl token-resource integration.
- Complete English and Russian localization.
- GM-only global settings, including parameter management.
- Scene defaults for vision, fog, grid, and global illumination.

### 2.2 1.0 remaining work

Only the following work remains before 1.0:

- Live QA.

## 3. Technical constraints

- **TARGET-001:** The system MUST target Foundry VTT `14.371` and declare generation 14 compatibility in `system.json`.
- **TARGET-002:** Use native Foundry v14 APIs only. Use `ActorSheetV2` (or a subclass through the ApplicationV2 mixin pattern), `foundry.abstract.TypeDataModel`, native file pickers, native localization, native settings, and native chat messages. Do not use legacy ApplicationV1 sheets.
- **TARGET-003:** The runtime MUST be browser-native ES modules with Handlebars templates and CSS. Do not introduce a build step or runtime third-party dependencies.
- **TARGET-004:** All rule calculations MUST live in pure JavaScript modules that do not import Foundry globals, so they can be unit-tested with Node's built-in test runner.
- **TARGET-005:** The base system MUST NOT require any Foundry module or external service. Optional integrations are permitted behind availability checks.
- **TARGET-006:** All persisted actor data changes MUST go through one actor update per user action unless an explicitly documented multi-actor operation requires otherwise. Recalculate and validate immediately before applying an update.

## 4. Canonical rules

### 4.1 Parameters

Base parameters are always present and have stable internal IDs:

| ID | English fallback | Russian fallback | Abbreviation EN/RU | Minimum | Creation maximum |
| --- | --- | --- | --- | --- | --- |
| `str` | Strength | Грубость | STR / ГРУ | 1 | 6 |
| `agi` | Agility | Изворотливость | AGI / ВОР | 1 | 6 |
| `will` | Will | Дух | WILL / ДУХ | 1 | 6 |
| `mind` | Intellect | Сознание | MIND / ЗНА | 1 | 6 |

- **PARAM-001:** There are exactly four base parameters. They MUST NOT be removable.
- **PARAM-002:** Every new player character starts with every base parameter at level `1`.
- **PARAM-003:** A character has `12` starting parameter points by default. These are spent one point per parameter level above the base value of 1. The default creates a total base-parameter value of `16` (`4 × 1 + 12`).
- **PARAM-004:** GM-defined additional parameters start at `0` on every actor, have a configurable normal maximum of `1–99` (default `6`) capped by the world Parameter Limit, and may not be removed from a character individually. They are removed globally by the GM.
- **PARAM-005:** Renaming a base parameter changes only its display label/abbreviation. It MUST NOT change its ID, formula role, minimum, or other behavior.
- **PARAM-006:** Additional parameters are informational and free-form with respect to formulas. They do not automatically affect Health, Stress, Defense, or Initiative.
- **PARAM-007:** The Abyss is not built into the system. A GM can create it as an additional parameter named “Abyss”, set its maximum to `1`, and optionally exclude it from NPC generation. This is the canonical way to support setting-specific parameters.
- **PARAM-008:** Additional parameters have a GM-only `excludeFromNpc` flag. When true, the NPC randomizer MUST NOT allocate points to that parameter and MUST preserve its existing value. It remains visible and manually editable on NPC sheets.
- **PARAM-009:** Normal controls enforce the configured minimum and maximum. A GM override may set nonnegative integer values outside these limits; the NPC randomizer never exceeds configured limits.
- **PARAM-010:** The four base parameters have a normal minimum of `1`. GM-defined additional parameters have a normal minimum of `0` and may remain at `0`. Normal sheet controls, creation confirmation, and NPC randomization MUST enforce these minima.
- **PARAM-011:** Character creation caps base parameters at `6`. After confirmation, normal EXP advancement may raise them to the world Parameter Limit (default `8`). A GM override may set values outside the normal limits.

### 4.2 Skills

- **SKILL-001:** Skills are actor-owned, free-form records with exactly these core fields: stable ID, name, level, professional flag, and description.
- **SKILL-002:** A skill is not linked to a parameter. Any skill can be rolled with any parameter.
- **SKILL-003:** Both ordinary and professional skills have level range `0–6` under normal controls. Newly added skills begin at level `0` and cost `0` points/EXP at that level.
- **SKILL-004:** User-created skills can be added, renamed, edited, leveled up, leveled down, and deleted. Base/setting skills cannot be removed and their effects and other mechanical fields stay locked, but their levels can change. A GM may rename a base skill on one actor sheet; the stable skill ID and all behavior remain unchanged.
- **SKILL-005:** Clicking a skill's name opens the roll dialog with that skill preselected.
- **SKILL-006:** Clicking a user-created skill's edit button opens its name, professional flag, level, and description for editing. Base/setting skills expose only their level to players; a GM gets a rename action that changes only the display name on that actor. Descriptions are free-form multiline text.
- **SKILL-007:** During unconfirmed character creation, the number of professional skills with a positive level MUST NOT exceed the world **Maximum professional skills on start** setting (`professionalSkillLimit`, default `2`, range `0–99`). This restriction is not automatically enforced after creation; the GM adjudicates mentor/practice requirements narratively.
- **SKILL-008:** Duplicate skill names are permitted in storage, but the UI SHOULD warn before creating a duplicate on the same actor.

### 4.3 Character creation economy

- **CREATE-001:** A new player character starts with `12` parameter points and `24` skill points by default. Character-creation parameters are separate from EXP.
- **CREATE-002:** GMs can alter the default starting point values in global settings. Settings affect newly created characters only; they do not retroactively change existing actors.
- **CREATE-003:** Base parameters begin at 1. Additional parameters begin at 0. Increasing any parameter by one level during creation costs exactly `1` creation point. Decreasing by one refunds `1` creation point, except that a base parameter cannot go below 1.
- **CREATE-004:** Ordinary skill creation cost to increase from level `N−1` to `N` is `N` skill points. Level `0` always costs `0`.
- **CREATE-005:** Professional skill creation cost to increase from level `N−1` to `N` is `2 × N` skill points. Level `0` always costs `0`.
- **CREATE-006:** Skill creation cost from level 0 to level `L` is therefore:
  - Ordinary: `L × (L + 1) / 2`.
  - Professional: `L × (L + 1)`.
- **CREATE-007:** Character creation is unconfirmed until the player confirms it.
- **CREATE-008:** The Confirm button is disabled unless both parameter points remaining and skill points remaining are exactly `0`, both point pools are nonnegative, all normal minimum/maximum constraints pass, and the number of professional skills with positive levels does not exceed the configured professional skill limit.
- **CREATE-009:** Confirming stamps `creationConfirmation` with time, user ID, and actor ID, locks creation-point spending, and switches all advancement to EXP.
- **CREATE-010:** After confirmation, decreasing a parameter or skill, deleting a skill, or losing an additional parameter through global removal refunds EXP using the current EXP formulas and current global multiplier. It does not restore creation points.
- **CREATE-011:** A GM may reopen character creation. Reopening does not alter current values or point balances. All subsequent decreases refund creation points until the character is confirmed again.
- **CREATE-012:** A GM may force confirmation or directly edit point balances through the GM override dialog.
- **CREATE-013:** Normal controls MUST disable upgrades when the actor lacks sufficient points/EXP and MUST disable downgrades at the minimum level. The UI SHOULD expose a localized reason through a tooltip or visible hint.
- **CREATE-014:** Disabled controls are not security. Mutation services MUST revalidate ownership, phase, funds, limits, and professional count immediately before writing.

### 4.4 EXP advancement

- **EXP-001:** The global advancement multiplier is one value applying to all EXP purchases: `1`, `2`, or `3`, default `1`. It does not affect character-creation point costs.
- **EXP-002:** Increasing a parameter from `L−1` to `L` costs `4 × L × multiplier` EXP.
- **EXP-003:** Increasing an ordinary skill from `L−1` to `L` costs `L × multiplier` EXP.
- **EXP-004:** Increasing a professional skill from `L−1` to `L` costs `2 × L × multiplier` EXP.
- **EXP-005:** Decreasing an advancement-phase parameter from `L` to `L−1` refunds `4 × L × multiplier` EXP.
- **EXP-006:** Decreasing an advancement-phase ordinary skill from `L` to `L−1` refunds `L × multiplier` EXP.
- **EXP-007:** Decreasing an advancement-phase professional skill from `L` to `L−1` refunds `2 × L × multiplier` EXP.
- **EXP-008:** Deleting an advancement-phase skill at level `L` refunds the sum of steps 1 through `L` using EXP-006/EXP-007. Deleting a creation-phase skill refunds the same sum in skill points using CREATE-004/CREATE-005.
- **EXP-009:** Globally deleting an additional parameter at actor value `L` refunds a player character whose creation is confirmed the sum of parameter steps 1 through `L` (EXP-002) in EXP, or an unconfirmed character `L` parameter points. NPCs receive no refund because they do not use either economy.
- **EXP-010:** Refunds always use the current global multiplier, not a historical purchase price. This is intentional and simplifies the system.
- **EXP-011:** Actor owners and GMs may manually edit an actor's EXP to a nonnegative integer. GMs may bypass this restriction through direct editing.
- **EXP-012:** EXP MUST never become negative through normal controls.
- **EXP-013:** Changing the global multiplier affects only future purchases and refunds. Existing levels are not repriced automatically.

### 4.5 Derived attributes

Let `P(id)` be the actor's value for stable parameter ID `id`. All modifiers are
manual integer fields unless stated otherwise. All calculations use normal
minimum values; GM overrides outside normal ranges still flow through the formulas.

- **DERIVE-001:** Maximum Health = `10 + P(str) + P(will) + healthModifier`.
- **DERIVE-002:** Maximum Stress = `10 + (2 × P(will)) + stressModifier`. Current Stress normally starts at `0`.
- **DERIVE-003:** Defense = `floor(defenseBase + ((P(agi) + P(mind)) / 2) + defenseModifier)`.
  - `defenseBase` is a GM-only global setting, default `9`, integer range `0–99`.
  - Rounding is always down, including with negative modifiers and fractional totals.
- **DERIVE-004:** Initiative = `P(agi) + P(mind) + initiativeModifier`.
- **DERIVE-005:** Fate starts at current `3` and maximum `3`. These fields are manually editable but have no automation in this phase.
- **DERIVE-006:** EXP is an editable integer. Current Health, current Stress, and current Fate are actor resources distinct from their computed maxima.
- **DERIVE-007:** On new actor creation, current Health MUST initialize to the newly derived maximum Health, current Stress to `0`, and current Fate to `3`.
- **DERIVE-008:** Changing parameters or modifiers MUST NOT automatically alter current Health, current Stress, or current Fate. Only derived maxima and Initiative change. This avoids silent resource changes.
- **DERIVE-009:** All derived values MUST be recalculated in `prepareDerivedData`; do not persist duplicated derived maxima.

### 4.6 Dice rules

A roll input consists of a required parameter, an optional skill, an integer
manual modifier, and an optional difficulty.

- **ROLL-001:** Roll exactly two six-sided dice and inspect their raw active faces before conversion.
- **ROLL-002:** Convert each raw face before summing: raw `1 → 0`; raw `2 → 2`; raw `3 → 3`; raw `4 → 4`; raw `5 → 5`; raw `6 → 8`. This is equivalent to a −1 adjustment for each raw 1 and +2 for each raw 6.
- **ROLL-003:** `total = mappedDie1 + mappedDie2 + P(selectedParameter) + selectedSkillLevel + manualModifier`. A missing optional skill contributes `0`; parameter is never optional.
- **ROLL-004:** Raw `1,1` is a critical failure and automatically fails a check even if the numerical total equals or exceeds difficulty.
- **ROLL-005:** Raw `6,6` is a critical success and automatically succeeds even if the numerical total is below difficulty.
- **ROLL-006:** If no difficulty is supplied, the card reports the total and any critical outcome but MUST NOT declare ordinary success or failure.
- **ROLL-007:** If a difficulty is supplied and no critical applies, total `>=` difficulty is success and total `<` difficulty is failure. Equality succeeds.
- **ROLL-008:** The standard difficulty buttons are Easy, Medium, Hard, Very Hard, and Impossible. Their target numbers are GM-configurable global settings with defaults `9`, `14`, `18`, `21`, and `23`. The dialog also offers No Difficulty and Custom.
- **ROLL-009:** Difficulty selection uses a button/radio group rather than a dropdown. **No Difficulty** is selected by default, and the custom numeric field is visible only while Custom is selected.
- **ROLL-010:** The manual modifier is a finite integer and may be negative. Do not evaluate user text as a roll expression.
- **ROLL-011:** Clicking a skill opens a roll dialog with that skill fixed and a parameter selector. A skill can be rolled with any parameter.
- **ROLL-012:** Clicking a parameter SHOULD open the same dialog with that parameter preselected and no skill. The user can optionally select a skill.
- **ROLL-013:** The roll dialog MUST show: source skill (or none), parameter dropdown, signed modifier field, difficulty button group, conditional custom difficulty field, and a Roll button. It MUST display the computed formula preview.
- **ROLL-014:** The chat card MUST display raw dice, mapped dice, parameter name/value, skill name/level, manual modifier, total, difficulty when present, and outcome: `criticalSuccess`, `success`, `failure`, `criticalFailure`, or `noDifficulty`.
- **ROLL-015:** Do not rely on the stock `Roll.total` display, because it shows the unconverted 2d6 total. Create a custom localized chat card while retaining the evaluated Foundry `Roll` for dice integration.
- **ROLL-016:** Persist structured roll metadata in the chat message flags under `flags.yaus.roll` for future phases, including raw faces, mapped faces, actor ID, parameter ID/value, skill ID/name/level, modifier, total, difficulty, and outcome.
- **ROLL-017:** Only users who can update the actor may initiate its rolls. Observers cannot roll from a sheet.
- **ROLL-018:** The critical check uses raw faces, never the mapped total and never the final total.

## 5. Global settings and parameter administration

All settings are world-scoped and GM-only. Players MUST NOT be able to modify
global settings or parameter definitions.

| Setting key | Type | Default | Purpose |
| --- | --- | --- | --- |
| `parameterDefinitions` | array | four base definitions | Stable IDs, labels, max values, NPC flags |
| `advancementMultiplier` | number | `1` | `1`, `2`, or `3`, EXP only |
| `npcPoolOffsets` | object | `{weak: 9, normal: 12, strong: 15}` | Added to base-parameter count |
| `defenseBase` | number | `9` | Base in Defense formula |
| `startingParameterPoints` | number | `12` | Default for new characters |
| `startingSkillPoints` | number | `24` | Default for new characters |
| `professionalSkillLimit` | number | `2` | Maximum positive-level professional skills during creation |
| `defaultTheme` | object | `{font: "default", textColor: "#191813", background: "#f5efe0"}` | Applied to actors without customization |
| `difficultyPresets` | object | `{easy: 9, medium: 14, hard: 18, veryHard: 21, impossible: 23}` | Target numbers for roll-dialog difficulty buttons |

- **SETTINGS-001:** Register these with native Foundry world-scoped settings. The custom GM settings application handles edits; do not rely on Foundry's generic settings form alone for parameter definitions.
- **SETTINGS-002:** Only a GM may open or submit the YAUS settings application. Re-check `game.user.isGM` in every mutating handler.
- **SETTINGS-003:** Parameter definition shape:
  ```js
  {
    id: "str",                 // immutable stable ID
    kind: "base",              // "base" or "additional"
    label: "",                 // empty = localized fallback for base; custom text for additional
    abbreviation: "",          // empty = localized fallback for base; custom text for additional
    max: 6,                    // base fixed 6; additional 1..6 normally
    excludeFromNpc: false      // only meaningful for additional parameters
  }
  ```
- **SETTINGS-004:** Base IDs MUST be `str`, `agi`, `will`, and `mind`. Base entries must always exist, in that order, and MUST NOT be deleted or have their IDs/kind changed.
- **SETTINGS-005:** Added parameter IDs MUST be unique, immutable, generated by Foundry (`foundry.utils.randomID()` with a safe prefix), and never reused. They MUST NOT collide with base IDs.
- **SETTINGS-006:** GM label and abbreviation overrides are shared by both languages. Empty base values fall back to localized defaults. Additional parameters require a nonempty label; abbreviation is optional and may fall back to the label.
- **SETTINGS-007:** Adding a parameter makes its value effectively `0` on every existing character and NPC. It is acceptable to resolve a missing actor key as `0` and persist it on the next actor update; a world-wide rewrite is not required.
- **SETTINGS-008:** Removing an additionally defined parameter requires an explicit destructive confirmation. It MUST remove the key from every world character and NPC and apply character refunds per EXP-009. Base parameters cannot be removed.
- **SETTINGS-009:** Reducing an additional parameter's maximum below the highest current value on any character/NPC MUST be blocked with a localized explanation. Raising a maximum is allowed.
- **SETTINGS-010:** Renaming or changing a maximum MUST NOT alter formulas for base parameters. Only display metadata changes.
- **SETTINGS-011:** When parameter definitions or default theme change, re-render open YAUS actor sheets. Existing actor values stay intact.
- **SETTINGS-012:** Validate settings server-side/client-side before persistence: unique IDs, valid kind, readily bounded max, nonnegative integer point defaults, multiplier in `{1,2,3}`, offsets `0–999`, defense base `0–99`, professional skill limit `0–99`, difficulty targets `0–999`, and valid theme values.
- **SETTINGS-013:** The NPC pool total is computed as: `number of base parameters + selected offset` (`4 + offset` with defaults). Additional parameters may receive points from that pool but do not increase it.
- **SETTINGS-015:** The default-skill settings include **Add missing skills to all
  NPCs** and **Add missing skills to all Player Characters**. Matching uses skill
  ID and case-insensitive name; only absent defaults are appended as level-`0`
  default skills, and no duplicates are created. The operation reports how many
  actors and skills were changed.
- **SETTINGS-016:** The default-skill settings include **Rename base skills on
  all actors**. It applies the current default-skill names to matching actor
  skills by stable ID across characters, NPCs, and Unnamed NPCs. Levels, effects,
  default flags, and custom skills are preserved. Per-sheet custom names are
  intentionally overwritten.

## 6. Actor data model

Use separate `character` and `npc` TypeDataModels extending shared logic, or one
shared model with a stable type discriminator. Both are Actor document types.
Do not store parameter values as hard-coded named properties such as
`system.str`; use a dynamic map keyed by stable parameter ID.

### 6.1 Shared actor schema

```js
{
  parameters: {
    // Dynamic keys from global definitions. Missing key resolves to:
    // base: 1, additional: 0.
    str: 1, agi: 1, will: 1, mind: 1
  },

  playerName: "",

  skills: [{
    id: "generated-id",
    name: "Free-form skill",
    level: 0,
    professional: false,
    default: false,                       // base skills keep stable IDs; the GM may rename them per sheet
    description: "",
    effects: [{ category: "stat", target: "stat.healthMax", value: 1, perLevel: false, attackType: "any", mode: "changeLevel" }]
  }],

  resources: {
    health: { value: 16, modifier: 0 },   // value is current Health
    stress: { value: 0, modifier: 0 },    // value is current Stress
    defense: { modifier: 0 },
    initiative: { modifier: 0 },
    fate: { value: 3, max: 3 }
  },

  experience: 0,

  creation: {
    phase: "creation",                    // "creation" | "advancement"
    parameterPoints: 12,
    skillPoints: 24,
    confirmation: null                    // { time, userId, actorId } when confirmed
  },

  features: [{
    id: "generated-id",
    name: "",
    kind: "positive",                     // "positive" | "negative" | "temporary"
    description: "",
    effects: [{ category: "parameter", target: "parameter.str", value: 1 }]
  }],

  equipment: [{
    id: "generated-id",
    name: "",
    description: "",
    type: "misc",                         // "weapon" | "armor" | "clothing" | "misc"
    quantity: 1,
    img: "",
    equipped: false,
    defense: 0,
    weaponType: "meleeAgi",               // "meleeAgi" | "meleeStr" | "rangedAgi" | "rangedStr" | "special"
    attackBonus: 0,
    damage: "",                            // optional Roll formula, e.g. "1d4+1"
    specialParameter: "",
    specialSkill: "",
    effects: []
  }],

  attacks: [{                               // Equipment-free special attacks
    id: "generated-id",
    name: "",
    description: "",
    attackBonus: 0,
    damage: "",                            // optional Roll formula, e.g. "1d4+1"
    specialParameter: "",
    specialSkill: ""
  }],

  equippedOrder: [                          // Combined equipped panel/overlay order
    "attack:generated-id",
    "item:generated-id"
  ],

  theme: {
    customized: false,
    font: "default",
    textColor: "#191813",
    backgroundColor: "#f5efe0",
    borderColor: "#8b3434",
    borderWidth: 1,
    borderOpacity: 100,
    panelBorders: true
  },

  biography: ""
}
```

NPCs extend/add:

```js
{
  npc: {
    randomPreset: "normal"                // "weak" | "normal" | "strong"
  }
}
```

### 6.2 Data model rules

- **DATA-001:** Use stable actor UUIDs and generated child IDs. Never identify a skill, feature, or equipment entry by array index or name.
- **DATA-002:** `parameters` is keyed by parameter definition ID. Read through a helper that supplies the correct fallback for missing base/additional keys.
- **DATA-003:** Store parameter and skill levels as nonnegative integers. Normal UI controls enforce configured ranges; GM override and NPC manual edits may exceed normal maxima.
- **DATA-004:** Store point balances and EXP as nonnegative integers under normal operations. EXP and point fields are source data; derived maxima are computed, not persisted.
- **DATA-005:** Deleting a skill or feature requires confirmation and a single actor update. Deleting a skill performs the required refund transaction atomically with removal.
- **DATA-006:** Skills, features, and equipment use a free-form textarea/dialog for descriptions. Skills, features, and equipped items may also carry mechanical changes. Escape all user text in sheets; enrich biography only with Foundry's safe text enrichment.
- **DATA-007:** `creation.phase` and `confirmation` must agree. If confirmation is non-null, phase is `advancement`. A GM override may force either state.
- **DATA-008:** NPCs do not use creation points or EXP for normal editing. Their parameter/skill edits are direct edits by an owner/GM, bounded by normal controls unless GM override is used. NPC `experience` remains visible but is not spent by NPC controls.
- **DATA-009:** Use one shared actor sheet class and templates with type conditionals, or two registered sheet classes sharing partials. Either is acceptable if behavior and appearance remain consistent.
- **DATA-010:** Use native `actor.img` for main artwork and `actor.prototypeToken.texture.src` for token artwork. Do not create duplicate image fields.
- **DATA-011:** `equippedOrder` stores stable `attack:<id>` and `item:<id>` tokens for the combined equipped panel and action overlay order. Stale tokens are ignored and rows missing from the stored order are appended.

## 7. Transaction services

All mutations must be exposed through service functions that separate validation
from UI and call a single `actor.update()`.

- **TXN-001:** `increaseParameter(actor, id, { override })`
- **TXN-002:** `decreaseParameter(actor, id, { override })`
- **TXN-003:** `addSkill(actor, data)`
- **TXN-004:** `updateSkill(actor, skillId, patch)`
- **TXN-005:** `deleteSkill(actor, skillId)`
- **TXN-006:** `increaseSkill(actor, skillId, { override })`
- **TXN-007:** `decreaseSkill(actor, skillId, { override })`
- **TXN-008:** `confirmCreation(actor, { override })`
- **TXN-009:** `editPointsAndExp(actor, patch)` — GM only
- **TXN-010:** `applyNpcRandomization(actor, preset, rng)`
- **TXN-011:** Every service MUST verify the caller can update the actor (`actor.isOwner` or GM), except global settings operations which are GM-only.
- **TXN-012:** Every cost/refund service MUST read current persisted actor data inside the transaction, not trust values rendered earlier in the sheet.
- **TXN-013:** Global parameter deletion is a separate GM-only orchestration service that updates all world actors and reports failures; it must never partially delete definition metadata if actor refunds cannot be applied. Apply actor updates first, then persist the definition removal.
- **TXN-014:** Render after success only. Show localized notifications on validation failure. Do not alter data on a failed validation.

## 8. NPC random generation

### 8.1 UI

- **NPC-001:** NPC sheets show a segmented/dropdown selector with `Weak`, `Normal`, and `Strong`, followed by a `Random` button in the parameter section.
- **NPC-002:** The selector defaults to `Normal` for new NPCs and remembers its last value per actor.
- **NPC-003:** The UI displays each preset's computed total points beside its label, using current definitions/settings, for example `Normal (16)`.
- **NPC-004:** The Random button is available to users who can edit the NPC and to GMs. It only randomizes parameters; skills, descriptions, theme, artwork, resources, and EXP remain untouched.
- **NPC-005:** The button is disabled when the selected pool is mathematically impossible for the eligible parameters; show a localized reason.

### 8.2 Algorithm contract

- **NPC-006:** Let `baseCount` be the number of base parameter definitions. Let `pool = baseCount + settings.npcPoolOffsets[preset]`.
- **NPC-007:** Eligible parameters are all base parameters plus additional parameters whose `excludeFromNpc` is false.
- **NPC-008:** Each eligible base parameter receives an integer from `1` through its configured maximum. Each eligible additional parameter receives an integer from `0` through its configured maximum.
- **NPC-009:** The sum of eligible parameter values MUST equal `pool` exactly. Excluded parameters are preserved unchanged and are not counted toward the generated total.
- **NPC-010:** No individual generated value may exceed its configured maximum. Default generation therefore never exceeds 6; boss NPC randomization may use the world Parameter Limit.
- **NPC-011:** If `pool < sum of eligible minima` or `pool > sum of eligible maxima`, abort without mutation and report a localized error.
- **NPC-012:** Use a deterministic, bounded distribution algorithm with an injectable RNG (default `Math.random`) for tests. It must not use an unbounded retry loop. Starting from minima, distribute remaining points among parameters below maximum, selecting eligible indices randomly. Uniform distribution is not required.
- **NPC-013:** Apply all generated values in one actor update. Recalculate derived values after the update.
- **NPC-014:** GM override values outside configured ranges are not a reason to change the randomization caps; generated values always use configured caps.

## 9. Sheet UX and appearance

### 9.1 Shared sheet layout

- **UI-001:** Header: actor name, player name, main artwork on the right, a compact row of Health, Stress, Defense, Initiative, and EXP, followed by a compact parameter strip directly under the stats. Parameters display only their abbreviations and values. EXP uses a small editable value with `−1`/`+1` buttons.
- **UI-002:** The main page is a dashboard. Features occupy two columns, the token artwork sits in the right column, and skills span the full width in four columns. Character creation/NPC quick-generation controls appear as a compact status strip above the dashboard.
- **UI-003:** Skills: add skill, level controls, professional marker, roll-by-name, edit action, and delete action. While character creation is unconfirmed, the remaining skill-point balance is displayed in the Skills section. Skill level `0` displays an invested cost of `0`.
- **UI-004:** Inventory tab: free-form equipment entries with descriptions and mechanical changes; add/edit/delete.
- **UI-005:** Settings tab: actor tools for GMs, Fate, manual attribute modifiers, appearance controls, and biography.
- **UI-006:** Navigation has three buttons: Main, Inventory, and Settings, with Settings aligned to the right. EXP uses the compact header control without explanatory copy.
- **UI-007:** Apply disabled state and explanatory tooltips to normal purchase/downgrade controls. GM users have a separate override/direct-edit action.
- **UI-008:** All controls need accessible labels and keyboard-focus behavior. Do not use color alone to indicate affordability.
- **UI-009:** All visible system strings MUST use localization keys. User-entered names and descriptions remain in the language entered.
- **UI-010:** Character and NPC sheets share this dashboard structure. NPC quick-generation controls appear in the compact status strip above the dashboard.
- **UI-011:** Parameter `−`/`+` controls are rendered only when the actor is an NPC, character creation is unconfirmed, or the actor has enough EXP for the next level. During creation they remain visible even if the current point balance is insufficient, but disabled.

### 9.2 Portrait and token artwork

- **IMG-001:** The main portrait slot writes native `actor.img`.
- **IMG-002:** The token slot writes native `actor.prototypeToken.texture.src`.
- **IMG-003:** Both slots use Foundry's native FilePicker and image previews; clicking either opens a larger preview where practical.
- **IMG-004:** Do not copy, re-encode, or store a second image URL under system data.
- **IMG-005:** Existing placed tokens are governed by native Foundry prototype-token behavior; do not mass-update tokens for artwork. The Bar Brawl Integration menu is the explicit exception for token resource presets.

### 9.3 Appearance

- **THEME-001:** Global defaults live in `defaultTheme` and apply to all actors whose `theme.customized` is false.
- **THEME-002:** Changing global defaults immediately changes effective appearance for uncustomized actors, including existing actors, and MUST NOT affect customized actors.
- **THEME-003:** An actor owner or GM can set a font from a safe predefined list, text color, background color, skill/feature border color, and border width for that actor. Saving any override sets `theme.customized = true`.
- **THEME-004:** `Reset to global theme` sets `customized = false` and restores effective defaults without destroying other actor data.
- **THEME-005:** Validate colors as hex colors, border width as a bounded integer, and fonts against the allowlist. Never inject arbitrary CSS, font URLs, or user HTML.
- **THEME-006:** Scope CSS variables to the actor sheet so each actor can render an independent theme.

## 10. Chat card and localization

- **CHAT-001:** Use a custom Handlebars chat template. Its content is generated when rolled, localized for the rolling user's language.
- **CHAT-002:** Retain the evaluated native `Roll` on the message so standard dice integrations receive it, but display only the custom mapped total and breakdown.
- **CHAT-003:** Include the actor portrait/token image and actor name, respecting Foundry speaker behavior.
- **CHAT-004:** Localize outcome labels and field names. Raw dice and computed numbers use localized number formatting.
- **L10N-001:** Provide complete `lang/en.json` and `lang/ru.json` key parity.
- **L10N-002:** Localize base parameter fallbacks as specified in §4.1, all settings, dialogs, sheet labels, outcomes, errors, confirmations, and tooltips.
- **L10N-003:** Custom parameter labels, skills, features, equipment, biography, and descriptions are never auto-translated.
- **L10N-004:** Both language files MUST expose the same keys. Automated tests SHOULD assert key parity.

## 11. Suggested source layout

This is a target structure, not a requirement to implement every file in one step:

```text
.
├── DESIGN.md
├── .gitignore
├── package.json                    # dev/test metadata only; no runtime deps
├── system.json
├── template.json
├── lang/
│   ├── en.json
│   └── ru.json
├── scripts/
│   ├── yaus.mjs                    # init, registrations, hooks
│   ├── config.mjs                  # constants and safe font list
│   ├── settings.mjs
│   ├── settings-app.mjs
│   ├── data/
│   │   ├── base-actor.mjs
│   │   ├── character.mjs
│   │   └── npc.mjs
│   ├── rules/                      # pure, Foundry-free, unit-tested
│   │   ├── parameters.mjs
│   │   ├── skills.mjs
│   │   ├── advancement.mjs
│   │   ├── derived.mjs
│   │   ├── dice.mjs
│   │   ├── npc-random.mjs
│   │   └── errors.mjs
│   ├── services/
│   │   ├── actor-advancement.mjs
│   │   ├── parameter-admin.mjs
│   │   └── rolls.mjs
│   ├── sheets/
│   │   ├── actor-sheet.mjs
│   │   └── roll-dialog.mjs
│   └── helpers/
│       ├── actor-parameters.mjs
│       └── theme.mjs
├── templates/
│   ├── actors/
│   │   ├── actor-sheet.hbs
│   │   └── parts/...
│   ├── apps/
│   │   ├── settings.hbs
│   │   └── roll-dialog.hbs
│   └── chat/
│       └── roll-card.hbs
├── styles/
│   └── yaus.css
└── tests/
    ├── advancement.test.mjs
    ├── derived.test.mjs
    ├── dice.test.mjs
    ├── npc-random.test.mjs
    └── localization.test.mjs
```

Keep pure rules independent of UI, settings globals, and documents. Services adapt
actor documents and settings to those pure functions.

## 12. Implementation order

This section records the milestone order used to build the beta.

### M0 — Repository and manifests
- Initialize/confirm local Git repo and `.gitignore`.
- Create `system.json` targeting Foundry 14.371, `template.json`, ES-module entry point, styles, English/Russian language files.
- Register `character` and `npc` actor types and data models.
- Smoke-test system launch in Foundry 14.371.

### M1 — Pure rules and tests
- Implement parameter fallback, advancement costs/refunds, derived attributes, dice conversion/outcome, NPC random distribution.
- Write Node tests from §13 before wiring UI.
- No Foundry imports in these modules.

### M2 — Settings and parameter administration
- Add native world settings and GM-only settings application.
- Implement base/additional definitions, add/rename/remove validation, Abyss max support, NPC exclusion, default theme, multiplier, defense base, starting points, NPC offsets.
- Handle live re-render on settings changes.

### M3 — Actor data and transactions
- Implement shared actor schema and character/NPC specializations.
- Implement transaction services with permission/fund/limit checks and atomic updates.
- Implement confirmation and phase switching.

### M4 — Sheet UI
- Build shared ApplicationV2 sheet, tabs, parameter/skill/feature/equipment controls, derived stats, manual resources/modifiers, artwork slots, themes.
- Add GM override/direct-edit action.
- Implement creation and advancement states with disabled controls.

### M5 — Rolling
- Implement roll dialog, dice conversion, difficulty/outcome, and custom chat card/flags.
- Wire skill-name rolls and parameter rolls.
- Verify criticals use raw dice and chat total is custom.

### M6 — NPC generation and theme polish
- Add preset selector, computed labels, Random action, failure handling, and no-mutation guarantees.
- Finish per-actor themes, image slots, accessibility, responsive layout.

### M7 — Localization and release QA
- Complete EN/RU key parity and manual language pass.
- Run all unit tests and the manual acceptance checklist in §13.
- Test as GM, player owner, and observer in Foundry 14.371.
- Commit each milestone separately with conventional commit messages.

## 13. Acceptance tests

### 13.1 Pure unit tests

**Advances/refunds**

| ID | Scenario | Expected |
| --- | --- | --- |
| ADV-01 | Increase parameter 2→3, advancement, multiplier 2 | Spend `3 × 4 × 2 = 24` EXP |
| ADV-02 | Increase ordinary skill 4→5, multiplier 3 | Spend `15` EXP |
| ADV-03 | Increase professional skill 4→5, multiplier 3 | Spend `30` EXP |
| ADV-04 | Raise ordinary skill 0→4 during creation | Spend `10` skill points |
| ADV-05 | Raise professional skill 0→4 during creation | Spend `20` skill points |
| ADV-06 | Decrease confirmed parameter 6→5, multiplier 1 | Refund `24` EXP |
| ADV-07 | Delete confirmed ordinary skill at level 4, multiplier 2 | Refund `20` EXP |
| ADV-08 | Delete confirmed professional skill at level 3, multiplier 3 | Refund `36` EXP |
| ADV-09 | Delete unconfirmed professional skill at level 3 | Refund `12` skill points |
| ADV-10 | Remove additional parameter at level 4 from confirmed character, multiplier 1 | Refund `40` EXP |
| ADV-11 | Remove additional parameter at level 2 from unconfirmed character | Refund `2` parameter points |
| ADV-12 | Attempt normal upgrade without enough currency | Reject; no mutation |
| ADV-13 | Attempt decrease at minimum | Reject; no mutation |
| ADV-14 | Confirm with points remaining | Reject |
| ADV-15 | Confirm with both balances zero | Succeed and set phase advancement |

**Derived attributes**

| ID | Scenario | Expected |
| --- | --- | --- |
| DER-01 | STR 3, WILL 2, health modifier 1 | Max Health `16` |
| DER-02 | WILL 4, stress modifier −1 | Max Stress `17` |
| DER-03 | AGI 3, MIND 4, defense base 9, modifier 0 | Defense `12` (floor 12.5) |
| DER-04 | Same as DER-03, defense modifier 1 | Defense `13` (floor 13.5) |
| DER-05 | AGI 2, MIND 5, initiative modifier −1 | Initiative `6` |
| DER-06 | Rename STR label without changing ID | Max Health unchanged |
| DER-07 | Add informational additional parameter at 6 | Health/Stress/Defense/Initiative unchanged |

**Dice**

| ID | Raw dice | Parameter | Skill | Modifier | Expected |
| --- | --- | --- | --- | --- | --- |
| ROLL-01 | 1, 2 | 3 | 2 | 0 | Total `7`; mapped `0 + 2` |
| ROLL-02 | 6, 5 | 1 | 1 | 0 | Total `15`; mapped `8 + 5` |
| ROLL-03 | 1, 6 | 0 | 0 | 2 | Total `10`; no critical |
| ROLL-04 | 6, 6 | 0 | 0 | 0 | Total `16`; automatic success vs difficulty 23 |
| ROLL-05 | 1, 1 | 6 | 6 | 100 | Automatic failure despite numeric total |
| ROLL-06 | 4, 5 | 2 | 3 | −1 | Total `13`; equals difficulty 13 → success |
| ROLL-07 | 4, 5 | 0 | 0 | 0 | No difficulty → no ordinary success/failure |
| ROLL-08 | 6, 6 | any | any | any | Raw critical metadata preserved in flags |

**NPC generation**

| ID | Scenario | Expected |
| --- | --- | --- |
| NPC-01 | Default four base, Normal | Eligible sum exactly `16` |
| NPC-02 | Default four base, Weak | Eligible sum exactly `13` |
| NPC-03 | Default four base, Strong | Eligible sum exactly `19` |
| NPC-04 | Default generation | Every base 1–6; every additional 0–max |
| NPC-05 | Additional parameter excluded | Its value unchanged; not counted in pool sum |
| NPC-06 | Pool below minima or above maxima | Reject; actor unchanged |
| NPC-07 | Randomize NPC | Skills, images, theme, resources, EXP unchanged |
| NPC-08 | Abyss-style additional max 1, included | Generated value is 0 or 1 |
| NPC-09 | Inject deterministic RNG | Same input RNG sequence yields same parameter values |

**Data/settings/localization**

| ID | Scenario | Expected |
| --- | --- | --- |
| DATA-T01 | Missing additional parameter key | Resolves to `0` |
| DATA-T02 | Missing base parameter key | Resolves to `1` |
| SET-T01 | Duplicate additional ID | Reject |
| SET-T02 | Remove base parameter | Reject |
| SET-T03 | Lower additional max below an existing actor value | Reject |
| SET-T04 | Multiplier outside 1/2/3 | Reject |
| SET-T05 | Settings mutation as player | Reject |
| L10N-T01 | EN and RU key sets | Exact parity |
| L10N-T02 | Base parameter fallbacks | Match §4.1 in both languages |

### 13.2 Manual Foundry acceptance checks

- Launch on Foundry 14.371 with no modules enabled.
- Verify the character and NPC sheets use the dashboard layout: name/player name, stat strip, abbreviation-only parameters beneath the stats, portrait on the right, two-column features, token image on the right, and four-column skills.
- Verify Main, Inventory, and Settings navigation; Settings is aligned right. Fate and attribute modifiers are available on Settings.
- Verify parameter `−`/`+` controls are visible during creation and for NPCs, and for confirmed characters only when enough EXP exists for the next level.
- Create a character: base parameters are 1, pools are 12/24; Confirm stays disabled until both are exactly spent.
- Add a skill at level 0: no skill points are spent, the skill shows an invested cost of 0, and remaining skill points are visible in the Skills tab until creation is confirmed.
- Confirm creation, then verify the Skills-tab creation balance disappears and EXP is shown in the compact header control with working `+1`/`−1` buttons.
- Complete creation, confirm, then verify further upgrades cost EXP at multiplier 1/2/3.
- Rename a base parameter in GM settings: labels change, actor values and formulas do not.
- Add Abyss with max 1 and NPC exclusion: existing actors show 0; PCs can level it within normal creation/EXP rules; NPC randomizer preserves its current value and does not count it.
- Add a normal additional parameter with max 6: existing actors show 0; randomizer may allocate to it.
- Remove an additional parameter as GM: confirm warning, keys disappear from PCs/NPCs, PC refunds follow current phase and multiplier.
- Gray-out controls and tooltips are correct for players; GM direct edit works.
- Owner can edit theme and images; observer cannot; GM can always edit.
- Global theme changes affect uncustomized sheets but not customized ones; reset restores defaults.
- Set portrait and token art through native FilePicker; verify both appear correctly in sheet and token configuration.
- Roll from a skill with each parameter in turn; verify dialog fields, mapping, criticals, difficulty equality, chat breakdown, and flags.
- Open the roll dialog: No Difficulty is selected by default and the custom number field is hidden. Choosing a preset difficulty changes the selection; choosing Custom shows the custom field.
- Change each difficulty preset's target number in GM settings and verify the roll-dialog button labels and calculated outcomes use the configured values.
- Switch Foundry UI to Russian: all system UI is Russian; custom content is untouched.
- NPC Weak/Normal/Strong display computed totals 13/16/19 by default; Random assigns exact eligible total without exceeding caps.
- Reload the world; all values, phases, themes, images, and settings persist.

## 14. Requirement traceability summary

| Project requirement | Primary requirements |
| --- | --- |
| Automatic 2d6 rules; 1→0, 6→8; 1,1 crit fail; 6,6 crit | ROLL-001–ROLL-018 |
| Global parameters rename/add; permissions | SETTINGS-001–SETTINGS-013, PARAM-001–PARAM-009 |
| Free-form skills; any skill with any parameter | SKILL-001–SKILL-008, ROLL-011 |
| NPC Weak/Normal/Strong and Random | NPC-001–NPC-014 |
| Point totals and per-parameter 6 cap for random NPCs | NPC-006–NPC-014 |
| Main and token image slots using vanilla behavior | IMG-001–IMG-005 |
| Draft dashboard layout, player name, Main/Inventory/Settings navigation | UI-001–UI-011, DATA-001–DATA-010 |
| EN/RU localization | L10N-001–L10N-004, CHAT-001 |
| Correct EXP costs, refunds, gray-out controls, GM multipliers | EXP-001–EXP-013, CREATE-007–CREATE-014 |
| Customizable fonts, text color, background, skills | THEME-001–THEME-006, SKILL-001–SKILL-008 |
| Character creation and confirmation | CREATE-001–CREATE-014 |
| Derived stats and mutable defense base | DERIVE-001–DERIVE-009, SETTINGS table |
| Level 0 skill cost, visible creation skill balance, compact EXP controls | SKILL-003, CREATE-004/CREATE-005, UI-003, UI-006 |
| Difficulty buttons, custom default, configurable targets | ROLL-008/ROLL-009, SETTINGS table, SETTINGS-012 |
| Setting-specific Abyss parameter | PARAM-004, PARAM-007, SETTINGS-006–SETTINGS-010 |
| Content descriptions and free-form features/equipment | SKILL-006, DATA-006, UI-004, UI-005 |

## 15. Decisions locked

- Additional parameters support a configurable maximum specifically so Abyss can exist as a setting-specific 0–1 parameter without hardcoding.
- `excludeFromNpc` affects random generation only; excluded parameters remain visible and manually editable.
- After confirmation, all normal decreases refund EXP at the current multiplier. Reopening creation switches normal refunds back to creation points.
- Defense always rounds down and its base is globally configurable.
- NPCs are edited directly and do not spend creation points or EXP.
- Starting pools are defaults, not retroactive migrations.
- Features and equipment may carry mechanical changes; their descriptions remain free-form.

No design questions remain open for the beta. Preserve the requirement IDs above
and add tests before wiring UI where practical.

## 16. Beta extension: resources, attack costs, and role colors

This section records the approved extension implemented during beta. It does not
change the existing advancement, roll, or settings contracts except where stated.

### 16.1 Actor resources

- **RESOURCE-001:** Actors store free-form resources in
  `system.customResources`:
  ```js
  [{
    id: "generated-id",
    name: "Mana",
    type: "natural",      // "natural" | "ordinary"
    value: 3,
    max: 10,              // null or omitted = no maximum
    linkedItemId: ""      // equipment item id for a linked item resource
  }]
  ```
- **RESOURCE-002:** `natural` resources are always displayed before `ordinary`
  resources. Natural resources are shown in the sheet header below Health and
  Stress; only the first two natural resources appear there. The Resources tab
  lists both groups, with Natural first.
- **RESOURCE-003:** Current value and optional maximum are editable integers.
  Empty maximum means no maximum.
- **RESOURCE-004:** Deleting a resource removes references to it from custom
  attacks and equipment attacks in the same actor update.
- **RESOURCE-008:** Custom resources store `maxMode` (`fixed`, `parameter`, or
  `skill`) and `maxSource`. Fixed maximums use the stored `max`; parameter
  maximums use the actor's effective parameter value; skill maximums use the
  actor's skill level. A missing or invalid source means no maximum.
- **RESOURCE-009:** Resource dialogs expose the maximum type and parameter/skill
  source. The sheet displays dynamic maximums read-only with their source, and
  the action overlay, roll resource options, token-bar updates, and adjustment
  controls use the resolved effective maximum.
- **RESOURCE-010:** Custom resources expose a drag handle; dropping one resource
  onto another of the same type swaps their stored order. Fate remains fixed at
  the top and has no handle. Natural resources stay grouped before ordinary
  resources. The stored order drives the Resources tab, the sheet header, and
  the placement of natural resources in the action overlay.

### 16.2 Attack resource costs and roll resource use

- **RESOURCE-005:** Custom attacks and equipment attacks store
  `resourceId` and `resourceCost`. The attack editor offers a resource dropdown
  and a numeric amount.
- **RESOURCE-006:** The roll dialog offers an optional resource-use checkbox.
  It is off by default for ordinary rolls and preselected for attacks that have
  a configured resource. Resource details are hidden until the checkbox is on.
- **RESOURCE-007:** A roll with resource use validates that the resource exists
  and has enough value, then deducts the amount in one actor update. Chat cards
  and flags record the resource name, spent amount, and remaining value.

### 16.3 Feature presentation

- **FEATURE-001:** Main-tab feature cards display the feature name followed by
  its type icon (`+`, `−`, or clock). The description is clamped to three lines.
- **FEATURE-002:** Clicking a feature card opens the full description in a
  dialog. Edit and delete controls remain separate actions.

### 16.4 Role colors

- **THEME-007:** Global appearance and per-actor appearance include
  `positiveColor`, `negativeColor`, and `stressColor`.
- **THEME-008:** Positive color applies to Health, positive features, parameter
  increase controls, and skill increase controls. Negative color applies to
  negative features, parameter decrease controls, and skill decrease controls.
  Stress uses the stress color, which defaults to blue.
- **THEME-009:** Existing theme validation rules apply: colors are hex values,
  and actor customization continues to override global defaults until reset.
- **THEME-010:** Global settings **Save** uses the Roll button text color.
  Actor action overlay and fixed battlefield text use the action overlay text
  colors, including muted variants for secondary labels.

## 17. Battlefield system

- **BATTLE-001:** A **Battle** scene-control button with a sword icon is added
  at the bottom of the left scene-control menu. It does not toggle the battlefield
  itself; its tool palette contains **Open / Close Battlefield** and
  **Show Battlefield to All Players**. The control and toggle tool use a dark
  yellow background while the battlefield is active. The battlefield is
  GM-managed; players may move their own tokens between fields with the left and
  right arrow keys.
- **BATTLE-002:** Battlefield state is stored in the current scene's
  `flags.yaus.battlefield`:
  ```js
  {
    active: true,
    initialized: true,
    showAllNonce: 0,
    combatId: "combat-id",
    combatCreated: true,
    position: { left: 120, top: 90 },
    pinned: false,
    canvasPosition: null,
    slots: {
      notInBattle: ["token-id"],
      cqb: ["token-id"],
      close: [],
      normal: [],
      far: []
    }
  }
  ```
- **BATTLE-003:** The overlay is a semi-transparent, draggable HTML panel over
  the map. It contains **Not in Battle** (8 slots per row) and the **Distance**
  fields **CQB**, **Close**, **Normal**, and **Far** (2 slots per row). A new row
  is added whenever the current row is full.
- **BATTLE-004:** The GM adds tokens by selecting canvas tokens and clicking an
  empty slot, by dragging canvas tokens onto a slot, by dragging actor entries
  from the Actors sidebar, or by dragging between overlay slots. Dragging an
  actor creates or reuses a token on the scene. Removing a token or moving it to
  Not in Battle removes it from the battle.
- **BATTLE-004a:** Clicking a token in the battlefield toggles its Foundry target
  state, matching the normal Select Targets behavior. Shift-click keeps other
  targets. The chip shows a targeted highlight.
- **BATTLE-004b:** Each GM-visible token chip has small left/right arrow buttons
  for moving it to the adjacent battlefield field, plus an HP bar and a shield
  Defense value between the arrows.
- **BATTLE-004c:** The first time a battlefield is created, all non-hidden
  tokens on the current scene are placed in Not in Battle. Reopening an
  initialized battlefield preserves the existing slots.
- **BATTLE-004d:** A player can select a token they own and use the left and
  right arrow keys to move it one field in that direction. Movement is relayed
  to the active GM through a user query; the GM verifies ownership before
  updating the scene battlefield state. Players cannot move tokens they do not
  own.
- **BATTLE-005:** Starting the battlefield creates or reactivates a Foundry
  Combat for the scene. A Combat created by the battlefield is tracked with
  `combatCreated`; an existing Combat is reused without claiming ownership.
  Tokens in distance fields become Combatants and receive their derived
  Initiative once, when first added to battle.
- **BATTLE-006:** Combatant sorting uses Initiative first, then PCs before NPCs,
  then higher effective AGI among PCs, then stable random combatant ID order for tied PCs. A GM can edit initiative
  values in the normal combat tracker; existing combatants are not automatically
  updated when actor statistics change.
- **BATTLE-007:** Weapon items and custom attacks store `rangeEnabled` (used by
  special weapons and custom attacks), `defaultRange` (default `normal`),
  `rangeModifiers` per distance band, and `rangeDisabled` per distance band.
  Ranged weapons always use their range table; special weapons and custom
  attacks opt in with the checkbox; melee weapons do not use range tables.
- **BATTLE-008:** Attack roll dialogs show a distance selector outside battle.
  Outside battle, the selector preselects the attack's configured
  `defaultRange` (Normal by default) and remains freely changeable. Inside
  battle, when the attacker and all selected targets have battlefield slots in
  distance fields, the distance is derived from the slot gap: same field = CQB,
  one field apart = Close, two = Normal, three or more = Far. The selector
  becomes read-only and shows the derived distance.
- **BATTLE-009:** The selected distance's modifier is added to the attack total
  and recorded in chat and message flags. A distance marked disabled by the
  weapon is reported with a warning in the roll dialog and chat card.
- **BATTLE-010:** The overlay close button hides the battlefield only for
  players. While the battlefield is active, a GM cannot hide it with this
  button; they receive a warning to stop it through the Battle control in the
  left scene-control menu. The close button is hidden while the battlefield is
  pinned. The GM's **Show Battlefield to All Players** action activates the
  battlefield, increments `showAllNonce`, and clears all clients' local hidden
  state so every user sees it again.
- **BATTLE-011:** The Add Item and Add Custom Attack dialogs are scrollable so
  their lower fields and footer remain reachable on small screens.
- **BATTLE-012:** Token chips show the current HP number over the HP bar. Not in
  Battle starts with two centered slots and always keeps one empty slot; slots
  grow one at a time up to eight in the top row, then continue on the next row.
- **BATTLE-013:** Stopping the battlefield through the Battle scene-control
  action clears all slots and initialization, resets combat tracking, deletes
  the Foundry Combat created by the battlefield, and resets the pinned state.
  Pre-existing Combat encounters that were reused are left intact.
- **BATTLE-014:** The pin button sits immediately before the close button in
  the battlefield header and is available to the GM. Pinning stores the panel's
  current top-left position in canvas coordinates, sets `pinned`, increments
  `showAllNonce`, and makes the panel map-anchored. While pinned, the panel is
  draggable by its header, the close button is hidden, and canvas pan/zoom moves
  the panel with the map independently for each client. Unpinning restores the
  floating panel at its current screen position.
- **BATTLE-015:** The pinned battlefield persists in the scene flag and is
  shared by all clients. It renders below Foundry application windows so
  character sheets and other windows can cover it comfortably.
- **BATTLE-016:** Global battlefield settings choose between **Floating** and
  **Fixed** display and default to **Fixed**. Floating keeps the movable panel
  with pin and close controls. Fixed docks the panel directly above the actor
  action overlay with an 8px gap and the same width, and it cannot be dragged.
  Opening the battlefield reveals it to every client.
- **BATTLE-017:** The fixed battlefield uses the actor action overlay colors,
  hides the pin and close controls, and can be minimized by any user. While
  minimized it shows **Battlefield minimized - battle is still ongoing** and
  restores when clicked.
- **BATTLE-018:** Closing an active battlefield from the Battle scene control
  asks **Are you sure you want to end battle?** first. Confirming clears every
  battlefield slot, removes the overlay for all players, resets initialization
  and pinned state, and deletes the Combat created by the battlefield.
- **BATTLE-019:** The fixed battlefield uses the action overlay theme text,
  muted text, icon, and button colors for headings, round labels, token names,
  hints, and empty-slot text. No battlefield text may remain hardcoded to a
  light color when a light theme is selected.
- **BATTLE-020:** Custom attack creation and edit dialogs expose an optional
  range table with a default distance (Normal by default), a modifier for each
  distance band, and a **Disabled** flag for each band. Custom attack rolls from
  the character sheet and action overlay use the stored table.

## 18. Sheet, roll, and feature refinements

- **SHEET-001:** The token artwork panel has a top-right cogwheel button which
  opens Foundry's standard Prototype Token configuration sheet. The button is
  only shown to users who can edit the actor and only for world actors.
- **ROLL-019:** Melee attacks made from the battlefield against a target in a
  different field show a red warning in the roll dialog and chat card:
  **Not in CQB with target!** The attack is not blocked.
- **ROLL-020:** Chat cards for rolls with targets show a target summary with a
  small token image and the target's display name.
- **ROLL-021:** Non-attack roll dialogs default to **No Difficulty**. Difficulty
  remains selectable through the normal buttons and custom field.
- **ROLL-022:** Attack chat cards show the weapon, natural attack, or Fists name
  in large text directly below the actor header and re-roll button. The name is
  preserved when the card is re-rolled.
- **ROLL-023:** Attack re-roll dialogs with damage include a separate
  **Re-roll damage** checkbox. Re-rolled damage updates the card and is applied
  through the same actual-change rollback/reapply flow as the original result.
- **ROLL-024:** Re-roll history lists the new result of each die that was
  re-rolled after the resource description.
- **ROLL-025:** Re-roll penalties are calculated after reverting the previous
  result and before spending the re-roll resource. A re-roll therefore does not
  create its own Fate penalty; a later re-roll uses the Fate value present before
  that later resource spend.
- **FEATURE-003:** Feature cards place small edit/delete buttons to the left of
  the far-right type icon. Feature descriptions remain clamped to three lines.
- **FEATURE-004:** Temporary features store optional `addedOn` and `removedOn`
  text fields. `removedOn` is displayed at the bottom-right of the feature card.
- **EQUIP-001:** Equipped item and attack rows use compact name-button line
  height so their vertical spacing matches the compact Fists row.

## 19. Character action overlay

- **ACTION-001:** A bottom-screen action overlay replaces the Foundry hotbar by
  default. A small `/s` button to its left switches between the action overlay
  and the script/macro hotbar. The selected mode is remembered per user.
- **ACTION-002:** The overlay displays the current actor's token image on the
  left, spanning the top two rows. The three rows contain:
  - Top: editable HP bar with current/max, editable Fate with max, the second
    natural resource if present, and the fourth natural resource or the actor's
    name when no fourth natural resource exists.
  - Middle: editable Stress bar with current/max, the first and third natural
    resources if present, and a no-text Select Targets button.
  - Bottom: non-editable Defense and Initiative, up to three natural attack
    buttons, equipped weapon attack buttons, and a large default-roll d20 button.
- **ACTION-003:** Natural resource values are editable and formatted like Fate:
  name, editable current value, and optional `/ max`.
- **ACTION-004:** Players default to an owned character. If they own multiple
  characters, a top-left cogwheel button opens a character picker. The GM shows
  the last selected character, or `SELECT CHARACTER` when none is selected; the
  placeholder opens an actor picker.
- **ACTION-005:** Opening an owned actor sheet or selecting an owned token updates
  the overlay for players. For the GM, opening a character/NPC sheet or selecting
  a token updates the last-selected actor.
- **ACTION-006:** The overlay refreshes when its actor changes and persists the
  chosen actor and action/scripts mode as user flags.
- **ACTION-007:** Weapon item dialogs label the empty skill option
  **No skill/Manual**.
- **ACTION-008:** Battlefield token chips select their token on click by default.
  They toggle Foundry targets only while the Select Targets tool is active.
- **ACTION-009:** The HP and Stress bars share the same fixed width, so they line
  up vertically. The width steps down at narrower viewport breakpoints.

## 20. Sheet, inventory, and dialog refinements

- **ACTION-010:** The first attack button in the action overlay is always the
  built-in Fists attack, followed by up to three custom attacks and equipped
  weapon attacks in the combined order configured on the character sheet.
- **ACTION-011:** A Select Tokens button sits immediately left of Select Targets
  and activates the vanilla token-select tool.
- **ACTION-012:** The GM can set the overlay background, editable-field
  background, bar, icon, icon-number, and button colors in global settings.
- **ACTION-013:** The GM can set a shared background for custom dialogs/menus and
  a shared background for their editable fields.
- **ACTION-014:** Actor action overlay HP/Stress labels, max values, and actor
  name use the action overlay theme text colors, with muted variants for
  secondary labels. Light themes must not leave light text on light backgrounds.
- **SHEET-001:** Temporary feature cards and dialogs label the removal field
  **To remove**.
- **SHEET-002:** Custom attack and weapon dialogs omit the damage-formula and
  resource-cost helper text while keeping the `1d4+1` damage placeholder.
- **SHEET-003:** The inventory Name column is 0.6 times the Description column
  width, and Description content is centered.
- **SHEET-004:** Items with mechanical changes show a cogwheel after their name.
  Inventory attack/edit buttons are compact and right-aligned.
- **SHEET-005:** The header shows up to three custom resources, natural resources
  first, in a compact row directly beneath the HP/Stress stats.
- **SHEET-006:** Clothing items no longer expose or apply an Armor/Defense
  value.
- **SHEET-007:** NPCs receive the same default skills as characters.
- **SHEET-008:** NPC quick generation has a Confirm button that hides the
  generator for that actor.
- **SHEET-009:** The biography tab is read-only until Edit is pressed. Confirm
  saves the text. The duplicate biography button under the token is removed.
- **SHEET-010:** Portrait and token labels are hidden once a non-default image is
  selected.
- **CHAT-001:** Attack chat results show the hit damage as a large
  **Damage: N** line, matching the Total emphasis.

## 21. World items, battlefield polish, and scene defaults

- **ITEM-001:** The system registers four world Item subtypes: weapon, armor,
  clothing, and misc, with misc as the default creation type.
- **ITEM-002:** Opening a world Item uses the same YAUS item editor as the
  character inventory. Saving updates the world Item.
- **ITEM-003:** Dropping a world Item on a character sheet adds a copy to that
  character's inventory.
- **INV-001:** The inventory table has a leading thumbnail column and a compact
  image header.
- **INV-002:** The inventory header has an **Auto-sorting** button that orders
  items by type - weapon, armor, clothing, then misc - and alphabetically by name
  within each type.
- **INV-003:** Dragging an inventory item by its grip reorders items within the
  same actor and persists the new order.
- **BATTLE-001:** The battlefield token name row is a full-width HP bar with the
  name centered over it. Defense and Initiative appear in the row below, using
  the shield and running icons.
- **SCENE-001:** New scenes default to Token Vision off, Fog of War disabled,
  Gridless mode, and Global Illumination enabled unless the creation data
  explicitly provides those settings.
- **ROLL-028:** Difficulty buttons and the resource checkbox use the dialog
  field/text colors. The Roll button text color is configurable in global
  settings.

## 22. Global color presets and settings headers

- **THEME-001:** Global color preset choices are Default, Dark, White,
  Transparent Dark, Transparent White, Cream, and Custom.
- **THEME-002:** Choosing a preset fills all charsheet, actor-overlay, dialog,
  and chat color fields, including chat wrapper colors. Editing any custom color
  switches the preset to Custom.
- **THEME-003:** Charsheet, actor-overlay, dialog, and chat backgrounds and
  fields have opacity controls where transparency matters.
- **THEME-004:** The settings page headers are **Parameters customization**,
  **Base Skills customization**, **Battlefield**, **Icon selection**,
  **Charsheet colors**, **Actor action overlay**, and **Chat messages**.
- **THEME-005:** The default global color theme is the transparent dark preset,
  labeled **Default (Dark Transparent)**. The separate opaque default preset is
  removed.
- **THEME-011:** The **Chat messages** settings include font, inner card
  background and opacity, Foundry wrapper background and opacity, border color,
  and primary, secondary, header, accent, positive, and negative text colors.
  Every built-in preset defines values for all chat options.
- **THEME-012:** Foundry chat message wrappers use the configured wrapper
  background and opacity, border color, primary text color, and header text
  color for normal messages, including player messages. Whisper, blind, and
  emote messages retain Foundry's special background and border styling.
- **THEME-013:** Character and player name fields use a dedicated **Name field
  background** option, available in global and per-actor appearance settings.
  Every built-in preset defines a readable value.

## 23. Item sharing, resources, and weapon defaults

- **ITEM-004:** Inventory rows are draggable. Dropping one on another actor
  sheet prompts for Give/Copy and a quantity limited by the source stack.
- **ITEM-005:** Giving reduces or removes the source stack, unequips it, adds
  the requested quantity to the target, and posts a chat message.
- **ITEM-006:** Copying adds the requested quantity to the target and posts the
  same chat message without changing the source.
- **ITEM-007:** The item viewer can convert an item into an ordinary resource
  with its name, description, and quantity. The item can be deleted or kept.
- **RESOURCE-001:** Resources have an optional description shown in the edit
  dialog and as a tooltip on the header resource chips.
- **SHEET-011:** The header shows up to four resources.
- **SHEET-012:** Fate lives at the top of the Resources tab and cannot be deleted.
- **DIALOG-001:** Item viewer and mechanical-change sections use the dialog text,
  field, and border colors so White and Cream themes remain readable.
- **SKILL-001:** Default skills can be marked as the default for Melee or Ranged
  weapons. Assigning a category clears the previous assignment.
- **SKILL-002:** Weapon attacks resolve their skill from the configured default
  skill instead of fixed Melee/Shooting ids.

## 24. Sheet cleanup and per-actor appearance

- **SHEET-013:** Ordinary header resources have no frame border.
- **SHEET-014:** The Resources tab, Inventory, and Skills panels omit their
  explanatory hint text. The Fate hint is also removed.
- **THEME-006:** The actor Appearance panel exposes the same charsheet color
  options as global settings, including background opacity.
- **THEME-007:** The actor Appearance panel has a preset selector. Choosing a
  preset fills the fields; Apply saves it. Editing a field switches the preset
  to Custom.

## 25. Bar Brawl integration

- **BRAWL-001:** Bar Brawl integration is optional. The system MUST continue to
  work without the module installed.
- **BRAWL-002:** The **Bar Brawl Integration** settings menu is registered only
  when the Bar Brawl module is active and is restricted to GMs.
- **BRAWL-003:** The menu has two sections: **Player default token** for
  characters and **NPC default token** for NPCs.
- **BRAWL-004:** Each section exposes the native token resource settings
  (`displayBars`, `bar1.attribute`, and `bar2.attribute`) and the complete Bar
  Brawl `resourceBars` configuration, including attribute, value/max, colors,
  visibility, hide rules, position, indentation, style, label, inversion,
  approximation, images, and opacity.
- **BRAWL-005:** **Save** stores the section as the default preset for new
  actors of that type and mirrors the bar configuration into Bar Brawl's
  per-type defaults. **Apply to existing** updates every actor of that type and
  placed tokens on the active scene.
- **BRAWL-006:** HP, Stress, Fate, and custom resources are valid token bar
  attributes. HP and Stress expose derived maximum fields so Foundry treats
  them as bar resources. Custom resources expose `customResources.N` and
  `customResources.N.value` paths.
- **BRAWL-007:** Custom-resource token bar updates are converted into one
  `system.customResources` array update so the data model remains valid.
- **BRAWL-008:** New YAUS prototype tokens default to **Link Actor Data**.
  Existing YAUS prototype tokens are migrated to linked actor data on world
  load. Placed tokens are not retroactively relinked by this migration.
- **BRAWL-009:** The native token resource fields in the integration menu are
  synchronized with the Bar Brawl `bar1` and `bar2` entries. When a native bar
  attribute is set without a matching Bar Brawl entry, a default entry is
  created.
- **BRAWL-010:** New YAUS actors default their prototype token name to the actor
  sheet name. The main global settings include GM-only **Force inherit names
  for all NPCs and Unnamed NPCs** and **Force inherit names for all Player
  Characters** actions, which copy current sheet names to prototype tokens and
  placed tokens on every scene.

## 26. Skill readability, per-level effects, and linked resources

- **SKILL-009:** Skill names align to the left and wrap to multiple lines when
  needed. They MUST NOT be centered or clipped with an ellipsis.
- **EFFECT-001:** Mechanical changes support a `perLevel` boolean. Skill effects
  marked per level multiply their value by the skill level when totals, summaries,
  and source tooltips are calculated. Feature and item effects are not multiplied.
- **EFFECT-002:** The skill editor exposes a **per level** checkbox on every
  mechanical change row. The built-in Endurance effect is migrated once per world
  from `+1 Max HP` to `+1 Max HP (per level)`.
- **EFFECT-003:** The Resources & Modifiers panel shows a read-only chip left of
  each manual modifier input. The chip displays the combined modifier from
  skills, features, equipped items, and the manual override. Its tooltip lists
  each contributing source and the manual override value.
- **EFFECT-004:** Manual stat modifier fields store integers, default to `0`,
  and treat an empty field as `0`. Mechanical sources never overwrite the
  manual value; they are combined with it for derived stats.
- **EFFECT-005:** Attack event categories are `onHit` and `onBeingHit`. Both
  store an `attackType` of `any`, `melee`, or `ranged` and support event targets
  `event.ownStress`, `event.ownHp`, `event.damage`, `event.targetStress`, and
  `event.targetHp`. They apply only after an attack hits a targeted actor and
  only when the attack type matches or is `any`. `damage` modifies outgoing
  damage for `onHit` and incoming damage for `onBeingHit`; own/target resource
  targets adjust that side's current HP or Stress after damage. Current values
  never drop below `0`; HP healing is capped at maximum HP, while Stress may
  exceed its maximum so the over-stress warning still applies. Effects from
  skills and features are always active; item effects require the item to be
  equipped.
- **EFFECT-006:** Skill effect categories use `mode: "limitMax"` or
  `mode: "changeLevel"`. `limitMax` caps the target skill's developable level at
  the stored nonnegative value, with the lowest active cap winning. `changeLevel`
  adds its signed value to the skill's effective level. The effective level is
  clamped to a minimum of `0` and used for rolls. The original stored level is
  used for advancement costs, refunds, and deletion refunds.
- **SKILL-011:** The skill row displays the original stored level as the primary
  number and shows the effective level as a smaller value at its upper right
  when the two differ. A skill above an active maximum displays a warning and
  cannot be increased until it is lowered; character-creation confirmation also
  rejects over-limit skills.
- **SKILL-012:** Default-skill settings expose a **Fists** weapon-default slot
  alongside Melee and Ranged. The built-in Fists attack defaults to
  `1d2 + {skill}` and uses the configured Fists skill; if none is configured it
  falls back to the built-in Hand-to-Hand skill. Only one default skill may own
  each slot.
- **LINK-001:** Converting an item to a resource offers **Linked** in addition to
  the existing delete/keep choices. Linked conversion creates or updates an
  ordinary resource with `linkedItemId` set to the equipment item id and does not
  delete the item.
- **LINK-002:** While linked, changing the item quantity updates the resource
  value and changing the resource value updates the item quantity in the same
  actor update.
- **LINK-003:** Quantity and resource value may be `0`; zero does not delete a
  linked item or its resource. Giving away a linked item's full quantity leaves
  the item at `0`. Deleting the item clears the resource link but keeps the
  resource.
- **LINK-004:** Inline custom-resource value/max inputs and the action overlay use
  the resource update service instead of array-index form paths.
- **SHEET-015:** The Features and Equipped items & attacks panels have
  minimize/expand buttons immediately left of their Add buttons. Collapsing hides
  the corresponding list until expanded again.
- **SHEET-016:** The Fate header refill button is hidden while Fate equals its
  maximum and is shown again when Fate is below maximum.
- **SHEET-017:** The biography tab enriches safe Foundry HTML on render and
  resolves legacy `{{@d.*}}` / `{{@custom.*}}` placeholders for display only.
  Unknown placeholders are left untouched, and the stored biography text MUST
  NOT be rewritten by rendering.
- **SHEET-018:** A professional skill's badge appears beneath its level on the
  skill row. The skill dialog omits the redundant professional-skill hint.
- **SHEET-019:** Skill names use the same font family and weight as feature
  names, at `12px`, with a compact line height.
- **SHEET-020:** Skills, features, custom resources, custom attacks, and
  equipped items expose a dedicated drag handle. Dropping one row onto another
  swaps their stored order without changing their data. Skills and features
  reorder within their own lists; custom attacks and equipped items share one
  combined order and can be rearranged across types. Custom resources reorder
  within the natural or ordinary group, while Fate stays fixed first. Rows are
  not draggable from their normal content controls.

## 27. Critical attacks, creation limits, and Dice So Nice

- **SKILL-010:** Professional skills with a positive level are limited during
  unconfirmed character creation by the world `professionalSkillLimit` setting.
  The limit defaults to `2`, accepts integers `0–99`, and is used by sheet
  controls, confirmation, and the advancement services. The sheet displays the
  professional counter only during creation.
- **ROLL-026:** When an attack roll is a critical success, it hits and applies
  damage even when its total is below the target's Defense. A critical failure
  misses even when its total meets or exceeds Defense. Ordinary attacks hit when
  total `>=` Defense.
- **ROLL-027:** Attack dialogs whose weapon or attack has no enabled range table
  default to CQB. Attacks with an enabled range table default to Normal.
- **CRIT-EXP-001:** Critical success and critical failure EXP are independent.
  A character may receive both in the same session, and each type uses its own
  cooldown timestamp.
- **CRIT-EXP-002:** Re-rolling a critical refunds that award's EXP and clears the
  cooldown timestamp for the refunded type only when it still belongs to that
  award. A newer same-type award is preserved, and the other type is untouched.
- **DSN-001:** New chat messages containing YAUS rolls pass evaluated Foundry
  `Roll` objects to `ChatMessage.create`. When Dice So Nice is active, the module
  hides the card and reveals it after the dice animation finishes. Attack and
  damage rolls are ordered so the check/attack dice land before damage dice.
- **DSN-002:** Re-rolls update an existing message and are therefore animated
  explicitly through `game.dice3d.showForRoll`. The system waits for the
  animation before updating the card, shows only the re-rolled dice, animates
  damage after the check die when damage is re-rolled, and passes the message's
  speaker and visibility data.
- **DSN-003:** If Dice So Nice is unavailable, inactive, disabled for the client,
  or fails to animate, the roll and card update continue without delay.
- **THEME-014:** Roll-dialog secondary labels use the dialog text color. Range
  and melee warnings use the dialog negative color, which follows the active
  theme's negative color. This applies to the Cream preset and other themes.

## 28. Module compatibility

- **COMPAT-001:** Token HUD Wildcard (`token-hud-wildcard`) is supported. When
  the module is active and the prototype token uses a wildcard image path
  (`*`), YAUS offers previous/next token-image controls in the character sheet
  token panel and the character action overlay, and uses the selected image on
  chat cards. The action overlay also offers an apply control that updates placed
  tokens on the current scene. YAUS does not replace or patch the Token HUD and
  does not register a `renderTokenHUD` handler.
- **COMPAT-002:** Cycling updates only
  `prototypeToken.flags.token-hud-wildcard.default` with an image returned by
  `actor.getTokenImages()`. The wildcard texture path, `randomImg`, actor
  portrait, and all other Token HUD Wildcard flags remain untouched. Controls
  are not shown when the module is inactive or the token is not a wildcard.
- **COMPAT-003:** Token image and scale updates performed by Token HUD Wildcard
  use standard `TokenDocument` updates and remain compatible with YAUS linked
  tokens, resource data, and Bar Brawl flags.
- **COMPAT-004:** The action overlay's apply control updates the current image of
  every token belonging to the selected actor on the active scene to the
  wildcard image currently selected in the overlay. It updates only each
  token's `texture.src`; wildcard flags, the prototype wildcard path, the
  selected prototype default, and all other token data remain unchanged.

## 29. Action overlay resources and token status icons

- **ACTION-015:** Health, Stress, Fate, and each visible natural custom resource
  render as fill bars in the action overlay. Health and Stress labels and values
  are centered inside their bars and have full-height `+` and `-` buttons flush
  with the bar edges. Fate and custom resource value areas share an
  eight-character planning width; `+` and `-` controls appear when the formatted
  value leaves room and adjust the resource by one within its limits.
- **ACTION-016:** The action overlay shows two compact stacked quick-roll icon
  buttons immediately left of **Default roll**, sharing the same width. The upper
  button is taller and aligns its top edge with the Default roll button; the
  lower button aligns with its bottom edge. The upper button shows two d6 icons
  and maps raw faces through the YAUS rules (`1` becomes `0`, `6` becomes `8`).
  The lower button shows one d6 icon and uses the raw die result without face
  mapping. Both post a compact chat card with the raw dice and total; their full
  names remain available as tooltips.
- **THEME-015:** The actor action overlay theme defines separate HP, Stress,
  Fate, and custom-resource bar colors plus positive and negative button colors.
  Every built-in color preset supplies these values, and the settings form
  exposes them under the action overlay section.
- **FEATURE-005:** Temporary features store an optional SVG icon. The icon
  appears in the feature card's action row, immediately left of the Edit button,
  and uses the globally configured feature-icon color and opacity. Every
  built-in theme supplies defaults for both values. Icon paths resolve through
  Foundry's asset route and remain compatible with vanilla status-effect icons.
  The icon picker starts in `icons/svg/` when no icon is selected.
- **STATUS-001:** Temporary features with an icon and the optional high-stress
  marker use native Foundry `ActiveEffect` documents so vanilla token status
  icons render on map load and update after feature or Stress changes. This MUST
  NOT write icon data to token documents or alter Token HUD Wildcard settings.
- **STATUS-002:** The global high-stress option has an enabled checkbox and a
  selectable icon. The default icon is `icons/svg/terror.svg`. When enabled and
  an actor's Stress is above its warning threshold, the marker is present;
  otherwise it is removed. The marker follows the normal
  damage/resource/token updates and is refreshed on world load.
- **CHAT-002:** An injury warning on an attack chat card includes a **Make Temp
  Feat** button. The button opens the temporary-feature creation dialog for the
  injured actor in Add mode, prefilled with the localized Injury name.
- **SETTINGS-014:** The high-stress marker settings are world-scoped and
  GM-only. Changing them refreshes all YAUS actor status markers.

## 30. Phase Clock integration

- **PHASE-001:** Every Phase Clock feature is optional and activates only while
  the `phase-clock` module is active and its API is available. With the module
  inactive, YAUS behaves exactly as before and does not register time hooks or
  expose time-change controls.
- **PHASE-002:** Non-attack roll dialogs show a **Change time** checkbox in the
  same row as **Use a resource**. When enabled, the dialog expands to an
  **On result** choice (Any, On fail, On success), an **Advance/Revert** choice,
  and a phase-count field. Defaults are Any, Advance, 1. A critical success
  counts as success and a critical failure counts as failure; a roll without a
  difficulty only satisfies Any. Attack rolls never show the checkbox.
- **PHASE-003:** A matching roll applies the time change after the roll outcome
  is known. The change uses Phase Clock's public `advanceTime`/`reduceTime` API,
  so player requests are relayed through a GM. Advancing by N phases always
  steps N phase indices; a phase's visual length never changes the count.
- **PHASE-004:** Natural custom resources may store a `timeReplenish` setting:
  enabled, mode, interval, and unit. The default when enabled is **Add +1** every
  **1 Day**. Modes are Add +1 and Max out; units are Phases, Days, and Weeks.
  A natural resource records the world day and phase when its value decreases.
  Recovery occurs at the same phase after each interval. If the target day has
  fewer phases, recovery occurs on its last phase. A stored processed point
  prevents duplicate awards after reloads or time rewinds. Recovery never
  exceeds the resource's effective maximum and only runs on the primary active
  GM client.
- **PHASE-005:** YAUS registers its global color themes in Phase Clock's theme
  preset list through `registerThemePreset`: Dark, White, Transparent White,
  and the default dark-transparent palette. Phase Clock's built-in Cream preset
  is the existing YAUS cream palette. Themes are suggestions only; users may
  still select any preset or edit every color manually.
- **PHASE-006:** Phase Clock exposes `getPhaseCountForDay(absoluteDay)` so YAUS
  can resolve per-day phase counts for weekly schedules and special days without
  duplicating calendar logic.

## 31. Reroll rollback, multi-range attacks, and unnamed NPCs

- **ROLL-029:** A re-roll reverts the latest applied result before resolving and
  applying the new one. The message stores the actual before/after values for
  each changed HP, Stress, and custom-resource path. Rollback applies the inverse
  of the actual applied delta using the same minimum/maximum rules as the
  original application, so overkill is
  never restored and consecutive re-rolls never revert the original result
  repeatedly. Original roll resource costs are reverted and reapplied; Fate and
  custom resources spent on re-rolls are never refunded, and accumulated re-roll
  costs remain in the message. Critical EXP and its cooldown are refunded before
  the new award, and Phase Clock time changes are reverted and reapplied from
  the original requested settings.
- **ROLL-030:** Multi-target attacks use one shared 2d6 result. Each target
  calculates its own battlefield range modifier, total, and Defense comparison.
  Attack and re-roll costs are paid once. On-hit and on-being-hit effects still
  resolve per successfully hit target. Targets at a disabled range are reported
  as **Disabled** and never take damage, but they do not block other targets.
  The chat card groups hit/miss results by range and shows the damage result
  after the attack results.
- **ACTOR-001:** The `unnamedNpc` actor type reuses the NPC data model and sheet
  behavior, is labeled **Unnamed NPC**, and defaults its prototype token to an
  unlinked actor. Character-only economy and linked-token defaults do not apply
  to it.
- **ACTOR-002:** Unnamed NPCs use the NPC Bar Brawl preset and are included in
  NPC bulk operations such as adding missing default skills.
- **ACTOR-003:** The vanilla sheet configuration dialog for a YAUS actor exposes a
  GM-only **Actor Type** selector for Player Character, NPC, and Unnamed NPC.
  Changing type preserves shared actor data and embedded items, adds or removes
  NPC-only fields, and updates the prototype token's actor link to the new type's
  default.
- **ACTOR-004:** Observer users can switch between the Main, Inventory, Resources,
  and Biography tabs on any observed YAUS actor sheet. The Settings tab and
  mutating controls remain unavailable.
- **BARB-001:** Custom-resource indexes used by Bar Brawl bars and native token
  bars are remapped by stable resource ID whenever resources are added, deleted,
  or reordered. Bars for deleted resources are cleared rather than retargeted.
  Renaming a resource does not change indexes.
- **ROLL-031:** A re-roll is a guarded transaction. Before mutating state it
  marks the message's `rerollState` as rolling. A failed rollback or application
  marks it failed, posts a visible warning, and blocks further re-runs to prevent
  duplicate refunds. Time rollback also undoes the actual natural-resource
  recovery gains recorded for the reverted time change. Critical EXP cooldown
  removal uses Foundry v14's forced replacement operator so the stored key is
  actually deleted.
- **ROLL-032:** When the rolling player cannot update a hit target, all
  target-side damage and on-hit HP or Stress changes are not applied locally.
  Attacker-side effects still apply immediately to the owned attacker. The card
  records the pending target effects and shows a **GM-only Apply damage and
  effects** button. Applying it uses the GM's permissions, updates the targets,
  stores the actual before/after changes for the roll record, and clears the
  pending entries. Re-rolling a card that changed a target the player does not
  own requires a GM.
- **ROLL-033:** Unnamed NPC attackers never receive critical success or critical
  failure EXP, and no critical EXP cooldown is stored for them.
- **ROLL-034:** Attack roll dialogs expose an optional **Additional damage**
  formula from another source. Bare dice terms such as `d12` are normalized to
  `1d12`; formulas such as `d12+2`, `1d6+2`, and `4+2d6` are accepted. The
  additional formula is validated before the roll mutates state, combined with
  the attack's base damage, and may supply all of the damage when the base
  formula is empty. Re-roll damage re-evaluates the combined formula.
- **EFFECT-007:** Per-level mechanical changes for skills always use the stored
  skill level. Effective levels, which include skill-level effects, only apply
  to rolls and skill checks; they never feed back into effect multipliers.
