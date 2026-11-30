# Arcade Idle Tycoon 3D

Game arcade-idle 3D chạy trên trình duyệt (Three.js), là **web tĩnh**: không backend, không database,
không bước build. Code chia thành **engine** (luật chơi chung) và **theme** (nội dung từng chủ đề).

Vòng chơi chung: **máy sản xuất → bê hàng ra quầy → đứng tính tiền → thu tiền → mở khóa / nâng cấp →
mở rộng mặt bằng → thuê người để tự động hóa → lên giai đoạn mới / mở chi nhánh mới**.

Theme có sẵn: 🍕 **Pizza** (1 nhà hàng lớn dần qua 6 giai đoạn) và 🛋️ **Xưởng Nội Thất** (1 xưởng lớn dần qua 5 giai đoạn). Đổi trong ⚙️ Cài đặt hoặc mở `/?theme=furniture`.

Mỗi theme có cách chơi riêng:
- **Pizza**: lò nướng ra bánh → mang ra quầy, khách xếp hàng gọi món, ngồi ăn, dọn bàn. Không có chi nhánh: từ
  **Tiệm Pizza Nhỏ** (mặt bằng x -5..5) lớn dần thành **Tiệm Pizza → Pizzeria → Nhà Hàng Pizza (có Drive-Thru) → Đại Nhà Hàng (phòng VIP)**;
  mỗi giai đoạn mở thêm một khu và đổi toàn bộ diện mạo (sàn, tường, biển hiệu, mái hiên, cửa sổ, đèn, thảm, cột, bàn ghế).
- **Nội thất** (**Woody Home**): ít máy nhưng là **máy lớn**, độ khó nằm ở việc gom đủ nhiều loại nguyên liệu và nâng cấp nguyên liệu.
  1. 🚚 **Xe tải** chở nguyên liệu thô vào **bến nhập hàng** (cửa cuốn trên tường sau): gỗ thông / gỗ sồi, thép cuộn / inox, bông / kén tơ.
  2. Người chơi / thợ phụ bê tới **3 máy lớn**: **máy cưa xẻ gỗ** (ván gỗ · ván sồi bóng), **máy cán thép**
     (khung thép · khung inox), **máy dệt** (vải bông · vải nhung). Dây chuyền **cao cấp** của bến nhập & máy mở khi lên **Lv3**.
     Máy chạy theo **mẻ**: đứng ô xanh ~0,6s để nạp (⚡ số kiện còn lại), máy tự xử lý rồi dừng chờ nạp tiếp.
     Nguyên liệu chưa bục nào dùng thì **💤 chưa cần**: máy không nhận, xe tải không chở – chỗ trên xe dồn cho loại đang thiếu.
  3. Bê nguyên liệu tới **bục nội thất**: đủ công thức thì món được ráp ngay trên bục; khách đi xem, lấy món, ra quầy trả tiền.
  4. **Lau dọn**: mỗi món bán làm bục bẩn thêm (+bụi theo thời gian); bục bẩn thì khách không chọn – đứng ô xanh bên trái bục để lau (thợ phụ cũng tự lau).
  5. **Nâng cấp nội thất** (ô ⬆️ trước bục): 7 dòng (ghế, bàn trà, kệ, bàn làm việc, sofa, giường, tủ) × 4 cấp – món mới đẹp & đắt hơn,
     nhưng công thức cần **thêm loại nguyên liệu** (cấp 2 thêm khung thép) và **nguyên liệu cao cấp** (cấp 3-4).
     Nguyên liệu cũ trên khay không mất: bay sang bục / máy khác đang cần, không nơi nào nhận thì quy ra tiền ở quầy.
  Giai đoạn: **Xưởng Mộc Nhỏ → Xưởng Thép & Phòng Làm Việc → Xưởng Dệt & Phòng Khách → Nguyên Liệu Cao Cấp (showroom cao cấp) → Đế Chế Nội Thất (mọi món cấp 4)**;
  cuối game mặt bằng ~43m × 20m. Giao diện kiểu nhà xưởng: khu sản xuất sàn bê tông + vạch an toàn phía sau, phòng trưng bày sàn gỗ phía trước;
  tường ván gỗ → gạch trần → tôn sóng, khung cột thép, cửa sổ nhà xưởng, cửa cuốn bến nhập, kệ ván, pallet, bảng dụng cụ, ống thông gió.

---

## Chạy trên máy

Dự án dùng ES module nên cần một web server tĩnh (mở thẳng file `index.html` sẽ không chạy). Chọn một cách:

