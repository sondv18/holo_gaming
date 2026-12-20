// SPDX-License-Identifier: GPL-3.0-or-later
// Báo cáo: tổng quan trong ngày; báo cáo theo khoảng ngày — doanh thu giờ / dịch vụ, công suất máy,
// giờ chơi theo giờ trong ngày và cấu hình máy, món bán chạy, ca thu ngân; xuất Excel (BR-R..).
import ExcelJS from 'exceljs';
import {
  computeTimeCharge,
  fmtDuration,
  HOUR,
  localClock,
  localDayStart,
  MINUTE,
  nextDay,
  translate,
  type DashboardDto,
  type ItemKind,
  type Lang,
  type ReportDto,
} from '@gaming/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest } from '../core/errors.ts';
import { effectiveQty, pendingQty } from './common.ts';
import { requirePerm } from './perm.ts';
import { getShop, shopDay } from './shop.ts';
import { shopTz, timeline } from './play.ts';
import { listShifts } from './money.ts';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** [đầu ngày from, đầu ngày sau to) theo múi giờ của quán. */
export function dayRange(ctx: AppContext, from: string, to: string): [number, number] {
  if (!DAY_RE.test(from) || !DAY_RE.test(to)) throw badRequest('Ngày không hợp lệ');
  if (from > to) throw badRequest('Từ ngày phải trước đến ngày');
  const tz = shopTz(ctx);
  return [localDayStart(from, tz), localDayStart(nextDay(to), tz)];
}

function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 400; d = nextDay(d)) out.push(d);
  return out;
}

export function dashboard(ctx: AppContext, actor: Actor): DashboardDto {
  requirePerm(actor, 'report.view');
  const now = ctx.now();
  const tz = shopTz(ctx);
  const day = shopDay(ctx);
  const [start, end] = dayRange(ctx, day, day);
  const inv = ctx.db.all<Row>('SELECT kind, total, time_amount, items_amount, created_at, session_id FROM invoices WHERE created_at >= ? AND created_at < ?', start, end);
  const revenueToday = inv.reduce((n, r) => n + r.total, 0);
  const timeRevenueToday = inv.reduce((n, r) => n + r.time_amount, 0);
  const itemRevenueToday = inv.reduce((n, r) => n + r.items_amount, 0);
  const sessionsToday = ctx.db.get<Row>('SELECT COUNT(*) AS n FROM dining_sessions WHERE opened_at >= ? AND opened_at < ?', start, end)!.n as number;
  const playMsToday = playByTable(ctx, start, Math.min(end, now)).reduce((n, r) => n + r.playMs, 0);
  const tablesPlaying = ctx.db.get<Row>("SELECT COUNT(*) AS n FROM dining_sessions WHERE status IN ('open','paying') AND timer_state = 'running'")!.n as number;
  const tablesTotal = ctx.db.get<Row>('SELECT COUNT(*) AS n FROM dining_tables WHERE active = 1')!.n as number;
  const pendingBar = ctx.db
    .all<Row>("SELECT oi.qty, oi.void_qty, oi.done_qty FROM order_items oi JOIN dining_sessions s ON s.id = oi.session_id WHERE s.status IN ('open','paying') AND oi.no_cook = 0")
    .reduce((n, it) => n + pendingQty(it), 0);
  const byHourMap = new Map<number, number>();
  for (const r of inv) {
    const h = Math.floor(localClock(r.created_at, tz).minute / 60);
    byHourMap.set(h, (byHourMap.get(h) ?? 0) + r.total);
  }
  const byHour = [...byHourMap.entries()].sort((a, b) => a[0] - b[0]).map(([hour, revenue]) => ({ hour, revenue }));
  const topItems = topItemsOf(ctx, start, end).slice(0, 8);
  return { serverNow: now, revenueToday, timeRevenueToday, itemRevenueToday, sessionsToday, playMsToday, tablesPlaying, tablesTotal, pendingBar, byHour, topItems };
}

