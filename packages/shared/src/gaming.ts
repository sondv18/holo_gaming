// SPDX-License-Identifier: GPL-3.0-or-later
// Schema dữ liệu vào (Zod) và DTO trả về cho nghiệp vụ quán game: khu vực, cấu hình máy, bảng giá giờ,
// máy, phiên chơi (tính giờ), gọi đồ ăn uống, quầy, cọc, thanh toán, ca thu ngân, hội viên, báo cáo.
// Tiền là số nguyên đồng; thời gian là mili-giây UTC.
import { z } from 'zod';
import type { PausePolicy, RoundingMode, TimeCharge } from './timing.ts';

const str = (max: number) => z.string().trim().max(max);
const money = z.coerce.number().int().min(0).max(1_000_000_000);
const qty = z.coerce.number().int().min(1).max(999);
const reason = str(200).min(3, 'Nhập lý do (tối thiểu 3 ký tự)');
export const PAY_METHODS = ['cash', 'transfer', 'card'] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const PAY_METHOD_LABELS: Record<PayMethod, string> = { cash: 'Tiền mặt', transfer: 'Chuyển khoản', card: 'Thẻ' };

// ---------- trạm chế biến (quầy pha chế, bếp) — mặc định 'quay'
export const STATIONS = ['quay', 'bep'] as const;
export const STATION_LABELS: Record<string, string> = { quay: 'Quầy', bep: 'Bếp' };

