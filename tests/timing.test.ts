import { describe, it, expect } from "vitest";
import {
  parsePsyflowConfig, ExecutionRecorder, resolveValue, StimBank, TaskSettings, type RawStageRow
} from "psyflow-web";
import { responseCategory, counterbalancedRuleOrder, summarizeTrials } from "../src/utils";
import config from "../config/config.yaml?raw";
import { buildTrials } from "../main";

function simulate() {
  const parsed = parsePsyflowConfig(config, import.meta.url);
  const settings = TaskSettings.from_dict(parsed.task_config);
  settings.add_subinfo({subject_id: 999, preview_mode: "demo"});
  settings.triggers = parsed.trigger_config;
  const bank = new StimBank(parsed.stim_config);
  const recorder = new ExecutionRecorder();
  const trials = buildTrials(settings, bank);
  for (const compiled of trials) {
    recorder.ensureTrial(compiled);
    const row = compiled.trial_state;
    for (const unit of compiled.units) {
      const snapshot = recorder.buildSnapshot(compiled.trial_id);
      if (unit.when && !resolveValue(unit.when, snapshot, recorder)) continue;
      const state: Record<string, unknown> = {};
      if (unit.unit_label === "judgment") {
        state.response = row.is_practice ? "j" : null;
        state.rt = row.is_practice ? .3 : null;
      }
      snapshot.units[unit.unit_label] = state;
      for (const [key, value] of Object.entries(unit.state_patch ?? {})) {
        state[key] = resolveValue(value, snapshot, recorder);
      }
      recorder.storeStageResult(compiled, unit.unit_label, state, {} as RawStageRow, unit.export_to_reduced);
    }
    recorder.finalizeTrial(compiled);
  }
  return recorder.getReducedRows();
}

describe("Audiovisual timing", () => {
  it("uses the full protocol, balanced delays and a separate practice summary", () => {
    const rows = simulate();
    expect(rows).toHaveLength(1860);
    expect(rows[0]).toMatchObject({judgment_rule: "sj2", response_category: "asynchronous", is_practice: true});
    expect(rows[0].foreperiod_s).toBeCloseTo(1.4032427884669314);
    expect(rows[30]).toMatchObject({response_category: "timeout", is_practice: false, timed_out: true});
    expect(rows.filter(r => r.is_practice)).toHaveLength(60);
    for (const rule of ["sj2", "toj"]) {
      for (let soa = -350; soa <= 350; soa += 50) {
        expect(rows.filter(r => !r.is_practice && r.judgment_rule === rule && r.soa_ms === soa)).toHaveLength(60);
      }
    }
    expect(summarizeTrials(rows)).toMatchObject({mean_rt_ms: "N/A", total_trials: 1800});
  }, 30000);
  it("maps rule-specific keys and counterbalances order", () => {
    expect(counterbalancedRuleOrder(["toj", "sj2"], 128)).toEqual(["toj", "sj2"]);
    expect(responseCategory("toj", "f", {toj_audio_key: "f"})).toBe("audio_first");
    expect(responseCategory("sj2", "f", {sj_sync_key: "f"})).toBe("simultaneous");
  });
});
