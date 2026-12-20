// SPDX-License-Identifier: GPL-3.0-or-later
// Báo cáo theo khoảng ngày: doanh thu giờ / đồ / thuê thiết bị, công suất máy, giờ chơi theo giờ trong
// ngày và cấu hình máy, món bán chạy, ca thu ngân; xuất Excel.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { fmtDuration, type ReportDto } from '@gaming/shared';
import { api, download, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDate, fmtVnd, todayIso } from '../lib/format.ts';
import { toast } from '../lib/store.ts';
import { Button, Card, Empty, Input, Loading, PageHeader } from '../components/ui.tsx';

function monthStart(): string {
  return todayIso().slice(0, 8) + '01';
}

export default function Reports() {
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayIso());
  const q = useQuery({ queryKey: ['report', from, to], queryFn: () => api.get<ReportDto>(`/reports?from=${from}&to=${to}`) });
  const [busy, setBusy] = useState(false);
  const exportXlsx = async () => {
    setBusy(true);
    try {
      await download(`/reports/export?from=${from}&to=${to}`, `bao-cao-gaming_${from}_${to}.xlsx`);
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  const r = q.data;
  const maxHour = Math.max(1, ...(r?.playByHour.map((h) => h.playMs) ?? [1]));
  return (
    <div className="space-y-4">
      <PageHeader
        title={t('Báo cáo')}
        actions={
          <>
            {/* Hướng dẫn: data-tour="reports-filter" — bước đầu chờ số liệu tải xong, các thẻ số liệu (bước tùy chọn) đã có khi dò bước */}
            <div data-tour={r ? 'reports-filter' : undefined} className="flex flex-wrap gap-2">
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
            </div>
            <Button data-tour="reports-export" variant="outline" onClick={() => void exportXlsx()} loading={busy}><Download size={16} /> {t('Xuất Excel')}</Button>
          </>
        }
      />
      {!r ? <Loading /> : (
        <>
          <div data-tour="reports-stats" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label={t('Tổng thu')} value={fmtVnd(r.revenue.total)} sub={t('{n} hóa đơn', { n: r.revenue.invoices })} />
            <Stat label={t('Tiền giờ')} value={fmtVnd(r.revenue.time)} sub={`${t('Trừ số dư')}: ${fmtVnd(r.revenue.wallet)}`} />
            <Stat label={t('Đồ ăn uống')} value={fmtVnd(r.revenue.items)} sub={`${t('Thuê thiết bị')}: ${fmtVnd(r.revenue.rental)}`} />
            <Stat label={t('Giảm giá & ưu đãi')} value={fmtVnd(r.revenue.discount + r.revenue.memberDiscount)} sub={r.revenue.adjust ? `${t('Điều chỉnh')}: ${fmtVnd(r.revenue.adjust)}` : undefined} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card tour="reports-pcs" title={t('Công suất máy')}>
              {r.utilization.length === 0 ? <Empty title={t('Chưa có máy')} /> : (
                <div className="space-y-2 text-sm">
                  {r.utilization.map((u) => (
                    <div key={u.tableId}>
                      <div className="flex justify-between"><span>{u.tableName} <span className="text-slate-400">· {u.typeName}</span></span><span className="tabular-nums">{fmtDuration(u.playMs, false)} · {u.pct}%</span></div>
                      <div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-brand-500" style={{ width: `${Math.min(100, u.pct)}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title={t('Giờ chơi theo khung giờ')}>
              <div className="flex h-40 gap-0.5">
                {r.playByHour.map((h) => (
                  <div key={h.hour} className="flex flex-1 flex-col items-center" title={`${h.hour}:00 · ${fmtDuration(h.playMs, false)}`}>
                    <div className="flex w-full flex-1 items-end"><div className="w-full rounded-t bg-brand-500" style={{ height: `${(h.playMs / maxHour) * 100}%` }} /></div>
                    <span className="mt-1 text-[10px] text-slate-400">{h.hour % 3 === 0 ? h.hour : ''}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1 text-sm">
                {r.playByType.map((x) => (
                  <div key={x.typeName} className="flex justify-between"><span>{x.typeName}</span><span className="tabular-nums">{fmtDuration(x.playMs, false)} · {fmtVnd(x.amount)}</span></div>
                ))}
              </div>
            </Card>
            <Card title={t('Doanh thu theo ngày')}>
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500"><tr><th className="py-1">{t('Ngày')}</th><th className="text-right">{t('Tiền giờ')}</th><th className="text-right">{t('Đồ ăn uống')}</th><th className="text-right">{t('Tổng thu')}</th></tr></thead>
                <tbody>
                  {r.byDay.filter((d) => d.total !== 0).map((d) => (
                    <tr key={d.day} className="border-t border-slate-100"><td className="py-1">{fmtDate(d.day)}</td><td className="text-right tabular-nums">{fmtVnd(d.time)}</td><td className="text-right tabular-nums">{fmtVnd(d.items)}</td><td className="text-right font-semibold tabular-nums">{fmtVnd(d.total)}</td></tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Card title={t('Món bán chạy')}>
              {r.topItems.length === 0 ? <Empty title={t('Chưa có')} /> : (
                <div className="space-y-1 text-sm">
                  {r.topItems.map((x) => <div key={x.name} className="flex justify-between"><span>{x.name} <span className="text-slate-400">× {x.qty}</span></span><span className="tabular-nums">{fmtVnd(x.amount)}</span></div>)}
                </div>
              )}
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card tour="reports-wallet" title={t('Tài khoản hội viên')}>
              <div className="space-y-1 text-sm">
                {(
                  [
                    ['Nạp tiền', r.wallet.topup],
                    ['Tặng khuyến mãi', r.wallet.bonus],
                    ['Trừ khi chơi', r.wallet.spend],
                    ['Hoàn số dư', r.wallet.refund],
                    ['Bù giờ', r.wallet.comp],
                    ['Điều chỉnh', r.wallet.adjust],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between"><span>{t(k)}</span><span className="tabular-nums">{fmtVnd(v)}</span></div>
                ))}
                <div className="flex justify-between border-t border-slate-100 pt-1 font-semibold"><span>{t('Số dư hội viên đang giữ')}</span><span className="tabular-nums">{fmtVnd(r.wallet.outstanding)}</span></div>
              </div>
            </Card>
            <Card title={t('Khách quen')}>
              {r.regulars.length === 0 ? <Empty title={t('Chưa có')} /> : (
                <table className="w-full text-sm">
                  <thead className="text-left text-slate-500"><tr><th className="py-1">{t('Hội viên')}</th><th className="text-right">{t('Lượt chơi')}</th><th className="text-right">{t('Giờ chơi')}</th><th className="text-right">{t('Tiền chi')}</th><th className="text-right">{t('Tiền nạp')}</th></tr></thead>
                  <tbody>
                    {r.regulars.map((m) => (
                      <tr key={m.memberId} className="border-t border-slate-100"><td className="py-1">{m.name}</td><td className="text-right">{m.visits}</td><td className="text-right tabular-nums">{fmtDuration(m.playMs, false)}</td><td className="text-right tabular-nums">{fmtVnd(m.spent)}</td><td className="text-right tabular-nums">{fmtVnd(m.topup)}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
          </div>
          <Card title={t('Ca thu ngân')}>
            {r.shifts.length === 0 ? <Empty title={t('Không có ca')} /> : (
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500"><tr><th className="py-1">{t('Thu ngân')}</th><th className="text-right">{t('Tiền mặt phải có')}</th><th className="text-right">{t('Đếm được')}</th><th className="text-right">{t('Chênh lệch')}</th></tr></thead>
                <tbody>
                  {r.shifts.map((s) => <tr key={s.id} className="border-t border-slate-100"><td className="py-1">{s.userName}</td><td className="text-right tabular-nums">{fmtVnd(s.expectedCash)}</td><td className="text-right tabular-nums">{s.countedCash == null ? t('Đang mở') : fmtVnd(s.countedCash)}</td><td className="text-right tabular-nums">{s.diff == null ? '' : fmtVnd(s.diff)}</td></tr>)}
                </tbody>
              </table>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900">{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
