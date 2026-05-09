import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const LOLALYTICS_BASE_URL = "https://lolalytics.com/lol";
const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const DEFAULT_RANK = "emerald_plus";
const DEFAULT_OUTPUT = "data/lolalytics-synergy.json";
const DEFAULT_OUTPUT_DIR = "public/data/lolalytics-synergy";

const laneAliases = new Map([
  ["top", "top"],
  ["jungle", "jungle"],
  ["jng", "jungle"],
  ["jg", "jungle"],
  ["mid", "mid"],
  ["middle", "mid"],
  ["bottom", "bottom"],
  ["bot", "bottom"],
  ["botom", "bottom"],
  ["adc", "bottom"],
  ["support", "support"],
  ["sup", "support"],
]);

const lolalyticsLaneParams = new Map([
  ["top", "top"],
  ["jungle", "jungle"],
  ["mid", "middle"],
  ["bottom", "bottom"],
  ["support", "support"],
]);

const tabTypes = [
  "common_synergy",
  "good_synergy",
  "bad_synergy",
  "delta_synergy",
  "delta_synergy_normalised",
];

function parseArgs(argv) {
  const args = {
    champion: "vayne",
    lane: "bottom",
    rank: DEFAULT_RANK,
    output: DEFAULT_OUTPUT,
    outputDir: DEFAULT_OUTPUT_DIR,
    limit: 12,
    allFromStats: false,
    delayMs: 750,
    browserPath: CHROME_PATH,
    maxRecords: null,
    minGames: 0,
    concurrency: 1,
    skipExisting: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--champion") args.champion = toSlug(argv[index + 1] ?? args.champion);
    if (arg === "--lane") args.lane = laneAliases.get(argv[index + 1]?.toLowerCase()) ?? args.lane;
    if (arg === "--rank") args.rank = argv[index + 1] ?? args.rank;
    if (arg === "--output") args.output = argv[index + 1] ?? args.output;
    if (arg === "--output-dir") args.outputDir = argv[index + 1] ?? args.outputDir;
    if (arg === "--limit") args.limit = Number(argv[index + 1] ?? args.limit);
    if (arg === "--all-from-stats") args.allFromStats = true;
    if (arg === "--delay-ms") args.delayMs = Number(argv[index + 1] ?? args.delayMs);
    if (arg === "--max-records") args.maxRecords = Number(argv[index + 1] ?? 0) || null;
    if (arg === "--min-games") args.minGames = Number(argv[index + 1] ?? args.minGames);
    if (arg === "--concurrency") args.concurrency = Math.max(1, Number(argv[index + 1] ?? args.concurrency));
    if (arg === "--skip-existing") args.skipExisting = true;
    if (arg === "--edge") args.browserPath = EDGE_PATH;
  }

  return args;
}

async function fileExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

function toSlug(value) {
  const lower = value.toLowerCase();
  if (lower === "wukong" || lower === "monkeyking") return "wukong";
  return lower.replace(/[^a-z0-9]/g, "");
}

function buildUrl({ champion, lane, rank }) {
  const params = new URLSearchParams({
    lane: lolalyticsLaneParams.get(lane) ?? lane,
    tier: rank,
  });
  return `${LOLALYTICS_BASE_URL}/${champion}/build/?${params.toString()}`;
}

async function extractCurrentSynergy(page, limit) {
  return page.evaluate((rowLimit) => {
    const blocks = [...document.querySelectorAll("div")]
      .filter((el) => String(el.className).includes("h-[146px]") && el.innerText.startsWith("Synergy\n"));

    return blocks.map((block) => {
      const laneImage = block.querySelector('img[alt$=" lane"]');
      const rawLane = laneImage?.alt?.replace(" lane", "") ?? null;
      const teammateLane = rawLane === "middle" ? "mid" : rawLane;
      const cards = [...block.querySelectorAll("a[href*='/lol/'][href*='/build/?lane=']")];
      const numbers = block.innerText
        .split(/\n+/)
        .map((value) => value.trim())
        .filter(Boolean)
        .filter((value) => /^-?\d+(?:\.\d+)?$|^\d{1,3}(?:,\d{3})+$/.test(value));

      return {
        teammateLane,
        rows: cards.slice(0, rowLimit).map((card, index) => {
          const href = card.getAttribute("href") ?? "";
          const teammateSlug = href.match(/\/lol\/([^/]+)\/build/)?.[1] ?? null;
          const teammateImages = [...card.querySelectorAll("img[src*='champx46']")];
          const teammateName = teammateImages.at(-1)?.alt ?? teammateSlug;
          const offset = index * 5;
          return {
            teammateSlug,
            teammateName,
            teammateLane,
            winRate: Number(numbers[offset]),
            delta1: Number(numbers[offset + 1]),
            delta2: Number(numbers[offset + 2]),
            pickRate: Number(numbers[offset + 3]),
            games: Number((numbers[offset + 4] ?? "0").replaceAll(",", "")),
          };
        }).filter((row) => row.teammateSlug && Number.isFinite(row.winRate)),
      };
    });
  }, limit);
}

