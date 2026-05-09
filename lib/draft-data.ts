export type Role = "TOP" | "JUNGLE" | "MID" | "ADC" | "SUPPORT";

export type Trait =
  | "engage"
  | "frontline"
  | "ap"
  | "ad"
  | "scaling"
  | "early"
  | "peel"
  | "cc"
  | "split"
  | "waveclear"
  | "objective"
  | "poke"
  | "dive"
  | "burst"
  | "dps"
  | "mobility"
  | "disengage"
  | "protect"
  | "utility";

export type Champion = {
  id: number;
  key: string;
  name: string;
  roles: Role[];
  traits: Trait[];
  damage: "AD" | "AP" | "MIXED";
  range: "melee" | "ranged";
  personalGames: number;
  personalWinRate: number;
};

export const DATA_DRAGON_VERSION = "16.9.1";

export const roles: Role[] = ["TOP", "JUNGLE", "MID", "ADC", "SUPPORT"];

export const champions: Champion[] = [
  { id: 266, key: "Aatrox", name: "Aatrox", roles: ["TOP"], traits: ["ad", "frontline", "dive", "early"], damage: "AD", range: "melee", personalGames: 16, personalWinRate: 0.5 },
  { id: 22, key: "Ashe", name: "Ashe", roles: ["ADC", "SUPPORT"], traits: ["ad", "cc", "poke", "dps", "utility"], damage: "AD", range: "ranged", personalGames: 28, personalWinRate: 0.57 },
  { id: 122, key: "Darius", name: "Darius", roles: ["TOP"], traits: ["ad", "frontline", "early"], damage: "AD", range: "melee", personalGames: 9, personalWinRate: 0.44 },
  { id: 131, key: "Diana", name: "Diana", roles: ["JUNGLE", "MID"], traits: ["ap", "dive", "burst", "engage", "objective"], damage: "AP", range: "melee", personalGames: 19, personalWinRate: 0.58 },
  { id: 81, key: "Ezreal", name: "Ezreal", roles: ["ADC"], traits: ["ad", "poke", "mobility", "scaling"], damage: "AD", range: "ranged", personalGames: 35, personalWinRate: 0.54 },
  { id: 59, key: "JarvanIV", name: "Jarvan IV", roles: ["JUNGLE", "TOP"], traits: ["engage", "frontline", "early", "cc", "dive"], damage: "AD", range: "melee", personalGames: 31, personalWinRate: 0.61 },
  { id: 40, key: "Janna", name: "Janna", roles: ["SUPPORT"], traits: ["peel", "disengage", "protect", "cc"], damage: "AP", range: "ranged", personalGames: 13, personalWinRate: 0.46 },
  { id: 222, key: "Jinx", name: "Jinx", roles: ["ADC"], traits: ["ad", "scaling", "dps"], damage: "AD", range: "ranged", personalGames: 44, personalWinRate: 0.55 },
  { id: 145, key: "Kaisa", name: "Kai'Sa", roles: ["ADC"], traits: ["ad", "ap", "mobility", "dive", "scaling"], damage: "MIXED", range: "ranged", personalGames: 22, personalWinRate: 0.5 },
  { id: 43, key: "Karma", name: "Karma", roles: ["SUPPORT", "MID"], traits: ["poke", "peel", "protect", "ap", "early"], damage: "AP", range: "ranged", personalGames: 11, personalWinRate: 0.45 },
  { id: 96, key: "KogMaw", name: "Kog'Maw", roles: ["ADC"], traits: ["ad", "ap", "scaling", "dps"], damage: "MIXED", range: "ranged", personalGames: 7, personalWinRate: 0.43 },
  { id: 64, key: "LeeSin", name: "Lee Sin", roles: ["JUNGLE"], traits: ["ad", "early", "mobility", "dive"], damage: "AD", range: "melee", personalGames: 25, personalWinRate: 0.48 },
  { id: 117, key: "Lulu", name: "Lulu", roles: ["SUPPORT"], traits: ["peel", "protect", "cc", "scaling"], damage: "AP", range: "ranged", personalGames: 21, personalWinRate: 0.62 },
  { id: 54, key: "Malphite", name: "Malphite", roles: ["TOP"], traits: ["frontline", "engage", "cc", "ap"], damage: "AP", range: "melee", personalGames: 14, personalWinRate: 0.57 },
  { id: 111, key: "Nautilus", name: "Nautilus", roles: ["SUPPORT"], traits: ["engage", "frontline", "cc", "early"], damage: "AP", range: "melee", personalGames: 18, personalWinRate: 0.56 },
  { id: 56, key: "Nocturne", name: "Nocturne", roles: ["JUNGLE"], traits: ["ad", "dive", "early", "objective"], damage: "AD", range: "melee", personalGames: 27, personalWinRate: 0.52 },
  { id: 61, key: "Orianna", name: "Orianna", roles: ["MID"], traits: ["ap", "scaling", "waveclear", "protect", "cc"], damage: "AP", range: "ranged", personalGames: 33, personalWinRate: 0.59 },
  { id: 78, key: "Poppy", name: "Poppy", roles: ["TOP", "JUNGLE", "SUPPORT"], traits: ["frontline", "cc", "peel", "early"], damage: "AD", range: "melee", personalGames: 12, personalWinRate: 0.5 },
  { id: 33, key: "Rammus", name: "Rammus", roles: ["JUNGLE"], traits: ["frontline", "engage", "cc"], damage: "AP", range: "melee", personalGames: 8, personalWinRate: 0.63 },
  { id: 360, key: "Samira", name: "Samira", roles: ["ADC"], traits: ["ad", "dive", "burst", "mobility"], damage: "AD", range: "ranged", personalGames: 18, personalWinRate: 0.53 },
  { id: 517, key: "Sylas", name: "Sylas", roles: ["MID", "TOP"], traits: ["ap", "dive", "burst", "mobility"], damage: "AP", range: "melee", personalGames: 20, personalWinRate: 0.51 },
  { id: 101, key: "Xerath", name: "Xerath", roles: ["MID", "SUPPORT"], traits: ["ap", "poke", "waveclear"], damage: "AP", range: "ranged", personalGames: 10, personalWinRate: 0.4 },
  { id: 157, key: "Yasuo", name: "Yasuo", roles: ["MID", "TOP"], traits: ["ad", "dive", "scaling", "mobility"], damage: "AD", range: "melee", personalGames: 15, personalWinRate: 0.47 },
  { id: 238, key: "Zed", name: "Zed", roles: ["MID"], traits: ["ad", "burst", "mobility", "dive"], damage: "AD", range: "melee", personalGames: 17, personalWinRate: 0.49 },
];

