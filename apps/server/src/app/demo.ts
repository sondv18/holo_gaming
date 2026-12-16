// SPDX-License-Identifier: GPL-3.0-or-later
// Dữ liệu mẫu để dùng thử: 3 khu có giá riêng (thường / VIP / thi đấu), 2 cấu hình máy, 21 máy, đồ ăn
// uống, hội viên, khuyến mãi nạp. Số dư hội viên để 0 (nạp thử ở màn Hội viên — tiền vào ca thu ngân).
// Chỉ chủ quán tạo được và chỉ khi quán CHƯA có máy nào (không ghi đè dữ liệu thật).
import type { Actor, AppContext } from '../core/context.ts';
import { conflict } from '../core/errors.ts';
import { requirePerm } from './perm.ts';
import { saveArea, savePlan, saveTable, saveType } from './venue.ts';
import { saveCategory, saveItem } from './menu.ts';
import { saveMember } from './members.ts';
import { savePromo } from './wallet.ts';

const H = (h: number) => h * 60;

export function seedDemo(ctx: AppContext, actor: Actor): { tables: number } {
  requirePerm(actor, 'settings.manage');
  if (ctx.db.get('SELECT 1 FROM dining_tables LIMIT 1')) throw conflict('HAS_DATA', 'Quán đã có máy, không tạo dữ liệu mẫu');
  return ctx.db.tx(() => {
    const common = { roundingMinutes: 1, roundingMode: 'up' as const, minMinutes: 15, graceMinutes: 2, amountRound: 100, active: true };
    const night = (price: number) => ({ label: 'Giờ đêm', days: 127, startMin: 0, endMin: H(6), pricePerHour: price, peak: false });
    const normal = savePlan(ctx, actor, null, { ...common, name: 'Khu thường', basePricePerHour: 8_000, bands: [night(6_000)], pausePolicy: 'none', maxPauseMinutes: 0 });
    const vipPlan = savePlan(ctx, actor, null, {
      ...common,
      name: 'Khu VIP',
      basePricePerHour: 12_000,
      bands: [night(9_000), { label: 'Cao điểm cuối tuần', days: 1 | 64, startMin: H(18), endMin: H(23), pricePerHour: 15_000, peak: true }],
      pausePolicy: 'limited',
      maxPauseMinutes: 10,
    });
    const stream = savePlan(ctx, actor, null, { ...common, name: 'Phòng thi đấu', basePricePerHour: 20_000, bands: [], pausePolicy: 'free', maxPauseMinutes: 0 });
    const tStd = saveType(ctx, actor, null, { name: 'Phổ thông', spec: 'i5-12400F · RTX 3060 · 16GB · 24" 144Hz', ratePlanId: normal.id, sort: 1, active: true });
    const tPro = saveType(ctx, actor, null, { name: 'Cao cấp', spec: 'i7-13700F · RTX 4070 · 32GB · 27" 240Hz', ratePlanId: vipPlan.id, sort: 2, active: true });
    const a1 = saveArea(ctx, actor, null, { name: 'Khu thường', ratePlanId: normal.id, sort: 1, active: true });
    const a2 = saveArea(ctx, actor, null, { name: 'Khu VIP', ratePlanId: vipPlan.id, sort: 2, active: true });
    const a3 = saveArea(ctx, actor, null, { name: 'Phòng thi đấu', ratePlanId: stream.id, sort: 3, active: true });
    const plan: [string, string, string, number][] = [];
    for (let i = 1; i <= 10; i++) plan.push([a1.id, tStd.id, `Máy ${String(i).padStart(2, '0')}`, i]);
    for (let i = 1; i <= 6; i++) plan.push([a2.id, tPro.id, `VIP ${String(i).padStart(2, '0')}`, 20 + i]);
    for (let i = 1; i <= 5; i++) plan.push([a3.id, tPro.id, `TĐ ${String(i).padStart(2, '0')}`, 40 + i]);
    for (const [areaId, typeId, name, sort] of plan) saveTable(ctx, actor, null, { areaId, typeId, name, sort, active: true });
    const n = plan.length;

    const drink = saveCategory(ctx, actor, null, { name: 'Đồ uống', sort: 1, active: true });
    const food = saveCategory(ctx, actor, null, { name: 'Đồ ăn', sort: 2, active: true });
    const rent = saveCategory(ctx, actor, null, { name: 'Thuê thiết bị', sort: 3, active: true });
    const item = (categoryId: string, name: string, kind: 'drink' | 'food' | 'rental', price: number, noCook: boolean, station = 'quay') =>
      saveItem(ctx, actor, null, { categoryId, name, kind, unit: '', price, station, noCook, available: true, prepMinutes: 0, imageUrl: '', note: '', sort: 0, active: true, options: [] });
    item(drink.id, 'Nước suối', 'drink', 8_000, true);
    item(drink.id, 'Sting', 'drink', 12_000, true);
    item(drink.id, 'Red Bull', 'drink', 15_000, true);
    item(drink.id, 'Trà đá', 'drink', 5_000, true);
    item(drink.id, 'Cà phê sữa đá', 'drink', 20_000, false);
    item(food.id, 'Mì tôm trứng', 'food', 25_000, false, 'bep');
    item(food.id, 'Cơm rang dưa bò', 'food', 40_000, false, 'bep');
    item(food.id, 'Bánh mì xúc xích', 'food', 20_000, false, 'bep');
    item(rent.id, 'Thuê tay cầm', 'rental', 10_000, true);
    saveMember(ctx, actor, null, { name: 'Minh Gaming', phone: '0900000001', code: 'HV001', timeDiscountPct: 0, itemDiscountPct: 0, note: '', active: true });
    saveMember(ctx, actor, null, { name: 'Lan Pro', phone: '0900000002', code: 'HV002', timeDiscountPct: 10, itemDiscountPct: 5, note: 'Hội viên vàng', active: true });
    saveMember(ctx, actor, null, { name: 'Tuấn Mid', phone: '0900000003', code: 'HV003', timeDiscountPct: 0, itemDiscountPct: 0, note: '', active: true });
    savePromo(ctx, actor, null, { name: 'Nạp 50k tặng 5k', minAmount: 50_000, bonusPct: 0, bonusFixed: 5_000, active: true });
    savePromo(ctx, actor, null, { name: 'Nạp 100k tặng 15%', minAmount: 100_000, bonusPct: 15, bonusFixed: 0, active: true });
    savePromo(ctx, actor, null, { name: 'Nạp 200k tặng 25%', minAmount: 200_000, bonusPct: 25, bonusFixed: 0, active: true });
    ctx.audit(actor, 'demo.seed', null, null, { tables: n });
    return { tables: n };
  });
}
