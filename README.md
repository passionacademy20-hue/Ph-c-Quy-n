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
| `js/items.js` | Trang bị: phẩm chất, thuộc tính, giá nâng cấp |
| `js/world.js` | Vùng đất, hồ, đường mòn, cây cối, đền |
| `js/models.js` | Nhân vật, quái, trùm và hoạt ảnh |
| `js/gfx.js` | Renderer, bloom, hạt, vệt chém, vòng cảnh báo |
| `js/main.js` | Vòng lặp, chiến đấu, AI, tự động, lưu game |
| `js/ui.js` | HUD, bảng nâng cấp, điều khiển |
| `js/audio.js` | Hiệu ứng và nhạc ngũ cung tự sinh |

Tiến trình lưu trong trình duyệt (`localStorage`, khóa `lachong_v1`); dùng "Mã lưu" trong Cài đặt để chuyển máy.

Thư viện kèm theo: Three.js r170 (MIT), phông Be Vietnam Pro và Grenze Gotisch (SIL OFL 1.1).
