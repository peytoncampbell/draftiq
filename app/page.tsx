"use client";

import {
  Activity,
  ArrowDownUp,
  Database,
  ExternalLink,
  Search,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import lolalyticsStats from "@/data/lolalytics-champion-stats.json";
import synergySnapshot from "@/data/lolalytics-synergy.json";

type Lane = "top" | "jungle" | "mid" | "bottom" | "support";
type LaneFilter = "all" | Lane;

type CounterRow = {
  championId: number;
  championName: string;
  championSlug: string;
  lane: Lane;
  winRate: number;
  delta1: number;
  delta2: number;
  pickRate: number;
  games: number;
};

type LolalyticsRow = {
  championId: number;
  championName: string;
  championSlug: string;
  lane: Lane;
  displayedPatch: string | null;
  displayedRankBracket: string | null;
  winRate: number | null;
  wrDelta: number | null;
  gameAverageWinRate: number | null;
  pickRate: number | null;
  banRate: number | null;
  games: number | null;
  tier: string | null;
  positionRank: string | null;
  strongAgainst: string[];
  weakAgainst: string[];
  sourceUrl: string;
  counterMatchups?: CounterRow[];
};

type SynergyRow = {
  teammateSlug: string;
  teammateName: string;
  teammateLane: Lane;
  winRate: number;
  delta1: number;
  delta2: number;
  pickRate: number;
  games: number;
};

type SynergySnapshot = {
  source?: string;
  sourceUrl?: string;
  fetchedAt?: string;
  championSlug: string;
  lane: Lane;
  rank?: string;
  tabs: Record<SynergyTab, { teammateLane: Lane; rows: SynergyRow[] }[]>;
};

const lanes: LaneFilter[] = ["all", "top", "jungle", "mid", "bottom", "support"];
const ranks = ["Emerald+"] as const;
const sortOptions = [
  { label: "Best score", value: "score" },
  { label: "Win rate", value: "winRate" },
  { label: "Games", value: "games" },
  { label: "Pick rate", value: "pickRate" },
  { label: "Ban rate", value: "banRate" },
] as const;
type SortKey = (typeof sortOptions)[number]["value"];

const synergyTabs = [
  { label: "Common", value: "common_synergy" },
  { label: "Good", value: "good_synergy" },
  { label: "Bad", value: "bad_synergy" },
  { label: "Delta", value: "delta_synergy" },
  { label: "Normalised", value: "delta_synergy_normalised" },
] as const;
type SynergyTab = (typeof synergyTabs)[number]["value"];

const MINIMUM_GAMES = 1000;
const rows = (lolalyticsStats.results as LolalyticsRow[])
  .filter((row) => row.winRate !== null && (row.games ?? 0) >= MINIMUM_GAMES);
const fallbackSynergySnapshot = synergySnapshot as SynergySnapshot;
const championIdBySlug = new Map(rows.map((row) => [row.championSlug, row.championId]));
const validTiers = new Set(["S+", "S", "A+", "A", "B+", "B", "C+", "C", "D"]);

function formatPercent(value: number | null | undefined) {
  return value === null || value === undefined || Number.isNaN(value) ? "-" : `${value.toFixed(2)}%`;
}

function formatNumber(value: number | null | undefined) {
  return value === null || value === undefined || Number.isNaN(value) ? "-" : value.toLocaleString();
}

function cleanTier(value: string | null | undefined) {
  return value && validTiers.has(value) ? value : null;
}

function tierLabel(row: Pick<LolalyticsRow, "tier">) {
  const tier = cleanTier(row.tier);
  return tier ?? "Unrated";
}

function rankLabel(row: Pick<LolalyticsRow, "positionRank">) {
  return row.positionRank ?? "No rank";
}

function rankSummary(row: Pick<LolalyticsRow, "tier" | "positionRank">) {
  return `${tierLabel(row)} tier - ${rankLabel(row)}`;
}

function championIconById(championId: number) {
  return `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/${championId}.png`;
}

function championImage(row: Pick<LolalyticsRow, "championId">) {
  return championIconById(row.championId);
}

function tinyChampionImage(slug: string) {
  const championId = championIdBySlug.get(slug);
  return championId ? championIconById(championId) : "";
}

function laneCount(lane: LaneFilter) {
  return lane === "all" ? rows.length : rows.filter((row) => row.lane === lane).length;
}

function scoreChampion(row: LolalyticsRow) {
  const games = row.games ?? 0;
  const baseline = row.gameAverageWinRate ?? 50;
  const rawWin = row.winRate ?? baseline;
  const confidenceGames = 3000;
  const win = ((games / (games + confidenceGames)) * rawWin) + ((confidenceGames / (games + confidenceGames)) * baseline);
  const pick = row.pickRate ?? 0;
  const sample = Math.min(Math.log10(games + 1) / 5.5, 1);
  const presence = Math.min(Math.sqrt(Math.max(pick, 0) / 12), 1);
  const lowSamplePenalty = games < 1000 || pick < 0.05 ? 8 : 0;
  return win + presence * 6 + sample * 4 - lowSamplePenalty;
}

function sortRows(list: LolalyticsRow[], sortKey: SortKey) {
  return [...list].sort((a, b) => {
    if (sortKey === "score") return scoreChampion(b) - scoreChampion(a);
    return (b[sortKey] ?? -1) - (a[sortKey] ?? -1);
  });
}

function SynergyTable({
  rows: tableRows,
}: {
  rows: SynergyRow[];
}) {
  return (
    <div className="mini-table-wrap">
      <table className="mini-table">
        <thead>
          <tr>
            <th>Champion</th>
            <th>Lane</th>
            <th>WR</th>
            <th>Delta 1</th>
            <th>Delta 2</th>
            <th>Games</th>
          </tr>
        </thead>
        <tbody>
          {tableRows.map((row) => (
            <tr key={`${row.teammateLane}-${row.teammateSlug}`}>
              <td>
                <span className="champion-mini">
                  {tinyChampionImage(row.teammateSlug) ? <img alt="" src={tinyChampionImage(row.teammateSlug)} /> : null}
                  {row.teammateName}
                </span>
              </td>
              <td><span className="lane-chip">{row.teammateLane}</span></td>
              <td className="good-stat">{formatPercent(row.winRate)}</td>
              <td>{formatPercent(row.delta1)}</td>
              <td>{formatPercent(row.delta2)}</td>
              <td>{formatNumber(row.games)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Home() {
  const [lane, setLane] = useState<LaneFilter>("all");
  const [rank] = useState<(typeof ranks)[number]>("Emerald+");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [selected, setSelected] = useState<LolalyticsRow | null>(null);
  const [synergyTab, setSynergyTab] = useState<SynergyTab>("good_synergy");
  const [activeSynergy, setActiveSynergy] = useState<SynergySnapshot | null>(null);
  const [synergyStatus, setSynergyStatus] = useState<"idle" | "loading" | "ready" | "missing">("idle");

  const displayedPatch = rows.find((row) => row.displayedPatch)?.displayedPatch ?? "unknown";
  const displayedRank = rows.find((row) => row.displayedRankBracket)?.displayedRankBracket ?? rank;
  const selectedChampionRows = selected
    ? rows.filter((row) => row.championId === selected.championId).sort((a, b) => (b.games ?? 0) - (a.games ?? 0))
    : [];

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = rows
      .filter((row) => lane === "all" || row.lane === lane)
      .filter((row) => !normalizedQuery || row.championName.toLowerCase().includes(normalizedQuery));
    return sortRows(filtered, sortKey);
  }, [lane, query, sortKey]);

  const topByLane = useMemo(() => {
    return (["top", "jungle", "mid", "bottom", "support"] as Lane[]).map((laneName) => ({
      lane: laneName,
      rows: sortRows(rows.filter((row) => row.lane === laneName), "score").slice(0, 3),
    }));
  }, []);

  const bestWinRate = useMemo(
    () => sortRows(filteredRows.filter((row) => (row.games ?? 0) >= 500), "winRate").slice(0, 5),
    [filteredRows],
  );

  const highestPresence = useMemo(
    () => [...filteredRows].sort((a, b) => ((b.pickRate ?? 0) + (b.banRate ?? 0)) - ((a.pickRate ?? 0) + (a.banRate ?? 0))).slice(0, 5),
    [filteredRows],
  );

  const synergyRows = useMemo(() => {
    const blocks = activeSynergy?.tabs?.[synergyTab] ?? [];
    return blocks.flatMap((block) => block.rows.map((row) => ({ ...row, teammateLane: block.teammateLane })));
  }, [activeSynergy, synergyTab]);

  useEffect(() => {
    if (!selected) {
      setActiveSynergy(null);
      setSynergyStatus("idle");
      return;
    }

    let cancelled = false;
    const fileName = `${selected.championSlug}-${selected.lane}.json`;
    setActiveSynergy(null);
    setSynergyStatus("loading");

    fetch(`/data/lolalytics-synergy/${fileName}`)
      .then((response) => {
        if (!response.ok) throw new Error("Missing synergy file");
        return response.json() as Promise<SynergySnapshot>;
      })
      .then((data) => {
        if (cancelled) return;
        setActiveSynergy(data);
        setSynergyStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        if (selected.championSlug === fallbackSynergySnapshot.championSlug && selected.lane === fallbackSynergySnapshot.lane) {
          setActiveSynergy(fallbackSynergySnapshot);
          setSynergyStatus("ready");
          return;
        }
        setActiveSynergy(null);
        setSynergyStatus("missing");
      });

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const showSynergyForSelected = synergyStatus === "ready" && activeSynergy?.championSlug === selected?.championSlug && activeSynergy?.lane === selected?.lane;
  const drawerCounters = selected?.counterMatchups?.slice(0, 12) ?? [];

  return (
    <main className="page-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">DraftIQ Patch {displayedPatch}</p>
          <h1>Best Champions This Patch</h1>
          <p className="hero-copy">
            Ranked champion-lane picks from the latest cached Lolalytics snapshot. Click any champion to inspect current win rate, pick rate, ban rate, games, matchups, and available synergy data.
          </p>
        </div>
        <div className="hero-card">
          <Database size={20} />
          <span>Champion-lanes</span>
          <strong>{rows.length}</strong>
          <small>{MINIMUM_GAMES.toLocaleString()}+ games shown</small>
        </div>
      </header>

      <section className="toolbar" aria-label="Champion filters">
        <label className="search-control">
          <Search size={18} />
          <input
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search champions"
            type="search"
            value={query}
          />
        </label>
        <div className="segmented" aria-label="Lane filter">
          {lanes.map((item) => (
            <button className={lane === item ? "selected" : ""} key={item} onClick={() => setLane(item)} type="button">
              <span>{item}</span>
              <b>{laneCount(item)}</b>
            </button>
          ))}
        </div>
        <div className="segmented compact" aria-label="Sort filter">
          {sortOptions.map((option) => (
            <button className={sortKey === option.value ? "selected" : ""} key={option.value} onClick={() => setSortKey(option.value)} type="button">
              <ArrowDownUp size={14} />
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section className="summary-grid">
        <div className="summary-card">
          <span>Patch</span>
          <strong>{displayedPatch}</strong>
        </div>
        <div className="summary-card">
          <span>Rank</span>
          <strong>{displayedRank}</strong>
        </div>
        <div className="summary-card">
          <span>Visible</span>
          <strong>{filteredRows.length}</strong>
        </div>
        <div className="summary-card">
          <span>Selected Lane</span>
          <strong>{lane}</strong>
        </div>
      </section>

      <section className="content-grid">
        <div className="primary-column">
          <section className="panel">
            <div className="panel-title">
              <div>
                <p className="eyebrow">Rankings</p>
                <h2>{filteredRows.length} champion picks</h2>
              </div>
              <p>Only champion-lanes with at least {MINIMUM_GAMES.toLocaleString()} games are shown.</p>
            </div>
            <div className="champion-list">
              {filteredRows.slice(0, 48).map((row, index) => (
                <button className="champion-row" key={`${row.championId}-${row.lane}`} onClick={() => setSelected(row)} type="button">
                  <span className="rank-number">{index + 1}</span>
                  <img alt="" className="portrait" src={championImage(row)} />
                  <span className="champion-main">
                    <strong>{row.championName}</strong>
                    <span className="rank-meta">
                      <span>Tier: {tierLabel(row)}</span>
                      <span>Rank: {rankLabel(row)}</span>
                    </span>
                  </span>
                  <span className="lane-chip">{row.lane}</span>
                  <span className="metric good">
                    <b>{formatPercent(row.winRate)}</b>
                    <small>Win</small>
                  </span>
                  <span className="metric">
                    <b>{formatPercent(row.pickRate)}</b>
                    <small>Pick</small>
                  </span>
                  <span className="metric">
                    <b>{formatPercent(row.banRate)}</b>
                    <small>Ban</small>
                  </span>
                  <span className="metric wide">
                    <b>{formatNumber(row.games)}</b>
                    <small>Games</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <aside className="side-column">
          <section className="panel">
            <div className="panel-heading">
              <Trophy size={18} />
              <h2>Best Win Rate</h2>
            </div>
            {bestWinRate.map((row) => (
              <button className="mini-row" key={`${row.championId}-${row.lane}-best`} onClick={() => setSelected(row)} type="button">
                <img alt="" src={championImage(row)} />
                <span>
                  <strong>{row.championName}</strong>
                  <small>{row.lane} · {formatNumber(row.games)} games</small>
                </span>
                <b>{formatPercent(row.winRate)}</b>
              </button>
            ))}
          </section>

          <section className="panel">
            <div className="panel-heading">
              <ShieldAlert size={18} />
              <h2>Highest Presence</h2>
            </div>
            {highestPresence.map((row) => (
              <button className="mini-row" key={`${row.championId}-${row.lane}-presence`} onClick={() => setSelected(row)} type="button">
                <img alt="" src={championImage(row)} />
                <span>
                  <strong>{row.championName}</strong>
                  <small>{row.lane} · pick {formatPercent(row.pickRate)}</small>
                </span>
                <b>{formatPercent((row.pickRate ?? 0) + (row.banRate ?? 0))}</b>
              </button>
            ))}
          </section>
        </aside>
      </section>

      <section className="panel lane-panel">
        <div className="panel-title">
          <div>
            <p className="eyebrow">Lane Leaders</p>
            <h2>Best characters by role</h2>
          </div>
        </div>
        <div className="lane-leaders">
          {topByLane.map((group) => (
            <article className="lane-card" key={group.lane}>
              <h3>{group.lane}</h3>
              {group.rows.map((row) => (
                <button key={`${group.lane}-${row.championId}`} onClick={() => setSelected(row)} type="button">
                  <img alt="" src={championImage(row)} />
                  <span>{row.championName}</span>
                  <b>{formatPercent(row.winRate)}</b>
                </button>
              ))}
            </article>
          ))}
        </div>
      </section>

      {selected ? (
        <div className="drawer-backdrop" role="presentation" onClick={() => setSelected(null)}>
          <aside className="detail-drawer" role="dialog" aria-modal="true" aria-label={`${selected.championName} details`} onClick={(event) => event.stopPropagation()}>
            <button className="close-button" onClick={() => setSelected(null)} type="button" aria-label="Close champion details">
              <X size={18} />
            </button>
            <header className="drawer-header">
              <img alt="" src={championImage(selected)} />
              <div>
                <p className="eyebrow">Champion Detail</p>
                <h2>{selected.championName} {selected.lane}</h2>
                <p>{rankSummary(selected)} - patch {selected.displayedPatch ?? displayedPatch}</p>
              </div>
            </header>

            <div className="drawer-stats">
              <div><span>Win Rate</span><strong>{formatPercent(selected.winRate)}</strong></div>
              <div><span>Pick Rate</span><strong>{formatPercent(selected.pickRate)}</strong></div>
              <div><span>Ban Rate</span><strong>{formatPercent(selected.banRate)}</strong></div>
              <div><span>Games</span><strong>{formatNumber(selected.games)}</strong></div>
            </div>

            <section className="drawer-section">
              <div className="drawer-section-title">
                <Activity size={17} />
                <h3>All roles for {selected.championName}</h3>
              </div>
              <div className="role-stack">
                {selectedChampionRows.map((row) => (
                  <button className={row.lane === selected.lane ? "selected" : ""} key={`${row.championId}-${row.lane}-drawer`} onClick={() => setSelected(row)} type="button">
                    <span className="lane-chip">{row.lane}</span>
                    <b>{formatPercent(row.winRate)}</b>
                    <span>{formatNumber(row.games)} games</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="drawer-section">
              <div className="drawer-section-title">
                <Swords size={17} />
                <h3>Counters</h3>
              </div>
              {drawerCounters.length ? (
                <div className="counter-grid">
                  {drawerCounters.map((counter) => (
                    <div className="counter-card" key={`${counter.championId}-${counter.lane}`}>
                      {tinyChampionImage(counter.championSlug) ? <img alt="" src={tinyChampionImage(counter.championSlug)} /> : null}
                      <strong>{counter.championName}</strong>
                      <span>{formatPercent(counter.winRate)} WR</span>
                      <small>{formatNumber(counter.games)} games</small>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="matchup-summary">
                  <div>
                    <span>Strong into</span>
                    <p>{selected.strongAgainst.join(", ") || "No summary available yet."}</p>
                  </div>
                  <div>
                    <span>Weak into</span>
                    <p>{selected.weakAgainst.join(", ") || "No summary available yet."}</p>
                  </div>
                </div>
              )}
            </section>

            <section className="drawer-section">
              <div className="drawer-section-title">
                <Sparkles size={17} />
                <h3>Synergies</h3>
              </div>
              {showSynergyForSelected ? (
                <>
                  <div className="tab-row">
                    {synergyTabs.map((tab) => (
                      <button className={synergyTab === tab.value ? "selected" : ""} key={tab.value} onClick={() => setSynergyTab(tab.value)} type="button">
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <SynergyTable rows={synergyRows} />
                </>
              ) : synergyStatus === "loading" ? (
                <p className="empty-note">Loading synergy data for {selected.championName} {selected.lane}...</p>
              ) : (
                <p className="empty-note">
                  No expanded synergy file exists yet for {selected.championName} {selected.lane}. Run the expanded scraper to generate this champion-lane file.
                </p>
              )}
            </section>

            <a className="source-link" href={selected.sourceUrl} target="_blank" rel="noreferrer">
              Open source page <ExternalLink size={14} />
            </a>
          </aside>
        </div>
      ) : null}
    </main>
  );
}
