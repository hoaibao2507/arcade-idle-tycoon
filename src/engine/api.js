/* =====================================================================
   API CÔNG KHAI CHO THEME
   Theme chỉ cần: import { defineTheme, THREE, mat, rbox, ... } from '../../engine/api.js';
   ===================================================================== */
export { THREE } from './three.js';
export { defineTheme, BAL, ITEM } from './data.js';
// hình học / vật liệu / texture vẽ bằng canvas / tiện ích toán học
export { PI, TAU, V, RNG, clamp, lerp, rand, randi, pick, mat, mesh, rbox, box, cyl, sph, at, PLANE, ctex, circ, rr, textTex, signTex } from './core.js';
export { stdMat, buildItem } from './stack.js';
// model dựng sẵn & khối xây dựng cho model tự viết
export { progressBar, addLedge, levelColors, tiers, buildMachine, buildDisplayCase, buildWorkbench, buildAssembly, buildPodium } from './models.js';
