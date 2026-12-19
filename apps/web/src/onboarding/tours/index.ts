// SPDX-License-Identifier: GPL-3.0-or-later
// Nội dung các tour của HOLO Gaming. Chỉ là dữ liệu: câu tiếng Việt gốc (dịch ở ../i18n.ts) + tên data-tour.
// Thêm tour mới: viết một TourDef, thêm vào TOURS, gắn data-tour="..." vào JSX của màn tương ứng,
// thêm bản dịch tiếng Anh vào ../i18n.en.ts. onboarding.test.ts tự kiểm tra selector có trong mã nguồn.
// Quyền (perms) lấy theo menu ở components/Layout.tsx và ROLE_PERMISSIONS ở packages/shared/src/roles.ts.
import type { ChecklistItemDef, JourneyDef, TourDef } from '../types.ts';

/** Chào mừng cho chủ quán / quản lý: mở ở Tổng quan (có checklist). */
const welcome: TourDef = {
  id: 'welcome',
  title: 'Chào mừng đến HOLO Gaming',
  screen: 'Tổng quan',
  summary: 'Làm quen menu, ngôn ngữ và danh sách việc cần làm.',
  routes: ['/dashboard'],
  perms: ['report.view'],
  steps: [
    {
      route: '/dashboard',
      title: 'Chào mừng đến HOLO Gaming',
      body: 'Hướng dẫn sẽ đi lần lượt qua các màn chính của quán, theo đúng thứ tự làm việc: cài đặt, máy và giá giờ, đồ ăn uống, nạp tiền hội viên, mở máy tính giờ, thanh toán, báo cáo. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.',
    },
    {
      target: ['nav-main', 'nav-mobile-menu'],
      title: 'Menu chính',
      body: 'Sơ đồ máy, quầy pha chế, ca thu ngân, hội viên & số dư, báo cáo... Mỗi nhân viên chỉ thấy các màn mà vai trò của mình được dùng.',
      side: 'right',
    },
    {
      target: 'lang-switch',
      optional: true,
      title: 'Tiếng Việt / English',
      body: 'Đổi ngôn ngữ giao diện ngay tại đây. Lưu riêng trên từng máy.',
      side: 'top',
    },
    {
      target: 'onb-checklist',
      route: '/dashboard',
      optional: true,
      title: 'Việc cần làm để bắt đầu',
      body: 'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu của quán). Bấm một việc để được hướng dẫn từng bước.',
      side: 'bottom',
    },
    {
      target: 'onb-help',
      title: 'Cần trợ giúp?',
      body: 'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.',
      side: 'left',
    },
  ],
};

/** Chào mừng cho nhân viên: không có Tổng quan, mở ngay ở màn làm việc của vai trò. */
function staffWelcome(id: string, roles: string[], route: string): TourDef {
  return {
    id,
    title: 'Bắt đầu làm việc',
    screen: 'Bắt đầu',
    summary: 'Làm quen menu và nút trợ giúp.',
    roles,
    routes: [route],
    steps: [
      {
        route,
        title: 'Chào mừng đến HOLO Gaming',
        body: 'Hướng dẫn ngắn đi qua các màn bạn dùng hằng ngày. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại bất cứ lúc nào ở mục Hướng dẫn.',
      },
      {
        target: ['nav-main', 'nav-mobile-menu'],
        title: 'Menu của bạn',
        body: 'Chỉ có các màn vai trò của bạn được dùng. Quản lý làm các thao tác như chỉnh giờ, hủy món đã làm, hoàn số dư.',
        side: 'right',
      },
      {
        target: 'onb-help',
        title: 'Cần trợ giúp?',
        body: 'Nút ❓ ở góc màn hình mở hướng dẫn của màn đang xem.',
        side: 'left',
      },
    ],
  };
}
/** Thu ngân, phục vụ: bắt đầu ở Sơ đồ máy. */
const welcomeFloor = staffWelcome('welcome-floor', ['cashier', 'waiter'], '/map');
/** Quầy pha chế: bắt đầu ở màn Quầy. */
const welcomeBar = staffWelcome('welcome-bar', ['bar'], '/kitchen');

