// SPDX-License-Identifier: GPL-3.0-or-later
// Khu vực, bảng giá giờ, cấu hình máy, máy, khóa / dọn máy và sơ đồ máy (kèm đồng hồ + tiền tạm tính).
import type { z } from 'zod';
import {
  bandAt,
  computeTimeCharge,
  localClock,
  validatePlan,
  type AreaDto,
  type AreaInput,
  type MapAreaDto,
  type RatePlan,
  type RatePlanDto,
  type RatePlanInput,
  type TableDto,
  type TableInput,
  type TableLockInput,
  type TableMapDto,
  type TableStatus,
  type TableTypeDto,
  type TableTypeInput,
} from '@gaming/shared';
import type { Actor, AppContext } from '../core/context.ts';
import type { Row } from '../db/database.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { requirePerm } from './perm.ts';
import { openSessionIdForTable, pendingQty, sessionSubtotal } from './common.ts';
import { shopTz, timeline } from './play.ts';
import { sweepWallets, walletStatus } from './wallet.ts';

const areaDto = (r: Row): AreaDto => ({ id: r.id, name: r.name, ratePlanId: r.rate_plan_id ?? null, sort: r.sort, active: !!r.active });
const tableDto = (r: Row): TableDto => ({
  id: r.id,
  areaId: r.area_id,
  typeId: r.type_id,
  name: r.name,
  sort: r.sort,
  active: !!r.active,
  locked: !!r.locked,
  lockReason: r.lock_reason ?? '',
  needsCleaning: !!r.needs_cleaning,
});
export const planDto = (r: Row): RatePlanDto => ({
  id: r.id,
  name: r.name,
  basePricePerHour: r.base_price_per_hour,
  bands: JSON.parse(r.bands_json),
  roundingMinutes: r.rounding_minutes,
  roundingMode: r.rounding_mode,
  minMinutes: r.min_minutes,
  graceMinutes: r.grace_minutes,
  pausePolicy: r.pause_policy,
  maxPauseMinutes: r.max_pause_minutes,
  amountRound: r.amount_round,
  active: !!r.active,
});
const typeDto = (r: Row): TableTypeDto => ({ id: r.id, name: r.name, spec: r.spec ?? '', ratePlanId: r.rate_plan_id, sort: r.sort, active: !!r.active });

function toPlan(d: RatePlanDto): RatePlan {
  const { active: _a, ...p } = d;
  return p;
}

// ---------- khu vực
export function listAreas(ctx: AppContext): AreaDto[] {
  return ctx.db.all<Row>('SELECT * FROM areas ORDER BY active DESC, sort, name COLLATE NOCASE').map(areaDto);
}

export function saveArea(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof AreaInput>): AreaDto {
  requirePerm(actor, 'venue.manage');
  const now = ctx.now();
  const aid = id ?? uuidv7();
  const planId = i.ratePlanId || null;
  if (planId && !ctx.db.get('SELECT 1 FROM rate_plans WHERE id = ?', planId)) throw badRequest('Bảng giá không tồn tại');
  ctx.db.tx(() => {
    if (id) {
      const r = ctx.db.run('UPDATE areas SET name=?, rate_plan_id=?, sort=?, active=?, updated_at=? WHERE id=?', i.name, planId, i.sort, i.active, now, id);
      if (!r.changes) throw notFound('Khu vực');
    } else {
      ctx.db.run('INSERT INTO areas(id, name, rate_plan_id, sort, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', aid, i.name, planId, i.sort, i.active, now, now);
    }
    ctx.audit(actor, id ? 'area.update' : 'area.create', 'area', aid, i);
  });
  ctx.notify('tables');
  return areaDto(ctx.db.get<Row>('SELECT * FROM areas WHERE id = ?', aid)!);
}

// ---------- bảng giá giờ (BR-T02)
export function listPlans(ctx: AppContext): RatePlanDto[] {
  return ctx.db.all<Row>('SELECT * FROM rate_plans ORDER BY active DESC, name COLLATE NOCASE').map(planDto);
}

