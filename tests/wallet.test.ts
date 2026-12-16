// SPDX-License-Identifier: GPL-3.0-or-later
// Phần riêng HOLO Gaming: giá theo khu, tài khoản hội viên có số dư (nạp, khuyến mãi, trừ dần theo giờ,
// tự dừng khi hết tiền, chặn âm, món trừ số dư / trả tiền, hoàn, điều chỉnh, bù giờ máy lỗi, đối soát ca).
// docs/02-dac-ta.md mục 2 (BR-T11) và mục 5 (BR-W..).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { localDayStart, MINUTE, type BillDto, type InvoiceDto, type MemberDto, type ReportDto, type SessionDto, type ShiftDto, type TableMapDto, type WalletTxnDto } from '../packages/shared/src/index.ts';
import { Client, makeApp, setupOwner, TZ, type Clock } from './helpers.ts';

const D = '2026-12-16';
const at = (hhmm: string, sec = 0) => {
  const [h, m] = hhmm.split(':').map(Number);
  return localDayStart(D, TZ) + (h! * 60 + m!) * MINUTE + sec * 1000;
};

let app: FastifyInstance;
let c: Client;
let clock: Clock;
let pc1: string;
let pc2: string;
let vip1: string;
let mem: string;
let drink: string;
let noodle: string;

/** 60.000đ/giờ = 1.000đ/phút, làm tròn lên từng phút; khu VIP có bảng giá riêng 120.000đ/giờ. */
beforeEach(async () => {
  clock = { now: at('10:00') };
  ({ app } = await makeApp({ clock }));
  c = await setupOwner(app);
  await c.ok('PUT', '/shop', { name: 'Gaming Test', timezone: TZ, requireShift: true, walletWarnMinutes: 10 });
  const std = await c.ok<{ id: string }>('POST', '/rate-plans', { name: 'Thường', basePricePerHour: 60_000, roundingMinutes: 1, roundingMode: 'up', amountRound: 1, pausePolicy: 'none' });
  const vip = await c.ok<{ id: string }>('POST', '/rate-plans', { name: 'VIP', basePricePerHour: 120_000, roundingMinutes: 1, roundingMode: 'up', amountRound: 1, pausePolicy: 'none' });
  const a1 = await c.ok<{ id: string }>('POST', '/areas', { name: 'Khu thường' });
  const a2 = await c.ok<{ id: string }>('POST', '/areas', { name: 'Khu VIP', ratePlanId: vip.id });
  const cfg = await c.ok<{ id: string }>('POST', '/table-types', { name: 'Phổ thông', spec: 'i5 · RTX 3060', ratePlanId: std.id });
  pc1 = (await c.ok<{ id: string }>('POST', '/tables', { areaId: a1.id, typeId: cfg.id, name: 'Máy 01' })).id;
  pc2 = (await c.ok<{ id: string }>('POST', '/tables', { areaId: a1.id, typeId: cfg.id, name: 'Máy 02' })).id;
  vip1 = (await c.ok<{ id: string }>('POST', '/tables', { areaId: a2.id, typeId: cfg.id, name: 'VIP 01' })).id;
  const cat = await c.ok<{ id: string }>('POST', '/menu/categories', { name: 'Đồ ăn uống' });
  drink = (await c.ok<{ id: string }>('POST', '/menu/items', { categoryId: cat.id, name: 'Sting', kind: 'drink', price: 5_000, noCook: true })).id;
  noodle = (await c.ok<{ id: string }>('POST', '/menu/items', { categoryId: cat.id, name: 'Mì tôm', kind: 'food', price: 20_000, station: 'bep' })).id;
  mem = (await c.ok<MemberDto>('POST', '/members', { name: 'Minh Gaming', phone: '0900000001', code: 'HV001' })).id;
  await c.ok<ShiftDto>('POST', '/shifts', { openingCash: 0 });
});
afterEach(() => app.close());

const member = async () => (await c.ok<MemberDto[]>('GET', '/members?q=0900000001'))[0]!;
const topup = (amount: number, key: string, method = 'cash') => c.ok('POST', '/wallet/topup', { memberId: mem, clientKey: key, amount, method });
const openWallet = (tableId: string, key = 'open-w') => c.req('POST', '/sessions', { tableId, clientKey: key, memberId: mem, wallet: true });

describe('giá theo khu', () => {
  it('BR-T11 khu có bảng giá riêng thì dùng giá của khu, không thì giá của cấu hình máy', async () => {
    const map = await c.ok<TableMapDto>('GET', '/map');
    const price = (name: string) => map.areas.flatMap((a) => a.tables).find((t) => t.name === name)!.priceNow;
    expect(price('Máy 01')).toBe(60_000);
    expect(price('VIP 01')).toBe(120_000);
    const s = await c.ok<SessionDto>('POST', '/sessions', { tableId: vip1, clientKey: 'g1' });
    clock.now = at('10:30');
    expect((await c.ok<BillDto>('GET', `/sessions/${s.sessionId}/bill`)).timeAmount).toBe(60_000);
  });
});