| Có sẵn | Lệnh |
|---|---|
| Chỉ có Windows | `powershell -ExecutionPolicy Bypass -File tools\dev-server.ps1` |
| Node.js | `npm run dev` (hoặc `npx serve .`) |
| Python | `python -m http.server 8765` |
| VS Code | extension **Live Server** → "Go Live" |

Sau đó mở http://localhost:8765

## Deploy

**Vercel**
1. Đẩy code lên GitHub.
2. Vào vercel.com → *Add New Project* → chọn repo.
3. Framework Preset: **Other**, không cần Build Command, Output Directory để mặc định → *Deploy*.

**GitHub Pages**
1. Đẩy code lên nhánh `main`.
2. Vào repo → *Settings → Pages → Source*: chọn **GitHub Actions**.
3. Workflow `.github/workflows/pages.yml` tự deploy mỗi lần push.

Mọi đường dẫn trong code đều là đường dẫn tương đối, nên chạy được cả ở `user.github.io/ten-repo/`.

**Chơi offline / cài như app (PWA)**
- `sw.js` (service worker) lưu game vào Cache Storage ngay lần đầu mở có mạng, kể cả Three.js trên CDN và font. Từ lần sau mở được khi không có mạng.
- File của game: ưu tiên tải từ mạng nên deploy bản mới là người chơi nhận ngay, không cần đổi số phiên bản cache. Three.js và font: lấy từ cache trước.
- Thêm file mới vào `src/` thì nên thêm vào danh sách `PRECACHE` trong `sw.js`. Nếu quên cũng không hỏng gì, chỉ là file đó phải được mở một lần khi có mạng thì mới chơi offline được.
- Nâng phiên bản Three.js trong `index.html` thì sửa cả hằng `THREE` trong `sw.js`.
- `manifest.webmanifest` và thư mục `icons/` cho phép cài game ra màn hình chính (Chrome: biểu tượng cài trên thanh địa chỉ; iPhone: Chia sẻ → Thêm vào MH chính).

---

## Cấu trúc thư mục

```
arcade-idle-tycoon/
index.html               khung HTML (HUD, bảng, modal) + importmap Three.js
sw.js                    service worker: lưu cache để chơi offline
manifest.webmanifest     thông tin cài game như app (PWA) – icon ở icons/
src/
  main.js                điểm vào: chọn theme → import theme → startGame()
  config.js              theme mặc định + danh sách theme trong Cài đặt
  styles/main.css        giao diện HUD
  engine/                ENGINE – dùng chung cho mọi theme
    three.js             nạp Three.js (+ RoundedBoxGeometry) – nơi duy nhất import 'three'
    api.js               ★ API công khai cho theme (defineTheme, mat, rbox, buildMachine…)
    data.js              registry theme, cân bằng mặc định (BAL), nâng cấp (UPG), nhiệm vụ tự sinh
    core.js              tiện ích, âm thanh, renderer/camera, vật liệu, texture canvas
    save.js              lưu localStorage (mỗi theme 1 khóa)
    stack.js             pool vật phẩm, tween, hạt, xếp chồng & bay vật phẩm
    factory.js           bến nhập hàng (xe tải), máy lớn nhiều dây chuyền, bục nội thất (ráp/nâng cấp/lau dọn), quầy của bục
    characters.js        nhân vật low-poly + hoạt ảnh
    nav.js               lưới tìm đường A*
    labels.js            nhãn HTML nổi (bong bóng gọi món, tag "ĐẦY"…)
    models.js            model dựng sẵn: machine / display / workbench / assembly, bục trưng bày, quầy, booth, bàn, xe…
    zones.js             ô tương tác + ô mua vẽ trên sàn (FloorTile, UnlockZone)
    areas.js             khu mở rộng mặt bằng (rào công trường)
    entities.js          Producer / Converter / Consumer / Table / TrashCan / Pad / AreaEnt
    clients.js           khách đi bộ, ô tô, xe máy
    workers.js           nhân viên (task manager), thu ngân, quản lý thu tiền
    player.js            người chơi + tương tác
    store.js             dựng cửa hàng từ dữ liệu + môi trường xung quanh
    systems.js           input, nhiệm vụ, vật phẩm bổ trợ, HUD / bảng nâng cấp
    meta.js              danh tiếng ⭐, mục tiêu chi nhánh, thử thách hằng ngày
    events.js            sự kiện ngẫu nhiên (giờ cao điểm, mưa xu, đặt tiệc, máy hỏng, nhà phê bình)
    game.js              vòng lặp, chuyển cửa hàng, khởi động
  themes/
    pizza/theme.js       theme Pizza (có model lò nướng tự viết)
    furniture/theme.js   theme Nội thất (bến nhập hàng, 3 máy lớn, bục nội thất nâng cấp & lau dọn)
tools/dev-server.ps1     server tĩnh cho Windows (không cần cài gì)
tools/autoplay.js        bot tự chơi để đo nhịp chơi của theme (chạy trong Console)
vercel.json, .github/workflows/pages.yml   cấu hình deploy
```

