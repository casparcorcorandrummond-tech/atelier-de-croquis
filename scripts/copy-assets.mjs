// Copie dans public/ les moteurs WebAssembly et données linguistiques : aucun CDN en production.
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const n = 'node_modules/';
mkdirSync('public/ort', { recursive: true }); mkdirSync('public/ocr', { recursive: true });
for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) cpSync(n + 'onnxruntime-web/dist/' + f, 'public/ort/' + f);
cpSync(n + 'tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js');
for (const f of ['tesseract-core-simd-lstm.wasm.js', 'tesseract-core-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']) if (existsSync(n + 'tesseract.js-core/' + f)) cpSync(n + 'tesseract.js-core/' + f, 'public/ocr/' + f);
cpSync(n + '@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz', 'public/ocr/fra.traineddata.gz');
