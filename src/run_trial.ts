import {
  set_trial_context,
  type StimBank,
  type TaskSettings,
  type TrialBuilder,
  type TrialSnapshot
} from "psyflow-web";

import {
  choiceLabelZh,
  locatorStims,
  responseCategory,
  type TrialPlan
} from "./utils";

type Settings = TaskSettings & Record<string, unknown>;

const responseOf = (snapshot: TrialSnapshot, label: string) => {
  const value = snapshot.units[label]?.response;
  return typeof value === "string" && value ? value : null;
};

const triggerMap = (settings: Settings) => {
  const triggers = settings.triggers as Record<string, unknown>;
  return ((triggers?.map && typeof triggers.map === "object") ? triggers.map : triggers) as Record<string, number>;
};

export function runTrial(
  trial: TrialBuilder,
  plan: TrialPlan,
  options: { settings: Settings; stimBank: StimBank; block_id: string; block_idx: number }
) {
  const { settings, stimBank, block_id, block_idx } = options;
  const triggers = triggerMap(settings);
  const eventDuration = Number(settings.event_duration);
  const postEventDuration = Math.max(
    0,
    Number(settings.locator_total_duration) - plan.foreperiod_s - Math.abs(plan.soa_ms) / 1000 - eventDuration
  );
  const factors = { ...plan, block_idx };
  Object.entries({ ...factors, phase: "judgment", subject_id: settings.subject_id, run_mode: settings.preview_mode === "demo" ? "demo" : "human" }).forEach(([key, value]) => trial.setTrialState(key, value));

  const context = (unit: any, phase: string, deadline: number, keys: string[], stimId: string) =>
    set_trial_context(unit, {
      trial_id: trial.trial_id,
      phase,
      deadline_s: deadline,
      valid_keys: keys,
      block_id,
      condition_id: plan.condition_id,
      task_factors: { ...factors, stage: phase },
      stim_id: stimId
    });

  const foreperiod = trial.unit("foreperiod").addStim(...locatorStims(stimBank));
  context(foreperiod, "foreperiod", plan.foreperiod_s, [], "corner_locator");
  foreperiod.show({ duration: plan.foreperiod_s, onset_trigger: triggers.foreperiod_onset }).to_dict();

  if (plan.soa_ms === 0) {
    const paired = trial.unit("paired_event").addStim(
      ...locatorStims(stimBank), stimBank.get("flash_disc"), stimBank.get("audio_click")
    );
    context(paired, "paired_event", eventDuration, [], "simultaneous_flash_click");
    paired.show({ duration: eventDuration, onset_trigger: triggers.simultaneous_onset }).to_dict();
  } else {
    const audioFirst = plan.soa_ms < 0;
    const firstStim = audioFirst ? "audio_click" : "flash_disc";
    const secondStim = audioFirst ? "flash_disc" : "audio_click";
    const firstTrigger = audioFirst ? triggers.audio_onset : triggers.visual_onset;
    const secondTrigger = audioFirst ? triggers.visual_onset : triggers.audio_onset;

    const first = trial.unit("first_event").addStim(...locatorStims(stimBank), stimBank.get(firstStim));
    context(first, "first_event", eventDuration, [], firstStim);
    first.show({ duration: eventDuration, onset_trigger: firstTrigger }).to_dict();

    const gapDuration = Math.abs(plan.soa_ms) / 1000 - eventDuration;
    const gap = trial.unit("soa_gap").addStim(...locatorStims(stimBank));
    context(gap, "soa_gap", gapDuration, [], "corner_locator");
    gap.show({ duration: gapDuration, onset_trigger: triggers.soa_gap_onset }).to_dict();

    const second = trial.unit("second_event").addStim(...locatorStims(stimBank), stimBank.get(secondStim));
    context(second, "second_event", eventDuration, [], secondStim);
    second.show({ duration: eventDuration, onset_trigger: secondTrigger }).to_dict();
  }

  const post = trial.unit("post_event").addStim(...locatorStims(stimBank));
  context(post, "post_event", postEventDuration, [], "corner_locator");
  post.show({ duration: postEventDuration, onset_trigger: triggers.post_event_onset }).to_dict();

  const isToj = plan.judgment_rule === "toj";
  const validKeys = isToj
    ? [String(settings.toj_audio_key), String(settings.toj_visual_key)]
    : [String(settings.sj_sync_key), String(settings.sj_async_key)];
  const responseTriggers = isToj
    ? { [validKeys[0]]: triggers.toj_audio_response, [validKeys[1]]: triggers.toj_visual_response }
    : { [validKeys[0]]: triggers.sj_sync_response, [validKeys[1]]: triggers.sj_async_response };
  const judgmentStim = isToj ? "judgment_toj" : "judgment_sj2";
  const judgment = trial.unit("judgment").addStim(stimBank.get(judgmentStim));
  context(judgment, "judgment", Number(settings.response_deadline), validKeys, judgmentStim);
  judgment.captureResponse({
    keys: validKeys,
    duration: Number(settings.response_deadline),
    onset_trigger: isToj ? triggers.toj_judgment_onset : triggers.sj_judgment_onset,
    response_trigger: responseTriggers,
    timeout_trigger: triggers.judgment_timeout,
    terminate_on_response: true
  }).to_dict();

  const confirmation = trial.unit("choice_confirmation").addStim((snapshot) => {
    const category = responseCategory(plan.judgment_rule, responseOf(snapshot, "judgment"), settings);
    return stimBank.get_and_format("choice_confirmation", { choice_label: choiceLabelZh(category) });
  }).when((snapshot) => responseOf(snapshot, "judgment") !== null);
  context(confirmation, "choice_confirmation", Number(settings.confirmation_duration), [], "choice_confirmation");
  confirmation.show({ duration: Number(settings.confirmation_duration), onset_trigger: triggers.choice_confirmation_onset }).to_dict();

  const iti = trial.unit("iti").addStim(stimBank.get("blank"));
  context(iti, "iti", Number(settings.iti_duration), [], "blank");
  iti.show({ duration: Number(settings.iti_duration), onset_trigger: triggers.iti_onset }).to_dict();

  trial.finalize((snapshot, _runtime, helpers) => {
    const response = responseOf(snapshot, "judgment");
    const start = snapshot.units.first_event?.onset_time_monotonic_s;
    const end = snapshot.units.second_event?.onset_time_monotonic_s;
    helpers.setTrialState("soa_observed_ms", plan.soa_ms === 0 ? 0 :
      typeof start === "number" && typeof end === "number" ? Math.sign(plan.soa_ms) * (end - start) * 1000 : null);
    helpers.setTrialState("timed_out", !response);
    helpers.setTrialState("response_key", response ?? "");
    helpers.setTrialState("response_category", responseCategory(plan.judgment_rule, response, settings));
    helpers.setTrialState("response_rt", snapshot.units.judgment?.rt ?? null);
  });
  return trial;
}

export { runTrial as run_trial };
export default runTrial;
