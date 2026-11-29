/* =====================================================================
   ĐIỂM VÀO (entry point)
   1. Chọn theme (?theme=… > theme đã chơi lần trước > defaultTheme)
   2. Nạp file theme (theme gọi defineTheme)
   3. Khởi động engine
   ===================================================================== */
import { GAME_CONFIG } from './config.js';
import { startGame } from './engine/game.js';

const ids = GAME_CONFIG.themes.map(t => t.id);
const asked = new URLSearchParams(location.search).get('theme');
const remembered = localStorage.getItem('arcade-idle-theme');
const themeId = ids.includes(asked) ? asked : ids.includes(remembered) ? remembered : GAME_CONFIG.defaultTheme;
localStorage.setItem('arcade-idle-theme', themeId);

try {
  await import(`./themes/${themeId}/theme.js`);
  await startGame();
} catch (e) {
  console.error(e);
  const l = document.getElementById('loadmsg');
  if (l) l.innerHTML = 'Lỗi khi khởi động game:<br><small>' + (e && e.message || e) + '</small>';
}