const shopInfo: TourDef = {
  id: 'shop-info',
  title: 'Thông tin quán',
  screen: 'Cài đặt quán',
  summary: 'Tên, địa chỉ, số điện thoại, giờ mở cửa, cảnh báo sắp hết tiền, tài khoản nhận chuyển khoản.',
  routes: ['/settings'],
  perms: ['settings.manage'],
  steps: [
    {
      target: 'settings-shop',
      route: '/settings',
      title: 'Thông tin quán',
      body: 'Điền tên, địa chỉ, số điện thoại. Các thông tin này hiện trên giao diện và in trên hóa đơn.',
      side: 'bottom',
    },
    {
      target: 'settings-ops',
      optional: true,
      title: 'Vận hành',
      body: 'Giờ mở cửa, giờ đóng cửa, bắt buộc mở ca trước khi thu tiền, và số phút còn lại để máy của hội viên chuyển đỏ khi sắp hết tiền.',
      side: 'top',
    },
    {
      target: 'settings-bank',
      optional: true,
      title: 'Tài khoản nhận chuyển khoản',
      body: 'Điền ngân hàng và số tài khoản để hóa đơn hiện mã VietQR: khách quét là chuyển đúng số tiền.',
      side: 'top',
    },
    {
      target: 'settings-save',
      title: 'Lưu thay đổi',
      body: 'Bấm "Lưu thay đổi" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.',
      side: 'bottom',
    },
  ],
};

const venue: TourDef = {
  id: 'venue',
  title: 'Máy và bảng giá giờ',
  screen: 'Máy & bảng giá',
  summary: 'Khai báo khu vực, cấu hình máy, máy và bảng giá giờ (giờ cao điểm, giá đêm, giá riêng từng khu).',
  routes: ['/venue'],
  perms: ['venue.manage'],
  steps: [
    {
      target: 'venue-tabs',
      route: '/venue',
      title: 'Máy, cấu hình, bảng giá, khu vực',
      body: 'Làm theo thứ tự: bảng giá giờ (giá thường, khung cao điểm, giá đêm, làm tròn, tối thiểu), cấu hình máy (Phổ thông, Cao cấp), khu vực (Khu thường, Khu VIP, Phòng thi đấu, có thể gắn bảng giá riêng) rồi tới máy.',
      side: 'bottom',
    },
    {
      target: 'venue-pcs',
      optional: true,
      title: 'Danh sách máy',
      body: 'Bấm "+ Thêm máy": chọn khu vực và cấu hình. Máy hỏng thì khóa kèm lý do, sơ đồ máy hiện rõ máy đang khóa.',
      side: 'top',
    },
  ],
};

const menu: TourDef = {
  id: 'menu',
  title: 'Đồ ăn uống và thuê thiết bị',
  screen: 'Thực đơn',
  summary: 'Nhóm món, đồ uống, đồ ăn, thuê tay cầm, tai nghe.',
  routes: ['/menu'],
  perms: ['menu.manage'],
  steps: [
    {
      target: 'menu-tabs',
      route: '/menu',
      title: 'Món và nhóm món',
      body: 'Tạo nhóm trước (Đồ uống, Đồ ăn, Thuê thiết bị), rồi thêm món vào từng nhóm.',
      side: 'bottom',
    },
    {
      target: 'menu-items',
      optional: true,
      title: 'Danh sách món',
      body: 'Bấm "+ Thêm món": tên, giá, trạm chế biến; tay cầm, tai nghe thì chọn loại Thuê thiết bị. Món tạm hết thì tắt, không cần xóa.',
      side: 'top',
    },
  ],
};

const members: TourDef = {
  id: 'members',
  title: 'Hội viên và nạp tiền',
  screen: 'Hội viên & số dư',
  summary: 'Tài khoản hội viên, nạp tiền có khuyến mãi, sổ giao dịch số dư.',
  routes: ['/members'],
  perms: ['member.manage'],
  steps: [
    {
      target: 'members-tabs',
      route: '/members',
      title: 'Hội viên, giao dịch, khuyến mãi nạp',
      body: 'Tab Hội viên để thêm và nạp tiền; Giao dịch số dư ghi mọi lần nạp, trừ, hoàn, bù giờ; Khuyến mãi nạp đặt mức tặng (ví dụ nạp từ 200.000đ tặng 25%).',
      side: 'bottom',
    },
    {
      target: 'members-add',
      optional: true,
      title: 'Thêm hội viên',
      body: 'Nhập tên, số điện thoại, mã thẻ. Mỗi hội viên có số dư chính (hoàn được) và số dư khuyến mãi.',
      side: 'left',
    },
    {
      target: 'members-list',
      optional: true,
      title: 'Nạp tiền',
      body: 'Bấm "Nạp" ở dòng hội viên, nhập số tiền và hình thức thu: máy tự cộng khuyến mãi theo mức nạp. Hoàn số dư và điều chỉnh số dư phải có quyền và ghi lý do.',
      side: 'top',
    },
  ],
};

