/**
 * Names NetHack players will recognise: shopkeepers, quest leaders and other
 * familiar figures from the game. Used as the default character name.
 */
export const nethackFamiliarNames: readonly string[] = [
  // Shopkeepers
  "Izchak", "Asidonhopo", "Akalapi", "Kabalebo", "Sipaliwini", "Annootok",
  "Hebiwerie", "Manlobbi", "Adjama", "Wonotobo", "Upernavik", "Inuvik",
  "Chibougamau", "Njezjin", "Tsjernigof", "Ossipewsk", "Gorlowka",
  // Quest leaders and nemeses
  "Carnarvon", "Pelias", "Karnov", "Hippocrates", "Arthur", "Orion",
  "Sato", "Twoflower", "Norn", "Neferet", "Ixoth",
  // Famous inhabitants of the Dungeons of Doom
  "Croesus", "Medusa", "Vlad", "Rodney", "Yendor",
];

export function pickRandomNethackName(random: () => number = Math.random): string {
  const index = Math.floor(random() * nethackFamiliarNames.length);
  return nethackFamiliarNames[Math.min(index, nethackFamiliarNames.length - 1)];
}
