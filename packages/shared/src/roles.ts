// SPDX-License-Identifier: GPL-3.0-or-later
// Vai trò và quyền trong quán game (docs/02-dac-ta.md mục 9 Phân quyền).

export type SystemRole = 'owner' | 'manager' | 'cashier' | 'waiter' | 'bar';
export const SYSTEM_ROLES: SystemRole[] = ['owner', 'manager', 'cashier', 'waiter', 'bar'];

export const ROLE_LABELS: Record<SystemRole, string> = {
  owner: 'Chủ quán',
  manager: 'Quản lý',
  cashier: 'Thu ngân',
  waiter: 'Phục vụ',
  bar: 'Quầy pha chế',
};

/** Quyền trong quán game. Giao diện ẩn/hiện theo quyền; máy chủ luôn kiểm lại. */
export type Permission =
  | 'table.view' // xem sơ đồ máy, đồng hồ
  | 'table.manage' // mở máy, dừng giờ, chơi tiếp, chuyển máy
  | 'time.pause' // tạm dừng / tiếp tục đồng hồ (theo chính sách bảng giá)
  | 'time.adjust' // chỉnh giờ bắt đầu / kết thúc (bắt buộc lý do)
  | 'order.create' // gọi đồ ăn uống
  | 'order.edit' // sửa số lượng, hủy món chưa làm
  | 'order.void' // hủy món đã làm
  | 'order.price' // giảm giá trên hóa đơn
  | 'bar.view' // màn quầy
  | 'bar.update' // đánh dấu làm xong
  | 'serve.confirm' // xác nhận mang tới máy
  | 'payment.process' // thu cọc, thanh toán, in hóa đơn
  | 'invoice.adjust' // chứng từ điều chỉnh cho hóa đơn đã chốt
  | 'shift.own' // mở / đóng ca của mình
  | 'shift.all' // xem / đóng ca mọi thu ngân
  | 'clean.confirm' // xác nhận dọn máy
  | 'member.manage' // hội viên
  | 'wallet.topup' // nạp tiền vào tài khoản hội viên
  | 'wallet.refund' // hoàn số dư bằng tiền (bắt buộc lý do)
  | 'wallet.adjust' // điều chỉnh số dư (bắt buộc lý do)
  | 'promo.manage' // khuyến mãi nạp
  | 'report.view' // báo cáo, xuất Excel
  | 'audit.view' // nhật ký thao tác
  | 'menu.manage' // thực đơn, đồ cho thuê
  | 'venue.manage' // khu vực, cấu hình máy, máy, bảng giá
  | 'backup.manage' // sao lưu
  | 'settings.manage' // cài đặt quán
  | 'users.manage'; // tài khoản đăng nhập

const ALL: Permission[] = [
  'table.view',
  'table.manage',
  'time.pause',
  'time.adjust',
  'order.create',
  'order.edit',
  'order.void',
  'order.price',
  'bar.view',
  'bar.update',
  'serve.confirm',
  'payment.process',
  'invoice.adjust',
  'shift.own',
  'shift.all',
  'clean.confirm',
  'member.manage',
  'wallet.topup',
  'wallet.refund',
  'wallet.adjust',
  'promo.manage',
  'report.view',
  'audit.view',
  'menu.manage',
  'venue.manage',
  'backup.manage',
  'settings.manage',
  'users.manage',
];

const MATRIX: Record<SystemRole, Permission[]> = {
  owner: ALL,
  manager: ALL.filter((p) => p !== 'settings.manage' && p !== 'users.manage' && p !== 'backup.manage'),
  cashier: ['table.view', 'table.manage', 'time.pause', 'order.create', 'order.edit', 'order.price', 'serve.confirm', 'payment.process', 'shift.own', 'clean.confirm', 'member.manage', 'wallet.topup'],
  waiter: ['table.view', 'table.manage', 'time.pause', 'order.create', 'order.edit', 'serve.confirm', 'clean.confirm'],
  bar: ['bar.view', 'bar.update', 'serve.confirm'],
};

export function roleCan(role: SystemRole, p: Permission): boolean {
  return MATRIX[role]?.includes(p) ?? false;
}

export function permissionsOf(role: SystemRole): Permission[] {
  return [...(MATRIX[role] ?? [])];
}

export const isOwner = (r: SystemRole) => r === 'owner';
