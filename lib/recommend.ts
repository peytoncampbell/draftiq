import { championById, champions, counterRules, synergyPairs, type Champion, type Role, type Trait } from "./draft-data";

export type Recommendation = {
  champion: Champion;
  modelWinProbability: number;
  finalScore: number;
  confidence: "Low" | "Medium" | "High";
  synergyScore: number;
  counterScore: number;
  comfortScore: number;
  teamCompFitScore: number;
  bestReason: string;
  explanations: string[];
  warnings: string[];
  strongWith: Champion[];
  strongAgainst: Champion[];
};

type TeamNeeds = {
  missing: Trait[];
  warnings: string[];
};

const importantNeeds: Trait[] = ["engage", "frontline", "ap", "ad", "cc", "peel", "waveclear", "scaling"];

function pairKey(a: number, b: number) {
  return `${a}:${b}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function getTeamNeeds(allyIds: number[]): TeamNeeds {
  const allyTraits = allyIds.flatMap((id) => championById.get(id)?.traits ?? []);
  const missing = importantNeeds.filter((need) => !allyTraits.includes(need));
  const warnings = missing.slice(0, 3).map((need) => `Your team currently lacks ${need.replace("-", " ")}.`);
  return { missing, warnings };
}

function scorePersonalComfort(champion: Champion) {
  const sampleConfidence = clamp(champion.personalGames / 30, 0, 1);
  const winRateSignal = clamp((champion.personalWinRate - 0.42) / 0.24, 0, 1);
  return Math.round((0.45 * sampleConfidence + 0.55 * winRateSignal) * 100);
}

function scoreSynergy(candidate: Champion, allyIds: number[]) {
  const scores = allyIds.map((id) => synergyPairs[pairKey(candidate.id, id)]?.score ?? 0);
  return clamp(50 + average(scores) * 2.25, 35, 100);
}

function scoreCounters(candidate: Champion, enemyIds: number[]) {
  const scores = enemyIds.map((id) => counterRules[pairKey(candidate.id, id)]?.score ?? 0);
  return clamp(50 + average(scores) * 2.5, 35, 100);
}

function scoreTeamFit(candidate: Champion, allyIds: number[]) {
  const needs = getTeamNeeds(allyIds);
  const filled = needs.missing.filter((need) => candidate.traits.includes(need)).length;
  return clamp(48 + filled * 12, 35, 100);
}

function estimateModelWinProbability(candidate: Champion, synergyScore: number, counterScore: number, teamCompFitScore: number) {
  const base = 0.5;
  const traitLift = candidate.traits.includes("cc") ? 0.008 : 0;
  const scoreLift = ((synergyScore - 50) * 0.0009) + ((counterScore - 50) * 0.0011) + ((teamCompFitScore - 50) * 0.0008);
  const personalLift = (candidate.personalWinRate - 0.5) * 0.12;
  return clamp(base + traitLift + scoreLift + personalLift, 0.46, 0.59);
}

function confidenceFor(champion: Champion, allyHits: number, enemyHits: number): Recommendation["confidence"] {
  const signalCount = allyHits + enemyHits;
  if (champion.personalGames >= 25 && signalCount >= 2) return "High";
  if (champion.personalGames >= 12 || signalCount >= 1) return "Medium";
  return "Low";
}

export function recommendChampions({
  role,
  candidateIds,
  allyIds,
  enemyIds,
}: {
  role: Role;
  candidateIds: number[];
  allyIds: number[];
  enemyIds: number[];
}): Recommendation[] {
  const pool = candidateIds.length
    ? candidateIds.map((id) => championById.get(id)).filter(Boolean) as Champion[]
    : champions.filter((champion) => champion.roles.includes(role));

  const rolePool = pool.filter((champion) => champion.roles.includes(role));
  const teamNeeds = getTeamNeeds(allyIds);

  return rolePool
    .filter((candidate) => !allyIds.includes(candidate.id) && !enemyIds.includes(candidate.id))
    .map((candidate) => {
      const allyPairs = allyIds
        .map((id) => ({ champion: championById.get(id), signal: synergyPairs[pairKey(candidate.id, id)] }))
        .filter((item) => item.champion && item.signal);
      const enemyPairs = enemyIds
        .map((id) => ({ champion: championById.get(id), signal: counterRules[pairKey(candidate.id, id)] }))
        .filter((item) => item.champion && item.signal);

      const synergyScore = Math.round(scoreSynergy(candidate, allyIds));
      const counterScore = Math.round(scoreCounters(candidate, enemyIds));
      const comfortScore = scorePersonalComfort(candidate);
      const teamCompFitScore = Math.round(scoreTeamFit(candidate, allyIds));
      const modelWinProbability = estimateModelWinProbability(candidate, synergyScore, counterScore, teamCompFitScore);
      const finalScore = Math.round((
        0.3 * modelWinProbability * 100 +
        0.2 * comfortScore +
        0.2 * synergyScore +
        0.2 * counterScore +
        0.1 * teamCompFitScore
      ) * 10) / 10;

      const filledNeed = teamNeeds.missing.find((need) => candidate.traits.includes(need));
      const explanations = [
        allyPairs[0]?.champion ? `${candidate.name} pairs well with ${allyPairs[0].champion.name} for ${allyPairs[0].signal.style}.` : `${candidate.name} has a stable baseline fit for this role.`,
        enemyPairs[0]?.champion ? `${candidate.name} is strong into ${enemyPairs[0].champion.name} because of ${enemyPairs[0].signal.reason}.` : "No major counter signal is available from the current enemy picks.",
        filledNeed ? `Your team lacks ${filledNeed}, and ${candidate.name} helps fill that gap.` : `${candidate.name} does not directly fill the biggest missing team need, so the pick leans on comfort and matchup value.`,
        candidate.personalGames >= 10
          ? `Your sample shows a ${Math.round(candidate.personalWinRate * 100)}% win rate over ${candidate.personalGames} games on ${candidate.name}.`
          : `Personal sample is thin on ${candidate.name}, so comfort confidence is lower.`,
      ];

      const warnings = [
        ...teamNeeds.warnings.filter((warning) => {
          const need = warning.split(" lacks ")[1]?.replace(".", "") as Trait | undefined;
          return need ? !candidate.traits.includes(need) : false;
        }).slice(0, 1),
      ];

      if (candidate.traits.includes("dive") && enemyIds.some((id) => championById.get(id)?.traits.includes("disengage"))) {
        warnings.push("Enemy disengage can punish failed dive timing.");
      }

      return {
        champion: candidate,
        modelWinProbability,
        finalScore,
        confidence: confidenceFor(candidate, allyPairs.length, enemyPairs.length),
        synergyScore,
        counterScore,
        comfortScore,
        teamCompFitScore,
        bestReason: explanations[0],
        explanations,
        warnings,
        strongWith: allyPairs.map((item) => item.champion as Champion),
        strongAgainst: enemyPairs.map((item) => item.champion as Champion),
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore)
    .slice(0, 5);
}
