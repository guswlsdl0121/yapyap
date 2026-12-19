// The static page and single-file demo share the same tested TypeScript rules.
import { build } from "rolldown";
import { fileURLToPath } from "node:url";

await build({
  input: fileURLToPath(new URL("../src/domain/santa.ts", import.meta.url)),
  output: {
    file: fileURLToPath(new URL("../public/santa-domain.js", import.meta.url)),
    format: "iife",
    name: "SantaDomain",
  },
});

// A separate module keeps Three.js out of the initial map/profile load.
await build({
  input: fileURLToPath(new URL("./tree-scene.js", import.meta.url)),
  output: {
    file: fileURLToPath(new URL("../public/snow-scene.js", import.meta.url)),
    format: "es",
    minify: true,
  },
});