const map: TourDef = {
  id: 'map',
  title: 'Sơ đồ máy và mở máy',
  screen: 'Sơ đồ máy',
  summary: 'Trạng thái từng máy, mở máy tính giờ, trừ số dư, gọi đồ, dọn máy.',
  routes: ['/map'],
  perms: ['table.view'],
  steps: [
    {
      target: 'map-header',
      route: '/map',
      title: 'Trạng thái máy',
      body: 'Màu ô máy: trống, đang chơi, tạm dừng, chờ thanh toán, chờ dọn, tạm khóa. Mọi máy thấy cùng một đồng hồ theo giờ máy chủ, mất mạng vẫn không mất giờ.',
      side: 'bottom',
    },
    {
      target: 'map-pc-free',
      optional: true,
      title: 'Mở máy tính giờ',
      body: 'Bấm vào máy trống, chọn hội viên nếu có và bật "Trừ giờ chơi vào số dư tài khoản", rồi "Mở máy & bắt đầu tính giờ". Khách lẻ thì để trống hội viên, trả tiền khi về.',
      side: 'bottom',
    },
    {
      target: 'map-pc-busy',
      optional: true,
      title: 'Máy đang chơi',
      body: 'Ô máy hiện giờ chơi, số dư còn lại và thời gian chơi được thêm. Sắp hết tiền máy báo đỏ; hết tiền giờ tự dừng. Bấm vào để gọi đồ, nạp thêm, chuyển máy, bù giờ, thu cọc và thanh toán.',
      side: 'bottom',
    },
    {
      target: 'map-pcs',
      optional: true,
      title: 'Dọn máy sau khi khách về',
      body: 'Thanh toán xong, máy chuyển sang chờ dọn. Bấm vào máy rồi "Đã dọn xong" để máy trống lại.',
      side: 'top',
    },
  ],
};

const kitchen: TourDef = {
  id: 'kitchen',
  title: 'Quầy pha chế',
  screen: 'Quầy pha chế',
  summary: 'Nhận món máy gọi, làm xong báo ra đồ.',
  routes: ['/kitchen'],
  perms: ['bar.view'],
  steps: [
    {
      target: 'kitchen-view',
      route: '/kitchen',
      title: 'Món chờ làm',
      body: 'Xem theo món (gom cùng món của nhiều máy) hoặc theo máy. Bấm "Xong" khi làm xong, hoặc "Ra 1" nếu ra từng phần.',
      side: 'bottom',
    },
  ],
};

const serving: TourDef = {
  id: 'serving',
  title: 'Ra đồ',
  screen: 'Ra đồ',
  summary: 'Mang đồ quầy đã làm xong tới đúng máy.',
  routes: ['/serving'],
  perms: ['serve.confirm'],
  steps: [
    {
      target: 'serving-header',
      route: '/serving',
      title: 'Món sẵn sàng mang ra',
      body: 'Quầy làm xong món nào, món đó hiện ở đây kèm tên máy. Mang tới máy rồi bấm "Đã mang ra".',
      side: 'bottom',
    },
    {
      target: 'serving-list',
      optional: true,
      title: 'Danh sách theo máy',
      body: 'Mỗi thẻ là một món của một máy, có số lượng sẵn sàng.',
      side: 'top',
    },
  ],
};

const shifts: TourDef = {
  id: 'shifts',
  title: 'Ca thu ngân',
  screen: 'Ca thu ngân',
  summary: 'Mở ca với tiền đầu ca, đóng ca và đối soát tiền mặt, gồm cả tiền nạp.',
  routes: ['/shifts'],
  perms: ['shift.own'],
  steps: [
    {
      target: 'shifts-mine',
      route: '/shifts',
      title: 'Ca của tôi',
      body: 'Đầu ca nhập tiền mặt trong két rồi bấm "Mở ca". Cuối ca bấm "Đóng ca & đối soát", đếm tiền mặt: máy so với số phải có (tiền giờ, tiền đồ, tiền nạp, trừ tiền hoàn) và ghi chênh lệch.',
      side: 'bottom',
    },
    {
      target: 'shifts-history',
      optional: true,
      title: 'Lịch sử ca',
      body: 'Xem các ca đã đóng: tiền mặt, chuyển khoản, thẻ, chênh lệch. Quản lý đóng hộ được ca của thu ngân khác.',
      side: 'top',
    },
  ],
};

const invoices: TourDef = {
  id: 'invoices',
  title: 'Thanh toán và hóa đơn',
  screen: 'Thanh toán',
  summary: 'Thanh toán từ phiên chơi, xem lại và điều chỉnh hóa đơn.',
  routes: ['/invoices'],
  perms: ['payment.process'],
  steps: [
    {
      route: '/invoices',
      title: 'Thanh toán một máy',
      body: 'Ở Sơ đồ máy, bấm vào máy đang chơi rồi "Thanh toán": máy tính tiền giờ theo bảng giá, tiền đồ, trừ số dư (khuyến mãi trước, số dư chính sau), trừ cọc. Phần còn lại thu tiền mặt, chuyển khoản (mã VietQR) hoặc thẻ, chia tiền nhóm, in hóa đơn.',
    },
    {
      target: 'invoices-filter',
      title: 'Tìm hóa đơn',
      body: 'Tìm theo mã, máy, hội viên hoặc khoảng ngày.',
      side: 'bottom',
    },
    {
      target: 'invoices-list',
      title: 'Danh sách hóa đơn',
      body: 'Hóa đơn đã chốt không sửa. Cần sửa thì lập chứng từ điều chỉnh có lý do, ghi vào nhật ký.',
      side: 'top',
    },
  ],
};

