# Test cases: volunteer Home without the target card (spec docs/specs/home-progress-card.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-HP-C1 | HP1 | Volunteer Home source. | Does not render the progress card. | unit |
| TC-HP-C2 | HP1 | Owner: open Home as a volunteer (phone + website). | No ring, no "more to reach today's target", no last-result / streak / rank chips; rest of Home unchanged. | manual |

## Results (2026-12-07)
- TC-HP-C1: **pass** (`src/features/home/progressCard.test.ts`, seen failing first). App 392/392. TC-HP-C2: owner.
