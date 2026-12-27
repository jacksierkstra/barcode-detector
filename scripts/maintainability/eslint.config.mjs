// Maintainability metrics for lib/ and demo/, run by ratchet.mjs with --no-inline-config: a disable comment
// cannot hide a finding. Limits are recorded with their `why` in config.json — change both together.
// ESLint cannot parse TypeScript, and typescript-eslint does not support TypeScript 7 yet. Node's type
// stripping replaces types with spaces, so findings keep their line.
import { stripTypeScriptTypes } from "node:module";

const strip = { preprocess: (text) => [stripTypeScriptTypes(text)], postprocess: (messages) => messages.flat() };

export default [
  {
    files: ["**/*.ts"],
    plugins: { typescript: { processors: { strip } } },
    processor: "typescript/strip",
    rules: {
      complexity: ["error", 15],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
      "max-params": ["error", 4],
      "max-depth": ["error", 4],
    },
  },
];
