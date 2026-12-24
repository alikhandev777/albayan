import { defineConfig } from "tsup";

export default defineConfig({
  // main: long-running server (Docker/Railway). vercel: serverless handler loaded by api/index.js on Vercel.
  entry: ["src/main.ts", "src/vercel.ts"],
  format: ["cjs"],
  target: "node22",
  platform: "node",
  clean: true,
  sourcemap: true,
  // Workspace packages ship as TypeScript source, so they are bundled into the API artifact.
  noExternal: [/^@albayan\//, "jose"],
  // Optional Nest peers that are only loaded when the matching feature is used.
  external: ["@nestjs/microservices", "@nestjs/websockets", "@nestjs/platform-express", "class-transformer", "class-validator", "@fastify/static", "@fastify/view"],
});
