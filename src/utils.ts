import { PythonRandom, type ReducedTrialRow, type StimBank, type StimRef } from "psyflow-web";

export type JudgmentRule = "toj" | "sj2";

export type TrialPlan = {
  condition_id: string;
  judgment_rule: JudgmentRule;
  soa_ms: number;
  event_order: "audio_first" | "visual_first" | "simultaneous";
  foreperiod_s: number;
  is_practice: boolean;
};

function stableSeed(input: string) {
  let hash = 2166136261 >>> 0;
  for (const character of input) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

export function counterbalancedRuleOrder(rules: unknown[], subjectId: unknown): JudgmentRule[] {
  const order = rules.map(String) as JudgmentRule[];
  const match = String(subjectId ?? "").match(/\d+/g);
  if (match && Number(match.at(-1)) % 2 === 1) order.reverse();
  return order;
}

export function makePlan(
  judgmentRule: JudgmentRule,
  soaLabel: string,
  trialId: number,
  overallSeed: number,
  foreperiodRange: number[],
  isPractice = false
): TrialPlan {
  const soaMs = Number(soaLabel);
  if (!Number.isFinite(soaMs)) throw new Error(`Invalid SOA label: ${soaLabel}`);
  const rng = new PythonRandom(stableSeed(`${overallSeed}:${trialId}:foreperiod`));
  const low = Number(foreperiodRange[0]);
  const high = Number(foreperiodRange[1]);
  return {
    condition_id: `${judgmentRule}_soa_${soaMs >= 0 ? "+" : ""}${soaMs}`,
    judgment_rule: judgmentRule,
    soa_ms: soaMs,
    event_order: soaMs < 0 ? "audio_first" : soaMs > 0 ? "visual_first" : "simultaneous",
    foreperiod_s: low + rng.random() * (high - low),
    is_practice: isPractice
  };
}

export function locatorStims(stimBank: StimBank): StimRef[] {
  return ["tl_h", "tl_v", "tr_h", "tr_v", "bl_h", "bl_v", "br_h", "br_v"].map(
    (suffix) => stimBank.get(`corner_${suffix}`)
  );
}

export function responseCategory(rule: JudgmentRule, key: string | null, settings: Record<string, unknown>) {
  if (!key) return "timeout";
  if (rule === "toj") return key === String(settings.toj_audio_key) ? "audio_first" : "visual_first";
  return key === String(settings.sj_sync_key) ? "simultaneous" : "asynchronous";
}

export function choiceLabelZh(category: string) {
  return ({
    audio_first: "声音先",
    visual_first: "闪光先",
    simultaneous: "同时",
    asynchronous: "不同步"
  } as Record<string, string>)[category] ?? "未作答";
}

export function summarizeTrials(rows: ReducedTrialRow[], blockId?: string) {
  const selected = rows.filter((row) =>
    blockId ? String(row.block_id ?? "") === blockId : /^(toj|sj2)_soa_/.test(String(row.condition_id ?? ""))
  );
  const responded = selected.filter((row) => String(row.response_key ?? ""));
  const rts = responded.map((row) => Number(row.response_rt)).filter(Number.isFinite);
  return {
    total_trials: selected.length,
    responded_trials: responded.length,
    mean_rt_ms: rts.length ? (1000 * rts.reduce((sum, value) => sum + value, 0) / rts.length).toFixed(0) : "0"
  };
}