Quy ước code: mỗi file là một ES module, `import` rõ ràng những gì dùng. Theme **chỉ** import từ `engine/api.js`.

---

## Cơ chế chính (engine)

- **Ô mua trên sàn.** Mọi thứ phải trả tiền (mở khóa, nâng cấp máy, thuê thu ngân, mở rộng, chi nhánh mới,
  vật phẩm bổ trợ) là một ô vuông vẽ thẳng lên mặt sàn, trên đó có biểu tượng, tên và giá. Người chơi đứng
  vào ô khoảng **0,5 giây** (vòng tròn nạp chạy hết) thì mới bắt đầu trừ tiền, nên đi ngang qua không bị mất
  tiền. Chỉnh độ trễ bằng `PAY_DELAY` trong `zones.js`.
- **Mở rộng mặt bằng.** Mỗi cửa hàng có thể có một hoặc nhiều khu mở rộng (entity `k: 'area'`). Khi chưa mua,
  khu đó bị rào lại như công trường. Mua xong thì rào biến mất, khu trở thành chỗ đi được, và các bàn ghế / máy
  bên trong lần lượt hiện ô mua.
- **Tự động hóa dần.**
  1. Ban đầu phải tự đứng ô TÍNH TIỀN để bán.
  2. Thuê **thu ngân** cho từng quầy.
  3. Thuê **nhân viên** để tự tiếp hàng và dọn bàn.
  4. Thuê **quản lý** để tự gom tiền.
- **Cửa hàng theo giai đoạn** (store có `stages` + `plan`, xem mục bên dưới). Một cửa hàng duy nhất lớn dần:
  - Ô mua / ô nâng cấp **không hiện hết cùng lúc**: chỉ 2 bước kế tiếp trong `plan` hiện ô trên sàn, làm xong mới hiện bước sau.
  - Hết các bước của giai đoạn thì hiện ô vàng **"Nâng cấp: <giai đoạn mới>"** (có thể cần ★). Mua xong: mở khu mở rộng của
    giai đoạn đó, tường dời ra, cửa hàng **đổi diện mạo**; bàn ăn đổi kiểu theo giai đoạn.
  - Nâng cấp bản thân / nhân sự (bảng ở Khu Nâng cấp, Phòng Nhân sự) mở thêm cấp theo giai đoạn.
  - Bước cuối `finish`: đủ nhân viên, quản lý và sao `starReq` thì hiện ô 🏆 Hoàn thành.
  - Thanh tiến độ trên HUD hiện tên + tiến độ của giai đoạn hiện tại; bấm để xem danh sách bước. Không có bản đồ chi nhánh.
- **Khách tới theo năng suất cửa hàng (cầu theo cung)** – `Consumer.spawnInterval()` + `Store.supplyRates()`.
  Engine tính số món/giây mỗi quầy bán được từ năng suất cả chuỗi (lò, máy chế biến, bàn lắp ráp – bị giới hạn bởi nguyên liệu
  đầu vào), chia cho số món trung bình một khách mua, rồi gọi khách đủ để mua hết (`BAL.demand.util` = 1.1, mỗi ghế ăn +1.5%).
  Nâng cấp lò, thêm máy, thêm bàn ⇒ khách đông lên tương ứng, hàng không bị ế. Khách gọi nhiều món thì **chia số món theo năng suất
  từng món** (tiệm nhiều lò mà ít máy nước ⇒ khách gọi nhiều pizza, ít nước). Thêm hai van an toàn:
  - hàng chờ đã kín mà quầy còn ứ hàng ⇒ khách tới sau **mua sỉ** (tối đa ×`bulkMax` = 2.5);
  - khách đầu hàng chờ quá `stall` = 5 giây cho món đang hết ⇒ trả tiền phần đã nhận rồi đi (😕), không chặn cả hàng.
  **Theme mới không cần làm gì thêm** – chỉ cần khai báo đúng `lv.iv` (thời gian làm 1 món) cho máy; cân bằng nhịp khách nằm ở `BAL.demand`.
- **Đích đến & hành trình qua các theme** (`src/journey.js`): bước cuối `finish` là ô **🏆 Chinh phục** (đủ mọi giai đoạn, sao `starReq`,
  nhân viên `staffReq`). Chinh phục xong hiện màn hình tổng kết (thời gian chơi, món đã bán, doanh thu, sao) và nút **Chơi tiếp** theme sau.
  Thứ tự theme = thứ tự trong `config.js`; theme sau bị khóa 🔒 tới khi chinh phục theme trước (theme đã có tiến trình thì vẫn mở).
