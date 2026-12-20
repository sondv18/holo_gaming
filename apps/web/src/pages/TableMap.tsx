// SPDX-License-Identifier: GPL-3.0-or-later
// Sơ đồ máy: trạng thái từng máy, đồng hồ chạy theo giờ máy chủ, tiền giờ + đồ tạm tính, giá giờ hiện
// hành theo khu; phiên trừ số dư hiện số dư còn lại + giờ còn chơi được, cảnh báo sắp hết tiền, máy tự
// dừng khi hết tiền (BR-W04); mở máy (khách lẻ hoặc hội viên trừ số dư), vào phiên chơi, xác nhận dọn máy.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Flame, Pause, Sparkles, Wallet, Wrench } from 'lucide-react';
import { fmtDuration, type MapTableDto, type MemberDto, type SessionDto, type TableMapDto, type TableStatus } from '@gaming/shared';
import { api, errMsg } from '../lib/api.ts';
import { useStableKey } from '../lib/live.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd } from '../lib/format.ts';
import { useTick } from '../lib/clock.ts';
import { toast, useApp } from '../lib/store.ts';
import { Button, Empty, Field, Input, Loading, Modal, PageHeader, Select, Tabs } from '../components/ui.tsx';

const STATUS: Record<TableStatus, { label: string; box: string; dot: string }> = {
  free: { label: 'Trống', box: 'border-emerald-300 bg-emerald-50 hover:border-emerald-400', dot: 'bg-emerald-500' },
  playing: { label: 'Đang chơi', box: 'border-brand-400 bg-brand-50 hover:border-brand-500', dot: 'bg-brand-500' },
  paused: { label: 'Tạm dừng', box: 'border-amber-400 bg-amber-50 hover:border-amber-500', dot: 'bg-amber-500' },
  stopped: { label: 'Chờ thanh toán', box: 'border-violet-400 bg-violet-50 hover:border-violet-500', dot: 'bg-violet-500' },
  cleaning: { label: 'Chờ dọn', box: 'border-slate-300 bg-slate-100', dot: 'bg-slate-400' },
  locked: { label: 'Tạm khóa', box: 'border-slate-200 bg-slate-50 opacity-70', dot: 'bg-slate-300' },
};

