// SPDX-License-Identifier: GPL-3.0-or-later
// Bản dịch tiếng Anh của module Hướng dẫn. Khóa = câu tiếng Việt gốc (như packages/shared/src/i18n/en).
// Để riêng trong module để chép sang app HOLO khác chỉ cần chép cả thư mục onboarding/.
const en: Record<string, string> = {
  // Giao diện chung
  'Hướng dẫn': 'Guide',
  'Hướng dẫn màn này': 'Guide for this screen',
  'Tiếp': 'Next',
  'Trước': 'Back',
  'Xong': 'Done',
  'Đóng': 'Close',
  'Bước {current}/{total}': 'Step {current}/{total}',
  'Xem': 'Start',
  'Xem lại': 'Replay',
  'Đã xem': 'Viewed',
  'Có cập nhật': 'Updated',
  'Mới': 'New',
  'Tất cả hướng dẫn': 'All guides',
  'Hướng dẫn từng bước': 'Step-by-step guides',
  'Bấm "Xem" để được chỉ từng bước ngay trên màn hình. Chỉ liệt kê các màn tài khoản của bạn được dùng.':
    'Click "Start" for an on-screen walkthrough. Only screens your account can use are listed.',
  'Hiện lại hướng dẫn cho người mới': 'Show beginner guides again',
  'Đã bật lại hướng dẫn cho người mới.': 'Beginner guides are back on.',
  'Bật hướng dẫn và mẹo trên màn hình': 'Show on-screen guides and tips',
  'Tắt thì không tự hiện hướng dẫn, ẩn nút ❓ và danh sách việc cần làm. Lưu riêng trên máy này cho tài khoản của bạn.':
    'When off, guides no longer start on their own and the ❓ button and to-do list are hidden. Saved on this device for your account.',
  'Hướng dẫn đang tắt. Bật lại để dùng nút ❓ và danh sách việc cần làm.': 'Guides are turned off. Turn them on to use the ❓ button and the to-do list.',
  'Hướng dẫn đã bị tắt khi đóng gói phần mềm.': 'Guides were disabled when this build was made.',
  'Hướng dẫn nhanh (văn bản)': 'Quick guide (text)',
  'Bản hướng dẫn dạng chữ hiện có bằng tiếng Việt.': 'The text guide is currently available in Vietnamese only.',
  'Không mở được hướng dẫn trên màn này.': 'Could not open the guide on this screen.',
  'Màn này chưa có hướng dẫn từng bước. Xem tất cả hướng dẫn?': 'This screen has no walkthrough yet. See all guides?',
  // Checklist
  'Việc cần làm để bắt đầu': 'Getting started',
  'Bấm một việc để được hướng dẫn từng bước.': 'Click a task for a step-by-step walkthrough.',
  '{done}/{total} việc': '{done}/{total} tasks',
  'Thu gọn': 'Collapse',
  'Mở rộng': 'Expand',
  'Ẩn': 'Hide',
  'Hiện danh sách việc cần làm': 'Show the to-do list',
  'Đã ẩn danh sách việc cần làm. Mở lại ở trang Hướng dẫn.': 'To-do list hidden. Reopen it from the Guide page.',
  'Tuyệt vời! Bạn đã hoàn thành các bước bắt đầu.': 'Great! You have finished getting started.',
  'Điền thông tin quán': 'Fill in venue details',
  'Khai báo máy và bảng giá giờ': 'Set up PCs and hourly rates',
  'Thêm đồ ăn uống, đồ cho thuê': 'Add food, drinks and rentals',
  'Nạp tiền cho hội viên đầu tiên': 'Top up your first member',
  'Mở máy và thanh toán lượt chơi đầu tiên': 'Start a PC and check out the first session',
  'Xem báo cáo doanh thu': 'View the revenue report',
  // Tour: Chào mừng
  'Chào mừng đến HOLO Gaming': 'Welcome to HOLO Gaming',
  'Làm quen menu, ngôn ngữ và danh sách việc cần làm.': 'Get to know the menu, languages and the to-do list.',
  'Hướng dẫn sẽ đi lần lượt qua các màn chính của quán, theo đúng thứ tự làm việc: cài đặt, máy và giá giờ, đồ ăn uống, nạp tiền hội viên, mở máy tính giờ, thanh toán, báo cáo. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.':
    'This guide walks through the main screens of your gaming center in working order: settings, PCs and hourly rates, food and drinks, member top-ups, starting a PC, checkout, reports. Click "Next" to continue, "Skip" to stop; reopen and continue anytime from Guide.',
  'Menu chính': 'Main menu',
  'Sơ đồ máy, quầy pha chế, ca thu ngân, hội viên & số dư, báo cáo... Mỗi nhân viên chỉ thấy các màn mà vai trò của mình được dùng.':
    'PC map, bar, cashier shifts, members & balances, reports... Each staff member only sees the screens their role may use.',
  'Tiếng Việt / English': 'Vietnamese / English',
  'Đổi ngôn ngữ giao diện ngay tại đây. Lưu riêng trên từng máy.': 'Switch the interface language here. Saved separately on each device.',
  'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của quán). Bấm một việc để được hướng dẫn từng bước.':
    'Six tasks that tick themselves off when done (based on your venue data). Click a task for a step-by-step walkthrough.',
  'Cần trợ giúp?': 'Need help?',
  'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.':
    'The ❓ button in the corner opens the guide from the current screen to the end, or for this screen only. The Guide page in the menu replays everything or continues where you stopped.',
  // Tour: Bắt đầu (nhân viên)
  'Bắt đầu làm việc': 'Getting to work',
  'Bắt đầu': 'Start',
  'Làm quen menu và nút trợ giúp.': 'Get to know the menu and the help button.',
  'Hướng dẫn ngắn đi qua các màn bạn dùng hằng ngày. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại bất cứ lúc nào ở mục Hướng dẫn.':
    'A short guide through the screens you use every day. Click "Next" to continue, "Skip" to stop; reopen it anytime from Guide.',
  'Menu của bạn': 'Your menu',
  'Chỉ có các màn vai trò của bạn được dùng. Quản lý làm các thao tác như chỉnh giờ, hủy món đã làm, hoàn số dư.':
    'Only the screens your role may use are shown. A manager handles actions such as adjusting time, voiding a prepared item or refunding a balance.',
  'Nút ❓ ở góc màn hình mở hướng dẫn của màn đang xem.': 'The ❓ button in the corner opens the guide for the current screen.',
  // Tour: Cài đặt quán
  'Thông tin quán': 'Venue details',
  'Cài đặt quán': 'Venue settings',
  'Tên, địa chỉ, số điện thoại, giờ mở cửa, cảnh báo sắp hết tiền, tài khoản nhận chuyển khoản.':
    'Name, address, phone, opening hours, low-balance warning, bank account for transfers.',
  'Điền tên, địa chỉ, số điện thoại. Các thông tin này hiện trên giao diện và in trên hóa đơn.':
    'Enter the name, address and phone number. They appear in the app and on printed invoices.',
  'Vận hành': 'Operations',
  'Giờ mở cửa, giờ đóng cửa, bắt buộc mở ca trước khi thu tiền, và số phút còn lại để máy của hội viên chuyển đỏ khi sắp hết tiền.':
    'Opening and closing time, whether a shift must be open before taking money, and how many minutes of balance are left when a member\'s PC turns red.',
  'Tài khoản nhận chuyển khoản': 'Bank account for transfers',
  'Điền ngân hàng và số tài khoản để hóa đơn hiện mã VietQR: khách quét là chuyển đúng số tiền.':
    'Enter your bank and account number so invoices show a VietQR code: guests scan it to transfer the exact amount.',
  'Lưu thay đổi': 'Save changes',
  'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.':
    'Click "Save changes" after editing. This task ticks itself off once a phone number or address is saved.',
  // Tour: Máy & bảng giá
  'Máy và bảng giá giờ': 'PCs and hourly rates',
  'Máy & bảng giá': 'PCs & rates',
  'Khai báo khu vực, cấu hình máy, máy và bảng giá giờ (giờ cao điểm, giá đêm, giá riêng từng khu).':
    'Set up areas, PC configurations, PCs and hourly rates (peak hours, night rates, a rate per area).',
  'Máy, cấu hình, bảng giá, khu vực': 'PCs, configurations, rates, areas',
  'Làm theo thứ tự: bảng giá giờ (giá thường, khung cao điểm, giá đêm, làm tròn, tối thiểu), cấu hình máy (Phổ thông, Cao cấp), khu vực (Khu thường, Khu VIP, Phòng thi đấu, có thể gắn bảng giá riêng) rồi tới máy.':
    'Work in this order: hourly rates (standard, peak, night, rounding, minimum), PC configurations (Standard, High-end), areas (Standard, VIP, Tournament room, each may have its own rate), then the PCs.',
  'Danh sách máy': 'PC list',
  'Bấm "+ Thêm máy": chọn khu vực và cấu hình. Máy hỏng thì khóa kèm lý do, sơ đồ máy hiện rõ máy đang khóa.':
    'Click "+ Add PC": choose its area and configuration. Lock a broken PC with a reason; the PC map shows it as locked.',
  // Tour: Thực đơn
  'Đồ ăn uống và thuê thiết bị': 'Food, drinks and rentals',
  'Thực đơn': 'Menu',
  'Nhóm món, đồ uống, đồ ăn, thuê tay cầm, tai nghe.': 'Categories, drinks, food, controller and headset rentals.',
  'Món và nhóm món': 'Items and categories',
  'Tạo nhóm trước (Đồ uống, Đồ ăn, Thuê thiết bị), rồi thêm món vào từng nhóm.':
    'Create categories first (Drinks, Food, Equipment rental), then add items to each.',
  'Danh sách món': 'Item list',
  'Bấm "+ Thêm món": tên, giá, trạm chế biến; tay cầm, tai nghe thì chọn loại Thuê thiết bị. Món tạm hết thì tắt, không cần xóa.':
    'Click "+ Add item": name, price, preparation station; for controllers and headsets choose the Equipment rental type. Turn off sold-out items instead of deleting them.',
  // Tour: Hội viên & số dư
  'Hội viên và nạp tiền': 'Members and top-ups',
  'Hội viên & số dư': 'Members & balances',
  'Tài khoản hội viên, nạp tiền có khuyến mãi, sổ giao dịch số dư.': 'Member accounts, top-ups with bonuses, the balance ledger.',
  'Hội viên, giao dịch, khuyến mãi nạp': 'Members, transactions, top-up bonuses',
  'Tab Hội viên để thêm và nạp tiền; Giao dịch số dư ghi mọi lần nạp, trừ, hoàn, bù giờ; Khuyến mãi nạp đặt mức tặng (ví dụ nạp từ 200.000đ tặng 25%).':
    'The Members tab adds members and tops them up; Balance transactions records every top-up, charge, refund and compensation; Top-up bonuses sets the bonus tiers (for example 25% extra from ₫200,000).',
  'Thêm hội viên': 'Add a member',
  'Nhập tên, số điện thoại, mã thẻ. Mỗi hội viên có số dư chính (hoàn được) và số dư khuyến mãi.':
    'Enter the name, phone and card code. Each member has a main balance (refundable) and a bonus balance.',
  'Nạp tiền': 'Top up',
  'Bấm "Nạp" ở dòng hội viên, nhập số tiền và hình thức thu: máy tự cộng khuyến mãi theo mức nạp. Hoàn số dư và điều chỉnh số dư phải có quyền và ghi lý do.':
    'Click "Top up" on the member row, enter the amount and payment method: the bonus is added automatically by tier. Refunds and balance adjustments need permission and a reason.',
  // Tour: Sơ đồ máy
  'Sơ đồ máy và mở máy': 'PC map and starting a PC',
  'Sơ đồ máy': 'PC map',
  'Trạng thái từng máy, mở máy tính giờ, trừ số dư, gọi đồ, dọn máy.': 'Status of each PC, starting a timed session, charging the balance, ordering, cleaning.',
  'Trạng thái máy': 'PC status',
  'Màu ô máy: trống, đang chơi, tạm dừng, chờ thanh toán, chờ dọn, tạm khóa. Mọi máy thấy cùng một đồng hồ theo giờ máy chủ, mất mạng vẫn không mất giờ.':
    'Tile colours: free, playing, paused, awaiting payment, to clean, locked. Every device shows the same server clock, so no time is lost if the network drops.',
  'Mở máy tính giờ': 'Start a PC',
  'Bấm vào máy trống, chọn hội viên nếu có và bật "Trừ giờ chơi vào số dư tài khoản", rồi "Mở máy & bắt đầu tính giờ". Khách lẻ thì để trống hội viên, trả tiền khi về.':
    'Click a free PC, pick the member if any and turn on "Charge play time to the account balance", then "Start PC & clock". For walk-in guests leave the member empty; they pay when they leave.',
  'Máy đang chơi': 'PC in use',
  'Ô máy hiện giờ chơi, số dư còn lại và thời gian chơi được thêm. Sắp hết tiền máy báo đỏ; hết tiền giờ tự dừng. Bấm vào để gọi đồ, nạp thêm, chuyển máy, bù giờ, thu cọc và thanh toán.':
    'The tile shows play time, remaining balance and time left. It turns red when the balance runs low and the clock stops by itself when it runs out. Click it to order, top up, move PC, compensate time, take a deposit or check out.',
  'Dọn máy sau khi khách về': 'Cleaning after guests leave',
  'Thanh toán xong, máy chuyển sang chờ dọn. Bấm vào máy rồi "Đã dọn xong" để máy trống lại.':
    'After checkout the PC waits for cleaning. Click it, then "Cleaned" to make it free again.',
  // Tour: Quầy pha chế / Ra đồ
  'Quầy pha chế': 'Bar',
  'Nhận món máy gọi, làm xong báo ra đồ.': 'Receive orders from PCs and mark them ready.',
  'Món chờ làm': 'Items to prepare',
  'Xem theo món (gom cùng món của nhiều máy) hoặc theo máy. Bấm "Xong" khi làm xong, hoặc "Ra 1" nếu ra từng phần.':
    'View by item (grouping the same item across PCs) or by PC. Click "Done" when ready, or "Serve 1" to send one at a time.',
  'Ra đồ': 'Serving',
  'Mang đồ quầy đã làm xong tới đúng máy.': 'Take finished items to the right PC.',
  'Món sẵn sàng mang ra': 'Items ready to serve',
  'Quầy làm xong món nào, món đó hiện ở đây kèm tên máy. Mang tới máy rồi bấm "Đã mang ra".':
    'Items the bar has finished appear here with the PC name. Take them over, then click "Served".',
  'Danh sách theo máy': 'List by PC',
  'Mỗi thẻ là một món của một máy, có số lượng sẵn sàng.': 'Each card is one item for one PC, with the quantity ready.',
  // Tour: Ca thu ngân, Thanh toán
  'Ca thu ngân': 'Cashier shifts',
  'Mở ca với tiền đầu ca, đóng ca và đối soát tiền mặt, gồm cả tiền nạp.': 'Open a shift with opening cash, close it and reconcile cash, top-ups included.',
  'Ca của tôi': 'My shift',
  'Đầu ca nhập tiền mặt trong két rồi bấm "Mở ca". Cuối ca bấm "Đóng ca & đối soát", đếm tiền mặt: máy so với số phải có (tiền giờ, tiền đồ, tiền nạp, trừ tiền hoàn) và ghi chênh lệch.':
    'At the start enter the cash in the drawer and click "Open shift". At the end click "Close & reconcile" and count the cash: it is compared with the expected amount (play time, items, top-ups, minus refunds) and any difference is recorded.',
  'Lịch sử ca': 'Shift history',
  'Xem các ca đã đóng: tiền mặt, chuyển khoản, thẻ, chênh lệch. Quản lý đóng hộ được ca của thu ngân khác.':
    'See closed shifts: cash, transfer, card, difference. Managers can close other cashiers\' shifts.',
  'Thanh toán và hóa đơn': 'Checkout and invoices',
  'Thanh toán': 'Checkout',
  'Thanh toán từ phiên chơi, xem lại và điều chỉnh hóa đơn.': 'Check out from a session, review and adjust invoices.',
  'Thanh toán một máy': 'Checking out a PC',
  'Ở Sơ đồ máy, bấm vào máy đang chơi rồi "Thanh toán": máy tính tiền giờ theo bảng giá, tiền đồ, trừ số dư (khuyến mãi trước, số dư chính sau), trừ cọc. Phần còn lại thu tiền mặt, chuyển khoản (mã VietQR) hoặc thẻ, chia tiền nhóm, in hóa đơn.':
    'On the PC map, click a PC in use, then "Payment": play time is priced from the rate plan, plus items, minus the balance (bonus first, then main balance) and the deposit. Take the rest in cash, transfer (VietQR) or card, split it for a group, print the invoice.',
  'Tìm hóa đơn': 'Find invoices',
  'Tìm theo mã, máy, hội viên hoặc khoảng ngày.': 'Search by number, PC, member or date range.',
  'Danh sách hóa đơn': 'Invoice list',
  'Hóa đơn đã chốt không sửa. Cần sửa thì lập chứng từ điều chỉnh có lý do, ghi vào nhật ký.':
    'Finalised invoices cannot be edited. To correct one, create an adjustment with a reason; it is recorded in the audit log.',
  // Tour: Báo cáo
  'Báo cáo': 'Reports',
  'Doanh thu, tiền giờ, đồ ăn uống, công suất máy, số dư hội viên, khách quen; xuất Excel.':
    'Revenue, play time, food and drinks, PC utilisation, member balances, regulars; Excel export.',
  'Chọn khoảng ngày': 'Choose a date range',
  'Chọn từ ngày, đến ngày để xem báo cáo.': 'Pick the start and end dates for the report.',
  'Số liệu chính': 'Key figures',
  'Tổng thu, tiền giờ (phần trừ số dư), đồ ăn uống và thuê thiết bị, giảm giá và ưu đãi.':
    'Total revenue, play time (and the part charged to balances), food, drinks and rentals, discounts.',
  'Công suất máy': 'PC utilisation',
  'Máy nào chơi nhiều, khung giờ nào đông, doanh thu theo ngày, món bán chạy và các ca thu ngân.':
    'Which PCs are used most, busy hours, revenue by day, best-selling items and cashier shifts.',
  'Tài khoản hội viên': 'Member accounts',
  'Tiền nạp, khuyến mãi tặng, trừ khi chơi, hoàn số dư, bù giờ trong kỳ và tổng số dư hội viên đang giữ.':
    'Top-ups, bonuses given, charged for play, refunds and compensation in the period, plus the total member balance held.',
  'Xuất Excel': 'Export to Excel',
  'Tải báo cáo về máy để lưu trữ hoặc gửi kế toán.': 'Download the report to keep or send to your accountant.',
  'Có gì mới': "What's new",
  // Hành trình
  'Hướng dẫn đầy đủ': 'Complete walkthrough',
  'Đi lần lượt qua các màn chính, từ cài đặt quán, máy và giá giờ, đồ ăn uống, nạp tiền hội viên tới mở máy, thanh toán và xem báo cáo.':
    'Goes through the main screens in order: venue settings, PCs and hourly rates, food and drinks, member top-ups, then starting PCs, checkout and reports.',
  'Tổng quan': 'Overview',
  'Tiếp: {screen} →': 'Next: {screen} →',
  'Màn {screen}/{screens} · Bước {current}/{total}': 'Screen {screen}/{screens} · Step {current}/{total}',
  'Bỏ qua': 'Skip',
  'Dừng hướng dẫn': 'Stop the guide',
  'Xem toàn bộ từ đầu': 'Start from the beginning',
  'Tiếp tục từ chỗ dừng': 'Continue where you left off',
  'Đang dừng ở: {screen}': 'Stopped at: {screen}',
  'Từ màn này đến hết': 'From this screen to the end',
  'Chỉ màn này': 'This screen only',
  'Hướng dẫn theo từng màn': 'Guides by screen',
  'Xem lại một màn riêng lẻ.': 'Replay a single screen.',
  'Chạy liền mạch qua {n} màn; màn tài khoản của bạn không dùng sẽ tự bỏ qua.': 'Runs through {n} screens in one go; screens your account cannot use are skipped.',
};

export default en;