export function savePlan(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof RatePlanInput>): RatePlanDto {
  requirePerm(actor, 'venue.manage');
  const err = validatePlan(i);
  if (err) throw badRequest(err);
  if (i.pausePolicy === 'limited' && i.maxPauseMinutes <= 0) throw badRequest('Nhập số phút tạm dừng tối đa');
  const now = ctx.now();
  const pid = id ?? uuidv7();
  const bands = JSON.stringify([...i.bands].sort((a, b) => a.startMin - b.startMin));
  ctx.db.tx(() => {
    if (id) {
      const before = ctx.db.get<Row>('SELECT * FROM rate_plans WHERE id = ?', id);
      if (!before) throw notFound('Bảng giá');
      ctx.db.run(
        `UPDATE rate_plans SET name=?, base_price_per_hour=?, bands_json=?, rounding_minutes=?, rounding_mode=?, min_minutes=?, grace_minutes=?,
         pause_policy=?, max_pause_minutes=?, amount_round=?, active=?, updated_at=? WHERE id=?`,
        i.name,
        i.basePricePerHour,
        bands,
        i.roundingMinutes,
        i.roundingMode,
        i.minMinutes,
        i.graceMinutes,
        i.pausePolicy,
        i.maxPauseMinutes,
        i.amountRound,
        i.active,
        now,
        id,
      );
      ctx.audit(actor, 'rate.update', 'rate_plan', pid, { before: planDto(before), after: i });
    } else {
      ctx.db.run(
        `INSERT INTO rate_plans(id, name, base_price_per_hour, bands_json, rounding_minutes, rounding_mode, min_minutes, grace_minutes, pause_policy, max_pause_minutes, amount_round, active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        pid,
        i.name,
        i.basePricePerHour,
        bands,
        i.roundingMinutes,
        i.roundingMode,
        i.minMinutes,
        i.graceMinutes,
        i.pausePolicy,
        i.maxPauseMinutes,
        i.amountRound,
        i.active,
        now,
        now,
      );
      ctx.audit(actor, 'rate.create', 'rate_plan', pid, i);
    }
  });
  ctx.notify('tables');
  return planDto(ctx.db.get<Row>('SELECT * FROM rate_plans WHERE id = ?', pid)!);
}

// ---------- cấu hình máy
export function listTypes(ctx: AppContext): TableTypeDto[] {
  return ctx.db.all<Row>('SELECT * FROM table_types ORDER BY active DESC, sort, name COLLATE NOCASE').map(typeDto);
}

export function saveType(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof TableTypeInput>): TableTypeDto {
  requirePerm(actor, 'venue.manage');
  if (!ctx.db.get('SELECT 1 FROM rate_plans WHERE id = ?', i.ratePlanId)) throw badRequest('Bảng giá không tồn tại');
  const now = ctx.now();
  const tid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const r = ctx.db.run('UPDATE table_types SET name=?, spec=?, rate_plan_id=?, sort=?, active=?, updated_at=? WHERE id=?', i.name, i.spec, i.ratePlanId, i.sort, i.active, now, id);
      if (!r.changes) throw notFound('Cấu hình máy');
    } else {
      ctx.db.run('INSERT INTO table_types(id, name, spec, rate_plan_id, sort, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', tid, i.name, i.spec, i.ratePlanId, i.sort, i.active, now, now);
    }
    ctx.audit(actor, id ? 'tabletype.update' : 'tabletype.create', 'table_type', tid, i);
  });
  ctx.notify('tables');
  return typeDto(ctx.db.get<Row>('SELECT * FROM table_types WHERE id = ?', tid)!);
}

/**
 * Bảng giá hiện hành của một máy — GIÁ THEO KHU (BR-T11): khu có bảng giá riêng thì dùng bảng giá của khu,
 * không thì bảng giá của cấu hình máy. Được CHỐT vào đoạn chơi lúc bắt đầu đoạn.
 */
export function planOfTable(ctx: AppContext, tableId: string): { plan: RatePlan; typeName: string } {
  const r = ctx.db.get<Row>(
    `SELECT p.*, tt.name AS type_name FROM dining_tables t JOIN table_types tt ON tt.id = t.type_id JOIN areas a ON a.id = t.area_id
     JOIN rate_plans p ON p.id = COALESCE(a.rate_plan_id, tt.rate_plan_id) WHERE t.id = ?`,
    tableId,
  );
  if (!r) throw badRequest('Máy chưa gắn cấu hình máy / bảng giá');
  return { plan: toPlan(planDto(r)), typeName: r.type_name };
}

// ---------- máy
export function listTables(ctx: AppContext): TableDto[] {
  return ctx.db.all<Row>('SELECT * FROM dining_tables ORDER BY active DESC, sort, name COLLATE NOCASE').map(tableDto);
}

export function saveTable(ctx: AppContext, actor: Actor, id: string | null, i: z.infer<typeof TableInput>): TableDto {
  requirePerm(actor, 'venue.manage');
  if (!ctx.db.get('SELECT 1 FROM areas WHERE id = ?', i.areaId)) throw badRequest('Khu vực không tồn tại');
  if (!ctx.db.get('SELECT 1 FROM table_types WHERE id = ?', i.typeId)) throw badRequest('Cấu hình máy không tồn tại');
  const now = ctx.now();
  const tid = id ?? uuidv7();
  ctx.db.tx(() => {
    if (id) {
      const r = ctx.db.run('UPDATE dining_tables SET area_id=?, type_id=?, name=?, sort=?, active=?, updated_at=? WHERE id=?', i.areaId, i.typeId, i.name, i.sort, i.active, now, id);
      if (!r.changes) throw notFound('Máy');
    } else {
      ctx.db.run(
        'INSERT INTO dining_tables(id, area_id, type_id, name, sort, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
        tid,
        i.areaId,
        i.typeId,
        i.name,
        i.sort,
        i.active,
        now,
        now,
      );
    }
    ctx.audit(actor, id ? 'table.update' : 'table.create', 'table', tid, i);
  });
  ctx.notify('tables');
  return tableDto(ctx.db.get<Row>('SELECT * FROM dining_tables WHERE id = ?', tid)!);
}

/** Tạm khóa / mở khóa máy (máy lỗi, bảo trì). Không khóa máy đang có khách. */
export function setLock(ctx: AppContext, actor: Actor, id: string, i: z.infer<typeof TableLockInput>): TableDto {
  requirePerm(actor, 'venue.manage');
  const t = ctx.db.get<Row>('SELECT * FROM dining_tables WHERE id = ?', id);
  if (!t) throw notFound('Máy');
  if (i.locked && openSessionIdForTable(ctx, id)) throw conflict('TABLE_BUSY', 'Máy đang có khách, chuyển khách sang máy khác trước khi khóa');
  ctx.db.tx(() => {
    ctx.db.run('UPDATE dining_tables SET locked=?, lock_reason=?, updated_at=? WHERE id=?', i.locked, i.locked ? i.reason : '', ctx.now(), id);
    ctx.audit(actor, 'table.lock', 'table', id, i);
  });
  ctx.notify('tables');
  return tableDto(ctx.db.get<Row>('SELECT * FROM dining_tables WHERE id = ?', id)!);
}

/** Xác nhận dọn máy xong: máy trở về trống (BR-P06). */
export function cleanTable(ctx: AppContext, actor: Actor, tableId: string): TableDto {
  requirePerm(actor, 'clean.confirm');
  const t = ctx.db.get<Row>('SELECT * FROM dining_tables WHERE id = ?', tableId);
  if (!t) throw notFound('Máy');
  if (openSessionIdForTable(ctx, tableId)) throw conflict('TABLE_BUSY', 'Máy đang có khách, chưa dọn được');
  ctx.db.tx(() => {
    ctx.db.run('UPDATE dining_tables SET needs_cleaning = 0, updated_at = ? WHERE id = ?', ctx.now(), tableId);
    ctx.audit(actor, 'table.clean', 'table', tableId, null);
  });
  ctx.notify('tables');
  return tableDto(ctx.db.get<Row>('SELECT * FROM dining_tables WHERE id = ?', tableId)!);
}

/** Sơ đồ máy theo khu vực, kèm trạng thái, đồng hồ, tiền giờ + đồ tạm tính, giá giờ hiện hành. */
export function tableMap(ctx: AppContext): TableMapDto {
  sweepWallets(ctx);
  const now = ctx.now();
  const tz = shopTz(ctx);
  const lc = localClock(now, tz);
  const areas = ctx.db.all<Row>('SELECT * FROM areas WHERE active = 1 ORDER BY sort, name COLLATE NOCASE');
  const tables = ctx.db.all<Row>(
    `SELECT t.*, COALESCE(tt.name,'') AS type_name, p.* , t.id AS id, t.name AS name, t.sort AS sort, t.active AS active, p.name AS plan_name
     FROM dining_tables t LEFT JOIN table_types tt ON tt.id = t.type_id LEFT JOIN areas a ON a.id = t.area_id
     LEFT JOIN rate_plans p ON p.id = COALESCE(a.rate_plan_id, tt.rate_plan_id)
     WHERE t.active = 1 ORDER BY t.sort, t.name COLLATE NOCASE`,
  );
  const links = ctx.db.all<Row>(
    `SELECT st.table_id, s.*, s.id AS session_id, COALESCE(m.name,'') AS member_name
     FROM session_tables st JOIN dining_sessions s ON s.id = st.session_id LEFT JOIN members m ON m.id = s.member_id WHERE s.status IN ('open','paying')`,
  );
  const sessionByTable = new Map<string, Row>();
  for (const l of links) sessionByTable.set(l.table_id, l);
  const result: MapAreaDto[] = areas.map((a) => ({
    id: a.id,
    name: a.name,
    tables: tables
      .filter((t) => t.area_id === a.id)
      .map((t) => {
        const s = sessionByTable.get(t.id);
        let status: TableStatus = t.needs_cleaning ? 'cleaning' : t.locked ? 'locked' : 'free';
        let playMs = 0;
        let timeAmount = 0;
        let itemsTotal = 0;
        let deposit = 0;
        let pending = 0;
        let runningSince: number | null = null;
        let ws: ReturnType<typeof walletStatus> | null = null;
        if (s) {
          if (s.wallet && s.member_id) ws = walletStatus(ctx, s, now);
          status = s.timer_state === 'running' ? 'playing' : s.timer_state === 'paused' ? 'paused' : 'stopped';
          const tl = timeline(ctx, s.session_id, now);
          const charge = computeTimeCharge(tl.intervals, tz);
          playMs = charge.rawMs;
          timeAmount = charge.amount;
          runningSince = tl.segments.find((g) => g.ended_at == null)?.started_at ?? null;
          itemsTotal = sessionSubtotal(ctx, s.session_id);
          deposit = (ctx.db.get<Row>("SELECT COALESCE(SUM(amount),0) AS n FROM payments WHERE session_id = ? AND kind = 'deposit'", s.session_id)!.n as number) ?? 0;
          pending = ctx.db.all<Row>('SELECT qty, void_qty, done_qty FROM order_items WHERE session_id = ? AND no_cook = 0', s.session_id).reduce((n, it) => n + pendingQty(it), 0);
        }
        const band = t.bands_json
          ? bandAt({ ...toPlan(planDto({ ...t, id: t.type_id, name: t.plan_name, active: 1 })) }, lc.dow, lc.minute)
          : { label: '', pricePerHour: 0, peak: false };
        return {
          id: t.id,
          name: t.name,
          typeName: t.type_name,
          status,
          sessionId: s?.session_id ?? null,
          code: s?.code ?? '',
          guests: s?.guests ?? 0,
          memberName: s?.member_name ?? '',
          wallet: !!s?.wallet,
          walletRemaining: ws?.remaining ?? 0,
          exhaustAt: ws?.exhaustAt ?? null,
          walletWarn: ws?.warn ?? false,
          stopReason: s?.stop_reason ?? '',
          lockReason: t.lock_reason ?? '',
          openedAt: s?.opened_at ?? null,
          runningSince,
          playMs,
          timeAmount,
          itemsTotal,
          deposit,
          pending,
          priceNow: band.pricePerHour,
          bandNow: band.label,
          peakNow: band.peak,
        };
      }),
  }));
  return { serverNow: now, areas: result };
}
