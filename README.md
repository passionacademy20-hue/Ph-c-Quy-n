# Cờ tướng 3D

Game cờ tướng 3D chạy trên trình duyệt. Mỗi quân là một pho tượng đá cổ sứt mẻ, phủ bụi, sống dậy khi được chọn, tự chạy tới ô được chọn và có đòn hạ quân riêng.

**Chơi:** mở `index.html` bằng trình duyệt có WebGL. Không cần cài đặt hay build. Không có mạng vẫn chơi được, chỉ khác phông chữ.

| Quân | Nhân vật | Đòn hạ quân |
|---|---|---|
| Tướng | Chủ soái cầm gươm | Gọi sét và cột sáng |
| Sĩ | Quân sư quạt lông | Lốc xoáy cuốn đối thủ lên trời |
| Tượng | Voi chiến chở kiệu | Chồm lên giẫm nứt mặt đất |
| Mã | Kỵ binh cầm đao | Ngựa chồm, chém vòng cung |
| Xe | Tê giác kéo chiến xa | Húc văng đối thủ rồi nổ tung |
| Pháo | Pháo thủ và thần công đầu rồng | Bắn đạn cầu vồng qua ngòi |
| Tốt | Lính giáo, khiên | Đâm giáo hất văng |

**Chế độ:** đấu máy (dễ, vừa, khó), hai người chung máy, xem máy đấu máy. Có đi lại, gợi ý, ghi nước đi và tự lưu ván.

**Luật:** đủ luật đi quân, cản mã, cản tượng, lộ mặt tướng, chiếu bí, hết nước đi là thua. Lặp thế cờ 3 lần thì hòa, riêng bên chiếu liên tục trong cả vòng lặp thì thua. 60 hiệp không ăn quân thì hòa. Chưa xét luật "trường tróc" (đuổi bắt quân liên tục).

## Mã nguồn

- `js/engine.js`: luật cờ và AI, chạy trong Web Worker
- `js/pieces.js`: dựng nhân vật, dáng chạy, dáng đánh
- `js/fx.js`: hạt, sóng xung kích, mảnh vỡ, âm thanh tổng hợp
- `js/stage.js`: bàn cờ, bối cảnh, ánh sáng, camera
- `js/game.js`: lượt đi, đòn đánh, điều khiển, giao diện
- `vendor/three.min.js`: Three.js r160 (giấy phép MIT)

Kiểm thử luật và AI: `node test/engine.test.js`

## Phong cảnh và nhạc nền

- `js/stage.js` dựng cảnh mộng: trăng, cực quang, biển mây, đảo bay, thác nước, hoa phát sáng, thiên đăng, đàn hạc. Cài đặt **Đồ họa** có ba mức: Tự động, Siêu nét, Nhẹ.
- `js/music.js` tổng hợp khúc cổ cầm và tiêu nguyên bản, không dùng tệp ghi âm. Người chơi có thể chọn tệp nhạc riêng; tệp chỉ nằm trong trình duyệt của họ.
- Nút **Xin hòa**: máy nhận khi đang kém hơn khoảng một Tốt, hoặc khi thế trận cân bằng từ hiệp 30; bị từ chối thì đánh thêm 5 nước mới được xin lại. Nút **Đầu hàng** luôn hỏi lại trước khi kết thúc ván.
- `js/moon.js` là ảnh Mặt Trăng dựng từ dữ liệu NASA LRO (bản đồ của Ruslan Kabatsayev trong Stellarium, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), đã chiếu lại và làm nét).

## Đóng gói thành app

`app/build.sh` dựng app Android (`CoTuong3D.apk`) và Windows (`CoTuong3D-Windows.zip`) từ mã nguồn game; các công cụ cần có ghi ở đầu tệp. App chạy không cần mạng, phông chữ đóng kèm trong `app/fonts` (giấy phép OFL).

Khóa ký Android (`*.keystore`) không nằm trong kho mã. Giữ khóa này cẩn thận: mất khóa thì bản mới không cập nhật đè lên bản đã cài được. Mỗi lần ra bản mới, tăng `versionCode` trong `app/android/AndroidManifest.xml`.
