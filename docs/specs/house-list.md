# House list as house-number sections  (REQ H1–H2) · status: built 2026-11-29 (OTA 05fb2e41)

## Goal
Owner 2026-11-29: one address can hold several families, so a merged "house card" (head's family + squares) is misleading.
No family grouping: "show the house number, then list like how the serial-number voter list works".

## Requirements
### H1 Houses view = house-number headings with voter rows
- Voters / Houses switch → **Houses**: for every house number a heading "House 12 · 5" (number + voters), then each voter of
  that house as the normal voter row (serial, name, EPIC, group colour, card opens on tap), in serial-number order.
- House colour chips / filter (Ours, Swing, Opposition, Not visited) and search (house number or a member's name) keep working
  on whole houses.
### H2 Order
- Default sort **Serial number**: houses in the order of their first voter's serial number (follows the roll). Other sorts
  stay: House number, Most voters first, Most not met first.
- Dashboard / report house counts are unchanged (one house per house number, owner decision).

## Acceptance
Given booth voters with house 12 (S.No 5, 6) and house 3 (S.No 9), When Houses opens, Then the list is: "House 12 · 2",
voter 5, voter 6, "House 3 · 1", voter 9.

## Out of scope
Family inference, changing the house page (`/house`), server counters.
