# Lạc Hồng Vô Tận

Game nhập vai hành động 3D chạy trên trình duyệt điện thoại, lấy bối cảnh thần thoại Lạc Việt.
Không cần cài đặt hay build: HTML + JavaScript thuần, đồ họa Three.js, mọi mô hình và âm thanh sinh bằng mã.

## Chạy thử

```bash
python3 -m http.server 8080    # rồi mở http://localhost:8080
```

Cần chạy qua máy chủ web (không mở trực tiếp tệp `index.html`). Muốn đưa lên mạng: tải nguyên thư mục lên bất kỳ hosting tĩnh nào có HTTPS. Trên điện thoại chọn "Thêm vào màn hình chính" để chơi toàn màn hình và ngoại tuyến.

## Cách chơi

| Thao tác | Cảm ứng | Bàn phím |
|---|---|---|
| Di chuyển | Kéo ở bất kỳ đâu trên cảnh | WASD / mũi tên |
| Đánh | Nút lớn, hoặc tự đánh khi quái ở gần | J / Space |
| Kỹ năng 1, 2, 3 | Ba nút tròn (mở ở cấp 1, 3, 6) | 1 2 3 |
| Lộn né (miễn sát thương) | Nút mũi tên vòng | Shift / K |
| Khiêu chiến trùm | Nút hiện khi đứng ở đền | F |
| Trang bị | Biểu tượng túi | B |
| Thần khí | Biểu tượng ngôi sao | G |
| Hóa Thần | Nút sao lớn, khi vòng linh khí đầy | 4 / R |

## Thần khí

- 13 món: 8 thần binh (mỗi món một đòn riêng) và 5 món mặc kèm. Mở bằng **Ấn Thần**, nhận mỗi khi khai thông một đền lần đầu, từ thành tựu và quà ngày thứ 7.
- Sở hữu vĩnh viễn, cấp luôn bằng cấp nhân vật nên không lỗi thời, chỉ cần cường hóa và thức tỉnh. Ô đã có thần khí thì đồ nhặt được tự đổi ra vàng.
- Cầm thần binh thì không thể tử trận: hết máu sẽ tự Hóa Thần và hồi đầy. Bù lại trùm có gấp 6 lần máu và mỗi đòn trừ tối đa 4% máu trùm (`summonBoss`, `hurt` trong `js/main.js`).
- Thêm 4 linh thú, quà mỗi ngày và thành tựu không giới hạn.

## Những thứ không có giới hạn

- **Thế giới**: sinh theo seed, đi hướng nào cũng được, 7 kiểu vùng đất, càng xa màu sắc càng biến đổi.
- **Cấp nhân vật, điểm tiềm năng, bậc kỹ năng, cấp cường hóa, phẩm chất trang bị** (Thần Thoại ★1, ★2, ...).
- **Đền trùm** nối nhau bằng đường mòn, 3 loại trùm luân phiên và mạnh dần.
- **Nhiệm vụ** xoay vòng liên tục.

Tỉ lệ chí mạng, hút máu, giảm hồi chiêu và một số chỉ số phần trăm tiến dần tới trần mềm để game không vỡ cân bằng.

## Cấu trúc

| Tệp | Nội dung |
|---|---|
| `js/util.js` | Ngẫu nhiên theo seed và **công thức cân bằng** (`mobHp`, `mobDmg`, `xpNeed`, ...) |
| `js/items.js` | Trang bị: phẩm chất, thuộc tính, giá nâng cấp; danh sách thần khí `GODS` |
| `js/world.js` | Vùng đất, hồ, đường mòn, cây cối, đền |
| `js/hero.js` | Nhân vật: khung xương, da liền, IK tay chân, vải và tóc mô phỏng, 6 trang phục (`LOOKS`), các tư thế (`A`) |
| `js/hiep.js` | Bộ Bạch Vân dựng riêng nét cao: thân áo, giáp vai, ủng, tà xẻ, tấm vẽ (`atlasPro`, `buildPro`) |
| `js/models.js` | Vũ khí, quái, trùm |
| `js/thu.js` | Thần thú: 4 loài, 5 hình thái, khớp và chuyển động |
| `js/doithu.js` | Đối thủ offline: bảng xếp hạng, tỉ thí, lữ khách |
| `js/npc.js` | NPC ở các đền: việc hằng ngày, rèn, đổi đồ, thuốc |
| `js/tienhoa.js` | Tiến hóa: bảng bậc và giá, phụ kiện 3D trên người, mô hình cho ảnh 3D trong bảng |
| `js/fx3.js` | Rồng thân liền, đài sen, trận đồ trên mặt đất, nước thác |
| `js/gear.js` | Hiệu ứng trang bị: vầng sáng vũ khí, khí tượng cường hóa bộ +7 / +9 / +12 |
| `js/gfx.js` | Renderer, bloom, hạt, vệt chém, vòng cảnh báo. Bảng `FX` đầu tệp gom màu, thời lượng và giới hạn hiệu ứng theo mức đồ họa |
| `js/main.js` | Vòng lặp, chiến đấu, AI, tự động, lưu game |
| `js/ui.js` | HUD, bảng nâng cấp, điều khiển |
| `js/audio.js` | Nhạc cụ tổng hợp, 10 bản nhạc nền theo vùng đất và trùm, hiệu ứng |

