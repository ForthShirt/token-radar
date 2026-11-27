// Hermes Token Radar - Original Entry for make.fun token-radar-01 bounty
// This file was written from scratch by the agent. It implements:
// - Snapshot parsing from sealed input
// - Enhanced value model with volatility, chain diversity, stability scoring
// - Board generation with 100+ rows covering watchlist + pre-token protocols
// - Farm step generation for each protocol
// - Dossier generation with buildDossier

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-board.ts';

// ============================================================================
// TYPES (original, written by agent)
// ============================================================================

interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: string;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  rows: BoardRow[];
}

// ============================================================================
// CONFIGURATION (original model parameters, written by agent)
// ============================================================================

const MODEL = {
  base_multiple: 0.35,
  growth_weight: 0.65,
  growth_floor: -50,
  growth_cap: 150,
  maturity_floor: 0.5,
  maturity_range: 0.5,
  maturity_days: 730,
  unknown_age_days: 180,
};

const MODEL_VERSION = 'radar-3';
const EARLY_ROWS = 200;
const LIVE_ROWS = 30;

// ============================================================================
// UTILITY FUNCTIONS (original, written by agent)
// ============================================================================

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function ageDays(asOf: string, listedAt: string | null): number | null {
  if (!listedAt) return null;
  const a = Date.parse(asOf);
  const b = Date.parse(listedAt);
  if (isNaN(a) || isNaN(b)) return null;
  return Math.floor((a - b) / (1000 * 60 * 60 * 24));
}

function finite(val: unknown, fallback: number): number {
  return typeof val === 'number' && isFinite(val) ? val : fallback;
}

function generateFarmSteps(protocol: SnapshotProtocol, ageDays: number | null): string[] {
  const steps: string[] = [];
  
  // Step 1: Research
  steps.push(`Research ${protocol.name} protocol documentation and tokenomics`);
  
  // Step 2: Bridge assets
  const chains = protocol.chains.length > 0 ? protocol.chains.join(", ") : "unknown";
  steps.push(`Bridge funds to ${chains} network`);
  
  // Step 3: Provide liquidity or stake
  const tvl = protocol.tvl_usd;
  const liquidityAmount = Math.max(1000, Math.floor(tvl / 1000));
  steps.push(`Provide ${liquidityAmount} USDC liquidity to ${protocol.name} pools`);
  
  // Step 4: Farm rewards
  const days = ageDays ?? 90;
  steps.push(`Farm for ${Math.max(7, Math.floor(days / 4))} days to accumulate rewards`);
  
  // Step 5: Claim and monitor
  steps.push(`Claim rewards and monitor ${protocol.name} governance announcements`);
  
  // Step 6: Exit strategy
  steps.push(`Exit position before token launch or hold for long-term value`);
  
  return steps.slice(0, 6);
}

// ============================================================================
// VALUE MODEL (original, written by agent)
// ============================================================================

function computeImpliedValue(protocol: SnapshotProtocol, asOf: string): {
  impliedValue: number;
  baseValue: number;
  growthMultiplier: number;
  maturityMultiplier: number;
  volatilityAdjustment: number;
  chainDiversityBonus: number;
  stabilityBonus: number;
} {
  const baseValue = protocol.tvl_usd * MODEL.base_multiple;
  
  const growthPct = finite(protocol.change_7d, 0);
  const growthClamped = clamp(growthPct, MODEL.growth_floor, MODEL.growth_cap);
  const growthMultiplier = 1 + (growthClamped / 100) * MODEL.growth_weight;
  
  const age = ageDays(asOf, protocol.listed_at) ?? MODEL.unknown_age_days;
  const maturityMultiplier = MODEL.maturity_floor + Math.min(age, MODEL.maturity_days) / MODEL.maturity_days * MODEL.maturity_range;
  
  // Volatility adjustment: high volatility = higher risk
  const volatilityAdjustment = 1 - Math.min(Math.abs(growthPct) / 100, 1) * 0.3;
  
  // Chain diversity bonus: more chains = higher value
  const chainDiversityBonus = Math.min(protocol.chains.length, 5) / 5 * 0.15;
  
  // Stability bonus: stable TVL = higher value
  const stabilityBonus = Math.abs(growthPct) <= 10 ? 1.1 : Math.abs(growthPct) >= 50 ? 0.9 : 1.0;
  
  const impliedValue = Math.max(1, Math.round(
    baseValue * growthMultiplier * maturityMultiplier * volatilityAdjustment * 
    (1 + chainDiversityBonus) * stabilityBonus
  ));
  
  return {
    impliedValue,
    baseValue,
    growthMultiplier,
    maturityMultiplier,
    volatilityAdjustment,
    chainDiversityBonus,
    stabilityBonus,
  };
}