function topItemsOf(ctx: AppContext, start: number, end: number): { name: string; kind: ItemKind; qty: number; amount: number }[] {
  const rows = ctx.db.all<Row>(
    `SELECT oi.name, oi.kind, oi.qty, oi.void_qty, oi.unit_price, oi.options_price FROM order_items oi
     WHERE oi.session_id IN (SELECT session_id FROM invoices WHERE kind = 'sale' AND created_at >= ? AND created_at < ?)`,
    start,
    end,
  );
  const agg = new Map<string, { kind: ItemKind; qty: number; amount: number }>();
  for (const r of rows) {
    const eff = effectiveQty(r);
    if (eff <= 0) continue;
    const a = agg.get(r.name) ?? { kind: r.kind, qty: 0, amount: 0 };
    a.qty += eff;
    a.amount += (r.unit_price + r.options_price) * eff;
    agg.set(r.name, a);
  }
  return [...agg.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.qty - a.qty);
}

/** Thời gian chơi thực của từng máy trong [start, end) — cắt các đoạn chơi theo khoảng (BR-R01). */
function playByTable(ctx: AppContext, start: number, end: number): { tableId: string; playMs: number; sessions: Set<string>; segments: { from: number; to: number; type: string }[] }[] {
  const now = ctx.now();
  const segs = ctx.db.all<Row>('SELECT session_id, table_id, type_name, started_at, ended_at FROM play_segments WHERE started_at < ? AND (ended_at IS NULL OR ended_at > ?)', end, start);
  const map = new Map<string, { tableId: string; playMs: number; sessions: Set<string>; segments: { from: number; to: number; type: string }[] }>();
  for (const g of segs) {
    const from = Math.max(start, g.started_at);
    const to = Math.min(end, g.ended_at ?? now);
    if (to <= from) continue;
    let m = map.get(g.table_id);
    if (!m) {
      m = { tableId: g.table_id, playMs: 0, sessions: new Set(), segments: [] };
      map.set(g.table_id, m);
    }
    m.playMs += to - from;
    m.sessions.add(g.session_id);
    m.segments.push({ from, to, type: g.type_name });
  }
  return [...map.values()];
}

/** Số ms mở cửa của một ngày theo giờ mở / đóng cửa (đóng ≤ mở nghĩa là qua đêm). */
function openMsPerDay(openMin: number, closeMin: number): number {
  const mins = closeMin > openMin ? closeMin - openMin : 1440 - openMin + closeMin;
  return mins * MINUTE;
}

