import { THREE } from './three.js';
/* =====================================================================
   TỐI ƯU VẼ (giảm draw call / CPU, hình ảnh giữ nguyên từng tam giác)
   - mergeStatic: gộp các mesh tĩnh CÙNG vật liệu trong một nhóm thành 1 mesh
     (chia theo ô lưới để vẫn cắt bỏ được phần ngoài khung nhìn).
   - compactGroups: mesh nhiều vật liệu mà nhiều mặt dùng chung 1 vật liệu
     (vd hộp: 5 mặt giấy + 1 mặt in) -> gom lại để vẽ ít lần hơn.
   - freeze: vật thể đứng yên thì không tính lại ma trận mỗi khung hình.
   ===================================================================== */
const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _p = new THREE.Vector3();

export function mergeStatic(root, cell = 0) {
  root.updateMatrixWorld(true); _inv.copy(root.matrixWorld).invert();
  const buckets = new Map();
  root.traverse(o => {
    if (o === root || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.merged) return;
    const m = o.material; if (Array.isArray(m) || m.transparent || o.renderOrder || o.userData.keep) return;
    for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return;
    const g = o.geometry, a = g.attributes; if (!a.position || !a.normal || g.morphAttributes.position) return;
    let key = m.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + !!a.uv;
    if (cell) { o.getWorldPosition(_p); key += '|' + Math.floor(_p.x / cell) + ',' + Math.floor(_p.z / cell); }
    let list = buckets.get(key); if (!list) buckets.set(key, list = []); list.push(o);
  });
  let saved = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const parts = []; let n = 0;
    for (const o of list) {
      _m.multiplyMatrices(_inv, o.matrixWorld);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(_m); parts.push(g); n += g.attributes.position.count;
    }
    const uv = !!parts[0].attributes.uv, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = uv ? new Float32Array(n * 2) : null;
    let k = 0;
    for (const g of parts) { P.set(g.attributes.position.array, k * 3); N.set(g.attributes.normal.array, k * 3); if (U) U.set(g.attributes.uv.array, k * 2); k += g.attributes.position.count; g.dispose(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) geo.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    geo.computeBoundingSphere(); geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow; mesh.userData.merged = true;
    root.add(mesh);
    for (const o of list) o.parent.remove(o);
    saved += list.length - 1;
  }
  return saved;
}
export function freeze(root) { root.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true); }
// giải phóng geometry đã gộp (khi dựng lại vỏ cửa hàng) – tránh rò rỉ bộ nhớ GPU
export function disposeMerged(root) { root.traverse(o => { if (o.userData.merged) o.geometry.dispose(); if (o.userData.ownMap) o.material.map && o.material.map.dispose(); }); }

const _compact = new Map();
// mesh nhiều vật liệu: gom các nhóm mặt dùng chung vật liệu (thứ tự vẽ & hình ảnh không đổi)
export function compactGroups(mesh) {
  const mats = mesh.material, g = mesh.geometry;
  if (!Array.isArray(mats) || !g.index || g.groups.length < 2) return mesh;
  const key = g.uuid + '|' + mats.map(m => m.uuid).join();
  let out = _compact.get(key);
  if (out === undefined) {
    const uniq = [...new Set(g.groups.map(gr => mats[gr.materialIndex]))];
    if (uniq.length === g.groups.length) out = null;
    else {
      const src = g.index.array, idx = [], groups = [];
      for (const um of uniq) {
        const start = idx.length;
        for (const gr of g.groups) if (mats[gr.materialIndex] === um) for (let i = gr.start; i < gr.start + gr.count; i++) idx.push(src[i]);
        groups.push({ start, count: idx.length - start, materialIndex: uniq.indexOf(um) });
      }
      const ng = g.clone(); ng.setIndex(idx); ng.clearGroups(); for (const gr of groups) ng.addGroup(gr.start, gr.count, gr.materialIndex);
      out = { geo: ng, mats: uniq };
    }
    _compact.set(key, out);
  }
  if (out) { mesh.geometry = out.geo; mesh.material = out.mats; }
  return mesh;
}
