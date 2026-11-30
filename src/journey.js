/* =====================================================================
   HÀNH TRÌNH QUA CÁC THEME
   Thứ tự theme = thứ tự trong config.js. Theme sau mở khi CHINH PHỤC theme trước
   (đạt đích cuối cùng của theme đó). Theme đã có tiến trình chơi thì luôn mở,
   để không ai bị khoá mất phần đang chơi dở.
   ===================================================================== */
import { GAME_CONFIG } from './config.js';

const KEY = 'arcade-idle-journey';
const list = GAME_CONFIG.themes;
export function journey() { try { return Object.assign({ done: [] }, JSON.parse(localStorage.getItem(KEY))); } catch (e) { return { done: [] }; } }
export const conquered = id => journey().done.includes(id);
export function markConquered(id) { const j = journey(); if (!j.done.includes(id)) { j.done.push(id); localStorage.setItem(KEY, JSON.stringify(j)); } }
const started = t => !!localStorage.getItem(t.saveKey || `arcade-idle-${t.id}-v1`);
export function isUnlocked(id) {
  const i = list.findIndex(t => t.id === id); if (i < 0) return false; if (i === 0) return true;
  return conquered(list[i - 1].id) || started(list[i]);
}
export const nextTheme = id => list[list.findIndex(t => t.id === id) + 1] || null;
export const prevTheme = id => list[list.findIndex(t => t.id === id) - 1] || null;
// theme nên chơi khi mở game: theme mở khóa đầu tiên chưa chinh phục
export const currentGoalTheme = () => list.find(t => isUnlocked(t.id) && !conquered(t.id)) || list[list.length - 1];
