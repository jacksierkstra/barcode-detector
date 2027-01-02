# Comparison with zxing-cpp

Measured 2027-01-02 on a laptop with an Adreno X1-85, in headless Chromium 159: this library at commit 06cc1a6 and `zxing-wasm` 3.1.9
(zxing-cpp) on the 400 generated frames of set 1, as RGBA, with the formats of `DEFAULT_FORMATS`. One run. Each frame went to every
decoder in turn, in rotating order.

| | This library | zxing, defaults | zxing, `tryInvert` off | zxing, all `try` options off |
|---|---:|---:|---:|---:|
| Read, of 384 | 249 | 262 | 262 | 166 |
| Misread | 0 | 0 | 0 | 0 |
| Median ms | 14.4 | 22.2 | 17.6 | 5.5 |
| 95% within, ms | 76.1 | 83.0 | 42.7 | 6.6 |

Our frames over 40 ms are all dim and grainy. Frames read, this library / zxing with defaults, of 12:

| Condition | EAN-13 | Code 128 | QR Code | Data Matrix |
|---|---:|---:|---:|---:|
| small | 8 / 8 | 8 / 8 | 8 / 8 | 7 / 8 |
| out of focus | 8 / 10 | 8 / 8 | 8 / 8 | 8 / 10 |
| dim and grainy | 10 / 9 | 10 / 7 | 6 / 10 | 7 / 10 |
| glare | 9 / 9 | 6 / 6 | 6 / 6 | 9 / 9 |
| shadow edge | 10 / 1 | 10 / 2 | 8 / 9 | 5 / 6 |
| faint print | 7 / 6 | 6 / 6 | 5 / 10 | 6 / 10 |
| turned | 10 / 10 | 6 / 6 | 12 / 12 | 12 / 12 |
| perspective | 8 / 12 | 6 / 10 | 8 / 8 | 4 / 8 |

Of the phone pictures in `test/fixtures/`, zxing missed a Code 39, a Code 128, a Data Matrix and an EAN-13 that we read, and misread an
EAN-13. It read the QR code in `phone-photo.grey.gz`, which we miss. Our decoder was developed with those pictures.