export function report(ctx: AppContext, actor: Actor, from: string, to: string): ReportDto {
  requirePerm(actor, 'report.view');
  const [start, end] = dayRange(ctx, from, to);
  const tz = shopTz(ctx);
  const shop = getShop(ctx);
  const inv = ctx.db.all<Row>('SELECT * FROM invoices WHERE created_at >= ? AND created_at < ? ORDER BY created_at', start, end);
  const sales = inv.filter((r) => r.kind === 'sale');
  const revenue = {
    time: sales.reduce((n, r) => n + r.time_amount, 0),
    items: sales.reduce((n, r) => n + r.items_amount - r.rental_amount, 0),
    rental: sales.reduce((n, r) => n + r.rental_amount, 0),
    memberDiscount: sales.reduce((n, r) => n + r.member_discount, 0),
    discount: sales.reduce((n, r) => n + r.discount, 0),
    adjust: inv.filter((r) => r.kind === 'adjust').reduce((n, r) => n + r.total, 0),
    total: inv.reduce((n, r) => n + r.total, 0),
    invoices: sales.length,
    wallet: sales.reduce((n, r) => n + r.wallet_amount, 0),
  };
  // Tài khoản hội viên trong kỳ (BR-R05): nạp (tiền thật), tặng, trừ khi chơi, hoàn, bù giờ, điều chỉnh;
  // tổng số dư hội viên còn giữ (nghĩa vụ phải phục vụ) tại thời điểm xem.
  const wt = ctx.db.all<Row>('SELECT kind, amount, bonus FROM wallet_txns WHERE created_at >= ? AND created_at < ?', start, end);
  const sumW = (k: string, f: (r: Row) => number) => wt.filter((r) => r.kind === k).reduce((n, r) => n + f(r), 0);
  const outstanding = ctx.db.get<Row>('SELECT COALESCE(SUM(balance + bonus_balance), 0) AS n FROM members')!.n as number;
  const wallet = {
    topup: sumW('topup', (r) => r.amount),
    bonus: sumW('topup', (r) => r.bonus),
    spend: -sumW('spend', (r) => r.amount + r.bonus),
    refund: -sumW('refund', (r) => r.amount),
    comp: sumW('comp', (r) => r.bonus),
    adjust: sumW('adjust', (r) => r.amount + r.bonus),
    outstanding,
  };
  // Khách quen (BR-R06): hội viên theo số lượt chơi, giờ chơi, tiền chi, tiền nạp trong kỳ
  const regulars = ctx.db
    .all<Row>(
      `SELECT m.id, m.name, m.phone, COUNT(i.id) AS visits, COALESCE(SUM(i.play_ms),0) AS play_ms, COALESCE(SUM(i.total),0) AS spent,
         (SELECT COALESCE(SUM(w.amount),0) FROM wallet_txns w WHERE w.member_id = m.id AND w.kind = 'topup' AND w.created_at >= ? AND w.created_at < ?) AS topup
       FROM members m JOIN dining_sessions s ON s.member_id = m.id JOIN invoices i ON i.session_id = s.id AND i.kind = 'sale'
       WHERE i.created_at >= ? AND i.created_at < ? GROUP BY m.id ORDER BY visits DESC, play_ms DESC LIMIT 50`,
      start,
      end,
      start,
      end,
    )
    .map((r) => ({ memberId: r.id, name: r.name, phone: r.phone, visits: r.visits, playMs: r.play_ms, spent: r.spent, topup: r.topup }));
  const days = daysBetween(from, to);
  const byDayMap = new Map(days.map((d) => [d, { day: d, time: 0, items: 0, total: 0 }]));
  for (const r of inv) {
    const d = byDayMap.get(localClock(r.created_at, tz).day);
    if (!d) continue;
    d.time += r.time_amount;
    d.items += r.items_amount;
    d.total += r.total;
  }

  // công suất máy
  const tables = ctx.db.all<Row>("SELECT t.id, t.name, COALESCE(tt.name,'') AS type_name FROM dining_tables t LEFT JOIN table_types tt ON tt.id = t.type_id WHERE t.active = 1 ORDER BY t.sort, t.name");
  const play = playByTable(ctx, start, Math.min(end, ctx.now()));
  const availableMs = openMsPerDay(shop.openMin, shop.closeMin) * days.length;
  const utilization = tables.map((t) => {
    const p = play.find((x) => x.tableId === t.id);
    const playMs = p?.playMs ?? 0;
    return { tableId: t.id, tableName: t.name, typeName: t.type_name, playMs, sessions: p?.sessions.size ?? 0, availableMs, pct: availableMs ? Math.round((playMs / availableMs) * 1000) / 10 : 0 };
  });

  // giờ chơi theo giờ trong ngày (tách đoạn theo mốc giờ địa phương)
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, playMs: 0 }));
  for (const p of play)
    for (const s of p.segments) {
      let cur = s.from;
      let guard = 0;
      while (cur < s.to && guard++ < 10_000) {
        const lc = localClock(cur, tz);
        const h = Math.floor(lc.minute / 60);
        const nextHour = cur - lc.msInMinute - (lc.minute % 60) * MINUTE + HOUR;
        const stepTo = Math.min(s.to, nextHour);
        hours[h]!.playMs += stepTo - cur;
        cur = stepTo;
      }
    }

  // giờ chơi + tiền giờ theo cấu hình máy (của các phiên đã thanh toán trong khoảng)
  const byType = new Map<string, { typeName: string; playMs: number; amount: number }>();
  for (const r of sales) {
    if (!r.session_id) continue;
    const s = ctx.db.get<Row>('SELECT closed_at FROM dining_sessions WHERE id = ?', r.session_id);
    const tl = timeline(ctx, r.session_id, s?.closed_at ?? r.created_at);
    const typeOf = new Map(ctx.db.all<Row>('SELECT table_id, type_name FROM play_segments WHERE session_id = ?', r.session_id).map((g) => [g.table_id, g.type_name as string]));
    for (const sl of computeTimeCharge(tl.intervals, tz).slices) {
      const name = typeOf.get(sl.tableId) ?? '';
      const a = byType.get(name) ?? { typeName: name, playMs: 0, amount: 0 };
      a.playMs += sl.rawMs;
      a.amount += sl.amount;
      byType.set(name, a);
    }
  }

  return {
    from,
    to,
    revenue,
    wallet,
    regulars,
    byDay: [...byDayMap.values()],
    utilization,
    playByHour: hours,
    playByType: [...byType.values()].sort((a, b) => b.playMs - a.playMs),
    topItems: topItemsOf(ctx, start, end).slice(0, 30),
    shifts: listShifts(ctx, actor, from, to),
  };
}

