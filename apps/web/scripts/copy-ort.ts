// Copia el runtime WASM de onnxruntime-web a public/ort/ (no se sube a git; se genera en dev y build).
import { copyFileSync, mkdirSync, existsSync } from "node:fs";

const origen = "node_modules/onnxruntime-web/dist/";
const destino = "public/ort/";
mkdirSync(destino, { recursive: true });
for (const f of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) {
  if (!existsSync(destino + f)) copyFileSync(origen + f, destino + f);
}
console.log("onnxruntime-web → public/ort/ listo");
