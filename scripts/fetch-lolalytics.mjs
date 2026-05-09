import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const DATA_DRAGON_VERSION_URL = "https://ddragon.leagueoflegends.com/api/versions.json";
const LOLALYTICS_BASE_URL = "https://lolalytics.com/lol";
const DEFAULT_LANES = ["top", "jungle", "mid", "bottom", "support"];
const DEFAULT_RANK = "emerald_plus";
const DEFAULT_PATCH = null;
const OUTPUT_PATH = "data/lolalytics-champion-stats.json";
const COUNTER_LIMIT = 30;

const laneAliases = new Map([
  ["mid", "mid"],
  ["middle", "mid"],
  ["adc", "bottom"],
  ["bot", "bottom"],
  ["botom", "bottom"],
  ["bottom", "bottom"],
  ["sup", "support"],
  ["support", "support"],
  ["jng", "jungle"],
  ["jg", "jungle"],
  ["jungle", "jungle"],
  ["top", "top"],
]);

const lolalyticsLaneParams = new Map([
  ["top", "top"],
  ["jungle", "jungle"],
  ["mid", "middle"],
  ["bottom", "bottom"],
  ["support", "support"],
]);

const championSlugOverrides = new Map([
  ["MonkeyKing", "wukong"],
]);

function parseArgs(argv) {
  const args = {
    champion: null,
    lane: null,
    all: false,
    rank: DEFAULT_RANK,
    patch: DEFAULT_PATCH,
    output: OUTPUT_PATH,
    delayMs: 1200,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--all") args.all = true;
    if (arg === "--champion") args.champion = argv[index + 1]?.toLowerCase() ?? null;
    if (arg === "--lane") args.lane = laneAliases.get(argv[index + 1]?.toLowerCase()) ?? argv[index + 1]?.toLowerCase() ?? null;
    if (arg === "--rank") args.rank = argv[index + 1] ?? DEFAULT_RANK;
    if (arg === "--patch") args.patch = argv[index + 1] ?? DEFAULT_PATCH;
    if (arg === "--output") args.output = argv[index + 1] ?? OUTPUT_PATH;
    if (arg === "--delay-ms") args.delayMs = Number(argv[index + 1] ?? args.delayMs);
  }

  return args;
}