- **Phòng ban** (entity `padP` / `padHR` có `room: { w, d }`): phòng có tường, cửa (phía +z cục bộ, xoay bằng `rot`), biển tên, đồ đạc
  (tủ đồ, gương, tạ / bàn làm việc, tủ hồ sơ). Bước vào phòng là mở menu nâng cấp, ra khỏi phòng tự đóng. Không có `room` thì là ô tròn như cũ.
- **Ngoại hình theo cấp**: người chơi đổi giày theo Tốc độ, đeo balo (3 cỡ) theo Sức chứa, đồng phục theo Lợi nhuận
  (`outfits.playerTiers[0..3]`, có thể có `badge`, `hat: 'chef2'` mũ bếp trưởng cao); nhân viên đổi đồng phục theo Tốc độ + Sức chứa
  nhân viên (`outfits.staffTiers[0..3]`). Nâng cấp đổi bậc thì có hiệu ứng và thông báo.
- **Giới hạn 60 khung hình/giây** (`game.js`) – màn hình 90/120/144Hz không vẽ gấp đôi, đỡ nóng máy.
- **Máy cần người đứng** (`attend: true` trong station):
  - Máy sản xuất chạy theo **mẻ** (`lv.batch[cấp]` món/mẻ): người chơi hoặc nhân viên đứng ở ô lấy hàng ~0,5s để nạp mẻ mới;
    hết mẻ thì dừng và hiện 🙋 CẦN NGƯỜI NẠP.
  - Máy chế biến / bàn lắp ráp chỉ chạy khi có người đứng ở **ô làm việc** màu xanh phía trước máy (`workZ` chỉnh khoảng cách).
  - Nhân viên tự đi nạp mẻ / đứng máy (tối đa ~60% số nhân viên cùng lúc, số còn lại bê hàng) → tiệm nhiều máy cần nhiều nhân viên.
- **Nhịp tăng trưởng**: `lvMul` (store) nhân giá mọi bước nâng cấp máy; nâng cấp bản thân / nhân sự nhân `stageCost` của giai đoạn hiện tại
  (và `padMul`). Theme pizza sau khi chỉnh: bot chơi ~125 phút để chinh phục, giai đoạn sau 25–30 phút.
  Theme nội thất (cùng bot `tools/autoplay.js`): ~112 phút, các giai đoạn 13 / 18 / 26 / 27 / 27 phút, ô lên giai đoạn & ô Chinh phục chờ 6–8 phút.
- **Bot tự chơi** (`tools/autoplay.js`, công cụ dev): mở game với theme cần đo, trong Console chạy
  `const bot = await import('/tools/autoplay.js'); bot.reset();` (xóa save theme, tải lại) rồi
  `const bot = await import('/tools/autoplay.js'); bot.start({ minutes: 240 });` và xem `bot.report()` – thời gian từng giai đoạn,
  các bước chờ lâu nhất. Bot đi bộ theo đường tìm được, bê hàng, nạp/đứng máy, lau bục, dọn bàn, đứng tính tiền, nhặt tiền,
  mua theo plan và nâng cấp ở phòng ban (không dùng sự kiện / vật phẩm bổ trợ). Pizza đo bằng bot này: ~122 phút.
- **Bảng đơn đặt tiệc** (`k: 'orderboard'`, role `orders`): định kỳ có một đơn lớn nhiều món, có hạn giờ (cỡ đơn theo năng suất hiện tại,
  tối đa `lv.max` theo cấp). Người chơi / nhân viên xếp hàng lên pallet (nhân viên ưu tiên đơn tiệc); đủ đơn trả ×`lv.bonus` giá bán
  + danh tiếng, hết hạn chỉ nhận 60% phần đã giao. Entity cần `acc` (món nhận) và `money`. Nhiệm vụ loại `order` (n).
- **Món đặc biệt** (`BAL.special`): cứ 3 phút đổi một món bán giá ×1.5, khách gọi món đó nhiều hơn (chip cam trên HUD).
- **Chơi tiếp sau khi hoàn thành** (cửa hàng theo giai đoạn): sự kiện, vật phẩm bổ trợ, đơn tiệc vẫn chạy; nhiệm vụ chuyển thành chuỗi
  **danh hiệu** vô tận (mục tiêu tăng dần), mỗi danh hiệu +`BAL.titleStep` (5%) thu nhập vĩnh viễn.
