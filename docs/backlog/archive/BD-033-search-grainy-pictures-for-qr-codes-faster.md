---
id: BD-033
title: Search grainy pictures for QR Codes faster
area: src
priority: P1
status: done
depends_on: []
required_context: [docs/backlog/archive/BD-028-read-2d-codes-in-faint-and-grainy-pictures.md]
optional_context: []
estimate: M
---

## Context

On the owner's Galaxy S25, 95% of the generated frames took up to 153 ms after BD-028, and 67 ms before it (GitHub issues 8 and 7,
same pixels). The typical frame hardly changed: 14.8 and 14.1 ms. In dim light the camera examines only a few frames per second.

Measured on a laptop, per generated frame, at commit 3f2a483:

- Of the 400 frames, 22 take more than 40 ms: 21 dim and grainy ones, and a Data Matrix with a shadow edge. Most of them do read.
- `find_qr` in `src/qr.blood` takes most of that time: 354 of 397 ms in the slowest frame. 1D takes 13 ms there and Data Matrix 40.
- Grain gives many false finders. Up to 24 are kept, and up to 60 groups of three go through `read_qr`, which tries several versions and
  searches for an alignment pattern for each.
- BD-028 added to it in two ways: the second search of a smoothed picture (slowest frame 131 ms without it, 385 with it, 2D
  formats only), and a threshold that leaves more false finders (8 to 66 ms in one easy frame, without the second search).

An experiment with `MAX_ATTEMPTS` at 10 instead of 60 read the same 140 of 192 frames with a 2D code, and the slowest took 105 ms instead of 385.
At 20 it was 180 ms. Pictures with several QR Codes were not part of it.

## Must Follow

- Measure first where the time in `read_qr` goes. Rejecting a false group early may be better than trying fewer groups.
- A picture with eight QR Codes, the most that 24 finders allow, still gives all eight.

## Do Not

- Drop the second search or raise `GRAINY` to gain time: seven of the 192 frames only read because of that search.

## Deliver

- A faster search, with the time before and after per slow frame in the outcome.
- A test with eight QR Codes in one picture, unless there is one.

## Acceptance Criteria

- `node test/frames-browser.mjs`: the time within which 95% of the frames are read is at most 60% of what it was before, on the same
  machine. No misreads, and no row reads fewer frames.
- `npm run bench` on an idle machine: at most 3% more time in any row.

## Out of Scope

- The time of 1D and Data Matrix in these frames.
- Examining more frames per second in general (BD-020).

## Risks

- The right group can rank behind false ones, so a low limit can miss a code between other print. The generated frames hold one code each.

## Dependencies

None. A new run on the owner's phone confirms the result, but is no condition for closing.

## Verification

- `node scripts/agent-check.mjs blood maintainability wasm demo`
- `node scripts/agent-check.mjs browser`
- `node scripts/agent-check.mjs auto`

## Decision/Outcome

Delivered 2027-01-02. 95% of the generated frames are read within 75 ms instead of 170 (44%), same laptop, same pixels. 274 of 384 read before and
after, no misreads, no row changed. Not yet confirmed on the owner's phone.

- **Where the time went:** in the slowest frame `read_qr` took 290 of 361 ms, and the search for an alignment pattern 240 of those.
  It ran for up to five versions of each group of three finders, and almost all groups were chance.
- **Fix:** `finders_fit` in `src/qr.blood` runs before that search. It looks at the 147 modules of the three finder patterns where the group and version
  put them, and skips that version unless three quarters have the right colour. Any limit from 65% to 88% read the same frames.
- **`MAX_ATTEMPTS` went up, from 60 to 200.** Eight equal codes in a grid, turned 5 degrees, gave none before this brief: over 60 wrong groups,
  with finders of different codes, rank before the right ones. With 200 all eight are read, also in `test/api.test.mjs`. This costs 4 ms of the 95% time.
- `npm run bench`, best of three runs each, in turns, on a laptop that was not fully idle: at most 1% more time with any formats on a whole frame,
  and 2.3% in one cell of the smaller sizes (720p grey, half size). The module grew from 82,521 to 82,915 bytes (gzip 38,714 to 38,898).

Best of three per frame in Node, in ms, for the frames that took over 150 ms:

| Frame | Before | After |
| --- | --- | --- |
| 228 QR Code dim and grainy 6 | 362 | 85 |
| 324 Data Matrix dim and grainy 6 | 281 | 85 |
| 36 EAN-13 dim and grainy 6 | 265 | 89 |
| 35 EAN-13 dim and grainy 6 | 254 | 84 |
| 227 QR Code dim and grainy 6 | 252 | 82 |
| 226 QR Code dim and grainy 5 | 247 | 88 |
| 131 Code 128 dim and grainy 6 | 243 | 82 |
| 129 Code 128 dim and grainy 5 | 219 | 69 |
| 322 Data Matrix dim and grainy 5 | 218 | 84 |
| 132 Code 128 dim and grainy 6 | 217 | 83 |
| 31 EAN-13 dim and grainy 4 | 213 | 74 |
| 130 Code 128 dim and grainy 5 | 207 | 84 |
| 128 Code 128 dim and grainy 4 | 202 | 78 |
| 34 EAN-13 dim and grainy 5 | 199 | 85 |
| 223 QR Code dim and grainy 4 | 191 | 71 |
| 219 QR Code dim and grainy 2 | 190 | 38 |
| 316 Data Matrix dim and grainy 2 | 181 | 39 |
| 345 Data Matrix shadow edge 5 | 180 | 18 |
| 124 Code 128 dim and grainy 2 | 168 | 49 |
| 32 EAN-13 dim and grainy 4 | 163 | 80 |
| 29 EAN-13 dim and grainy 3 | 163 | 65 |
| 225 QR Code dim and grainy 5 | 162 | 72 |
| 224 QR Code dim and grainy 4 | 160 | 76 |
| 220 QR Code dim and grainy 2 | 157 | 36 |
| 321 Data Matrix dim and grainy 5 | 153 | 71 |

Left as it is:

- Some 70 of the remaining 85 ms in these frames are not spent on groups of finders, but on both thresholds, finding finders, 1D and Data Matrix.
- Eight codes in a grid that are all too damaged to read now take longer, as finders that are real do fit: up to 147 ms instead of 102.