// ---------- Excel
const MONEY = '#,##0';

function sheet(wb: ExcelJS.Workbook, name: string, title: string, head: string[], rows: (string | number)[][], moneyCols: number[]) {
  const ws = wb.addWorksheet(name.slice(0, 31));
  ws.addRow([title]).font = { bold: true, size: 13 };
  ws.addRow([]);
  const h = ws.addRow(head);
  h.font = { bold: true };
  h.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
  });
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((c, i) => {
    c.width = i === 0 ? 24 : 16;
    if (moneyCols.includes(i)) c.numFmt = MONEY;
  });
  return ws;
}

export async function reportXlsx(ctx: AppContext, actor: Actor, from: string, to: string, lang: Lang): Promise<Buffer> {
  const r = report(ctx, actor, from, to);
  const tr = (s: string) => translate(lang, s);
  const range = `${getShop(ctx).name} · ${from} → ${to}`;
  const hm = (ms: number) => fmtDuration(ms, false);
  // Thời điểm theo giờ quán, dạng dd/mm/yyyy hh:mm (không ghi chuỗi UTC: lệch 7 tiếng so với giờ Việt Nam)
  const tz = shopTz(ctx);
  const when = (ms: number) => {
    const c = localClock(ms, tz);
    const [y, m, d] = c.day.split('-');
    return `${d}/${m}/${y} ${String(Math.floor(c.minute / 60)).padStart(2, '0')}:${String(c.minute % 60).padStart(2, '0')}`;
  };
  const wb = new ExcelJS.Workbook();
  sheet(
    wb,
    tr('Doanh thu'),
    `${tr('Doanh thu')} ${range}`,
    [tr('Khoản'), tr('Số tiền')],
    [
      [tr('Tiền giờ'), r.revenue.time],
      [tr('Đồ ăn uống'), r.revenue.items],
      [tr('Thuê thiết bị'), r.revenue.rental],
      [tr('Ưu đãi hội viên'), -r.revenue.memberDiscount],
      [tr('Giảm giá'), -r.revenue.discount],
      [tr('Điều chỉnh'), r.revenue.adjust],
      [tr('Tổng thu'), r.revenue.total],
      [tr('Trong đó trừ số dư'), r.revenue.wallet],
      [tr('Số hóa đơn'), r.revenue.invoices],
      [tr('Nạp tiền'), r.wallet.topup],
      [tr('Tặng khuyến mãi'), r.wallet.bonus],
      [tr('Hoàn số dư'), r.wallet.refund],
      [tr('Bù giờ'), r.wallet.comp],
      [tr('Số dư hội viên đang giữ'), r.wallet.outstanding],
    ],
    [1],
  );
  sheet(wb, tr('Theo ngày'), `${tr('Doanh thu theo ngày')} ${range}`, [tr('Ngày'), tr('Tiền giờ'), tr('Đồ ăn uống'), tr('Tổng thu')], r.byDay.map((d) => [d.day, d.time, d.items, d.total]), [1, 2, 3]);
  sheet(
    wb,
    tr('Công suất máy'),
    `${tr('Công suất máy')} ${range}`,
    [tr('Máy'), tr('Cấu hình máy'), tr('Lượt chơi'), tr('Giờ chơi'), tr('Giờ mở cửa'), tr('Công suất (%)')],
    r.utilization.map((u) => [u.tableName, u.typeName, u.sessions, hm(u.playMs), hm(u.availableMs), u.pct]),
    [],
  );
  sheet(wb, tr('Giờ chơi'), `${tr('Giờ chơi theo khung giờ')} ${range}`, [tr('Giờ'), tr('Giờ chơi')], r.playByHour.map((h) => [`${String(h.hour).padStart(2, '0')}:00`, hm(h.playMs)]), []);
  sheet(wb, tr('Cấu hình máy'), `${tr('Giờ chơi theo cấu hình máy')} ${range}`, [tr('Cấu hình máy'), tr('Giờ chơi'), tr('Tiền giờ')], r.playByType.map((t) => [t.typeName, hm(t.playMs), t.amount]), [2]);
  sheet(
    wb,
    tr('Khách quen'),
    `${tr('Khách quen')} ${range}`,
    [tr('Hội viên'), tr('Số điện thoại'), tr('Lượt chơi'), tr('Giờ chơi'), tr('Tiền chi'), tr('Tiền nạp')],
    r.regulars.map((m) => [m.name, m.phone, m.visits, hm(m.playMs), m.spent, m.topup]),
    [4, 5],
  );
  sheet(wb, tr('Món bán chạy'), `${tr('Món bán chạy')} ${range}`, [tr('Món'), tr('Số lượng'), tr('Tiền')], r.topItems.map((t) => [t.name, t.qty, t.amount]), [2]);
  sheet(
    wb,
    tr('Ca thu ngân'),
    `${tr('Ca thu ngân')} ${range}`,
    [tr('Thu ngân'), tr('Mở ca'), tr('Đóng ca'), tr('Tiền đầu ca'), tr('Tiền mặt'), tr('Chuyển khoản'), tr('Thẻ'), tr('Tiền mặt phải có'), tr('Tiền mặt đếm được'), tr('Chênh lệch')],
    r.shifts.map((s) => [
      s.userName,
      when(s.openedAt),
      s.closedAt ? when(s.closedAt) : '',
      s.openingCash,
      s.byMethod.cash,
      s.byMethod.transfer,
      s.byMethod.card,
      s.expectedCash,
      s.countedCash ?? '',
      s.diff ?? '',
    ]),
    [3, 4, 5, 6, 7, 8, 9],
  );
  const invs = ctx.db.all<Row>('SELECT i.*, u.full_name FROM invoices i LEFT JOIN users u ON u.id = i.created_by WHERE i.created_at >= ? AND i.created_at < ? ORDER BY i.created_at', ...dayRange(ctx, from, to));
  sheet(
    wb,
    tr('Hóa đơn'),
    `${tr('Hóa đơn')} ${range}`,
    [tr('Mã'), tr('Loại'), tr('Thời điểm'), tr('Máy'), tr('Hội viên'), tr('Giờ chơi'), tr('Tiền giờ'), tr('Đồ ăn uống'), tr('Giảm'), tr('Tổng'), tr('Thu ngân'), tr('Ghi chú')],
    invs.map((i) => [
      i.code,
      i.kind === 'adjust' ? tr('Điều chỉnh') : tr('Bán'),
      when(i.created_at),
      i.table_name,
      i.member_name,
      hm(i.play_ms),
      i.time_amount,
      i.items_amount,
      i.discount + i.member_discount,
      i.total,
      i.full_name ?? '',
      i.note,
    ]),
    [6, 7, 8, 9],
  );
  return Buffer.from(await wb.xlsx.writeBuffer());
}
