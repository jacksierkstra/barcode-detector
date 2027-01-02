---
id: BD-029
title: Read 1D codes in strong perspective
area: src
priority: P2
status: done
depends_on: []
required_context: [docs/research/comparison-with-zxing-cpp.md]
optional_context: []
estimate: M
---

## Context

Of the generated frames in perspective we read 8 of 12 with an EAN-13 and 6 of 12 with a Code 128. zxing-cpp reads 12 and 10. We miss
all frames from step 5 (EAN-13) and step 4 (Code 128) on; the steps are in `demo/frame-set.ts`.

Perspective makes the modules on one side of the code narrower than on the other, and slants the bars. Not examined: which of the two
stops us.

## Must Follow

- Find the cause before changing anything.
- No misreads in `test/misread.test.mjs`, which must not get weaker.

## Do Not

- Accept codes with a lower margin or fewer agreeing lines to reach the numbers.

## Deliver

- The cause, a fix, and a test with a picture that was missed.
- The README's limits, where they change.

## Acceptance Criteria

- `node test/frames-browser.mjs` reads at least 10 of 12 frames in perspective with an EAN-13 and 8 of 12 with a Code 128, without
  misreads, and no row reads fewer frames than before.
- `npm run bench` on an idle machine: at most 10% more time for the 1D formats, in any row.

## Out of Scope

- Data Matrix in perspective (4 of 12, zxing 8).
- Codes turned further than now.

## Risks

- Widths that may vary along a line give more room for misreads, most of all in formats without a strong checksum.

## Dependencies

None.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

**Cause:** the widths, not the slant. In all 24 frames more than 100 rows cross every bar, but the modules at one end of the row are
up to 1.5 (step 4), 2.4 (step 5) and 6 times (step 6) as wide as at the other. Code 128 compared every symbol with the width of the
first one, and EAN every digit with the mean of the whole symbol.

**Built:**
- Code 128 compares each symbol with the one before it, within a sixth instead of a quarter. Code 93 had the same fault and got the
  same fix.
- EAN and UPC derive from the two halves of the symbol how the module size changes along the line, and compare each digit, and the
  quiet zone at the far end, with the size there. The tolerance, the margin between digits and the number of agreeing lines are as before.

**Measured:** in `test/frames-browser.mjs` EAN-13 reads 10 of 12 in perspective (was 8) and Code 128 8 of 12 (was 6), without misreads;
the other rows are the same. `npm run bench` gave at most 4% more time, in the `linear` column. The load average was about 5, not idle,
but two runs of each module agreed. The module grew by 0.5 KB (0.2 KB gzipped).

**Left out:** step 5 of Code 128, which zxing-cpp partly reads. Dropping the comparison of widths altogether does not read it either;
the cause was not examined.

**Surprises:**
- With a quarter as the tolerance between neighbours, 1 of 20,000 random blurred Code 128 in perspective was misread; with a sixth, none.
- `like_ean` decides where lines are read close together, so a stricter `ean_symbol` can lose a code whose lines all still read.
  Checking the last guard against the size at that end lost a turned EAN-13 that way, so it is still checked against the mean.
- Already there before this change, and not fixed: under blur, random codes are still misread now and then (1 of 5,000 EAN-13 and 1 of
  5,000 Code 128 without perspective, with other seeds than `test/misread.test.mjs`).
