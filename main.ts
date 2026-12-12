import {
  BlockUnit,
  StimBank,
  SubInfo,
  TaskSettings,
  TrialBuilder,
  mountTaskApp,
  preloadPsyflowAudio,
  next_trial_id,
  parsePsyflowConfig,
  reset_trial_counter,
  set_trial_context,
  type CompiledTrial,
  type ReducedTrialRow
} from "psyflow-web";

import { runTrial } from "./src/run_trial";
import {
  counterbalancedRuleOrder,
  makePlan,
  summarizeTrials,
  type JudgmentRule
} from "./src/utils";

type Settings = TaskSettings & Record<string, unknown>;
const TASK_ID = "H000084-temporal-order-simultaneity-judgment-task";

async function loadConfig() {
  const response = await fetch(new URL("./config/config.yaml", import.meta.url));
  if (!response.ok) throw new Error("Failed to load ./config/config.yaml");
  const parsed = parsePsyflowConfig(await response.text(), import.meta.url);
  const click = parsed.stim_config.audio_click;
  if (click.type !== "sound") throw new Error("Missing white-noise click");
  click.file = new URL("./assets/audio/white_noise_12ms.wav", import.meta.url).href;
  await preloadPsyflowAudio([click]);
  return parsed;
}

function waitScreen(
  stimBank: StimBank,
  id: string,
  stimId: string,
  index: number,
  values?: (rows: ReducedTrialRow[]) => Record<string, unknown>
): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: id, block_id: id, trial_index: index, condition: id });
  const unit = trial.unit(id).addStim(
    values ? (_snapshot, runtime) => stimBank.get_and_format(stimId, values(runtime.getReducedRows())) : stimBank.get(stimId)
  );
  set_trial_context(unit, {
    trial_id: id,
    phase: id.startsWith("instruction_") ? "block_instruction" : id,
    valid_keys: ["space"],
    block_id: id,
    condition_id: id,
    task_factors: { stage: id.startsWith("instruction_") ? "block_instruction" : id },
    stim_id: stimId
  });
  unit.waitAndContinue({ keys: ["space"] });
  return trial.excludeFromReduced().build();
}

function compileTrial(
  settings: Settings,
  stimBank: StimBank,
  rule: JudgmentRule,
  soaLabel: string,
  blockId: string,
  blockIdx: number,
  trialIndex: number
) {
  const trialId = next_trial_id();
  const plan = makePlan(
    rule,
    soaLabel,
    trialId,
    Number(settings.overall_seed),
    (settings.foreperiod_range as number[]).map(Number),
    blockId.startsWith("practice_")
  );
  const trial = new TrialBuilder({
    trial_id: trialId,
    block_id: blockId,
    trial_index: trialIndex,
    condition: plan.condition_id
  });
  runTrial(trial, plan, { settings, stimBank, block_id: blockId, block_idx: blockIdx });
  return trial.build();
}

export function buildTrials(settings: Settings, stimBank: StimBank) {
  reset_trial_counter();
  const trials: CompiledTrial[] = [waitScreen(stimBank, "welcome", "welcome", -1)];
  const rules = counterbalancedRuleOrder(settings.judgment_rules as unknown[], settings.subject_id);

  let blockIdx = 0;
  function addBlock(rule: JudgmentRule, blockId: string, count: number) {
    const block = new BlockUnit({
      block_id: blockId, block_idx: blockIdx, settings, n_trials: count
    }).generate_conditions();
    block.conditions.forEach((soa, index) => {
      trials.push(compileTrial(settings, stimBank, rule, String(soa), blockId, blockIdx, index));
    });
    blockIdx++;
  }
  for (const rule of rules) {
    trials.push(waitScreen(stimBank, `instruction_${rule}`, `instruction_${rule}`, -1));
    const practice = Number(settings.practice_trials_per_rule);
    if (practice > 0) addBlock(rule, `practice_${rule}`, practice);
    for (let index = 1; index <= Number(settings.scored_blocks_per_rule); index++) {
      const id = `${rule}_${String(index).padStart(2, "0")}`;
      addBlock(rule, id, Number(settings.scored_trials_per_block));
      trials.push(waitScreen(stimBank, `block_break_${id}`, "block_break", 999, rows => summarizeTrials(rows, id)));
    }
  }
  trials.push(waitScreen(stimBank, "good_bye", "good_bye", 1000, (rows) => summarizeTrials(rows)));
  return trials;
}

export async function main(root: HTMLElement) {
  const parsed = await loadConfig();
  const settings = TaskSettings.from_dict(parsed.task_config) as Settings;
  settings.triggers = parsed.trigger_config;
  const stimBank = new StimBank(parsed.stim_config);
  return mountTaskApp({
    root,
    task_id: TASK_ID,
    task_name: "Temporal Order and Simultaneity Judgment Task",
    task_description: "Browser companion for canonical T000084 audiovisual temporal-order and simultaneity judgments.",
    settings,
    subInfo: new SubInfo(parsed.subform_config),
    stimBank,
    buildTrials: () => buildTrials(settings, stimBank)
  });
}

export default main;
