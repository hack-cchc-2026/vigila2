// Serves src/sw.ts as /sw.js: transpiled on each request in dev and emitted to dist/ in build.
// The URL stays /sw.js so registration (src/main.tsx) and the worker scope do not change.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { transformWithEsbuild, type Plugin } from "vite";

const SOURCE = fileURLToPath(new URL("../src/sw.ts", import.meta.url));
const OUTPUT = "sw.js";

async function compile(): Promise<string> {
  const code = await readFile(SOURCE, "utf8");
  // Classic script (registered without type: "module"), so wrap it and drop the module marker.
  const result = await transformWithEsbuild(code, SOURCE, { loader: "ts", format: "iife", target: "es2022" });
  return result.code;
}

export function serviceWorker(): Plugin {
  return {
    name: "vigila2:service-worker",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split("?")[0] !== `/${OUTPUT}`) return next();
        try {
          const code = await compile();
          res.setHeader("Content-Type", "text/javascript; charset=utf-8");
          res.setHeader("Cache-Control", "no-cache");
          res.end(code);
        } catch (error) {
          next(error);
        }
      });
    },
    buildStart() {
      // Register early so a syntax error in sw.ts still lets `vite build --watch` recover.
      this.addWatchFile(SOURCE);
    },
    async generateBundle() {
      this.emitFile({ type: "asset", fileName: OUTPUT, source: await compile() });
    },
  };
}
