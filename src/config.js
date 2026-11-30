/* =====================================================================
   CẤU HÌNH GAME
   - defaultTheme: theme chạy mặc định
   - themes: danh sách theme hiện trong ⚙️ Cài đặt.
     Mỗi theme là thư mục src/themes/<id>/ có file theme.js gọi defineTheme({...}).
   Mở thẳng 1 theme: /?theme=<id>
   ===================================================================== */
export const GAME_CONFIG = {
  defaultTheme: 'pizza',
  themes: [
    { id: 'pizza', name: 'Tiệm Pizza', icon: '🍕' },
    { id: 'furniture', name: 'Xưởng Nội Thất', icon: '🛋️' },
  ],
};
