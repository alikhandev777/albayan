/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS entry required by the Vercel Node runtime */
// Vercel serverless function: every request is rewritten here (see vercel.json) and handed to the bundled
// Nest/Fastify app. `pnpm build` (tsup) produces dist/vercel.js from src/vercel.ts.
const mod = require("../dist/vercel.js");

module.exports = mod.default ?? mod;
