// SPDX-License-Identifier: GPL-3.0-or-later
// TÀI KHOẢN HỘI VIÊN CÓ SỐ DƯ (phần riêng của HOLO Gaming, đặt trên lõi tính giờ của khuôn HOLO Bida).
// - Số dư chính (tiền nạp, hoàn được) + số dư khuyến mãi (tặng khi nạp / bù giờ, không hoàn).
//   CHECK >= 0 ở tầng dữ liệu: không bao giờ âm (BR-W03).
// - Phiên trừ số dư: tiền giờ (sau ưu đãi hội viên) + món chọn "trừ số dư" được trừ dần; còn lại suy ra
//   từ mốc đã lưu nên không cần bộ đếm. Khi tiền giờ chạm số dư, máy chủ TỰ DỪNG GIỜ đúng tại mốc hết
//   tiền (stop_reason = 'funds') — kể cả khi kiểm tra muộn (khởi động lại, mất mạng) vì mốc được tính lại
//   bằng tìm kiếm nhị phân trên hàm tính tiền (BR-W04).
// - Trừ ví thực sự ghi sổ lúc thanh toán (kind 'spend'), trừ khuyến mãi trước rồi tới số dư chính.
// Quy tắc: docs/02-dac-ta.md mục 5 (BR-W..).
import type { z } from 'zod';
import {
  computeTimeCharge,
  MINUTE,
  normalizeSearch,
  type CompInput,
  type PromoDto,
  type PromoInput,
  type TopupInput,
  type WalletAdjustInput,
  type WalletQuery,
  type WalletRefundInput,
  type WalletStatusDto,
  type WalletTxnDto,
} from '@gaming/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { getShop } from './shop.ts';
import { shopTz, timeline } from './play.ts';
import { shiftFor } from './money.ts';
import { dayRange } from './reports.ts';

const HORIZON = 48 * 60 * MINUTE;

export function memberRow(ctx: AppContext, memberId: string): Row {
  const m = ctx.db.get<Row>('SELECT * FROM members WHERE id = ?', memberId);
  if (!m) throw notFound('Hội viên');
  return m;
}

export const available = (m: Row) => (m.balance as number) + (m.bonus_balance as number);

interface TxnExtra {
  method?: string;
  cashAmount?: number;
  promoName?: string;
  sessionId?: string | null;
  invoiceId?: string | null;
  note?: string;
  clientKey?: string | null;
  shiftId?: string | null;
}