describe('tài khoản hội viên có số dư', () => {
  it('BR-W01 nạp tiền cần ca thu ngân, gửi lại cùng clientKey không nạp trùng, tiền vào đối soát ca (BR-W10)', async () => {
    await topup(30_000, 't1');
    await topup(30_000, 't1');
    expect((await member()).balance).toBe(30_000);
    const shift = (await c.ok<{ shift: ShiftDto }>('GET', '/shifts/current')).shift;
    expect(shift.topups).toBe(30_000);
    expect(shift.expectedCash).toBe(30_000);
    await c.ok('POST', `/shifts/${shift.id}/close`, { countedCash: 30_000 });
    const r = await c.req('POST', '/wallet/topup', { memberId: mem, clientKey: 't2', amount: 10_000, method: 'cash' });
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('NO_SHIFT');
  });

  it('BR-W02 khuyến mãi nạp: lấy mức cao nhất đạt tới, không cộng dồn, tặng vào số dư khuyến mãi', async () => {
    await c.ok('POST', '/promos', { name: 'Nạp 50k tặng 5k', minAmount: 50_000, bonusFixed: 5_000 });
    await c.ok('POST', '/promos', { name: 'Nạp 100k tặng 15%', minAmount: 100_000, bonusPct: 15 });
    expect((await c.req('POST', '/promos', { name: 'Rỗng', minAmount: 1 })).statusCode).toBe(422);
    await topup(40_000, 'a');
    await topup(60_000, 'b');
    await topup(100_000, 'c');
    const m = await member();
    expect(m.balance).toBe(200_000);
    expect(m.bonusBalance).toBe(5_000 + 15_000);
    const txns = await c.ok<WalletTxnDto[]>('GET', `/wallet/txns?memberId=${mem}`);
    expect(txns.map((t) => t.promoName)).toEqual(['Nạp 100k tặng 15%', 'Nạp 50k tặng 5k', '']);
  });

  it('BR-W03 chặn âm: số dư phải đủ thời gian tối thiểu; mỗi hội viên một phiên trừ số dư; ví không bao giờ âm', async () => {
    let r = await openWallet(pc1);
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('INSUFFICIENT_BALANCE');
    expect((await c.ok<TableMapDto>('GET', '/map')).areas[0]!.tables[0]!.status).toBe('free'); // không để lại phiên dở
    await topup(5_000, 'a');
    expect((await openWallet(pc1, 'o2')).statusCode).toBe(200);
    r = await openWallet(pc2, 'o3');
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('WALLET_IN_USE');
    // điều chỉnh làm âm số dư bị chặn
    const adj = await c.req('POST', '/wallet/adjust', { memberId: mem, clientKey: 'x', amount: -6_000, reason: 'thử làm âm' });
    expect(adj.statusCode).toBe(409);
    expect((await member()).balance).toBe(5_000);
  });

  it('BR-W04 trừ dần theo giờ chơi, cảnh báo sắp hết, tự dừng đúng mốc hết tiền dù kiểm tra muộn', async () => {
    await topup(10_000, 'a'); // 10 phút
    const s = (await openWallet(pc1)).json() as SessionDto;
    clock.now = at('10:05');
    let ss = await c.ok<SessionDto>('GET', `/sessions/${s.sessionId}`);
    expect(ss.wallet!.spent).toBe(5_000);
    expect(ss.wallet!.remaining).toBe(5_000);
    expect(ss.wallet!.exhaustAt).toBe(at('10:10') + 1);
    expect(ss.wallet!.warn).toBe(true);
    // máy chủ "ngủ" tới 10:40 mới kiểm tra: vẫn chỉ tính tới 10:10
    clock.now = at('10:40');
    const map = await c.ok<TableMapDto>('GET', '/map');
    const t = map.areas[0]!.tables.find((x) => x.id === pc1)!;
    expect(t.status).toBe('stopped');
    expect(t.stopReason).toBe('funds');
    ss = await c.ok<SessionDto>('GET', `/sessions/${s.sessionId}`);
    expect(ss.time.rawMs).toBe(10 * MINUTE);
    expect(ss.wallet!.remaining).toBe(0);
    // nạp thêm rồi chơi tiếp
    await topup(3_000, 'b');
    ss = await c.ok<SessionDto>('POST', `/sessions/${s.sessionId}/continue`);
    expect(ss.timerState).toBe('running');
    expect(ss.stopReason).toBe('');
    clock.now = at('10:42');
    const bill = await c.ok<BillDto>('GET', `/sessions/${s.sessionId}/bill`);
    expect(bill.timeAmount).toBe(12_000);
    expect(bill.walletAmount).toBe(12_000);
  });

  it('BR-W07 thanh toán trừ số dư (khuyến mãi trước), phần thiếu thu tiền, hóa đơn ghi phần trừ số dư', async () => {
    await c.ok('POST', '/promos', { name: 'Tặng 2k', minAmount: 10_000, bonusFixed: 2_000 });
    await topup(20_000, 'a'); // 20k + 2k khuyến mãi
    const s = (await openWallet(pc1)).json() as SessionDto;
    await c.ok('POST', '/orders/items', { sessionId: s.sessionId, clientKey: 'r1', payMode: 'cash', items: [{ itemId: noodle, qty: 1 }] });
    clock.now = at('10:30');
    const bill = await c.ok<BillDto>('GET', `/sessions/${s.sessionId}/bill`);
    expect(bill.wallet).toBe(true);
    expect(bill.walletPortion).toBe(22_000);
    expect(bill.walletAvailable).toBe(22_000);
    // hết tiền ở phút 22 → giờ bị chốt 22 phút, ví trả đủ, mì tôm trả tiền mặt
    expect(bill.timeAmount).toBe(22_000);
    expect(bill.walletAmount).toBe(22_000);
    const short = await c.req('POST', '/pay', { sessionId: s.sessionId, clientKey: 'p', payments: [{ method: 'cash', amount: 10_000 }] });
    expect(short.statusCode).toBe(422);
    const inv = await c.ok<InvoiceDto>('POST', '/pay', { sessionId: s.sessionId, clientKey: 'p', payments: [{ method: 'cash', amount: 20_000 }] });
    expect(inv.total).toBe(42_000);
    expect(inv.walletAmount).toBe(22_000);
    expect(inv.change).toBe(0);
    const m = await member();
    expect([m.balance, m.bonusBalance]).toEqual([0, 0]);
    const spend = (await c.ok<WalletTxnDto[]>('GET', `/wallet/txns?memberId=${mem}&kind=spend`))[0]!;
    expect([spend.bonus, spend.amount, spend.invoiceCode]).toEqual([-2_000, -20_000, inv.code]);
  });

  it('BR-W08 gọi món trừ số dư khi còn đủ, không đủ thì chặn; trả tiền thì thu khi thanh toán', async () => {
    await topup(10_000, 'a');
    const s = (await openWallet(pc1)).json() as SessionDto;
    let r = await c.req('POST', '/orders/items', { sessionId: s.sessionId, clientKey: 'r1', payMode: 'wallet', items: [{ itemId: drink, qty: 3 }] });
    expect(r.statusCode).toBe(409);
    expect(r.json().code).toBe('INSUFFICIENT_BALANCE');
    r = await c.req('POST', '/orders/items', { sessionId: s.sessionId, clientKey: 'r2', payMode: 'wallet', items: [{ itemId: drink, qty: 1 }] });
    expect(r.statusCode).toBe(200);
    const ss = await c.ok<SessionDto>('GET', `/sessions/${s.sessionId}`);
    expect(ss.items[0]!.payMode).toBe('wallet');
    expect(ss.wallet!.exhaustAt).toBe(at('10:05') + 1); // còn 5k cho giờ chơi
    // khách vãng lai không gọi trừ số dư được
    const g = await c.ok<SessionDto>('POST', '/sessions', { tableId: pc2, clientKey: 'g' });
    expect((await c.req('POST', '/orders/items', { sessionId: g.sessionId, clientKey: 'r3', payMode: 'wallet', items: [{ itemId: drink, qty: 1 }] })).statusCode).toBe(422);
  });

  it('BR-W05 hoàn chỉ số dư chính, cần quyền + lý do, không hoàn khi đang chơi; tiền ra trừ vào ca', async () => {
    await c.ok('POST', '/promos', { name: 'Tặng 10%', minAmount: 0, bonusPct: 10 });
    await topup(50_000, 'a');
    await c.ok('POST', '/users', { username: 'thungan', fullName: 'Thu ngân', role: 'cashier', password: 'matkhau-test-1' });
    const cashier = new Client(app);
    await cashier.login('thungan', 'matkhau-test-1');
    expect((await cashier.req('POST', '/wallet/refund', { memberId: mem, clientKey: 'r', amount: 1_000, method: 'cash', reason: 'khách xin rút' })).statusCode).toBe(403);
    expect((await c.req('POST', '/wallet/refund', { memberId: mem, clientKey: 'r', amount: 1_000, method: 'cash', reason: '' })).statusCode).toBe(422);
    expect((await c.req('POST', '/wallet/refund', { memberId: mem, clientKey: 'r', amount: 55_000, method: 'cash', reason: 'khách xin rút' })).statusCode).toBe(422);
    const s = (await openWallet(pc1)).json() as SessionDto;
    expect((await c.req('POST', '/wallet/refund', { memberId: mem, clientKey: 'r', amount: 10_000, method: 'cash', reason: 'khách xin rút' })).json().code).toBe('WALLET_IN_USE');
    clock.now = at('10:20');
    await c.ok('POST', '/pay', { sessionId: s.sessionId, clientKey: 'p', payments: [] });
    let m = await member();
    expect([m.balance, m.bonusBalance]).toEqual([35_000, 0]); // 20k: 5k khuyến mãi trước, 15k số dư chính
    await c.ok('POST', '/wallet/refund', { memberId: mem, clientKey: 'r', amount: 35_000, method: 'cash', reason: 'khách xin rút' });
    m = await member();
    expect(m.balance).toBe(0);
    const shift = (await c.ok<{ shift: ShiftDto }>('GET', '/shifts/current')).shift;
    expect([shift.topups, shift.walletRefunds, shift.expectedCash]).toEqual([50_000, 35_000, 15_000]);
  });

  it('BR-W06 điều chỉnh số dư cần quyền và lý do, ghi nhật ký', async () => {
    expect((await c.req('POST', '/wallet/adjust', { memberId: mem, clientKey: 'a', amount: 5_000, reason: '' })).statusCode).toBe(422);
    await c.ok('POST', '/wallet/adjust', { memberId: mem, clientKey: 'a', amount: 5_000, bonus: 1_000, reason: 'nhập thiếu hôm qua' });
    const m = await member();
    expect([m.balance, m.bonusBalance]).toEqual([5_000, 1_000]);
    const audit = await c.ok<{ action: string }[]>('GET', '/audit?action=wallet.adjust');
    expect(audit.length).toBe(1);
  });

  it('BR-W09 máy lỗi: chuyển máy giữ phiên và đoạn giá, khóa máy lỗi có lý do, bù giờ vào số dư khuyến mãi', async () => {
    await topup(100_000, 'a');
    const s = (await openWallet(pc1)).json() as SessionDto;
    clock.now = at('10:20');
    let ss = await c.ok<SessionDto>('POST', `/sessions/${s.sessionId}/move`, { tableId: vip1 });
    expect(ss.table.name).toBe('VIP 01');
    await c.ok('POST', `/tables/${pc1}/clean`);
    await c.ok('POST', `/tables/${pc1}/lock`, { locked: true, reason: 'Máy lỗi màn hình' });
    const map = await c.ok<TableMapDto>('GET', '/map');
    const broken = map.areas[0]!.tables.find((t) => t.id === pc1)!;
    expect([broken.status, broken.lockReason]).toEqual(['locked', 'Máy lỗi màn hình']);
    // bù 10 phút theo giá máy hiện tại (VIP 2.000đ/phút)
    expect((await c.req('POST', `/sessions/${s.sessionId}/comp`, { clientKey: 'c1', minutes: 10, reason: '' })).statusCode).toBe(422);
    const r = await c.ok<{ amount: number }>('POST', `/sessions/${s.sessionId}/comp`, { clientKey: 'c1', minutes: 10, reason: 'Máy 01 lỗi màn hình' });
    expect(r.amount).toBe(20_000);
    expect((await member()).bonusBalance).toBe(20_000);
    clock.now = at('10:30');
    ss = await c.ok<SessionDto>('GET', `/sessions/${s.sessionId}`);
    expect(ss.segments.map((g) => [g.tableName, g.endReason])).toEqual([
      ['Máy 01', 'move'],
      ['VIP 01', ''],
    ]);
    expect(ss.time.amount).toBe(20_000 + 20_000);
  });

  it('BR-R05 BR-R06 báo cáo nạp / trừ / hoàn số dư và khách quen', async () => {
    await topup(30_000, 'a');
    const s = (await openWallet(pc1)).json() as SessionDto;
    clock.now = at('10:20');
    await c.ok('POST', '/pay', { sessionId: s.sessionId, clientKey: 'p', payments: [] });
    const rep = await c.ok<ReportDto>('GET', `/reports?from=${D}&to=${D}`);
    expect(rep.wallet.topup).toBe(30_000);
    expect(rep.wallet.spend).toBe(20_000);
    expect(rep.wallet.outstanding).toBe(10_000);
    expect(rep.revenue.wallet).toBe(20_000);
    expect(rep.regulars[0]).toMatchObject({ name: 'Minh Gaming', visits: 1, playMs: 20 * MINUTE, spent: 20_000, topup: 30_000 });
    const x = await c.req('GET', `/reports/export?from=${D}&to=${D}`);
    expect(x.statusCode).toBe(200);
  });
});
