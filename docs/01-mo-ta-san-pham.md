# 01 · Mô tả sản phẩm — HOLO Gaming

**HOLO Gaming** — phần mềm quản lý **quán game, phòng net**: khai báo khu (thường / VIP / thi đấu) có
giá riêng, cấu hình máy, bảng giá giờ (giờ thường, giờ đêm, cao điểm cuối tuần); mở máy và tính giờ
theo đồng hồ máy chủ; **tài khoản hội viên có số dư**: nạp tiền (khuyến mãi nạp tự áp), trừ dần theo
giờ chơi, cảnh báo sắp hết tiền, **tự dừng giờ khi hết tiền, không để số dư âm**; chuyển máy giữ phiên,
xử lý máy lỗi và bù giờ; gọi đồ ăn uống trừ vào số dư hoặc trả tiền; hoàn số dư theo quy định; ca thu
ngân đối soát cả tiền nạp / hoàn; báo cáo công suất, doanh thu giờ chơi, đồ ăn, khách quen.

Thuộc bộ sản phẩm HOLO, dựng từ **khuôn nhóm tính giờ HOLO Bida** (lõi phiên tính giờ giữ nguyên):
chạy **offline trên một máy Windows** hoặc **trên VPS**, giao diện Việt / Anh, sáng / tối, mã nguồn mở
GPL-3.0-or-later.

## Khác biệt so với khuôn HOLO Bida
| Nghiệp vụ | Quán bida | Quán game |
|---|---|---|
| Đơn vị tính giờ | Bàn | **Máy** (khu + cấu hình) |
| Giá | Theo loại bàn | **Theo khu** (khu không có giá riêng thì theo cấu hình máy) |
| Thu tiền | Trả sau khi chơi | Khách lẻ trả sau **hoặc** hội viên **trả trước bằng số dư** |
| Hết tiền | Không có | **Tự dừng giờ đúng mốc hết tiền**, số dư không âm |
| Gọi đồ | Trả khi thanh toán | **Trừ số dư** hoặc trả tiền, chọn theo từng đợt gọi |
| Máy lỗi | Khóa bàn | Chuyển máy giữ phiên + khóa máy có lý do + **bù giờ** vào số dư |
| Ca thu ngân | Bán + cọc | Bán + cọc + **nạp / hoàn số dư** |

## Lõi nghiệp vụ
1. **Phiên chơi** (giữ nguyên khuôn) — một lượt khách từ lúc mở máy đến lúc thanh toán; gồm các đoạn
   chơi (một máy, một bảng giá chốt lúc bắt đầu đoạn), các lần tạm dừng, chỉnh giờ. Đồng hồ suy ra từ
   mốc thời gian đã lưu nên khởi động lại hay mất mạng không mất giờ.
2. **Khu, cấu hình máy, bảng giá** — khu có bảng giá riêng; cấu hình máy ghi CPU / card đồ họa / màn
   hình và bảng giá mặc định; bảng giá có khung giờ theo thứ, làm tròn, tối thiểu, miễn phí mở nhầm.
3. **Tài khoản hội viên có số dư** — số dư chính (tiền khách nạp, hoàn được) + số dư khuyến mãi (tặng
   khi nạp / bù giờ, không hoàn). Mọi thay đổi số dư là một giao dịch trong sổ (nạp, trừ, hoàn, điều
   chỉnh, bù giờ) có người, lúc, lý do.
4. **Phiên trừ số dư** — mở máy cho hội viên với tùy chọn trừ số dư: số dư còn lại và giờ còn chơi được
   cập nhật từng giây; sắp hết thì máy chuyển đỏ; hết tiền thì máy chủ tự dừng giờ tại đúng mốc hết
   tiền (kể cả khi kiểm tra muộn); nạp thêm rồi bấm Chơi tiếp.
5. **Gọi đồ & quầy** — đồ uống, đồ ăn, thuê thiết bị (tay cầm…); mỗi đợt gọi chọn trừ số dư hoặc trả
   tiền khi thanh toán; món cần làm gửi xuống quầy / bếp.
6. **Tiền** — thanh toán trừ số dư trước (khuyến mãi trước, số dư chính sau), phần còn lại thu tiền mặt /
   chuyển khoản / thẻ, chia tiền nhóm, cọc, giảm giá có lý do, hóa đơn chốt bất biến, chứng từ điều
   chỉnh, ca thu ngân đối soát.

## Quy trình
- **Khách lẻ:** Mở máy → đồng hồ chạy → gọi đồ / chuyển máy → dừng giờ → thanh toán → máy *Chờ dọn* → dọn xong.
- **Hội viên:** Nạp tiền (tặng khuyến mãi) → mở máy, chọn *Trừ giờ chơi vào số dư* → chơi, gọi đồ trừ số
  dư → sắp hết: máy đỏ, nạp thêm / hết: tự dừng giờ → thanh toán (trừ số dư, thiếu thì thu tiền) → dọn máy.
- **Máy lỗi:** Chuyển máy (giữ phiên, giờ đã chơi giữ giá cũ) → dọn và khóa máy lỗi kèm lý do → bù giờ.

## Trạng thái máy
Trống · Đang chơi · Tạm dừng · Chờ thanh toán (hoặc *Hết tiền*) · Chờ dọn · Tạm khóa (kèm lý do: máy lỗi, bảo trì).

## Phạm vi theo giai đoạn
- **Bản 0.1 (đã làm):** khu có giá riêng, cấu hình máy, bảng giá giờ, sơ đồ máy với đồng hồ và số dư,
  phiên chơi (tạm dừng / dừng / chơi tiếp / chuyển máy / chỉnh giờ), tài khoản hội viên có số dư (nạp,
  khuyến mãi nạp, trừ dần, cảnh báo, tự dừng khi hết tiền, hoàn, điều chỉnh, bù giờ, sổ giao dịch),
  gọi đồ trừ số dư hoặc trả tiền + quầy, cọc, thanh toán & chia tiền, chứng từ điều chỉnh, ca thu ngân,
  báo cáo (công suất, doanh thu giờ / đồ, số dư, khách quen) + Excel, nhật ký, sao lưu, dữ liệu mẫu.
- **Giai đoạn 2:** khách tự đăng nhập trên máy trạm bằng tài khoản hội viên; gói chơi (combo giờ trả
  trước, gói đêm); tích điểm, hạng hội viên; in hóa đơn khổ 58/80 mm; kho đồ ăn uống & giá vốn.
- **Giai đoạn 3 (phạm vi kỹ thuật riêng):** agent trên máy trạm khóa / mở máy theo phiên, đồng bộ màn
  hình khách, đặt máy trước; nhiều chi nhánh (phân quyền theo chi nhánh, báo cáo gộp).

Chi tiết đặc tả ở [02-dac-ta.md](02-dac-ta.md); kế hoạch & màn hình ở [03-ke-hoach.md](03-ke-hoach.md).
