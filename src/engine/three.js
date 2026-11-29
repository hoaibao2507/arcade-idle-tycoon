// Điểm duy nhất nạp Three.js cho toàn bộ engine & theme.
// Đường dẫn 'three' được ánh xạ tới CDN trong importmap của index.html.
import * as THREE_NS from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const THREE = Object.assign({}, THREE_NS, { RoundedBoxGeometry });
