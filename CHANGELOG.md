# Changelog

## [0.4.0](https://github.com/jacksierkstra/barcode-detector/compare/v0.3.0...v0.4.0) (2027-01-02)


### Features

* **BD-028:** Read 2D codes in faint and grainy pictures ([aefe8ca](https://github.com/jacksierkstra/barcode-detector/commit/aefe8ca975a37a946407e4f09c5b68b39bb4ff53))
* **BD-029:** Read 1D codes in strong perspective ([b28d53a](https://github.com/jacksierkstra/barcode-detector/commit/b28d53a74aa2a6a310e36b39931305a2aff8d560))
* **BD-031:** Open the rear camera that can focus ([ee820eb](https://github.com/jacksierkstra/barcode-detector/commit/ee820ebe69da5dfc3d515e88eedbb2fe8e81630a))
* **BD-032:** Read the Code 128 in the phone frame ([3f2a483](https://github.com/jacksierkstra/barcode-detector/commit/3f2a483d256ab4c6531fa9c16b8724ecb923d448))
* **BD-033:** Search grainy pictures for QR Codes faster ([7da3073](https://github.com/jacksierkstra/barcode-detector/commit/7da30739650e8b5c157a5fe3e41d0841d7b55d52))
* **BD-034:** Read Data Matrix codes in perspective ([4767e6e](https://github.com/jacksierkstra/barcode-detector/commit/4767e6e3c89781966bbece0eb5445c3db6a1d42c))
* **BD-035:** Read Data Matrix codes across a shadow edge ([2a9efed](https://github.com/jacksierkstra/barcode-detector/commit/2a9efed5b853a0dcbe4d18974e5390195fee9e05))


### Bug Fixes

* **BD-026:** Read slightly blurred Data Matrix codes in every frame ([06cc1a6](https://github.com/jacksierkstra/barcode-detector/commit/06cc1a69cdf34baf9916d18fa8d4406c45a5a8da))
* **BD-030:** Read QR Codes with a line drawn around them ([ccc4d5d](https://github.com/jacksierkstra/barcode-detector/commit/ccc4d5d693b67ac7a83c3ec9c4c90264cd36b9c9))

## [0.3.0](https://github.com/jacksierkstra/barcode-detector/compare/v0.2.2...v0.3.0) (2027-01-02)


### Features

* **BD-010:** Read the Data Matrix in the phone photo ([0fd20f5](https://github.com/jacksierkstra/barcode-detector/commit/0fd20f5122d8ab79276aa72f536184073beb1e88))
* **BD-012:** Read Code 39 ([43885c0](https://github.com/jacksierkstra/barcode-detector/commit/43885c0f13590a8d4df2d93c3b7d9fa211fca8a4))
* **BD-013:** Read Interleaved 2 of 5 ([ef96b33](https://github.com/jacksierkstra/barcode-detector/commit/ef96b33e4b831e3039480702dbaa3e6ba5ae975b))
* **BD-014:** Read Codabar ([0187a21](https://github.com/jacksierkstra/barcode-detector/commit/0187a215cbcbe6252baac3ed3f15d70cd4d35661))
* **BD-015:** Read Code 93 ([3d463c8](https://github.com/jacksierkstra/barcode-detector/commit/3d463c8172645f72bc7ff0f678145b976346bee3))
* **BD-016:** Read Code 11 ([54c35e8](https://github.com/jacksierkstra/barcode-detector/commit/54c35e8201d790b4bd1366ddf8351dddbe55f9f0))
* **BD-018:** Add a benchmark page for phones ([578db6e](https://github.com/jacksierkstra/barcode-detector/commit/578db6e3555e8cc0c00f08842a5f76508d11e007))
* **BD-018:** Make the benchmark harder and report frames read ([7eb2565](https://github.com/jacksierkstra/barcode-detector/commit/7eb256529a6c7918b67702c92782f6d6d89ff6cb))
* **BD-019:** Make benchmark results independent of distance ([57f73f7](https://github.com/jacksierkstra/barcode-detector/commit/57f73f757dcad4840fc27ed337cd30e3204a6d77))
* **BD-022:** Replace the benchmark film with a still chart ([f9559f0](https://github.com/jacksierkstra/barcode-detector/commit/f9559f09fdc7158436d9a0df1c91bf806b64c72a))
* **BD-023:** Look closer where an EAN code was almost read ([eac6640](https://github.com/jacksierkstra/barcode-detector/commit/eac66408b82db1e59ba9ff36dfc23ac6dc2de1f9))
* **BD-025:** Add a benchmark with frames that the phone generates ([bb23027](https://github.com/jacksierkstra/barcode-detector/commit/bb23027fa0dabe2dbe609fc7acbc7a57ed922dcc))


### Bug Fixes

* **BD-009:** Read 1D barcodes from real phone pictures ([0867b4d](https://github.com/jacksierkstra/barcode-detector/commit/0867b4d2c230ac21ab55bbe2e05457f7d3f74664))
* **BD-021:** Read EAN and UPC codes whose bars look too thin ([b669eb4](https://github.com/jacksierkstra/barcode-detector/commit/b669eb46823fbf7320ffa5d80306085c611f1984))
* **demo:** Turn every format on ([395cc55](https://github.com/jacksierkstra/barcode-detector/commit/395cc55631b797970bbe4cd9199ab8eee303b199))
