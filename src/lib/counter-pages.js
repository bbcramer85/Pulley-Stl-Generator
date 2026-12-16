export const generatorPageKeys = Object.freeze([
  "flatBeltPulley",
  "vBeltPulley",
  "sprocket",
  "straightCutGear",
  "bevelGear",
  "flywheel",
  "shaftSpacer",
  "lineshaftHanger",
  "speedReductionBracket",
  "miadyDryCellBattery",
  "headGasket",
  "roundIgnitorGasket",
  "squareIgnitorGasket",
  "dripOilerGasket",
]);

export const counterPageKeys = Object.freeze([...generatorPageKeys, "speed", "tractor", "flatBelt", "hit-and-miss"]);
const allowedPages = new Set(counterPageKeys);

export function isCounterPage(pageKey) {
  return allowedPages.has(pageKey);
}
