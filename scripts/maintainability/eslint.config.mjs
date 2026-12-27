// Maintainability metrics for index.js, run by ratchet.mjs with --no-inline-config: a disable comment
// cannot hide a finding. Limits are recorded with their `why` in config.json — change both together.
export default [
  {
    files: ["**/*.js"],
    rules: {
      complexity: ["error", 15],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", 4],
      "max-depth": ["error", 4],
    },
  },
];