function toLolalyticsSlug(championId) {
  if (championSlugOverrides.has(championId)) {
    return championSlugOverrides.get(championId);
  }

  return championId
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "accept-language": "en-US,en;q=0.9",
      "user-agent": "DraftIQ research crawler; contact: local-development",
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed ${response.status} ${response.statusText} for ${url}`);
  }

  return response.text();
}

function textAroundMetric(html, metric) {
  const index = html.indexOf(metric);
  if (index === -1) return "";
  return html.slice(Math.max(0, index - 80), Math.min(html.length, index + 80));
}

function percentBeforeMetric(text, metric) {
  const index = text.indexOf(metric);
  if (index === -1) return null;
  const context = text.slice(Math.max(0, index - 80), index);
  const matches = [...context.matchAll(/([0-9]+(?:\.[0-9]+)?)\s*%/g)];
  return matches.at(-1)?.[1] ? Number(matches.at(-1)[1]) : null;
}

function valueBeforeMetric(text, metric) {
  const index = text.indexOf(metric);
  if (index === -1) return null;
  const cleaned = text.slice(Math.max(0, index - 80), index);
  const matches = [...cleaned.matchAll(/([0-9][0-9,]*(?:\s*\/\s*[0-9][0-9,]*)?|[A-Z]\+?)(?=\s*$|\s+)/g)];
  return matches.at(-1)?.[1]?.trim() ?? null;
}

function numberBeforeMetric(text, metric) {
  const value = valueBeforeMetric(text, metric);
  if (!value) return null;
  const normalized = value.replaceAll(",", "");
  return Number.isFinite(Number(normalized)) ? Number(normalized) : null;
}

function htmlToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSummary(text) {
  const headingIndex = text.indexOf(" win rate in ");
  if (headingIndex === -1) return null;
  const start = Math.max(0, headingIndex - 80);
  const end = text.indexOf("Below is a detailed breakdown", headingIndex);
  if (end === -1) return null;
  const summary = text
    .slice(start, end)
    .replace(/\s+/g, " ")
    .trim();
  return summary.match(/([A-Z][^.!?]{1,80} (?:top|jungle|middle|bottom|support) has a .*)/)?.[1] ?? summary;
}

function extractNamedList(summary, startText, endText) {
  if (!summary) return [];
  const start = summary.indexOf(startText);
  if (start === -1) return [];
  const end = summary.indexOf(endText, start);
  if (end === -1) return [];
  return summary
    .slice(start + startText.length, end)
    .replaceAll("&amp;", "&")
    .split(/,|&/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeLane(lane) {
  return lane === "mid" ? "middle" : lane;
}

function extractQwikObjects(html) {
  const match = html.match(/<script type="qwik\/json">([\s\S]*?)<\/script>/);
  if (!match) return null;

  try {
    return JSON.parse(match[1]).objs;
  } catch {
    return null;
  }
}

function dereferenceQwikValue(value, objects, depth = 0) {
  if (depth > 8) return value;

  if (typeof value === "string" && /^[0-9a-z]+!?$/.test(value)) {
    const index = Number.parseInt(value.replace("!", ""), 36);
    if (Number.isInteger(index) && index >= 0 && index < objects.length) {
      return dereferenceQwikValue(objects[index], objects, depth + 1);
    }
  }

  if (Array.isArray(value)) {
    return value.map((item) => dereferenceQwikValue(item, objects, depth + 1));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, dereferenceQwikValue(item, objects, depth + 1)]),
    );
  }

  return value;
}

function isCounterLaneObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const lanes = ["top", "jungle", "middle", "bottom", "support"];
  return lanes.every((lane) => Array.isArray(value[lane]))
    && lanes.some((lane) => Array.isArray(value[lane][0]) && value[lane][0].length >= 6);
}

function extractCounterMatchups(html, lane, championsByKey) {
  const objects = extractQwikObjects(html);
  if (!objects) return [];

  const laneKey = normalizeLane(lane);
  for (const item of objects) {
    const resolved = dereferenceQwikValue(item, objects);
    if (!isCounterLaneObject(resolved)) continue;

    return resolved[laneKey].slice(0, COUNTER_LIMIT).map((row) => {
      const championId = Number(row[0]);
      const champion = championsByKey.get(championId);
      return {
        championId,
        championName: champion?.name ?? String(championId),
        championSlug: champion?.slug ?? String(championId),
        lane,
        winRate: Number(row[1]),
        delta1: Number(row[2]),
        delta2: Number(row[3]),
        pickRate: Number(row[4]),
        games: Number(row[5]),
      };
    });
  }

  return [];
}

function extractStats(html, lane, championsByKey) {
  const text = htmlToText(html);
  const summary = extractSummary(text);
  const detailText = summary ? text.slice(text.indexOf(summary) + summary.length) : text;
  const summaryMatch = summary?.match(
    /(?<champion>.+?) has a (?<winRate>[0-9.]+)% win rate in (?<rankBracket>.+?) on Patch (?<patch>[0-9.]+) coming in at rank (?<positionRank>[0-9]+\s*of\s*[0-9]+) and graded (?<tier>[A-Z]\+?) Tier/i,
  );

  return {
    displayedRankBracket: summaryMatch?.groups?.rankBracket ?? null,
    displayedPatch: summaryMatch?.groups?.patch ?? null,
    winRate: summaryMatch?.groups?.winRate ? Number(summaryMatch.groups.winRate) : percentBeforeMetric(detailText, "Win Rate"),
    wrDelta: percentBeforeMetric(detailText, "WR Delta"),
    gameAverageWinRate: percentBeforeMetric(detailText, "Game Avg WR"),
    pickRate: percentBeforeMetric(detailText, "Pick Rate"),
    tier: summaryMatch?.groups?.tier ?? valueBeforeMetric(detailText, "Tier"),
    positionRank: summaryMatch?.groups?.positionRank?.replace(/\s+of\s+/, " / ") ?? valueBeforeMetric(detailText, "Rank"),
    banRate: percentBeforeMetric(detailText, "Ban Rate"),
    games: numberBeforeMetric(detailText.slice(Math.max(0, detailText.indexOf("Ban Rate"))), "Games"),
    strongAgainst: extractNamedList(summary, "strong counter to", "while"),
    weakAgainst: extractNamedList(summary, "countered most by", ". The best"),
    counterMatchups: extractCounterMatchups(html, lane, championsByKey),
    summary,
  };
}

async function getChampionList() {
  const versions = JSON.parse(await fetchText(DATA_DRAGON_VERSION_URL));
  const version = versions[0];
  const championDataUrl = `https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`;
  const championData = JSON.parse(await fetchText(championDataUrl));

  return Object.values(championData.data).map((champion) => ({
    id: champion.id,
    key: Number(champion.key),
    name: champion.name,
    slug: toLolalyticsSlug(champion.id),
  }));
}

function buildLolalyticsUrl({ slug, lane, rank, patch }) {
  const params = new URLSearchParams({
    lane: lolalyticsLaneParams.get(lane) ?? lane,
    tier: rank,
  });
  if (patch) params.set("patch", patch);

  return `${LOLALYTICS_BASE_URL}/${slug}/build/?${params.toString()}`;
}

async function fetchChampionLaneStats({ champion, lane, rank, patch, championsByKey }) {
  const url = buildLolalyticsUrl({ slug: champion.slug, lane, rank, patch });
  const html = await fetchText(url);
  const stats = extractStats(html, lane, championsByKey);

  return {
    source: "lolalytics",
    sourceUrl: url,
    fetchedAt: new Date().toISOString(),
    championId: champion.key,
    championName: champion.name,
    championSlug: champion.slug,
    lane,
    rank,
    patch,
    ...stats,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const champions = await getChampionList();
  const championsByKey = new Map(champions.map((champion) => [champion.key, champion]));
  const selectedChampions = args.all
    ? champions
    : champions.filter((champion) => champion.slug === toLolalyticsSlug(args.champion ?? "zed"));
  const lanes = args.lane ? [args.lane] : DEFAULT_LANES;

  if (selectedChampions.length === 0) {
    throw new Error(`No champion matched "${args.champion}".`);
  }

  const results = [];
  for (const champion of selectedChampions) {
    for (const lane of lanes) {
      try {
        console.log(`Fetching ${champion.name} ${lane}`);
        results.push(await fetchChampionLaneStats({
          champion,
          lane,
          rank: args.rank,
          patch: args.patch,
          championsByKey,
        }));
      } catch (error) {
        console.warn(`Skipped ${champion.name} ${lane}: ${error.message}`);
      }
      await delay(args.delayMs);
    }
  }

  await mkdir(args.output.split("/").slice(0, -1).join("/") || ".", { recursive: true });
  await writeFile(args.output, `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    rank: args.rank,
    patch: args.patch,
    count: results.length,
    results,
  }, null, 2)}\n`);

  console.log(`Wrote ${results.length} records to ${args.output}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