const reports: TourDef = {
  id: 'reports',
  title: 'Báo cáo',
  screen: 'Báo cáo',
  summary: 'Doanh thu, tiền giờ, đồ ăn uống, công suất máy, số dư hội viên, khách quen; xuất Excel.',
  routes: ['/reports'],
  perms: ['report.view'],
  steps: [
    {
      target: 'reports-filter',
      route: '/reports',
      title: 'Chọn khoảng ngày',
      body: 'Chọn từ ngày, đến ngày để xem báo cáo.',
      side: 'bottom',
    },
    {
      target: 'reports-stats',
      optional: true,
      title: 'Số liệu chính',
      body: 'Tổng thu, tiền giờ (phần trừ số dư), đồ ăn uống và thuê thiết bị, giảm giá và ưu đãi.',
      side: 'bottom',
    },
    {
      target: 'reports-pcs',
      optional: true,
      title: 'Công suất máy',
      body: 'Máy nào chơi nhiều, khung giờ nào đông, doanh thu theo ngày, món bán chạy và các ca thu ngân.',
      side: 'top',
    },
    {
      target: 'reports-wallet',
      optional: true,
      title: 'Tài khoản hội viên',
      body: 'Tiền nạp, khuyến mãi tặng, trừ khi chơi, hoàn số dư, bù giờ trong kỳ và tổng số dư hội viên đang giữ.',
      side: 'top',
    },
    {
      target: 'reports-export',
      title: 'Xuất Excel',
      body: 'Tải báo cáo về máy để lưu trữ hoặc gửi kế toán.',
      side: 'left',
    },
  ],
};

export const TOURS: TourDef[] = [welcome, welcomeFloor, welcomeBar, shopInfo, venue, menu, members, map, kitchen, serving, shifts, invoices, reports];

/**
 * Hành trình đầy đủ theo thứ tự nghiệp vụ quán game / phòng net: chuẩn bị (thông tin quán, máy & giá giờ, đồ ăn uống)
 * → hội viên nạp tiền → mở máy tính giờ → quầy pha chế, ra đồ → ca thu ngân, thanh toán → báo cáo. Màn không có quyền
 * thì tự bỏ qua (thu ngân: Bắt đầu → Hội viên & số dư → Sơ đồ máy → Ra đồ → Ca thu ngân → Thanh toán; phục vụ:
 * Bắt đầu → Sơ đồ máy → Ra đồ; quầy pha chế: Bắt đầu → Quầy pha chế → Ra đồ).
 */
export const FULL_JOURNEY: JourneyDef = {
  id: 'journey-full',
  title: 'Hướng dẫn đầy đủ',
  summary: 'Đi lần lượt qua các màn chính, từ cài đặt quán, máy và giá giờ, đồ ăn uống, nạp tiền hội viên tới mở máy, thanh toán và xem báo cáo.',
  tourIds: ['welcome', 'welcome-floor', 'welcome-bar', 'shop-info', 'venue', 'menu', 'members', 'map', 'kitchen', 'serving', 'shifts', 'invoices', 'reports'],
  autoStartRoles: ['owner'],
};
export const JOURNEYS: JourneyDef[] = [FULL_JOURNEY];

/** Checklist người mới (chỉ hiện cho chủ quán, xem CHECKLIST_PERM). Năm việc tính từ dữ liệu thật (facts.ts). */
export const CHECKLIST: ChecklistItemDef[] = [
  { id: 'shop-info', title: 'Điền thông tin quán', tourId: 'shop-info', fact: 'shopInfo' },
  { id: 'first-pc', title: 'Khai báo máy và bảng giá giờ', tourId: 'venue', fact: 'hasPc' },
  { id: 'first-item', title: 'Thêm đồ ăn uống, đồ cho thuê', tourId: 'menu', fact: 'hasMenuItem' },
  { id: 'first-topup', title: 'Nạp tiền cho hội viên đầu tiên', tourId: 'members', fact: 'hasTopup' },
  { id: 'first-invoice', title: 'Mở máy và thanh toán lượt chơi đầu tiên', tourId: 'map', fact: 'hasInvoice' },
  { id: 'reports', title: 'Xem báo cáo doanh thu', tourId: 'reports', events: ['visit:/reports'] },
];

/** Quyền cần có để thấy checklist người mới (chủ quán). */
export const CHECKLIST_PERM = 'settings.manage';