async function fetchSynergy(args, sharedBrowser) {
  const url = buildUrl(args);
  const browser = sharedBrowser ?? await chromium.launch({
    executablePath: args.browserPath,
    headless: true,
  });
  let page;

  try {
    page = await browser.newPage({
      viewport: { width: 1400, height: 900 },
      userAgent: "DraftIQ local research browser",
    });

    await page.route("**/*", (route) => {
      const type = route.request().resourceType();
      if (["font", "media"].includes(type)) {
        route.abort();
        return;
      }
      route.continue();
    });

    const tabs = {};
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });

    for (const tabType of tabTypes) {
      await page.locator(`[data-type="${tabType}"]`).click();
      await page.waitForFunction(
        () => [...document.querySelectorAll("div")]
          .some((el) => String(el.className).includes("h-[146px]") && el.innerText.startsWith("Synergy\n")),
        { timeout: 10000 },
      );
      await page.waitForTimeout(600);
      tabs[tabType] = await extractCurrentSynergy(page, args.limit);
    }

    return {
      source: "lolalytics",
      sourceUrl: url,
      fetchedAt: new Date().toISOString(),
      championSlug: args.champion,
      lane: args.lane,
      rank: args.rank,
      tabs,
    };
  } finally {
    if (page) {
      await page.close().catch(() => {});
    }
    if (!sharedBrowser) {
      await browser.close().catch(() => {});
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.allFromStats) {
    const stats = JSON.parse(await readFile("data/lolalytics-champion-stats.json", "utf8"));
    let records = stats.results
      .filter((row) => row.championSlug && row.lane && row.winRate !== null && (row.games ?? 0) >= args.minGames)
      .map((row) => ({ champion: row.championSlug, lane: row.lane, rank: args.rank }));
    if (args.maxRecords) {
      records = records.slice(0, args.maxRecords);
    }

    await mkdir(args.outputDir, { recursive: true });
    const browser = await chromium.launch({
      executablePath: args.browserPath,
      headless: true,
    });
    const index = [];
    const failed = [];
    let cursor = 0;

    async function worker(workerId) {
      while (cursor < records.length) {
        const record = records[cursor];
        cursor += 1;
        const output = `${args.outputDir}/${record.champion}-${record.lane}.json`;
        try {
          if (args.skipExisting && await fileExists(output)) {
            console.log(`[${workerId}] Skipping existing synergy ${record.champion} ${record.lane}`);
            index.push({ championSlug: record.champion, lane: record.lane, output, skipped: true });
            continue;
          }
          console.log(`[${workerId}] Fetching synergy ${record.champion} ${record.lane}`);
          const data = await fetchSynergy({ ...args, ...record }, browser);
          await writeFile(output, `${JSON.stringify(data, null, 2)}\n`);
          index.push({ championSlug: record.champion, lane: record.lane, output });
        } catch (error) {
          failed.push({ championSlug: record.champion, lane: record.lane, error: error.message });
          console.warn(`[${workerId}] Skipped synergy ${record.champion} ${record.lane}: ${error.message}`);
        }
        await delay(args.delayMs);
      }
    }

    await Promise.all(Array.from({ length: args.concurrency }, (_, index) => worker(index + 1)));

    await browser.close();
    await writeFile(`${args.outputDir}/index.json`, `${JSON.stringify({
      generatedAt: new Date().toISOString(),
      count: index.length,
      failedCount: failed.length,
      records: index,
      failed,
    }, null, 2)}\n`);
    console.log(`Wrote ${index.length} synergy files to ${args.outputDir}`);
    return;
  }

  const data = await fetchSynergy(args);
  await mkdir(args.output.split("/").slice(0, -1).join("/") || ".", { recursive: true });
  await writeFile(args.output, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`Wrote synergy snapshot to ${args.output}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
