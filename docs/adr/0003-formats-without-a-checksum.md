---
status: accepted
---
# ADR-0003: Formats without a checksum need extra proof, and are read only on request

Scope: `src/`, `lib/`

## Decision

- A format that always carries a checksum or error correction is reported only after that is verified. Two agreeing
  scanlines are enough for a 1D code.
- A format that may lack one is reported without it, but only with all of this proof:
  - more agreeing scanlines than two;
  - a full quiet zone on both sides. The image edge does not replace it;
  - a minimum length, set per format;
  - no scanline through the same place that reads another text.
- `DEFAULT_FORMATS` has only formats that always carried a checksum when this was decided: EAN-13, EAN-8, UPC-A, Code
  128, QR Code and Data Matrix. Every later format is read only when `formats` names it.

## Why

Code 39, Codabar, Interleaved 2 of 5 and Code 11 are in daily use without a check digit. Refusing those codes makes the
library useless for them; accepting them like the others lets a partial or blurred scan pass as a shorter or
different text.

Every format costs scan time and adds a chance of a misread, so a caller who does not ask for one does not pay for it.

## Consequences

- Short, low or slanted labels of these formats are missed sooner than verified ones.
- A caller cannot see from the result whether a code had a check digit, because the symbol does not tell.
- Adding a format to `DEFAULT_FORMATS` changes results for existing callers and needs a new ADR.
