/** NetHack's own markers for armor, amulets, rings and eyewear in use. */
const wornMarkerPattern =
  /\((?:being worn|embedded in your skin|on (?:left|right) (?:hand|claw|paw))/i;

/** Whether an inventory line describes an item the hero is wearing. */
export function isWornInventoryText(text: string): boolean {
  return wornMarkerPattern.test(text);
}
