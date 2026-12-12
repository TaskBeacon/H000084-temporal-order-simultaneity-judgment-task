# T000084 -> H000084 Transfer Audit

## Canonical Source

`T000084-temporal-order-simultaneity-judgment-task` is canonical. The web task is a browser-native re-authoring of its stable metadata, base config, main orchestration, trial state machine, and timing helpers.

## Alignment Matrix

| Contract | Python canonical | Web port | Status |
|---|---|---|---|
| Identity | T000084 / same slug | H000084 / `variant: html` | aligned |
| Rules | TOJ and binary SJ2 | same | aligned |
| SOAs | -350 to +350 ms, 50-ms steps | same 15 values | aligned |
| Events | central 12-ms flash + 12-ms white-noise burst | same asset and visual geometry | aligned |
| Timeline | foreperiod → event(s) → post-event → judgment → confirmation → ITI | same stage order and branches | aligned |
| Responses | F/J with rule-specific meanings | same | aligned |
| Feedback | choice acknowledgement only; no correctness | same | aligned |
| Timing | 0.5-1.5 s foreperiod, 2-s locator, 60-s judgment, 0.3-s confirmation, 0.5-s ITI | same | aligned |
| Reduced data | one logical trial row with rule, SOA, order, response, RT | same field meaning | aligned |

## Implementation notes

Both platforms run 1,860 trials with the same foreperiod seed, eight locator rectangles and a single shared stage for the simultaneous event.

- Browser Audio replaces PsychoPy's audio backend; the same WAV is used, but device latency and sound-pressure calibration remain hardware dependent.
- Registration, fullscreen/cursor policy, force quit, audio priming, and export belong to `psyflow-web`.

## Integration

`.github/workflows/notify-psyflow-web.yml` is included and dispatches `html-task-updated` to `TaskBeacon/psyflow-web`.
