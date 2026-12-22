// SPDX-License-Identifier: GPL-3.0-or-later
// Xuất Excel danh sách đơn hằng ngày, cất cạnh bản sao lưu (tùy chọn trong Sao lưu, mặc định bật).
// File Excel đọc được bằng Excel/Google Sheets mà không cần phần mềm: phòng khi máy hỏng hoặc cần đối chiếu nhanh.
//
// KHUÔN CHUNG cho các app HOLO (mẫu: HOLO POS): phần riêng của từng ngành chỉ là hàm dailyOrderSheets() bên dưới
// (đơn là gì, cột nào). Phần còn lại (lịch xuất, tên file, giữ 5 bản, tải về) giữ nguyên.
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { localClock, localDayStart, nextDay, fmtDuration, ITEM_KIND_LABELS, type BillDto, type ItemKind } from '@gaming/shared';
import type { AppContext } from '../core/context.ts';
import { backupOptions } from '../core/backup.ts';
import { badRequest, notFound } from '../core/errors.ts';
import type { Row } from '../db/database.ts';
import { shopDay } from './shop.ts';
import { shopTz } from './play.ts';

/** Số file Excel giữ lại. */
export const ORDERS_EXCEL_KEEP = 5;
/** Khi máy tắt nhiều ngày, lúc bật lại xuất bù tối đa từng này ngày gần nhất. */
const CATCH_UP_DAYS = ORDERS_EXCEL_KEEP;
const NAME_RE = /^DonHang_\d{4}-\d{2}-\d{2}\.xlsx$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

export interface SheetColumn {
  key: string;
  header: string;
  type?: 'text' | 'money' | 'number' | 'datetime';
}
export interface Sheet {
  title: string;
  columns: SheetColumn[];
  rows: Record<string, string | number | null | undefined>[];
}

export function ordersExcelEnabled(ctx: AppContext): boolean {
  return ctx.getSetting<boolean>('backupOrdersExcel', true);
}

export function setOrdersExcelEnabled(ctx: AppContext, on: boolean): void {
  ctx.setSetting('backupOrdersExcel', on);
}