// ---------- loại món: đồ uống, đồ ăn, thuê thiết bị (tay cầm, tai nghe…), khác
export const ITEM_KINDS = ['drink', 'food', 'rental', 'other'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export const ITEM_KIND_LABELS: Record<ItemKind, string> = { drink: 'Đồ uống', food: 'Đồ ăn', rental: 'Thuê thiết bị', other: 'Khác' };

// ---------- khu vực
export const AreaInput = z.object({
  name: str(80).min(1, 'Nhập tên khu vực'),
  /** Bảng giá riêng của khu (Thường / VIP / Thi đấu); trống = theo cấu hình máy. */
  ratePlanId: str(64).nullable().default(null),
  sort: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});
export interface AreaDto {
  id: string;
  name: string;
  ratePlanId: string | null;
  sort: number;
  active: boolean;
}

// ---------- bảng giá giờ
export const RateBandInput = z.object({
  label: str(40).min(1, 'Nhập tên khung giờ'),
  days: z.coerce.number().int().min(1).max(127).default(127),
  startMin: z.coerce.number().int().min(0).max(1440),
  endMin: z.coerce.number().int().min(0).max(1440),
  pricePerHour: money,
  peak: z.boolean().default(false),
});
export const RatePlanInput = z.object({
  name: str(80).min(1, 'Nhập tên bảng giá'),
  basePricePerHour: money,
  bands: z.array(RateBandInput).max(30).default([]),
  roundingMinutes: z.coerce.number().int().min(1).max(120).default(1),
  roundingMode: z.enum(['up', 'nearest', 'down']).default('up'),
  minMinutes: z.coerce.number().int().min(0).max(600).default(0),
  graceMinutes: z.coerce.number().int().min(0).max(60).default(0),
  pausePolicy: z.enum(['none', 'free', 'limited']).default('none'),
  maxPauseMinutes: z.coerce.number().int().min(0).max(600).default(0),
  amountRound: z.coerce.number().int().min(0).max(100_000).default(1000),
  active: z.boolean().default(true),
});
export interface RateBandDto {
  label: string;
  days: number;
  startMin: number;
  endMin: number;
  pricePerHour: number;
  peak: boolean;
}
export interface RatePlanDto {
  id: string;
  name: string;
  basePricePerHour: number;
  bands: RateBandDto[];
  roundingMinutes: number;
  roundingMode: RoundingMode;
  minMinutes: number;
  graceMinutes: number;
  pausePolicy: PausePolicy;
  maxPauseMinutes: number;
  amountRound: number;
  active: boolean;
}

// ---------- cấu hình máy (Phổ thông, Cao cấp…) gắn bảng giá mặc định
export const TableTypeInput = z.object({
  name: str(60).min(1, 'Nhập tên cấu hình máy'),
  /** Mô tả cấu hình: CPU, card đồ họa, RAM, màn hình… */
  spec: str(300).default(''),
  ratePlanId: str(64).min(1, 'Chọn bảng giá'),
  sort: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});
export interface TableTypeDto {
  id: string;
  name: string;
  spec: string;
  ratePlanId: string;
  sort: number;
  active: boolean;
}

// ---------- máy
export const TableInput = z.object({
  areaId: str(64).min(1, 'Chọn khu vực'),
  typeId: str(64).min(1, 'Chọn cấu hình máy'),
  name: str(40).min(1, 'Nhập tên máy'),
  sort: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
});
export const TableLockInput = z.object({ locked: z.boolean(), reason: str(200).default('') });
export interface TableDto {
  id: string;
  areaId: string;
  typeId: string;
  name: string;
  sort: number;
  active: boolean;
  locked: boolean;
  lockReason: string;
  needsCleaning: boolean;
}

// ---------- thực đơn
export const CategoryInput = z.object({ name: str(80).min(1, 'Nhập tên nhóm'), sort: z.coerce.number().int().default(0), active: z.boolean().default(true) });
export interface CategoryDto {
  id: string;
  name: string;
  sort: number;
  active: boolean;
}

export const MenuOptionInput = z.object({ groupName: str(40).default(''), name: str(60).min(1), priceDelta: z.coerce.number().int().min(-1_000_000).max(1_000_000).default(0), sort: z.coerce.number().int().default(0) });
export const MenuItemInput = z.object({
  categoryId: str(64).min(1, 'Chọn nhóm món'),
  name: str(120).min(1, 'Nhập tên món'),
  kind: z.enum(ITEM_KINDS).default('drink'),
  unit: str(20).default(''),
  price: money,
  station: str(20).default('quay'),
  noCook: z.boolean().default(false),
  available: z.boolean().default(true),
  prepMinutes: z.coerce.number().int().min(0).max(600).default(0),
  imageUrl: str(500).default(''),
  note: str(300).default(''),
  sort: z.coerce.number().int().default(0),
  active: z.boolean().default(true),
  options: z.array(MenuOptionInput).max(50).default([]),
});
export const AvailabilityInput = z.object({ available: z.boolean() });
export interface MenuOptionDto {
  id: string;
  groupName: string;
  name: string;
  priceDelta: number;
  sort: number;
}
export interface MenuItemDto {
  id: string;
  categoryId: string;
  name: string;
  kind: ItemKind;
  unit: string;
  price: number;
  station: string;
  noCook: boolean;
  available: boolean;
  prepMinutes: number;
  imageUrl: string;
  note: string;
  sort: number;
  active: boolean;
  options: MenuOptionDto[];
}

// ---------- hội viên
export const MemberInput = z.object({
  name: str(100).min(1, 'Nhập tên hội viên'),
  phone: str(20).default(''),
  code: str(30).default(''),
  timeDiscountPct: z.coerce.number().int().min(0).max(100).default(0),
  itemDiscountPct: z.coerce.number().int().min(0).max(100).default(0),
  note: str(200).default(''),
  active: z.boolean().default(true),
});
export interface MemberDto {
  id: string;
  name: string;
  phone: string;
  code: string;
  timeDiscountPct: number;
  itemDiscountPct: number;
  note: string;
  active: boolean;
  visits: number;
  /** Số dư chính (tiền nạp, hoàn được) và số dư khuyến mãi (không hoàn). */
  balance: number;
  bonusBalance: number;
  /** Đang có phiên trừ số dư mở. */
  inSession: boolean;
  createdAt: number;
}

// ---------- TÀI KHOẢN HỘI VIÊN CÓ SỐ DƯ (docs/02-dac-ta.md mục 5, BR-W..)
export const WALLET_KINDS = ['topup', 'spend', 'refund', 'adjust', 'comp'] as const;
export type WalletKind = (typeof WALLET_KINDS)[number];
export const TopupInput = z.object({
  memberId: str(64).min(1),
  clientKey: str(64).min(1),
  amount: money.refine((v) => v > 0, 'Nhập số tiền nạp'),
  method: z.enum(PAY_METHODS),
  note: str(200).default(''),
});
export const WalletRefundInput = z.object({
  memberId: str(64).min(1),
  clientKey: str(64).min(1),
  amount: money.refine((v) => v > 0, 'Nhập số tiền hoàn'),
  method: z.enum(PAY_METHODS),
  reason,
});
export const WalletAdjustInput = z.object({
  memberId: str(64).min(1),
  clientKey: str(64).min(1),
  amount: z.coerce.number().int().min(-1_000_000_000).max(1_000_000_000).default(0),
  bonus: z.coerce.number().int().min(-1_000_000_000).max(1_000_000_000).default(0),
  reason,
});
export const CompInput = z.object({ clientKey: str(64).min(1), minutes: z.coerce.number().int().min(1).max(600), reason });
export const PromoInput = z.object({
  name: str(80).min(1, 'Nhập tên khuyến mãi'),
  minAmount: money.default(0),
  bonusPct: z.coerce.number().int().min(0).max(100).default(0),
  bonusFixed: money.default(0),
  active: z.boolean().default(true),
});
export interface PromoDto {
  id: string;
  name: string;
  minAmount: number;
  bonusPct: number;
  bonusFixed: number;
  active: boolean;
}
export const WalletQuery = z.object({
  memberId: str(64).default(''),
  q: str(60).default(''),
  from: str(10).default(''),
  to: str(10).default(''),
  kind: z.enum(['', ...WALLET_KINDS]).default(''),
  limit: z.coerce.number().int().min(1).max(1000).default(200),
});
export interface WalletTxnDto {
  id: string;
  memberId: string;
  memberName: string;
  kind: WalletKind;
  amount: number;
  bonus: number;
  balanceAfter: number;
  bonusAfter: number;
  method: PayMethod | '';
  cashAmount: number;
  promoName: string;
  sessionCode: string;
  invoiceCode: string;
  note: string;
  userName: string;
  createdAt: number;
}
/** Tình trạng số dư của một phiên trừ số dư tại serverNow. */
export interface WalletStatusDto {
  memberId: string;
  balance: number;
  bonusBalance: number;
  /** Đã dùng trong phiên (giờ + món trừ số dư, sau ưu đãi hội viên). */
  spent: number;
  /** Còn lại = số dư − đã dùng. */
  remaining: number;
  /** Mốc dự kiến hết tiền nếu cứ chơi tiếp (null = không chạy / không hết trong 48 giờ). */
  exhaustAt: number | null;
  /** Còn dưới số phút cảnh báo (cài đặt). */
  warn: boolean;
}

// ---------- sơ đồ máy
export type TableStatus = 'free' | 'playing' | 'paused' | 'stopped' | 'cleaning' | 'locked';
export interface MapTableDto {
  id: string;
  name: string;
  typeName: string;
  status: TableStatus;
  sessionId: string | null;
  code: string;
  guests: number;
  memberName: string;
  /** Phiên trừ số dư tài khoản hội viên. */
  wallet: boolean;
  walletRemaining: number;
  exhaustAt: number | null;
  walletWarn: boolean;
  /** 'funds' = tự dừng vì hết số dư. */
  stopReason: string;
  lockReason: string;
  /** Giờ mở phiên (đoạn đầu tiên). */
  openedAt: number | null;
  /** Mốc bắt đầu đoạn đang chạy (null nếu tạm dừng / đã dừng). */
  runningSince: number | null;
  /** Thời gian chơi đã tính tới serverNow (ms, không tính lúc tạm dừng). */
  playMs: number;
  timeAmount: number;
  itemsTotal: number;
  deposit: number;
  pending: number;
  /** Giá giờ hiện hành của máy (khung giá lúc này). */
  priceNow: number;
  bandNow: string;
  peakNow: boolean;
}
export interface MapAreaDto {
  id: string;
  name: string;
  tables: MapTableDto[];
}
export interface TableMapDto {
  serverNow: number;
  areas: MapAreaDto[];
}

// ---------- phiên chơi + gọi đồ
export const OpenSessionInput = z.object({
  tableId: str(64).min(1),
  clientKey: str(64).min(1),
  guests: z.coerce.number().int().min(0).max(100).default(0),
  memberId: str(64).optional(),
  /** Trừ giờ chơi vào số dư tài khoản hội viên (cần memberId). */
  wallet: z.boolean().default(false),
  note: str(200).default(''),
});
export const PauseInput = z.object({ reason: str(200).default('') });
export const AdjustTimeInput = z.object({
  segmentId: str(64).min(1),
  field: z.enum(['start', 'end']),
  at: z.coerce.number().int().min(0),
  reason,
});
export const MoveSessionInput = z.object({ tableId: str(64).min(1) });
export const SessionMemberInput = z.object({ memberId: str(64).nullable() });
export const SelectedOptionInput = z.object({ name: str(60).min(1), priceDelta: z.coerce.number().int().min(-1_000_000).max(1_000_000).default(0) });
export const PAY_MODES = ['cash', 'wallet'] as const;
export type PayMode = (typeof PAY_MODES)[number];
export const AddItemsInput = z.object({
  sessionId: str(64).min(1),
  clientKey: str(64).min(1),
  /** wallet = trừ vào số dư hội viên (phiên trừ số dư), cash = trả tiền khi thanh toán. */
  payMode: z.enum(PAY_MODES).default('cash'),
  items: z
    .array(
      z.object({
        itemId: str(64).min(1),
        qty,
        note: str(200).default(''),
        options: z.array(SelectedOptionInput).max(20).default([]),
      }),
    )
    .min(1, 'Chưa chọn món'),
});
export const EditItemInput = z.object({ qty: z.coerce.number().int().min(0).max(999).optional(), note: str(200).optional() });
export const VoidItemInput = z.object({ qty, reason: str(200).default('') });

export type TimerState = 'running' | 'paused' | 'stopped';
export type OrderItemStatus = 'void' | 'served' | 'ready' | 'cooking' | 'queued';
export interface SelectedOptionDto {
  name: string;
  priceDelta: number;
}
export interface OrderItemDto {
  id: string;
  roundNo: number;
  itemId: string;
  name: string;
  kind: ItemKind;
  unitPrice: number;
  options: SelectedOptionDto[];
  optionsPrice: number;
  qty: number;
  note: string;
  station: string;
  noCook: boolean;
  doneQty: number;
  servedQty: number;
  voidQty: number;
  status: OrderItemStatus;
  payMode: PayMode;
  lineTotal: number;
  createdAt: number;
}
export interface SegmentDto {
  id: string;
  tableId: string;
  tableName: string;
  planName: string;
  startedAt: number;
  endedAt: number | null;
  endReason: string;
}
export interface PauseDto {
  id: string;
  startedAt: number;
  endedAt: number | null;
  reason: string;
}
export interface TimeAdjustmentDto {
  id: string;
  segmentId: string;
  field: 'start' | 'end';
  oldValue: number | null;
  newValue: number;
  reason: string;
  userName: string;
  createdAt: number;
}
export interface DepositDto {
  id: string;
  method: PayMethod;
  amount: number;
  note: string;
  createdAt: number;
}
export interface SessionDto {
  sessionId: string;
  code: string;
  status: 'open' | 'paying' | 'closed';
  timerState: TimerState;
  guests: number;
  note: string;
  table: { id: string; name: string; typeName: string };
  member: { id: string; name: string; timeDiscountPct: number; itemDiscountPct: number } | null;
  wallet: WalletStatusDto | null;
  stopReason: string;
  openedAt: number;
  pausePolicy: PausePolicy;
  pauseLeftMs: number | null;
  segments: SegmentDto[];
  pauses: PauseDto[];
  adjustments: TimeAdjustmentDto[];
  time: TimeCharge;
  rounds: number;
  items: OrderItemDto[];
  itemsTotal: number;
  deposits: DepositDto[];
  depositTotal: number;
  serverNow: number;
}

// ---------- quầy (màn chế biến)
export interface KdsTableRef {
  sessionId: string;
  orderItemId: string;
  tableName: string;
  pending: number;
  note: string;
}
export interface KdsDishDto {
  key: string;
  name: string;
  station: string;
  options: SelectedOptionDto[];
  totalPending: number;
  tables: KdsTableRef[];
}
export interface KdsItemDto {
  orderItemId: string;
  name: string;
  station: string;
  options: SelectedOptionDto[];
  note: string;
  qty: number;
  doneQty: number;
  pending: number;
  waitingMs: number;
}
export interface KdsTableGroupDto {
  sessionId: string;
  tableName: string;
  openedAt: number;
  items: KdsItemDto[];
}
export interface KdsDto {
  totalPending: number;
  dishes: KdsDishDto[];
  tables: KdsTableGroupDto[];
}
export const MarkDoneInput = z.object({ orderItemId: str(64).min(1), qty });
export const ServeInput = z.object({ orderItemId: str(64).min(1), qty });
export interface ReadyItemDto {
  orderItemId: string;
  sessionId: string;
  tableName: string;
  name: string;
  station: string;
  options: SelectedOptionDto[];
  note: string;
  readyQty: number;
}

// ---------- cọc
export const DepositInput = z.object({
  sessionId: str(64).min(1),
  clientKey: str(64).min(1),
  method: z.enum(PAY_METHODS),
  amount: money.refine((v) => v > 0, 'Nhập số tiền cọc'),
  note: str(200).default(''),
});

// ---------- thanh toán
export const PayInput = z.object({
  sessionId: str(64).min(1),
  clientKey: str(64).min(1),
  discount: money.default(0),
  discountReason: str(200).default(''),
  note: str(200).default(''),
  payments: z.array(z.object({ method: z.enum(PAY_METHODS), amount: money, payer: str(60).default('') })).default([]),
});
export interface BillTimeLineDto {
  tableName: string;
  label: string;
  peak: boolean;
  pricePerHour: number;
  billedMs: number;
  amount: number;
  from: number;
  to: number;
}
export interface BillLineDto {
  name: string;
  kind: ItemKind;
  options: SelectedOptionDto[];
  qty: number;
  unitPrice: number;
  amount: number;
}
export interface BillDto {
  sessionId: string;
  code: string;
  tableName: string;
  guests: number;
  memberName: string;
  timerState: TimerState;
  openedAt: number;
  closedAt: number;
  playMs: number;
  billedMs: number;
  timeRule: TimeCharge['rule'];
  timeLines: BillTimeLineDto[];
  timeRounding: number;
  timeAmount: number;
  lines: BillLineDto[];
  itemsAmount: number;
  memberDiscount: number;
  /** Tiền trước giảm giá tay = giờ + đồ − ưu đãi hội viên */
  subtotal: number;
  depositTotal: number;
  /** Phiên trừ số dư: số dư khả dụng, phần giờ + món trừ số dư, số thực trừ (≤ số dư). */
  wallet: boolean;
  walletAvailable: number;
  walletPortion: number;
  walletAmount: number;
  pendingCount: number;
  serverNow: number;
}
export interface InvoicePaymentDto {
  kind: 'deposit' | 'payment' | 'refund' | 'adjust';
  method: PayMethod;
  amount: number;
  payer: string;
  createdAt: number;
}
export interface InvoiceDto {
  id: string;
  code: string;
  kind: 'sale' | 'adjust';
  refInvoiceId: string | null;
  refCode: string;
  sessionId: string | null;
  status: 'paid' | 'void';
  bill: BillDto | null;
  timeAmount: number;
  itemsAmount: number;
  memberDiscount: number;
  discount: number;
  discountReason: string;
  depositApplied: number;
  walletAmount: number;
  total: number;
  paid: number;
  change: number;
  payments: InvoicePaymentDto[];
  adjustments: { id: string; code: string; total: number; note: string; createdAt: number }[];
  note: string;
  cashierName: string;
  createdAt: number;
}
export const InvoiceAdjustInput = z.object({
  clientKey: str(64).min(1),
  amount: z.coerce.number().int().min(-1_000_000_000).max(1_000_000_000).refine((v) => v !== 0, 'Số tiền điều chỉnh khác 0'),
  method: z.enum(PAY_METHODS),
  reason,
});
export const InvoiceQuery = z.object({
  q: str(60).default(''),
  from: str(10).default(''),
  to: str(10).default(''),
  kind: z.enum(['', 'sale', 'adjust']).default(''),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
export interface InvoiceRowDto {
  id: string;
  code: string;
  kind: 'sale' | 'adjust';
  refCode: string;
  tableName: string;
  memberName: string;
  playMs: number;
  timeAmount: number;
  itemsAmount: number;
  discount: number;
  total: number;
  cashierName: string;
  createdAt: number;
}

// ---------- ca thu ngân
export const OpenShiftInput = z.object({ openingCash: money.default(0), note: str(200).default('') });
export const CloseShiftInput = z.object({ countedCash: money, note: str(200).default('') });
export interface ShiftDto {
  id: string;
  userId: string;
  userName: string;
  status: 'open' | 'closed';
  openedAt: number;
  closedAt: number | null;
  openingCash: number;
  /** Thu theo hình thức (đã trừ tiền thối / hoàn). */
  byMethod: Record<PayMethod, number>;
  deposits: number;
  /** Tiền nạp ví và hoàn ví trong ca (đã nằm trong byMethod). */
  topups: number;
  walletRefunds: number;
  invoices: number;
  expectedCash: number;
  countedCash: number | null;
  diff: number | null;
  note: string;
  /** Phiên còn đang mở lúc đóng ca (cảnh báo). */
  openSessions: number;
}

// ---------- báo cáo
export const ReportQuery = z.object({ from: str(10).min(10), to: str(10).min(10) });
export interface ReportDto {
  from: string;
  to: string;
  revenue: { time: number; items: number; rental: number; memberDiscount: number; discount: number; adjust: number; total: number; invoices: number; wallet: number };
  wallet: { topup: number; bonus: number; spend: number; refund: number; comp: number; adjust: number; outstanding: number };
  regulars: { memberId: string; name: string; phone: string; visits: number; playMs: number; spent: number; topup: number }[];
  byDay: { day: string; time: number; items: number; total: number }[];
  utilization: { tableId: string; tableName: string; typeName: string; playMs: number; sessions: number; availableMs: number; pct: number }[];
  playByHour: { hour: number; playMs: number }[];
  playByType: { typeName: string; playMs: number; amount: number }[];
  topItems: { name: string; kind: ItemKind; qty: number; amount: number }[];
  shifts: ShiftDto[];
}
export interface DashboardDto {
  serverNow: number;
  revenueToday: number;
  timeRevenueToday: number;
  itemRevenueToday: number;
  sessionsToday: number;
  playMsToday: number;
  tablesPlaying: number;
  tablesTotal: number;
  pendingBar: number;
  byHour: { hour: number; revenue: number }[];
  topItems: { name: string; qty: number; amount: number }[];
}

// ---------- nhật ký thao tác
export const AuditQuery = z.object({ q: str(60).default(''), action: str(40).default(''), from: str(10).default(''), to: str(10).default(''), limit: z.coerce.number().int().min(1).max(500).default(200) });
export interface AuditRowDto {
  id: string;
  userName: string;
  action: string;
  entityType: string;
  entityId: string;
  meta: unknown;
  createdAt: number;
}
