// SPDX-License-Identifier: GPL-3.0-or-later
// Excel đơn hàng hằng ngày: tùy chọn trong Sao lưu, mặc định bật, giữ 5 bản gần nhất.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../apps/server/src/core/context.ts';
import { exportOrdersExcel, ordersExcelDir, runDailyOrdersExcel } from '../apps/server/src/app/ordersExcel.ts';
import { localDayStart, MINUTE, type InvoiceDto, type SessionDto } from '../packages/shared/src/index.ts';
import { Client, makeApp, seedVenue, setupOwner, TZ, type Clock } from './helpers.ts';

const D = '2026-12-16';
const at = (hhmm: string, day = D) => {
  const [h, m] = hhmm.split(':').map(Number);
  return localDayStart(day, TZ) + (h! * 60 + m!) * MINUTE;
};

let app: FastifyInstance;
let ctx: AppContext;
let c: Client;
let clock: Clock;
let ids: { pool1: string; pool2: string; vip: string };
let dir: string;
const prevDir = process.env.GM_BACKUP_DIR;
// exceljs là phụ thuộc của apps/server, nạp từ đó để đọc lại file đã xuất.
const ExcelJS = createRequire(new URL('../apps/server/package.json', import.meta.url))('exceljs') as typeof import('exceljs');

beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gaming-xl-'));
  process.env.GM_BACKUP_DIR = dir;
  clock = { now: at('17:30') };
  ({ app, ctx } = await makeApp({ clock }));
  c = await setupOwner(app);
  ids = await seedVenue(c);
});
afterEach(async () => {
  await app.close();
  if (prevDir === undefined) delete process.env.GM_BACKUP_DIR;
  else process.env.GM_BACKUP_DIR = prevDir;
  fs.rmSync(dir, { recursive: true, force: true });
});

/** Một lượt: mở máy VIP 1 giờ, gọi 2 bia, thanh toán tiền mặt. */
async function playOne(): Promise<InvoiceDto> {
  const cat = await c.ok<{ id: string }>('POST', '/menu/categories', { name: 'Đồ uống' });
  const beer = (await c.ok<{ id: string }>('POST', '/menu/items', { categoryId: cat.id, name: 'Bia', kind: 'drink', price: 25_000, noCook: true })).id;
  await c.ok('POST', '/shifts', { openingCash: 0 });
  const s = await c.ok<SessionDto>('POST', '/sessions', { tableId: ids.vip, clientKey: 'o1', guests: 2 });
  await c.ok('POST', '/orders/items', { sessionId: s.sessionId, clientKey: 'r1', items: [{ itemId: beer, qty: 2 }] });
  clock.now = at('18:30');
  const bill = await c.ok<{ subtotal: number }>('GET', `/sessions/${s.sessionId}/bill`);
  return c.ok<InvoiceDto>('POST', '/pay', { sessionId: s.sessionId, clientKey: 'p1', payments: [{ method: 'cash', amount: bill.subtotal }] });
}