export default function TableMap() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const can = useApp((s) => s.can);
  const q = useQuery({ queryKey: ['map'], queryFn: () => api.get<TableMapDto>('/map'), refetchInterval: 10_000 });
  const [opening, setOpening] = useState<MapTableDto | null>(null);
  const [area, setArea] = useState('all');
  const now = useTick();

  const clean = useMutation({
    mutationFn: (tableId: string) => api.post(`/tables/${tableId}/clean`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['map'] });
      toast(t('Đã dọn máy'));
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });

  const click = (tb: MapTableDto) => {
    if (tb.sessionId) return nav(`/session/${tb.sessionId}`);
    if (tb.status === 'free' && can('table.manage')) setOpening(tb);
  };

  const all = q.data?.areas.flatMap((a) => a.tables) ?? [];
  const count = (st: TableStatus) => all.filter((x) => x.status === st).length;

  return (
    <div className="space-y-5">
      {/* Hướng dẫn: data-tour="map-header" — bước đầu chờ sơ đồ tải xong rồi mới dò các bước có điều kiện (máy trống / đang chơi), bấm ❓ lúc đang tải không bỏ nhầm bước */}
      <div data-tour={q.data ? 'map-header' : undefined}>
        <PageHeader
          title={t('Sơ đồ máy')}
          subtitle={<Legend />}
          actions={q.data && <span className="text-sm text-slate-600">{t('{a} đang chơi · {b} trống', { a: count('playing') + count('paused'), b: count('free') })}</span>}
        />
      </div>
      {!q.data ? (
        <Loading />
      ) : q.data.areas.length === 0 ? (
        <Empty title={t('Chưa có khu vực/máy')}>{t('Vào Máy & bảng giá để khai báo, hoặc tạo dữ liệu mẫu ở Cài đặt.')}</Empty>
      ) : (
        <>
          {q.data.areas.length > 1 && (
            <Tabs
              value={q.data.areas.some((a) => a.id === area) ? area : 'all'}
              onChange={setArea}
              items={[{ id: 'all', label: t('Tất cả') }, ...q.data.areas.map((a) => ({ id: a.id, label: a.name }))]}
            />
          )}
          {q.data.areas
            .filter((a) => area === 'all' || a.id === area)
            .map((a) => (
              <div key={a.id}>
                <h3 className="mb-2 font-semibold text-slate-700">{a.name}</h3>
                <div data-tour="map-pcs" className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                  {a.tables.map((tb) => {
                    const s = STATUS[tb.status];
                    const funds = tb.stopReason === 'funds';
                    const leftMs = tb.exhaustAt != null ? Math.max(0, tb.exhaustAt - now) : null;
                    const playMs = tb.playMs + (tb.runningSince != null ? Math.max(0, now - q.data.serverNow) : 0);
                    return (
                      // Hướng dẫn: ô máy trống mang data-tour="map-pc-free", ô có khách mang data-tour="map-pc-busy"
                      <button key={tb.id} data-tour={tb.status === 'free' ? 'map-pc-free' : tb.sessionId ? 'map-pc-busy' : undefined} onClick={() => click(tb)} className={`flex min-h-32 flex-col rounded-xl border-2 p-3 text-left transition-colors ${s.box} ${tb.walletWarn || funds ? 'ring-2 ring-red-400' : ''}`}>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-slate-800">{tb.name}</span>
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />
                        </div>
                        <span className="text-xs text-slate-500">
                          {tb.typeName} · {funds ? t('Hết tiền') : t(s.label)}
                        </span>
                        {tb.status === 'locked' && tb.lockReason && (
                          <span className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                            <Wrench size={12} /> {tb.lockReason}
                          </span>
                        )}
                        {tb.sessionId ? (
                          <div className="mt-auto pt-2">
                            <div className="flex items-center gap-1 font-mono text-xl font-bold tabular-nums text-slate-900">
                              {tb.status === 'paused' && <Pause size={14} className="text-amber-600" />}
                              {fmtDuration(playMs)}
                            </div>
                            {tb.wallet ? (
                              <div className={`flex flex-wrap items-center gap-x-1 text-sm font-semibold tabular-nums ${tb.walletWarn || funds ? 'text-red-600' : 'text-emerald-700'}`}>
                                {tb.walletWarn || funds ? <AlertTriangle size={14} /> : <Wallet size={14} />}
                                {fmtVnd(tb.walletRemaining)}
                                {leftMs != null && <span className="whitespace-nowrap font-normal">· {t('còn {t}', { t: fmtDuration(leftMs, false) })}</span>}
                              </div>
                            ) : (
                              <div className="text-sm font-semibold tabular-nums">{fmtVnd(tb.timeAmount + tb.itemsTotal)}</div>
                            )}
                            <div className="truncate text-xs text-slate-500">
                              {[
                                tb.memberName,
                                tb.pending > 0 ? t('{n} món chờ', { n: tb.pending }) : '',
                                tb.deposit > 0 ? `${t('cọc')} ${fmtVnd(tb.deposit)}` : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                        ) : tb.status === 'cleaning' && can('clean.confirm') ? (
                          <Button
                            className="mt-auto"
                            size="xs"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              clean.mutate(tb.id);
                            }}
                          >
                            <Sparkles size={14} /> {t('Đã dọn xong')}
                          </Button>
                        ) : (
                          <span className="mt-auto flex items-center gap-1 pt-2 text-xs text-slate-500">
                            {tb.peakNow && <Flame size={12} className="text-red-500" />}
                            {fmtVnd(tb.priceNow)}/{t('giờ')} · {t(tb.bandNow)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
        </>
      )}
      {opening && <OpenModal table={opening} onClose={() => setOpening(null)} onOpened={(id) => nav(`/session/${id}`)} />}
    </div>
  );
}

function OpenModal({ table, onClose, onOpened }: { table: MapTableDto; onClose: () => void; onOpened: (sessionId: string) => void }) {
  const [memberId, setMemberId] = useState('');
  const [wallet, setWallet] = useState(true);
  const [find, setFind] = useState('');
  const [key, resetKey] = useStableKey();
  const members = useQuery({ queryKey: ['members', find], queryFn: () => api.get<MemberDto[]>(`/members?q=${encodeURIComponent(find)}`) });
  const found = (members.data ?? []).filter((m) => m.active);
  // Tìm ra đúng một hội viên thì chọn luôn (quẹt thẻ / gõ số điện thoại)
  const auto = find.trim() && found.length === 1 ? found[0]!.id : '';
  const picked = found.find((m) => m.id === (memberId || auto));
  const useWallet = !!picked && wallet;
  const open = useMutation({
    mutationFn: () => api.post<SessionDto>('/sessions', { tableId: table.id, clientKey: key(), guests: 1, memberId: picked?.id, wallet: useWallet }),
    onSuccess: (s) => {
      resetKey();
      onOpened(s.sessionId);
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Mở máy {name}', { name: table.name })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Hủy')}
          </Button>
          <Button onClick={() => open.mutate()} loading={open.isPending}>
            {t('Mở máy & bắt đầu tính giờ')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">
          {table.typeName} · {fmtVnd(table.priceNow)}/{t('giờ')} ({t(table.bandNow)})
        </p>
        <Field label={t('Tìm hội viên (tên, SĐT, mã thẻ)')}>
          <Input value={find} onChange={(e) => setFind(e.target.value)} autoFocus />
        </Field>
        <Field label={t('Hội viên')}>
          <Select value={picked?.id ?? ''} onChange={(e) => setMemberId(e.target.value)}>
            <option value="">{t('— Khách lẻ —')}</option>
            {(members.data ?? [])
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.phone && `· ${m.phone}`} · {fmtVnd(m.balance + m.bonusBalance)}
                </option>
              ))}
          </Select>
        </Field>
        {picked && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={wallet} onChange={(e) => setWallet(e.target.checked)} />
            <span>
              {t('Trừ giờ chơi vào số dư tài khoản')} — {t('số dư')} <b>{fmtVnd(picked.balance)}</b>
              {picked.bonusBalance > 0 && ` + ${t('khuyến mãi')} ${fmtVnd(picked.bonusBalance)}`}
              {picked.inSession && <span className="block text-red-600">{t('Hội viên đang chơi ở máy khác')}</span>}
            </span>
          </label>
        )}
      </div>
    </Modal>
  );
}

function Legend() {
  return (
    <span className="flex flex-wrap gap-3 text-xs">
      {(Object.keys(STATUS) as TableStatus[]).map((k) => (
        <span key={k} className="flex items-center gap-1">
          <span className={`h-2.5 w-2.5 rounded-full ${STATUS[k].dot}`} /> {t(STATUS[k].label)}
        </span>
      ))}
    </span>
  );
}