export function ordersExcelDir(ctx: AppContext): string {
  const d = path.join(backupOptions(ctx.opts.dataDir).dir, 'excel');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

const fileName = (day: string) => `DonHang_${day}.xlsx`;

/** Ngày (yyyy-mm-dd) cách hôm nay `back` ngày theo múi giờ của quán (lấy giữa trưa ngày trước: an toàn với giờ mùa hè). */
function dayBefore(ctx: AppContext, back: number): string {
  const tz = shopTz(ctx);
  return shopDay(ctx, localDayStart(shopDay(ctx), tz) - back * DAY_MS + 12 * 3600_000);
}

/**
 * PHẦN RIÊNG TỪNG APP: các trang tính cho đơn của một ngày.
 * HOLO Gaming: trang Hóa đơn (mỗi lượt thanh toán phiên máy một dòng, cả chứng từ điều chỉnh/hoàn tiền kèm lý do;
 * phần trừ số dư hội viên tách cột riêng) + trang Chi tiết (tiền giờ từng khung giá, đồ ăn uống, thuê thiết bị)
 * lấy từ ảnh chụp hóa đơn đã chốt + trang Nạp tiền (nạp / hoàn số dư hội viên: tiền thật vào/ra quầy trong ngày).
 */
export function dailyOrderSheets(ctx: AppContext, day: string): Sheet[] {
  const tz = shopTz(ctx);
  const start = localDayStart(day, tz);
  const end = localDayStart(nextDay(day), tz);
  const invs = ctx.db.all<Row>(
    `SELECT i.*, u.full_name AS cashier, r.code AS ref_code,
            (SELECT GROUP_CONCAT(DISTINCT p.method) FROM payments p WHERE p.invoice_id = i.id AND p.kind IN ('payment','deposit','adjust')) AS methods
     FROM invoices i LEFT JOIN users u ON u.id = i.created_by LEFT JOIN invoices r ON r.id = i.ref_invoice_id
     WHERE i.created_at >= ? AND i.created_at < ? ORDER BY i.created_at, i.kind DESC, i.code`,
    start,
    end,
  );
  const method: Record<string, string> = { cash: 'Tiền mặt', transfer: 'Chuyển khoản', card: 'Thẻ' };
  const topups = ctx.db.all<Row>(
    `SELECT w.*, m.name AS member_name, m.code AS member_code, u.full_name AS cashier
     FROM wallet_txns w JOIN members m ON m.id = w.member_id LEFT JOIN users u ON u.id = w.user_id
     WHERE w.kind IN ('topup','refund') AND w.created_at >= ? AND w.created_at < ? ORDER BY w.created_at`,
    start,
    end,
  );
  const details: Sheet['rows'] = [];
  for (const i of invs) {
    if (!i.bill_json) continue;
    const bill = JSON.parse(i.bill_json) as BillDto;
    for (const t of bill.timeLines ?? []) {
      details.push({
        code: i.code,
        kind: 'Tiền giờ',
        name: [t.tableName, t.label].filter(Boolean).join(' · '),
        from: t.from,
        to: t.to,
        qty: fmtDuration(t.billedMs),
        price: t.pricePerHour,
        amount: t.amount,
      });
    }
    for (const l of bill.lines ?? []) {
      const opts = (l.options ?? []).map((o: any) => o.name ?? o.label ?? '').filter(Boolean);
      details.push({
        code: i.code,
        kind: ITEM_KIND_LABELS[l.kind as ItemKind] ?? l.kind,
        name: opts.length ? `${l.name} (${opts.join(', ')})` : l.name,
        qty: l.qty,
        price: l.unitPrice,
        amount: l.amount,
      });
    }
  }
  return [
    {
      title: 'Hóa đơn',
      columns: [
        { key: 'code', header: 'Mã' },
        { key: 'at', header: 'Giờ thanh toán', type: 'datetime' },
        { key: 'kind', header: 'Loại' },
        { key: 'status', header: 'Trạng thái' },
        { key: 'table', header: 'Máy' },
        { key: 'member', header: 'Hội viên' },
        { key: 'openedAt', header: 'Giờ vào', type: 'datetime' },
        { key: 'closedAt', header: 'Giờ ra', type: 'datetime' },
        { key: 'play', header: 'Giờ chơi' },
        { key: 'time', header: 'Tiền giờ', type: 'money' },
        { key: 'items', header: 'Đồ ăn uống', type: 'money' },
        { key: 'rental', header: 'Thuê thiết bị', type: 'money' },
        { key: 'discount', header: 'Giảm giá', type: 'money' },
        { key: 'deposit', header: 'Trừ cọc', type: 'money' },
        { key: 'total', header: 'Tổng tiền', type: 'money' },
        { key: 'wallet', header: 'Trừ số dư', type: 'money' },
        { key: 'methods', header: 'Hình thức' },
        { key: 'cashier', header: 'Thu ngân' },
        { key: 'ref', header: 'Hóa đơn gốc' },
        { key: 'note', header: 'Ghi chú / lý do' },
      ],
      rows: invs.map((i) => {
        const bill = i.bill_json ? (JSON.parse(i.bill_json) as BillDto) : null;
        return {
          code: i.code,
          at: i.created_at,
          kind: i.kind === 'adjust' ? (i.total < 0 ? 'Hoàn tiền' : 'Thu thêm') : 'Bán',
          status: i.status === 'void' ? 'Đã hủy' : i.total < 0 ? 'Đã hoàn' : 'Đã thu',
          table: i.table_name,
          member: i.member_name,
          openedAt: bill?.openedAt ?? null,
          closedAt: bill?.closedAt ?? null,
          play: i.play_ms ? fmtDuration(i.play_ms) : '',
          time: i.time_amount,
          items: i.items_amount,
          rental: i.rental_amount,
          discount: i.discount + i.member_discount,
          deposit: i.deposit_applied,
          total: i.total,
          wallet: i.wallet_amount,
          methods: String(i.methods ?? '')
            .split(',')
            .filter(Boolean)
            .map((m) => method[m] ?? m)
            .join(', '),
          cashier: i.cashier ?? '',
          ref: i.ref_code ?? '',
          note: [i.discount_reason ? `Giảm giá: ${i.discount_reason}` : '', i.note].filter(Boolean).join('; '),
        };
      }),
    },
    {
      title: 'Chi tiết',
      columns: [
        { key: 'code', header: 'Mã hóa đơn' },
        { key: 'kind', header: 'Loại' },
        { key: 'name', header: 'Nội dung' },
        { key: 'from', header: 'Từ', type: 'datetime' },
        { key: 'to', header: 'Đến', type: 'datetime' },
        { key: 'qty', header: 'Số lượng / giờ tính' },
        { key: 'price', header: 'Đơn giá', type: 'money' },
        { key: 'amount', header: 'Thành tiền', type: 'money' },
      ],
      rows: details,
    },
    {
      title: 'Nạp tiền',
      columns: [
        { key: 'at', header: 'Thời điểm', type: 'datetime' },
        { key: 'kind', header: 'Loại' },
        { key: 'member', header: 'Hội viên' },
        { key: 'cash', header: 'Tiền thu / chi', type: 'money' },
        { key: 'amount', header: 'Số dư chính', type: 'money' },
        { key: 'bonus', header: 'Khuyến mãi', type: 'money' },
        { key: 'method', header: 'Hình thức' },
        { key: 'cashier', header: 'Thu ngân' },
        { key: 'note', header: 'Ghi chú' },
      ],
      rows: topups.map((w) => ({
        at: w.created_at,
        kind: w.kind === 'refund' ? 'Hoàn số dư' : 'Nạp tiền',
        member: [w.member_code, w.member_name].filter(Boolean).join(' · '),
        cash: w.cash_amount,
        amount: w.amount,
        bonus: w.bonus,
        method: method[w.method] ?? w.method,
        cashier: w.cashier ?? '',
        note: [w.promo_name, w.note].filter(Boolean).join('; '),
      })),
    },
  ];
}

/** Giờ địa phương của quán dưới dạng ngày Excel (Excel không có múi giờ: ghi đúng giờ treo tường). */
function excelDate(ms: number, tz: string | undefined): Date {
  const c = localClock(ms, tz);
  const [y, m, d] = c.day.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, Math.floor(c.minute / 60), c.minute % 60));
}