- **Nâng cấp đổi hình dáng.** Mỗi cấp của máy/quầy thêm chi tiết mới chứ không chỉ đổi màu (`tiers()` trong `models.js`):
  máy tủ có đèn hộp → nắp inox + dải LED → vương miện vàng; quầy bán có kính chắn + bảng menu → mặt đá + đèn thả → bảng
  menu LED + viền vàng; lò pizza (theme) đi từ lò gạch → lò vòm → vòm khảm gạch men → vòm đồng viền vàng.
- **Mỗi chi nhánh có vạch đích** (theme nhiều cửa hàng, không dùng `stages`). Bấm thanh % trên HUD để xem danh sách mục tiêu: xây đủ mọi thứ · nâng cấp tối đa
  máy & quầy · thu ngân mọi quầy · đủ nhân viên (`staffReq` của store, mặc định `BAL.staffReq` = 2) · có quản lý gom tiền
  · đủ sao `starReq`. Đạt hết thì ô 🔑 hiện ra, trả tiền là **về đích** và mở chi nhánh tiếp theo.
- **Chi nhánh đã về đích tự vận hành hoàn toàn.** Không còn nhiệm vụ, sự kiện, vật phẩm bổ trợ hay popup danh tiếng;
  thẻ nhiệm vụ chuyển thành "Chi nhánh đã tự vận hành 100%" (bấm để mở bản đồ). Chi nhánh cũ định kỳ gửi xe chở tiền về
  và vẫn tính tiền khi offline – người chơi không cần quay lại.

### Trên đường tới vạch đích (chơi lâu không nhàm)

- **Danh tiếng ⭐ (★1..★5, mỗi cửa hàng riêng)** – `meta.js`. Tăng khi phục vụ nhanh (😍 +2, 🙂 +1), xong nhiệm vụ,
  xong sự kiện, nhận thử thách ngày. Mỗi sao: thưởng tiền, +6% giá bán, khách đến nhanh hơn, **mở máy/món mới**
  (entity có `star: N` – trước đó hiện ô khóa "Cần ★N" trên sàn) và **mở sự kiện mới**. Bấm thanh sao trên HUD để xem
  lộ trình phần thưởng. Ngưỡng XP chỉnh ở `BAL.rep.stars`.
- **Sự kiện ngẫu nhiên** – `events.js`. Mỗi ~160–260 giây (lần đầu sau ~2 phút) một sự kiện có giờ hạn hiện ở khung cam giữa màn hình;
  mũi tên chỉ đường ưu tiên mục tiêu sự kiện:

  | k | Mở ở | Người chơi làm gì |
  |---|---|---|
  | `rush` | ★0 | Khách đổ về gấp ~2,5 lần, bán đủ số món trước khi hết giờ |
  | `coins` | ★0 | Chạy nhặt xu vàng rơi khắp tiệm |
  | `party` | ★1 | Bàn tiệc tạm xuất hiện, **tự tay** mang đủ món tới (nhân viên không giúp) – thưởng lớn |
  | `fix` | ★1 | Một máy bị hỏng (ngừng chạy, bốc khói), đứng cạnh 2 giây để sửa |
  | `critic` | ★2 | Nhà phê bình chen hàng, phục vụ kịp → trả x3 và +40⭐ |

  Theme đổi tên/biểu tượng: `events: { party: { name: 'Tiệc sinh nhật', icon: '🎂' } }`.
  Thêm tuỳ chọn: `goalMul` (nhân độ khó của `rush` / `party`), `desc(n, tên món)`, và `party.model: () => ({ g, top })`
  để tự dựng chỗ nhận hàng (vd pallet gỗ thay cho bàn tiệc).
- **Thử thách hằng ngày** (nút 📅) – 3 mục tiêu đổi theo ngày + rương thưởng khi nhận đủ cả 3.
  Sự kiện và danh tiếng chỉ chạy ở chi nhánh **chưa** về đích.

---

## Tạo theme mới

1. Copy `src/themes/pizza` (hoặc `furniture`) thành `src/themes/<id>`.
2. Sửa `theme.js`: `id`, `strings`, `items`, `stations`, `stores`.
3. Thêm `{ id, name, icon }` vào `src/config.js`.
4. Mở `/?theme=<id>`. Nếu khai báo sai, màn hình chờ và Console báo lỗi cụ thể.