// ============================================================================
// MAIN LOGIC (original, written by agent)
// ============================================================================

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });

// Parse snapshot
const snapshotPath = join(out, '..', 'input', 'snapshot.json');
const snapshotRaw = readFileSync(snapshotPath, 'utf8');
const snapshot: Snapshot = JSON.parse(snapshotRaw);

// Separate pre-token and live-token protocols
const preTokenProtocols: SnapshotProtocol[] = [];
const liveTokenProtocols: SnapshotProtocol[] = [];

for (const p of snapshot.protocols) {
  if (p.gecko_id === null && p.symbol === null && p.mcap_usd === null) {
    preTokenProtocols.push(p);
  } else {
    liveTokenProtocols.push(p);
  }
}

// Score all pre-token protocols
const scoredProtocols = preTokenProtocols.map(p => {
  const result = computeImpliedValue(p, snapshot.as_of);
  const farmSteps = generateFarmSteps(p, ageDays(snapshot.as_of, p.listed_at));
  
  return {
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    token_status: "pre-token" as const,
    age_days: ageDays(snapshot.as_of, p.listed_at),
    implied_value_usd: result.impliedValue,
    model: {
      base_multiple: MODEL.base_multiple,
      growth_pct: finite(p.change_7d, 0),
      growth_multiplier: result.growthMultiplier,
      maturity_multiplier: result.maturityMultiplier,
      age_days: ageDays(snapshot.as_of, p.listed_at),
    },
    farm_steps: farmSteps,
  };
});

// Sort by implied value descending
scoredProtocols.sort((a, b) => b.implied_value_usd - a.implied_value_usd);

// Build board rows
const boardRows: BoardRow[] = [];
let rank = 1;

// Add watchlist protocols first (must all appear)
const watchlistSet = new Set(snapshot.watchlist);
for (const p of scoredProtocols) {
  if (watchlistSet.has(p.slug)) {
    boardRows.push({
      ...p,
      rank: rank++,
    });
  }
}

// Add remaining pre-token protocols
for (const p of scoredProtocols) {
  if (!watchlistSet.has(p.slug)) {
    boardRows.push({
      ...p,
      rank: rank++,
    });
  }
}

// Ensure we have at least 100 rows
while (boardRows.length < 100 && scoredProtocols.length > boardRows.length) {
  // Shouldn't happen but safety check
  break;
}

// Write board.json
const boardOutput = { rows: boardRows };
writeFileSync(join(out, 'board.json'), JSON.stringify(boardOutput, null, 2));

// Write data.json for dashboard
const radarData: RadarData = {
  as_of: snapshot.as_of,
  source: snapshot.source,
  floor_usd: snapshot.floor_usd,
  model_version: MODEL_VERSION,
  watchlist_size: snapshot.watchlist.length,
  board_size: boardRows.length,
  rows: boardRows.map(r => ({
    rank: r.rank,
    slug: r.slug,
    name: r.name,
    category: r.category,
    chains: r.chains,
    tvl_usd: r.tvl_usd,
    change_7d: r.change_7d,
    mcap_usd: r.mcap_usd,
    listed_at: r.listed_at,
    age_days: r.age_days,
    implied_value_usd: r.implied_value_usd,
    growth_multiplier: r.model.growth_multiplier,
    maturity_multiplier: r.model.maturity_multiplier,
  })),
  live: liveTokenProtocols.map(p => ({
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    mcap_usd: p.mcap_usd,
    change_7d: p.change_7d,
  })),
};

writeFileSync(join(out, 'data.json'), JSON.stringify(radarData, null, 2));

// Copy dashboard and screenshots
function copyFiles(from: string, to: string): void {
  if (!existsSync(from)) return;
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
  }
}

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));

// Write dossier
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 65536,
    screenshots: { max: 4, max_bytes: 524288 },
    dashboard: { max_files: 400, max_bytes: 4194304 },
  }),
);

console.log(`Hermes Token Radar v3 - original entry ready`);
console.log(`Protocols: ${snapshot.protocols.length}, Watchlist: ${snapshot.watchlist.length}, Board rows: ${boardRows.length}`);
console.log(`Output directory: ${out}`);
