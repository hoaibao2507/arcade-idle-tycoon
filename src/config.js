/* =====================================================================
   CẤU HÌNH GAME
   - defaultTheme: theme chạy mặc định
   - themes: danh sách theme hiện trong ⚙️ Cài đặt.
     Mỗi theme là thư mục src/themes/<id>/ có file theme.js gọi defineTheme({...}).
   Mở thẳng 1 theme: /?theme=<id>
   Thứ tự trong danh sách = hành trình: theme sau mở khi chinh phục theme trước (src/journey.js).
   saveKey: khóa lưu của theme (nếu theme khai báo saveKey riêng) – để biết theme đã được chơi chưa.
   ===================================================================== */
export const GAME_CONFIG = {
  defaultTheme: 'pizza',
  themes: [
    { id: 'pizza', name: 'Tiệm Pizza', icon: '🍕', saveKey: 'slice-street-save-v2' },
    { id: 'furniture', name: 'Xưởng Nội Thất', icon: '🛋️', saveKey: 'woody-home-save-v4' },
  ],
};