```js
import { defineTheme, THREE, mat, PI } from '../../engine/api.js';

defineTheme({
  id: 'bubbletea',
  strings:  { title, pageTitle, loadingIcon, loading, chainTitle, finalGoal, winTitle, winText },
  outfits:  { player, staff, cashier, collector, rider },
  balance:  { costScale: 1.5, spawn: { walker: 4.6, car: 6.5, bike: 7 } },   // ghi đè BAL (data.js)
  upgrades: { hire: { name: 'Thuê pha chế' } },
  boosters: [{ k: 'turbo', name: 'Máy lắc siêu tốc' }],
  init() { /* tạo texture / geometry cho item */ },
  items: { ... }, stations: { ... }, stores: [ ... ],
});
```

### `items`
```js
milktea: { h: .26, price: 4, icon: '🧋', name: 'Trà sữa', grid: { cols: 2, rows: 2 }, build: () => mesh },
trash:   { name: 'Ly bẩn' },   // item có sẵn "trash" / "bill" có thể ghi đè một phần
```
`h` là chiều cao một món khi xếp chồng. Mesh có gốc toạ độ ở **đáy**.

### `stations` – `role` quyết định hành vi

| role | Hành vi | Cần khai báo |
|---|---|---|
| `producer` | tự sinh `item` theo chu kỳ | `item`, `model`, `lv: { max, iv[], cap[], base }` |
| `converter` | `input` → `output` | `input`, `output`, `model`, `lv`, `inCap` |
| `assembler` | lắp ráp: đủ mọi nguyên liệu theo `recipe` mới làm ra `output` | `recipe: { ván: 2, chân: 1 }`, `output`, `lv` (model mặc định: bàn lắp ráp) |
| `consumer` | quầy bán | có sẵn `counter` (khách đi bộ), `drive` (ô tô), `dock` (xe máy), `showroom` (phòng trưng bày), `gallery` (quầy của các bục nội thất: entity `spots: [id…]`) |
| `receiver` | bến nhập hàng: xe tải chở nguyên liệu thô tới, dỡ lên pallet (entity `door: true` mở cửa cuốn trên tường sau). Chỉ chở loại đang có máy nhận; mỗi chuyến `load × số pallet đã mở` kiện chia cho các loại đang cần | `items: [thường, cao cấp]`, `unlock: [0, 2]` (cấp mở từng pallet), `lv: { max, every[], load[], cap[], base }`, `grid`, `truckColor` |
| `machine` | máy lớn nhiều dây chuyền chạy song song, chạy theo mẻ (đứng ô xanh để nạp `batch` kiện); dây chuyền mà thành phẩm không còn nơi dùng thì nghỉ | `lines: [{ in, out, lv }]` (dây chuyền mở ở cấp `lv`), `model(def, st) => { g, bar, setLevel, tick, W, D, y, h }`, `lv: { max, iv[], cap[], batch[], base }` |
| `spot` | bục nội thất: ráp món ngay trên bục theo công thức của cấp hiện tại; khách lấy món làm bục bẩn → cần lau (ô xanh); nâng cấp bục = đổi sang món cấp cao (món đang bày được nâng cấp luôn) | `tiers: [{ item, recipe }]` (1 phần tử / cấp), `lv: { max, iv[], cap[], base }` |
| `table` / `trash` / `pad` | bàn, thùng rác, ô nâng cấp | có sẵn `table`, `trash`, `padP`, `padHR` |
| `area` | khu mở rộng mặt bằng | có sẵn `area` |

`model` có 2 cách:
- Dựng sẵn: `{ type: 'machine' | 'display' | 'workbench' | 'assembly', color, label, item }`.
- Tự viết: `(def, station) => ({ g, bar: progressBar(g, y), setLevel(l), tick?(t, full) })`.

### `stores`

Bản đồ: `x` từ trái sang phải (mặt bằng gốc -10..10, đổi bằng `base: [x0, x1]`), `z` từ trong ra ngoài (-8 là tường sau, 7 là mặt tiền).
Tường và sàn dựng theo phần mặt bằng **đang mở** (base + các khu đã mua); khu chưa mua là bãi đất rào công trường bên ngoài.

```js
{
  name, icon, sign, floor: [c1, c2], wall, trim, door, sides: [-1, 1],
  rest: [x, z], expand: [x, z], van: [x, z], expandCost,
  starReq,                // tuỳ chọn – số sao cần để về đích / mở chi nhánh tiếp theo
  staffReq,               // tuỳ chọn – số nhân viên phục vụ cần có (mặc định BAL.staffReq = 2)
  laneR / laneL,
  ents: [ ... ],          // THỨ TỰ = thứ tự mở khóa (mỗi lúc hiện 2 ô kế tiếp)
  quests: [ ... ],        // tuỳ chọn – bỏ trống thì engine tự sinh
}
```