describe('Excel đơn hàng hằng ngày', () => {
  it('mặc định bật; hôm nay chưa xuất, qua ngày thì xuất đúng 1 file có hóa đơn và chi tiết; chạy lại không xuất trùng', async () => {
    expect((await c.ok('GET', '/backups/orders-excel')).enabled).toBe(true);
    const inv = await playOne();
    expect(inv.total).toBe(150_000);
    const mem = (await c.ok<{ id: string }>('POST', '/members', { name: 'Minh Gaming', phone: '0900000001', code: 'HV001' })).id;
    await c.ok('POST', '/wallet/topup', { memberId: mem, clientKey: 't1', amount: 100_000, method: 'transfer' });
    expect(await runDailyOrdersExcel(ctx)).toEqual([]); // ngày đang bán chưa xuất
    clock.now = at('09:00', '2026-12-17');
    expect(await runDailyOrdersExcel(ctx)).toEqual([`DonHang_${D}.xlsx`]);
    expect(await runDailyOrdersExcel(ctx)).toEqual([]);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(path.join(ordersExcelDir(ctx), `DonHang_${D}.xlsx`));
    const head = (ws: import('exceljs').Worksheet) => (ws.getRow(1).values as unknown[]).slice(1);
    const invs = wb.getWorksheet('Hóa đơn')!;
    expect(invs.rowCount).toBe(2);
    const h = head(invs);
    const cell = (name: string) => invs.getRow(2).getCell(h.indexOf(name) + 1);
    expect(cell('Mã').value).toBe(inv.code);
    expect(cell('Máy').value).toBe('VIP 1');
    expect(cell('Tiền giờ').value).toBe(100_000);
    expect(cell('Đồ ăn uống').value).toBe(50_000);
    expect(cell('Tổng tiền').value).toBe(150_000);
    expect(cell('Tổng tiền').numFmt).toBe('#,##0');
    expect(cell('Hình thức').value).toBe('Tiền mặt');
    // Giờ treo tường của quán (18:30), không phụ thuộc múi giờ của máy chạy test
    const paidAt = cell('Giờ thanh toán');
    expect(paidAt.numFmt).toBe('hh:mm dd/mm/yyyy');
    expect((paidAt.value as Date).toISOString()).toBe('2026-12-16T18:30:00.000Z');
    const det = wb.getWorksheet('Chi tiết')!;
    const rows = det.getSheetValues().slice(2).map((r) => (r as unknown[]).slice(1));
    expect(rows.map((r) => r[1])).toEqual(['Tiền giờ', 'Đồ uống']);
    expect(rows[1]![2]).toBe('Bia');
    expect(rows[1]![7]).toBe(50_000);
    const top = wb.getWorksheet('Nạp tiền')!;
    expect(top.rowCount).toBe(2);
    expect((top.getRow(2).values as unknown[]).slice(2, 5)).toEqual(['Nạp tiền', 'HV001 · Minh Gaming', 100_000]);
    expect(top.getRow(2).getCell(7).value).toBe('Chuyển khoản');
  });

  it('API liệt kê và tải về; quản lý không có quyền; tên file lạ bị chặn', async () => {
    await playOne();
    clock.now = at('09:00', '2026-12-17');
    await runDailyOrdersExcel(ctx);
    await c.login('owner', 'owner12345');
    const list = await c.ok('GET', '/backups/orders-excel');
    expect(list.keep).toBe(5);
    expect(list.items.map((f: { name: string }) => f.name)).toEqual([`DonHang_${D}.xlsx`]);
    const dl = await c.req('GET', `/backups/orders-excel/DonHang_${D}.xlsx/download`);
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-type']).toContain('spreadsheetml');
    expect((await c.req('GET', '/backups/orders-excel/..%2Fgaming.db/download')).statusCode).toBe(422);
    expect((await c.req('GET', '/backups/orders-excel/DonHang_2020-01-01.xlsx/download')).statusCode).toBe(404);
    await c.ok('POST', '/users', { username: 'quanly', fullName: 'Quản lý', role: 'manager', password: 'matkhau-test-1' });
    const m = new Client(app);
    await m.login('quanly', 'matkhau-test-1');
    expect((await m.req('GET', '/backups/orders-excel')).statusCode).toBe(403);
    expect((await m.req('PUT', '/backups/orders-excel', { enabled: false })).statusCode).toBe(403);
  });

  it('giữ 5 bản gần nhất, không xóa file khác', async () => {
    await playOne();
    const xdir = ordersExcelDir(ctx);
    for (let d = 1; d <= 6; d++) fs.writeFileSync(path.join(xdir, `DonHang_2026-12-0${d}.xlsx`), 'x');
    fs.writeFileSync(path.join(xdir, 'ghi-chu.txt'), 'không phải file Excel đơn, không được xóa');
    expect(await exportOrdersExcel(ctx, D)).toBe(`DonHang_${D}.xlsx`);
    expect(fs.readdirSync(xdir).filter((f) => f.startsWith('DonHang_')).sort()).toEqual([
      'DonHang_2026-12-03.xlsx',
      'DonHang_2026-12-04.xlsx',
      'DonHang_2026-12-05.xlsx',
      'DonHang_2026-12-06.xlsx',
      `DonHang_${D}.xlsx`,
    ]);
    expect(fs.existsSync(path.join(xdir, 'ghi-chu.txt'))).toBe(true);
  });

  it('máy tắt nhiều ngày: xuất bù, ngày không có đơn không tạo file; tắt tùy chọn thì không xuất', async () => {
    expect(await exportOrdersExcel(ctx, D)).toBeNull();
    await playOne();
    clock.now = at('09:00', '2026-12-20');
    expect(await runDailyOrdersExcel(ctx)).toEqual([`DonHang_${D}.xlsx`]);
    expect(ctx.getMeta('orders_excel_last_day')).toBe('2026-12-19');

    await c.login('owner', 'owner12345');
    expect((await c.ok('PUT', '/backups/orders-excel', { enabled: false })).enabled).toBe(false);
    expect((await c.ok('GET', '/backups/orders-excel')).enabled).toBe(false);
    fs.rmSync(path.join(ordersExcelDir(ctx), `DonHang_${D}.xlsx`));
    ctx.setMeta('orders_excel_last_day', '');
    expect(await runDailyOrdersExcel(ctx)).toEqual([]);
    expect(fs.readdirSync(ordersExcelDir(ctx))).toEqual([]);
  });
});
