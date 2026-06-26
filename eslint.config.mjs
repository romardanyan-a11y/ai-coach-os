import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const ignored = [
  ".next/**",
  "node_modules/**",
  ".npm-cache/**",
  "coverage/**",
  "dist/**",
  "tsconfig.tsbuildinfo",
];

const config = [
  { ignores: ignored },
  ...nextVitals,
  ...nextTypescript,
];

export default config;