**Cửa hàng theo giai đoạn** (một cửa hàng duy nhất, như theme pizza):
```js
{
  base: [-5, 5],                                   // mặt bằng lúc đầu
  stages: [                                        // giai đoạn 0 là lúc bắt đầu
    { name: 'Tiệm Nhỏ', icon: '🏠', look: { ... } },
    { name: 'Tiệm Pizza', icon: '🍕', star: 1, cost: 500, areas: ['wingR'], text: 'mô tả khi lên giai đoạn', at: [x, z], look: { ... } },
  ],
  plan: ['t1', 'padP', 'lv:oven1', 'cash:counter', 'stage', 'soda', 'lv:oven1', …, 'finish'],
  stageCost: [.8, .7, 1.5, 1.8, 3.0],             // hệ số giá mọi thứ mua ở từng giai đoạn (theo thu nhập lúc đó)
  ents: [ …, { id: 'wingR', k: 'area', rect: [5, -8, 10, 7] }, … ],   // khu mở rộng không cần cost: giai đoạn mở nó
}
```
- `plan`: `'id'` mở entity · `'lv:id'` nâng 1 cấp (viết nhiều lần = nhiều cấp) · `'cash:id'` thuê thu ngân · `'stage'` lên giai đoạn kế ·
  `'finish'` hoàn thành. Số bước `'stage'` = số giai đoạn − 1.
- Cân bằng nhịp chơi: giá mọi bước (mở khóa, nâng cấp máy, thu ngân, hoàn thành) nhân `stageCost[giai đoạn]`, riêng ô lên giai đoạn
  dùng `cost` của giai đoạn. Theme pizza được chỉnh bằng bot tự chơi: ~70 phút trọn ván, mỗi giai đoạn 9–17 phút, mỗi bước chờ
  ~0,5–3 phút, ô lên giai đoạn ~3–7 phút. Ô mua đầu tiên sau mỗi lần lên giai đoạn nên rẻ (lúc đó vừa tiêu hết tiền); món tăng thu nhập
  (lò thứ 2…) nên rẻ hơn các ô hiện cùng lúc để người chơi mua trước.
- `look` (mọi trường đều tuỳ chọn, giai đoạn sau ghi đè): `floor: [c1, c2]`, `floorStyle: 'tile' | 'wood' | 'marble' | 'check'`,
  `wall`, `trim`, `wainscot` (ốp chân tường), `wallH`, `sign`, `signStyle: 'plain' | 'board' | 'neon' | 'grand'`, `signColor`, `neon`,
  `windows: 0 | 1 | 2`, `awning` (màu mái hiên), `lights` (đèn tường), `plants` (số chậu cây), `bigPlants`, `planters`, `lamps`,
  `carpet` (thảm đỏ + cột chắn), `pillars` (màu cột mặt tiền), `flags`, `grandDoor`, `doorW`, `table: 0..3` (kiểu bàn ăn).
  Kiểu nhà xưởng (theme nội thất dùng): `floorStyle: 'concrete' | 'parquet'`, `workFloor: { z, style, floor: [c1, c2] }` (phần phía sau `z`
  lát kiểu khác + vạch sơn an toàn ở ranh giới – tách khu sản xuất với khu bán hàng), `wallStyle: 'brick' | 'metal' | 'timber'` (gạch trần,
  tôn sóng, ván gỗ), `beams` (màu khung cột thép áp tường), `windowStyle: 'factory'` (dải kính cao khung thép), `signStyle: 'wood' | 'steel'`
  (bảng gỗ treo cột / giàn thép có đèn rọi), `signFrame`.
- `decor(g, ctx)` (tuỳ chọn, ở store): trang trí riêng của theme, chạy mỗi lần dựng lại vỏ cửa hàng. `ctx` có `B` (mặt bằng đang mở), `Bmax`,
  `look`, `stage`, `H` (chiều cao tường), `door`, `doorW`, `rng`, `onWall(x, nửaRộng)`, `free(x, z, lề)` (chỗ trống: không vướng máy, ô tương tác
  và chỗ của máy sẽ mở sau), `solid(x0, z0, x1, z1)` (biến đồ trang trí thành vật cản). Xem `storeDecor` trong theme nội thất.
- Bảng đơn (`k: 'orderboard'`): đổi chữ bằng `stations.orderboard.orderWord` (vd `'Đơn dự án'`).

