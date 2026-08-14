// Build the mounted client bundle: wraps src/client.mounted.js (a plain-JS
// Cordis plugin function body) into the DSH browser bundle format that the
// client module system expects:
//
//   window.__ModuleLoader__.load({
//     id: "<package name>",
//     factory: (require) => { ... module.exports ... }
//   })
//
// The `require` handed to the factory resolves platform seed words (React,
// shell-own modules, other registered plugin bundles). The only external this
// bundle needs is `react`; everything else is self-contained.
//
// Run:  node scripts/build-client.mjs   →  writes dist/client.js
//
// The built artifact is committed so deployments can install the package
// without a toolchain.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const src = readFileSync(join(root, "src", "client.mounted.js"), "utf8");
const bundleId = "dshicon";

const bundle = `window.__ModuleLoader__.load({
  id: ${JSON.stringify(bundleId)},
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
    var React = require("react");
    // Source: src/client.mounted.js (plugin function body; returns the plugin).
    var __plugin = (function () {
${src}
    })();
    Object.assign(exports, __plugin);
    return module.exports;
  }
});
`;

const dist = join(root, "dist");
mkdirSync(dist, { recursive: true });
writeFileSync(join(dist, "client.js"), bundle);
console.log(`wrote dist/client.js (${bundle.length} bytes)`);