/** Ghi một giao dịch ví và cập nhật số dư. Số dư âm bị CHECK của cơ sở dữ liệu chặn → lỗi nghiệp vụ. */
function applyTxn(ctx: AppContext, actor: Actor | null, memberId: string, kind: string, amount: number, bonus: number, x: TxnExtra = {}): string {
  const m = memberRow(ctx, memberId);
  const balanceAfter = m.balance + amount;
  const bonusAfter = m.bonus_balance + bonus;
  if (balanceAfter < 0 || bonusAfter < 0) throw conflict('INSUFFICIENT_BALANCE', 'Số dư không đủ');
  const id = uuidv7();
  const now = ctx.now();
  ctx.db.run('UPDATE members SET balance = ?, bonus_balance = ?, updated_at = ? WHERE id = ?', balanceAfter, bonusAfter, now, memberId);
  ctx.db.run(
    `INSERT INTO wallet_txns(id, member_id, kind, amount, bonus, balance_after, bonus_after, method, cash_amount, promo_name, session_id, invoice_id, note, client_key, shift_id, user_id, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id,
    memberId,
    kind,
    amount,
    bonus,
    balanceAfter,
    bonusAfter,
    x.method ?? '',
    x.cashAmount ?? 0,
    x.promoName ?? '',
    x.sessionId ?? null,
    x.invoiceId ?? null,
    x.note ?? '',
    x.clientKey ?? null,
    x.shiftId ?? null,
    actor?.userId ?? null,
    now,
  );
  return id;
}

// ---------- khuyến mãi nạp (BR-W02)

const promoDto = (r: Row): PromoDto => ({ id: r.id, name: r.name, minAmount: r.min_amount, bonusPct: r.bonus_pct, bonusFixed: r.bonus_fixed, active: !!r.active });

export function listPromos(ctx: AppContext): PromoDto[] {
  return ctx.db.all<Row>('SELECT * FROM topup_promos ORDER BY active DESC, min_amount').map(promoDto);
}

export function savePromo(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof PromoInput>): PromoDto {
  requirePerm(actor, 'promo.manage');
  if (i.bonusPct <= 0 && i.bonusFixed <= 0) throw badRequest('Nhập % tặng hoặc số tiền tặng');
  const pid = id ?? uuidv7();
  const now = ctx.now();
  ctx.db.tx(() => {
    if (id) {
      const before = ctx.db.get<Row>('SELECT * FROM topup_promos WHERE id = ?', id);
      if (!before) throw notFound('Khuyến mãi');
      ctx.db.run('UPDATE topup_promos SET name=?, min_amount=?, bonus_pct=?, bonus_fixed=?, active=?, updated_at=? WHERE id=?', i.name, i.minAmount, i.bonusPct, i.bonusFixed, i.active, now, id);
      ctx.audit(actor, 'promo.update', 'promo', pid, { before: promoDto(before), after: i });
    } else {
      ctx.db.run('INSERT INTO topup_promos(id, name, min_amount, bonus_pct, bonus_fixed, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', pid, i.name, i.minAmount, i.bonusPct, i.bonusFixed, i.active, now, now);
      ctx.audit(actor, 'promo.create', 'promo', pid, i);
    }
  });
  return promoDto(ctx.db.get<Row>('SELECT * FROM topup_promos WHERE id = ?', pid)!);
}

/** Khuyến mãi áp cho một lần nạp: chương trình đang bật có mức nạp tối thiểu cao nhất mà số nạp đạt tới (không cộng dồn). */
export function promoFor(ctx: AppContext, amount: number): { name: string; bonus: number } | null {
  const r = ctx.db.get<Row>('SELECT * FROM topup_promos WHERE active = 1 AND min_amount <= ? ORDER BY min_amount DESC, bonus_fixed + bonus_pct DESC LIMIT 1', amount);
  if (!r) return null;
  const bonus = r.bonus_fixed + Math.floor((amount * r.bonus_pct) / 100);
  return bonus > 0 ? { name: r.name, bonus } : null;
}

// ---------- nạp / hoàn / điều chỉnh

/** Nạp tiền (BR-W01): cần ca thu ngân, tiền thật vào quầy theo hình thức, tặng khuyến mãi nếu đạt mức. clientKey chống nạp trùng. */
export function topup(ctx: AppContext, actor: Actor, i: z.infer<typeof TopupInput>): { balance: number; bonusBalance: number; bonus: number } {
  requirePerm(actor, 'wallet.topup');
  let bonus = 0;
  ctx.db.tx(() => {
    const dup = ctx.db.get<Row>('SELECT bonus FROM wallet_txns WHERE client_key = ?', i.clientKey);
    if (dup) {
      bonus = dup.bonus;
      return;
    }
    const m = memberRow(ctx, i.memberId);
    if (!m.active) throw conflict('MEMBER_INACTIVE', 'Hội viên đã ngừng');
    const shiftId = shiftFor(ctx, actor);
    const promo = promoFor(ctx, i.amount);
    bonus = promo?.bonus ?? 0;
    applyTxn(ctx, actor, m.id, 'topup', i.amount, bonus, { method: i.method, cashAmount: i.amount, promoName: promo?.name ?? '', note: i.note, clientKey: i.clientKey, shiftId });
    ctx.audit(actor, 'wallet.topup', 'member', m.id, { amount: i.amount, bonus, method: i.method, promo: promo?.name ?? '' });
  });
  ctx.notify('tables');
  const m = memberRow(ctx, i.memberId);
  return { balance: m.balance, bonusBalance: m.bonus_balance, bonus };
}

/**
 * Hoàn số dư bằng tiền (BR-W05): chỉ hoàn số dư CHÍNH (khuyến mãi không hoàn), cần quyền, lý do, ca thu ngân;
 * không hoàn khi hội viên đang có phiên trừ số dư mở.
 */
export function refund(ctx: AppContext, actor: Actor, i: z.infer<typeof WalletRefundInput>): { balance: number; bonusBalance: number } {
  requirePerm(actor, 'wallet.refund');
  ctx.db.tx(() => {
    if (ctx.db.get('SELECT 1 FROM wallet_txns WHERE client_key = ?', i.clientKey)) return;
    const m = memberRow(ctx, i.memberId);
    if (ctx.db.get("SELECT 1 FROM dining_sessions WHERE member_id = ? AND wallet = 1 AND status IN ('open','paying')", m.id)) throw conflict('WALLET_IN_USE', 'Hội viên đang chơi, thanh toán phiên trước khi hoàn số dư');
    if (i.amount > m.balance) throw badRequest('Chỉ hoàn được tối đa số dư chính (khuyến mãi không hoàn)');
    const shiftId = shiftFor(ctx, actor);
    applyTxn(ctx, actor, m.id, 'refund', -i.amount, 0, { method: i.method, cashAmount: -i.amount, note: i.reason, clientKey: i.clientKey, shiftId });
    ctx.audit(actor, 'wallet.refund', 'member', m.id, { amount: i.amount, method: i.method, reason: i.reason });
  });
  ctx.notify('tables');
  const m = memberRow(ctx, i.memberId);
  return { balance: m.balance, bonusBalance: m.bonus_balance };
}

/** Điều chỉnh số dư không kèm tiền thật (nhập sai, chuyển số dư…) — quyền riêng, bắt buộc lý do (BR-W06). */
export function adjust(ctx: AppContext, actor: Actor, i: z.infer<typeof WalletAdjustInput>): { balance: number; bonusBalance: number } {
  requirePerm(actor, 'wallet.adjust');
  if (!i.amount && !i.bonus) throw badRequest('Số tiền điều chỉnh khác 0');
  ctx.db.tx(() => {
    if (ctx.db.get('SELECT 1 FROM wallet_txns WHERE client_key = ?', i.clientKey)) return;
    const m = memberRow(ctx, i.memberId);
    applyTxn(ctx, actor, m.id, 'adjust', i.amount, i.bonus, { note: i.reason, clientKey: i.clientKey });
    ctx.audit(actor, 'wallet.adjust', 'member', m.id, { before: { balance: m.balance, bonus: m.bonus_balance }, amount: i.amount, bonus: i.bonus, reason: i.reason });
  });
  ctx.notify('tables');
  const m = memberRow(ctx, i.memberId);
  return { balance: m.balance, bonusBalance: m.bonus_balance };
}

/** Trừ ví khi thanh toán phiên: khuyến mãi trước, số dư chính sau (BR-W07). Trả về số đã trừ. */
export function spend(ctx: AppContext, actor: Actor, memberId: string, amount: number, sessionId: string, invoiceId: string, shiftId: string | null): number {
  if (amount <= 0) return 0;
  const m = memberRow(ctx, memberId);
  const fromBonus = Math.min(m.bonus_balance, amount);
  const fromMain = Math.min(m.balance, amount - fromBonus);
  const total = fromBonus + fromMain;
  if (total > 0) applyTxn(ctx, actor, memberId, 'spend', -fromMain, -fromBonus, { sessionId, invoiceId, shiftId });
  return total;
}

// ---------- số dư trong phiên chơi

/** Tiền món trừ số dư (trừ phần hủy) của phiên. */
function walletItems(ctx: AppContext, sessionId: string): number {
  return ctx.db.get<Row>("SELECT COALESCE(SUM((unit_price + options_price) * (qty - void_qty)), 0) AS s FROM order_items WHERE session_id = ? AND pay_mode = 'wallet'", sessionId)!.s as number;
}

/** Phần trừ số dư của phiên tại thời điểm `at`: tiền giờ + món trừ số dư, đã trừ ưu đãi hội viên. */
export function walletSpent(ctx: AppContext, s: Row, at: number, m?: Row): number {
  const member = m ?? memberRow(ctx, s.member_id);
  const time = computeTimeCharge(timeline(ctx, s.id, at).intervals, shopTz(ctx)).amount;
  const items = walletItems(ctx, s.id);
  return time - Math.round((time * member.time_discount_pct) / 100) + items - Math.round((items * member.item_discount_pct) / 100);
}

/** Mốc nhỏ nhất t ∈ (lo, hi] mà phần trừ số dư vượt `avail` (tiền giờ không giảm theo thời gian → tìm nhị phân). */
function firstOver(ctx: AppContext, s: Row, m: Row, lo: number, hi: number, avail: number): number | null {
  if (walletSpent(ctx, s, hi, m) <= avail) return null;
  if (walletSpent(ctx, s, lo, m) > avail) return lo;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (walletSpent(ctx, s, mid, m) > avail) hi = mid;
    else lo = mid;
  }
  return hi;
}

function clockStart(ctx: AppContext, s: Row): number {
  const seg = ctx.db.get<Row>('SELECT started_at FROM play_segments WHERE session_id = ? AND ended_at IS NULL', s.id);
  if (seg) return seg.started_at;
  const p = ctx.db.get<Row>('SELECT started_at FROM play_pauses WHERE session_id = ? AND ended_at IS NULL', s.id);
  return p?.started_at ?? s.opened_at;
}

export function walletStatus(ctx: AppContext, s: Row, now = ctx.now()): WalletStatusDto {
  const m = memberRow(ctx, s.member_id);
  const avail = available(m);
  const at = s.status === 'closed' ? (s.closed_at ?? now) : now;
  const spent = walletSpent(ctx, s, at, m);
  let exhaustAt: number | null = null;
  if (s.status !== 'closed' && s.timer_state !== 'stopped') exhaustAt = firstOver(ctx, s, m, now, now + HORIZON, avail);
  const warnMs = getShop(ctx).walletWarnMinutes * MINUTE;
  return {
    memberId: m.id,
    balance: m.balance,
    bonusBalance: m.bonus_balance,
    spent,
    remaining: avail - spent,
    exhaustAt,
    warn: exhaustAt != null && warnMs > 0 && exhaustAt - now <= warnMs,
  };
}

/**
 * Tự dừng giờ khi hết số dư (BR-W04): nếu phần trừ số dư tại `now` vượt số dư, đóng đồng hồ tại mốc
 * ngay trước khi vượt (không phải lúc kiểm tra) — khách không bị tính quá số dư dù máy chủ kiểm tra muộn.
 * Trả về true nếu đã dừng.
 */
export function enforceSession(ctx: AppContext, sessionId: string): boolean {
  return ctx.db.tx(() => {
    const s = ctx.db.get<Row>('SELECT * FROM dining_sessions WHERE id = ?', sessionId);
    if (!s || !s.wallet || s.status === 'closed' || s.timer_state === 'stopped' || !s.member_id) return false;
    const m = memberRow(ctx, s.member_id);
    const now = ctx.now();
    const avail = available(m);
    const over = firstOver(ctx, s, m, clockStart(ctx, s), now, avail);
    if (over == null) return false;
    const stopAt = Math.max(clockStart(ctx, s), over - 1);
    if (s.timer_state === 'paused') {
      // Đang tạm dừng quá hạn mức (chính sách 'limited'): chốt phần vượt thành một đoạn đã kết thúc.
      const tl = timeline(ctx, s.id, stopAt);
      const virt = tl.intervals.length > tl.segments.length ? tl.intervals[tl.intervals.length - 1] : undefined;
      const last = tl.segments[tl.segments.length - 1];
      ctx.db.run('UPDATE play_pauses SET ended_at = ? WHERE session_id = ? AND ended_at IS NULL', stopAt, s.id);
      if (virt && last && virt.to > virt.from) {
        ctx.db.run(
          "INSERT INTO play_segments(id, session_id, table_id, table_name, type_name, plan_json, started_at, ended_at, end_reason, created_at) VALUES (?,?,?,?,?,?,?,?,'stop',?)",
          uuidv7(),
          s.id,
          last.table_id,
          last.table_name,
          last.type_name,
          last.plan_json,
          virt.from,
          virt.to,
          now,
        );
      }
    } else {
      ctx.db.run("UPDATE play_segments SET ended_at = MAX(started_at, ?), end_reason = 'stop' WHERE session_id = ? AND ended_at IS NULL", stopAt, s.id);
    }
    ctx.db.run("UPDATE dining_sessions SET timer_state = 'stopped', status = 'paying', stop_reason = 'funds', updated_at = ? WHERE id = ?", now, s.id);
    ctx.audit(null, 'wallet.exhausted', 'session', s.id, { stopAt, available: avail });
    return true;
  });
}

/** Quét mọi phiên trừ số dư đang chạy (gọi định kỳ và trước khi trả sơ đồ máy). */
export function sweepWallets(ctx: AppContext): number {
  const rows = ctx.db.all<Row>("SELECT id FROM dining_sessions WHERE wallet = 1 AND status IN ('open','paying') AND timer_state <> 'stopped'");
  let n = 0;
  for (const r of rows) if (enforceSession(ctx, r.id)) n++;
  if (n) ctx.notify('tables', 'orders');
  return n;
}

/**
 * Kiểm tra số dư đủ để chạy tiếp ít nhất `aheadMs` kể từ bây giờ (mở máy: tối thiểu của bảng giá; chơi
 * tiếp / chuyển máy: 1 phút). Gọi TRONG transaction sau khi đã ghi đoạn mới — ném lỗi để hủy cả thao tác.
 */
export function assertCanRun(ctx: AppContext, sessionId: string, aheadMs: number): void {
  const s = ctx.db.get<Row>('SELECT * FROM dining_sessions WHERE id = ?', sessionId)!;
  if (!s.wallet) return;
  const m = memberRow(ctx, s.member_id);
  if (walletSpent(ctx, s, ctx.now() + aheadMs, m) > available(m)) throw conflict('INSUFFICIENT_BALANCE', 'Số dư không đủ, nạp thêm tiền trước');
}

/** Kiểm tra số dư đủ cho món trừ số dư mới (BR-W08). */
export function assertCanBuy(ctx: AppContext, s: Row, amount: number): void {
  const m = memberRow(ctx, s.member_id);
  const net = amount - Math.round((amount * m.item_discount_pct) / 100);
  if (walletSpent(ctx, s, ctx.now(), m) + net > available(m)) throw conflict('INSUFFICIENT_BALANCE', 'Số dư không đủ cho món này, chọn trả tiền hoặc nạp thêm');
}

/**
 * Bù giờ cho máy lỗi (BR-W09): quy số phút ra tiền theo giá giờ hiện hành của máy và cộng vào số dư
 * khuyến mãi của hội viên (kind 'comp'). Cần quyền chỉnh giờ + lý do. Khách vãng lai: dùng Chỉnh giờ.
 */
export function comp(ctx: AppContext, actor: Actor, sessionId: string, i: z.infer<typeof CompInput>): { amount: number } {
  requirePerm(actor, 'time.adjust');
  let amount = 0;
  ctx.db.tx(() => {
    const dup = ctx.db.get<Row>('SELECT bonus FROM wallet_txns WHERE client_key = ?', i.clientKey);
    if (dup) {
      amount = dup.bonus;
      return;
    }
    const s = ctx.db.get<Row>('SELECT * FROM dining_sessions WHERE id = ?', sessionId);
    if (!s) throw notFound('Phiên chơi');
    if (!s.member_id || !s.wallet) throw badRequest('Chỉ bù giờ vào tài khoản cho phiên trừ số dư; khách vãng lai dùng Chỉnh giờ');
    const last = ctx.db.get<Row>('SELECT plan_json FROM play_segments WHERE session_id = ? ORDER BY started_at DESC LIMIT 1', s.id);
    if (!last) throw notFound('Đoạn chơi');
    const charge = computeTimeCharge([{ from: ctx.now(), to: ctx.now() + i.minutes * MINUTE, tableId: '', tableName: '', plan: { ...JSON.parse(last.plan_json), roundingMinutes: 1, minMinutes: 0, graceMinutes: 0, amountRound: 1 } }], shopTz(ctx));
    amount = charge.amount;
    applyTxn(ctx, actor, s.member_id, 'comp', 0, amount, { sessionId: s.id, note: `${i.minutes} phút: ${i.reason}`, clientKey: i.clientKey });
    ctx.audit(actor, 'wallet.comp', 'session', s.id, { minutes: i.minutes, amount, reason: i.reason });
  });
  ctx.notify('tables', 'orders');
  return { amount };
}

// ---------- sổ giao dịch

export function listTxns(ctx: AppContext, actor: Actor, q: z.infer<typeof WalletQuery>): WalletTxnDto[] {
  requirePerm(actor, 'member.manage');
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (q.memberId) {
    where.push('w.member_id = ?');
    params.push(q.memberId);
  }
  if (q.kind) {
    where.push('w.kind = ?');
    params.push(q.kind);
  }
  if (q.from || q.to) {
    const [start, end] = dayRange(ctx, q.from || q.to, q.to || q.from);
    where.push('w.created_at >= ? AND w.created_at < ?');
    params.push(start, end);
  }
  if (q.q) {
    where.push('m.search_text LIKE ?');
    params.push(`%${normalizeSearch(q.q)}%`);
  }
  const rows = ctx.db.all<Row>(
    `SELECT w.*, m.name AS member_name, u.full_name, s.code AS session_code, i.code AS invoice_code FROM wallet_txns w
     JOIN members m ON m.id = w.member_id LEFT JOIN users u ON u.id = w.user_id
     LEFT JOIN dining_sessions s ON s.id = w.session_id LEFT JOIN invoices i ON i.id = w.invoice_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY w.created_at DESC, w.id DESC LIMIT ?`,
    ...params,
    q.limit,
  );
  return rows.map((r) => ({
    id: r.id,
    memberId: r.member_id,
    memberName: r.member_name,
    kind: r.kind,
    amount: r.amount,
    bonus: r.bonus,
    balanceAfter: r.balance_after,
    bonusAfter: r.bonus_after,
    method: r.method,
    cashAmount: r.cash_amount,
    promoName: r.promo_name,
    sessionCode: r.session_code ?? '',
    invoiceCode: r.invoice_code ?? '',
    note: r.note,
    userName: r.full_name ?? '',
    createdAt: r.created_at,
  }));
}