| Trường entity | Ý nghĩa |
|---|---|
| `id`, `k`, `x`, `z`, `rot` | mã, loại trạm, vị trí, hướng |
| `cost` | giá mở khóa (0 là có sẵn), nhân `BAL.costScale` |
| `up: [x,z]` | ô nâng cấp cấp máy |
| `item` / `acc` | sản phẩm (producer) / món bán (consumer, món đầu là món chính) |
| `money`, `hire`, `hireCost` | chỗ tiền rơi, ô thuê thu ngân |
| `tables`, `dine`, `vip`, `mult` | bàn của quầy, tỉ lệ ngồi ăn, VIP |
| `lane: { x, stop }` | làn xe (drive / dock) |
| `displays: [[x, z, hướng], …]` | (chỉ `showroom`) một bục trưng bày cho mỗi món trong `acc`; hướng `back`/`front`/`left`/`right` là phía đặt ô bỏ hàng (mặc định `back`) |
| `recipe` | (assembler) ghi đè công thức của loại trạm cho riêng entity này |
| `rect: [x0,z0,x1,z1]` | (chỉ `k: 'area'`) vùng được mở rộng |
| `star` | cần đạt ★N danh tiếng mới mua được (không chen vào thứ tự mở khóa thường; đủ sao là mua được ngay) |
| `name`, `icon` | tên / biểu tượng riêng |

**Khu mở rộng**, ví dụ thêm phòng ăn bên phải:
```js
{ id: 'room2', k: 'area', name: 'Phòng ăn mở rộng', rect: [10, -8, 16.5, 7], x: 8.6, z: -2.3, cost: 600 },
{ id: 't5', k: 'table', x: 12.2, z: 1.5, cost: 250 },   // nằm trong rect → chỉ hiện ô mua sau khi mở khu
```
- Ô mua `(x, z)` phải nằm **ngoài** `rect`, ở phần đã mở.
- Tường và sàn tự nới theo các khu mở rộng. Khu có `z0 < -8` (vd `rect: [-7, -15, 7, -8]`) là **mở rộng ra phía sau**: tường sau lùi tới `z0`,
  xưởng sâu thêm. Khi đã có khu lùi sau, các khu mở hai bên sau đó nên dùng cùng `z0` để mặt bằng vẫn là hình chữ nhật.
- Muốn cửa hàng sâu ngay từ đầu: đặt `zBack` ở store (vd `zBack: -13`, mặc định -8); các khu mở rộng hai bên dùng cùng `z0`.
- Nếu cửa hàng có làn xe thì mở rộng về phía không có làn.
- Nhớ thêm id bàn mới vào `tables` của quầy.

### Nhiệm vụ

`type`:
- `deliver` (item, n)
- `sell` (n)
- `collect` (n)
- `clean` (n)
- `unlock` (id, hoặc `cash:<id>`)
- `upgrade` (key, n)
- `level` (id, n)
- `complete`
- `expand`
- `star` (n) – đạt ★n danh tiếng
- `stage` (n) – cửa hàng lên giai đoạn n (cửa hàng theo giai đoạn)
- `event` (n) – hoàn thành n sự kiện ngẫu nhiên
- `happy` (n) – phục vụ n khách hài lòng 😍

Thêm `icon`, `text` và `r` (thưởng).

---

## Hiệu năng (điện thoại)

`optimize.js` giảm số lần vẽ mà hình ảnh giữ nguyên từng tam giác:
- `mergeStatic(group, cell)`: gộp các khối tĩnh cùng vật liệu (cảnh bên ngoài, vỏ cửa hàng, bàn ăn, chi tiết theo cấp của máy) theo ô lưới
  để vẫn cắt bỏ được phần ngoài khung nhìn; `freeze` để không tính lại ma trận vật đứng yên.
- `compactGroups`: món nhiều vật liệu (vd hộp: 5 mặt giấy + 1 mặt in) gom các mặt cùng vật liệu → vẽ ít lần hơn.
- Nhân vật: mỗi phần cử động cùng nhau (chân+giày, thân+tạp dề, đầu+mắt+mũ) là một mesh tô màu theo đỉnh → ~10 lần vẽ/người thay vì ~17.
- Nhãn HTML chỉ ghi lại style khi vị trí đổi; vỏ cửa hàng dựng lại thì giải phóng geometry/texture cũ.
Kết quả ở giai đoạn cuối của pizza: số lần vẽ mỗi khung giảm ~45% (≈1.700 → ≈950), không đổi đồ hoạ, độ mượt hay logic.
Theme tự viết model nên dùng vật liệu từ `mat()` (dùng chung) để được gộp; vật liệu `clone()` riêng (vd đổi màu theo cấp) không gộp.

## Debug
Trong Console:
- `__game.store`: cửa hàng hiện tại
- `__game.save`: dữ liệu lưu
- `__game.step(n)`: chạy n khung hình
- `__game.reset()`: xóa tiến trình theme hiện tại