async function toXlsx(ctx: AppContext, sheets: Sheet[]): Promise<Buffer> {
  const tz = shopTz(ctx);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'HOLO';
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.title.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = s.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.type === 'datetime' ? 18 : c.type === 'money' ? 14 : Math.min(40, Math.max(12, c.header.length + 2)),
      style: c.type === 'money' || c.type === 'number' ? { numFmt: '#,##0' } : c.type === 'datetime' ? { numFmt: 'hh:mm dd/mm/yyyy' } : {},
    }));
    ws.getRow(1).font = { bold: true };
    for (const r of s.rows) {
      const out: Record<string, unknown> = {};
      for (const c of s.columns) {
        const v = r[c.key];
        if (v === null || v === undefined || v === '') out[c.key] = null;
        else if (c.type === 'datetime') out[c.key] = typeof v === 'number' ? excelDate(v, tz) : v;
        else if (c.type === 'money' || c.type === 'number') out[c.key] = Number(v);
        else out[c.key] = v;
      }
      ws.addRow(out);
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}

function prune(dir: string): void {
  const files = fs
    .readdirSync(dir)
    .filter((f) => NAME_RE.test(f))
    .sort()
    .reverse();
  for (const f of files.slice(ORDERS_EXCEL_KEEP)) fs.rmSync(path.join(dir, f), { force: true });
}

/** Ghi file Excel của một ngày (ghi đè nếu đã có). Ngày không có đơn thì không tạo file. Trả tên file hoặc null. */
export async function exportOrdersExcel(ctx: AppContext, day: string): Promise<string | null> {
  if (!DAY_RE.test(day)) throw badRequest('Ngày không hợp lệ');
  const sheets = dailyOrderSheets(ctx, day);
  if (sheets.every((s) => s.rows.length === 0)) return null;
  const name = fileName(day);
  const buf = await toXlsx(ctx, sheets);
  const dir = ordersExcelDir(ctx);
  fs.writeFileSync(path.join(dir, name), buf);
  prune(dir);
  return name;
}

/**
 * Gọi định kỳ (cùng nhịp sao lưu hằng ngày). Xuất các ngày đã kết thúc chưa xuất, tối đa CATCH_UP_DAYS ngày gần nhất.
 * Ngày hôm nay chưa xuất vì quán còn đang bán.
 */
export async function runDailyOrdersExcel(ctx: AppContext): Promise<string[]> {
  if (!ordersExcelEnabled(ctx)) return [];
  const yesterday = dayBefore(ctx, 1);
  const last = ctx.getMeta('orders_excel_last_day') ?? '';
  if (last >= yesterday) return [];
  const done: string[] = [];
  for (let back = CATCH_UP_DAYS; back >= 1; back--) {
    const day = dayBefore(ctx, back);
    if (day <= last) continue;
    const name = await exportOrdersExcel(ctx, day);
    if (name) done.push(name);
  }
  ctx.setMeta('orders_excel_last_day', yesterday);
  return done;
}

/** Hẹn giờ: kiểm tra mỗi giờ (lần đầu sau 1 phút). */
export function scheduleDailyOrdersExcel(ctx: AppContext, log: (msg: string, err?: unknown) => void): NodeJS.Timeout {
  const tick = () => {
    runDailyOrdersExcel(ctx).then(
      (files) => files.length && log(`orders excel ok: ${files.join(', ')}`),
      (e) => log('orders excel failed', e),
    );
  };
  setTimeout(tick, 60_000).unref();
  const t = setInterval(tick, 3600_000);
  t.unref();
  return t;
}

export function listOrdersExcel(ctx: AppContext): { name: string; size: number; createdAt: number }[] {
  const dir = ordersExcelDir(ctx);
  return fs
    .readdirSync(dir)
    .filter((f) => NAME_RE.test(f))
    .sort()
    .reverse()
    .map((name) => {
      const st = fs.statSync(path.join(dir, name));
      return { name, size: st.size, createdAt: st.mtimeMs };
    });
}

export function readOrdersExcel(ctx: AppContext, name: string): Buffer {
  if (!NAME_RE.test(name)) throw badRequest('Tên file không hợp lệ');
  const f = path.join(ordersExcelDir(ctx), name);
  if (!fs.existsSync(f)) throw notFound('File');
  return fs.readFileSync(f);
}
