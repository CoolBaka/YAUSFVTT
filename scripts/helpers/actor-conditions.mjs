import {
  getFatePenaltyMode,
  getInjuryCheckMode,
  getInjuryCheckStatic,
  getInjuryThresholdMode,
  getInjuryThresholdStatic,
  getStressPenalty,
  getStressThresholdMode
} from "../settings.mjs";
import {
  fatePenaltyFor,
  injuryThresholdFor,
  stressThresholdFor,
  stressWarningFor
} from "./conditions.mjs";

function healthMax(actor) {
  return Number(
    actor?.system?.derived?.healthMax
    ?? actor?.system?.resources?.health?.max
    ?? 0
  );
}

function stressMax(actor) {
  return Number(
    actor?.system?.derived?.stressMax
    ?? actor?.system?.resources?.stress?.max
    ?? 0
  );
}

function fateMax(actor) {
  return Number(
    actor?.system?.derived?.fateMax
    ?? actor?.system?.resources?.fate?.max
    ?? 0
  );
}

export function actorInjuryCheck(actor) {
  return injuryThresholdFor(
    healthMax(actor),
    getInjuryCheckMode(),
    getInjuryCheckStatic()
  );
}

export function actorInjuryThreshold(actor) {
  return injuryThresholdFor(
    healthMax(actor),
    getInjuryThresholdMode(),
    getInjuryThresholdStatic()
  );
}

export function actorStressState(actor) {
  const value = Math.max(0, Number(actor?.system?.resources?.stress?.value ?? 0));
  const max = Math.max(0, stressMax(actor));
  const threshold = stressThresholdFor(max, getStressThresholdMode());
  const warning = stressWarningFor(value, max, threshold, getStressPenalty());
  return { value, max, threshold, warning };
}

export function actorFatePenalty(actor) {
  return fatePenaltyFor(
    actor?.system?.resources?.fate?.value,
    fateMax(actor),
    getFatePenaltyMode()
  );
}

export function stressWarningMessage(warning) {
  if (warning?.level === "red") {
    return game.i18n.localize("YAUS.StressWarning.Red");
  }
  if (warning?.level === "yellow") {
    return game.i18n.format("YAUS.StressWarning.Yellow", {
      threshold: warning.threshold,
      penalty: warning.penalty
    });
  }
  return "";
}
