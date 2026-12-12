# Temporal Order and Simultaneity Judgment Task (Web)

`H000084` is the browser-native companion to canonical `T000084-temporal-order-simultaneity-judgment-task`.

The task preserves the same Chinese instructions, stimuli, judgment keys, stage timings and signed SOAs as the desktop human protocol. Audio files are bundled with the web task.

The shared `psyflow-web` runner owns registration, fullscreen/cursor behavior, force quit, browser audio priming, and CSV/JSON export. No task-local app shell or direct jsPsych import is included.

The notification workflow expects `TASKBEACON_ORG_DISPATCH_TOKEN` with access to `TaskBeacon/psyflow-web` and `Contents: Read and write`; TaskBeacon organization approval may also be required.

## Data and timing notes · 2026-12-13

The human protocol includes 30 practice trials and four blocks of 225 scored trials per judgment rule. Only the 1,800 scored rows contribute to summaries. Earlier browser exports of 30 trials cover only a short preview. Three desktop test profiles still run 30 trials. Set `is_practice` aside in scored analyses. Negative SOA means audio first. Positive SOA means vision first. At zero SOA both stimuli share a stage. The signed `soa_observed_ms` uses the software onset clocks, with zero for that shared stage. The requested 12 ms flash is constrained by display refresh. Measure physical timing separately. Both runtimes use the low 32 bits of `overall_seed * 65537 + trial_id` as the random seed for the foreperiod, so historical onset schedules may differ.