## Cân bằng, NPC và đối thủ

- Quái và trùm mạnh theo phần nhân vật vượt chuẩn cấp (`threat` trong `js/main.js`). Ba độ khó trong Cài đặt.
- Tinh anh từ cấp 8 có một trong năm dị năng (`AFX`). Trùm từ đền 2 dựng khiên ở 66% và 33% máu; từ đền 4 có thêm Hắc Nghê, Hắc Long.
- Năm NPC đứng ở mọi đền đã khai thông (`NPCS`).
- Đấu trường 100 cao thủ theo mùa, chạy hoàn toàn trên máy, không cần mạng. Lữ khách ngoài đồng cũng tỉ thí được.

## Tiến hóa

| Loại | Hình thái | Điều kiện | Lợi ích mỗi bậc |
|---|---|---|---|
| Thần thú | Linh Thú, Dị Thú, Thần Thú, Thánh Thú, Thiên Thú | Linh thú bậc 10 / 30 / 60 / 100 và ngọc | Chỉ số cộng thêm +25%, sát thương +50%; từ Thần Thú có thần kỹ đánh vùng |
| Thần khí (cả 13 món) | Nguyên Bản, Khai Phong, Thông Linh, Thánh Khí, Chân Thần | Cường hóa +15 / +30 / +60 / +100 và ngọc | Chỉ số món đó +25% |
| Trang phục | Thường Phục, Tinh Hoa, Hoa Lệ, Thần Y | Cấp 20 / 50 / 100 và ngọc | Công và máu +3%, giữ khi đổi bộ |

Giá và điều kiện nằm ở `EVP`, `EVG`, `EVL` trong `js/tienhoa.js`. Dữ liệu lưu: `petv`, `lookv`, và `ev` trên từng thần khí; bản lưu cũ nạp bình thường. Có thể tắt phụ kiện trong Cài đặt.

## Trang phục

Sáu bộ (3 nam, 3 nữ) chọn trong bảng Nhân vật, đổi miễn phí bất cứ lúc nào, riêng việc đổi bộ không ảnh hưởng chỉ số (tiến hóa bộ thì có, xem dưới). Thêm bộ mới: thêm một dòng màu vào `LOOKS`. Bộ có `pro: 1` dựng bằng `js/hiep.js` và dùng kiếm lam riêng khi cầm kiếm thường (`lamKiem` trong `js/models.js`).

## Cường hóa bộ

Tính theo món thấp nhất trong đủ 6 ô (`setInfo`, `SETFX` trong `js/items.js`). Lấy mốc cao nhất đã đạt, không cộng dồn. Xem thử không cộng chỉ số.

| Mốc | Tên | Công và máu | Hiệu ứng |
|---|---|---|---|
| +7 | Ngọc Quang | +5% | Trận ngọc dưới chân, ánh sáng chạy dọc giáp |
| +9 | Tử Điện | +10% | Hai dải linh khí tím, bước chân phát sáng |
| +12 | Kim Long Hộ Thể | +18% | Rồng vàng cuộn quanh thân |

Vũ khí có vầng sáng riêng theo cấp của chính nó, cùng ba mốc. Tắt bằng "Hiệu ứng trang bị" trong Cài đặt.

## Quy ước đồ họa

- Đình, tháp, cây hoa và đèn ven đường sinh bằng bộ ngẫu nhiên riêng (`scenery` trong `js/world.js`), có va chạm riêng và không dời vật cũ.
- Bảng màu: ngọc đậm `#114D43`, lụa ngà `#F4E8CF`, đồng cổ `#C89B51`, vệt kiếm `#92F5DC`, nguy hiểm và dung nham `#FF782F`. Đỏ cam viền nét đứt chỉ dành cho đòn của địch, hình lấy từ đúng số liệu va chạm.
- Lạc Tướng dựng trong `buildHero`, hoạt ảnh trong `animHero`; tóc, dải lụa và tà áo là lưới mềm có lò xo trễ.
- Hỏa Diệm Sơn chia hai phía bằng `lavaSide` (tây đá rêu và trúc, đông bazan nứt); chỉ đổi hình, không đổi va chạm.
- Đồ họa mức thấp giảm sương, bóng mờ và hạt trang trí trước, không giảm vùng cảnh báo.

Tiến trình lưu trong trình duyệt (`localStorage`, khóa `lachong_v1`); dùng "Mã lưu" trong Cài đặt để chuyển máy.

Thư viện kèm theo: Three.js r170 (MIT), phông Be Vietnam Pro và Merienda (SIL OFL 1.1).