export const synergyPairs: Record<string, { score: number; style: string }> = {
  "59:61": { score: 18, style: "wombo engage" },
  "59:111": { score: 14, style: "layered initiation" },
  "131:157": { score: 20, style: "knock-up follow-up" },
  "360:111": { score: 18, style: "hard engage bot lane" },
  "96:117": { score: 22, style: "protect-the-carry" },
  "222:117": { score: 16, style: "late-game protection" },
  "81:43": { score: 14, style: "poke and tempo" },
  "56:61": { score: 10, style: "global pressure plus control" },
  "54:157": { score: 18, style: "knock-up follow-up" },
};

export const counterRules: Record<string, { score: number; reason: string }> = {
  "59:222": { score: 14, reason: "backline access against an immobile carry" },
  "59:101": { score: 12, reason: "reliable engage onto artillery mages" },
  "56:222": { score: 13, reason: "global dive pressure onto immobile carries" },
  "56:101": { score: 14, reason: "darkness and dive punish long-range setup" },
  "78:157": { score: 18, reason: "anti-dash tools deny mobility" },
  "78:145": { score: 12, reason: "anti-dash peel limits resets" },
  "33:222": { score: 16, reason: "armor stacking and taunt punish auto attackers" },
  "54:122": { score: 10, reason: "armor and engage scale well into physical damage" },
  "43:101": { score: 8, reason: "shields and speed help dodge poke windows" },
};

export const championById = new Map(champions.map((champion) => [champion.id, champion]));

export function portraitUrl(champion: Champion) {
  return `https://ddragon.leagueoflegends.com/cdn/${DATA_DRAGON_VERSION}/img/champion/${champion.key}.png`;
}
