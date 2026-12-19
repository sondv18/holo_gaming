// SPDX-License-Identifier: GPL-3.0-or-later
// Hội viên + TÀI KHOẢN CÓ SỐ DƯ: tìm theo tên / số điện thoại / mã thẻ, ưu đãi %, số dư chính + khuyến
// mãi; nạp tiền (khuyến mãi tự áp), hoàn số dư, điều chỉnh; sổ giao dịch số dư (lọc, xuất Excel);
// chương trình khuyến mãi nạp. Quy tắc: docs/02-dac-ta.md mục 5 (BR-W..).
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus } from 'lucide-react';
import type { MemberDto, PromoDto, WalletKind, WalletTxnDto } from '@gaming/shared';
import { api, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { fmtDateTime, fmtVnd } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { Badge, Button, Card, Empty, Field, Input, Loading, Modal, PageHeader, Select, Tabs } from '../components/ui.tsx';
import { AdjustWalletModal, RefundModal, TopupModal } from '../components/WalletModals.tsx';

type Form = Omit<MemberDto, 'id' | 'visits' | 'createdAt' | 'balance' | 'bonusBalance' | 'inSession'> & { id: string | null };
const empty = (): Form => ({ id: null, name: '', phone: '', code: '', timeDiscountPct: 0, itemDiscountPct: 0, note: '', active: true });

const KIND: Record<WalletKind, { label: string; color: string }> = {
  topup: { label: 'Nạp tiền', color: 'emerald' },
  spend: { label: 'Trừ khi chơi', color: 'blue' },
  refund: { label: 'Hoàn số dư', color: 'red' },
  adjust: { label: 'Điều chỉnh', color: 'amber' },
  comp: { label: 'Bù giờ', color: 'violet' },
};

export default function Members() {
  const [tab, setTab] = useState<'members' | 'txns' | 'promos'>('members');
  return (
    <div className="space-y-4">
      <PageHeader title={t('Hội viên & số dư')} />
      <Tabs
        tour="members-tabs"
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        items={[
          { id: 'members', label: t('Hội viên') },
          { id: 'txns', label: t('Giao dịch số dư') },
          { id: 'promos', label: t('Khuyến mãi nạp') },
        ]}
      />
      {tab === 'members' && <MemberList />}
      {tab === 'txns' && <TxnList memberId="" />}
      {tab === 'promos' && <Promos />}
    </div>
  );
}

function MemberList() {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const [q, setQ] = useState('');
  const list = useQuery({ queryKey: ['members', q], queryFn: () => api.get<MemberDto[]>(`/members?q=${encodeURIComponent(q)}`) });
  const [f, setF] = useState<Form | null>(null);
  const [act, setAct] = useState<{ kind: 'topup' | 'refund' | 'adjust' | 'history'; m: MemberDto } | null>(null);
  const save = useMutation({
    mutationFn: (x: Form) => (x.id ? api.put(`/members/${x.id}`, x) : api.post('/members', x)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['members'] });
      setF(null);
      toast(t('Đã lưu'));
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Card tour="members-list">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Input placeholder={t('Tìm tên, số điện thoại, mã…')} value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
        {can('member.manage') && (
          <Button data-tour="members-add" onClick={() => setF(empty())}>
            <Plus size={16} /> {t('Thêm hội viên')}
          </Button>
        )}
      </div>
      {!list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty title={t('Chưa có hội viên')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-2">{t('Tên')}</th>
                <th>{t('Điện thoại')}</th>
                <th>{t('Mã')}</th>
                <th className="text-right">{t('Số dư')}</th>
                <th className="text-right">{t('Khuyến mãi')}</th>
                <th>{t('Ưu đãi giờ')}</th>
                <th>{t('Ưu đãi đồ')}</th>
                <th>{t('Lượt chơi')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.data.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="py-2 font-medium">
                    {m.name} {!m.active && <Badge>{t('Ngừng')}</Badge>} {m.inSession && <Badge color="emerald">{t('Đang chơi')}</Badge>}
                  </td>
                  <td>{m.phone}</td>
                  <td>{m.code}</td>
                  <td className="text-right font-semibold tabular-nums">{fmtVnd(m.balance)}</td>
                  <td className="text-right tabular-nums text-emerald-700">{fmtVnd(m.bonusBalance)}</td>
                  <td>{m.timeDiscountPct}%</td>
                  <td>{m.itemDiscountPct}%</td>
                  <td>{m.visits}</td>
                  <td className="whitespace-nowrap text-right">
                    <div className="flex justify-end gap-1">
                      {can('wallet.topup') && m.active && (
                        <Button size="xs" onClick={() => setAct({ kind: 'topup', m })}>
                          {t('Nạp')}
                        </Button>
                      )}
                      <Button size="xs" variant="outline" onClick={() => setAct({ kind: 'history', m })}>
                        {t('Lịch sử')}
                      </Button>
                      {can('wallet.refund') && m.balance > 0 && (
                        <Button size="xs" variant="outline" onClick={() => setAct({ kind: 'refund', m })}>
                          {t('Hoàn')}
                        </Button>
                      )}
                      {can('wallet.adjust') && (
                        <Button size="xs" variant="outline" onClick={() => setAct({ kind: 'adjust', m })}>
                          {t('Điều chỉnh')}
                        </Button>
                      )}
                      {can('member.manage') && (
                        <Button size="xs" variant="ghost" onClick={() => setF({ ...m })}>
                          {t('Sửa')}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {act?.kind === 'topup' && <TopupModal member={act.m} onClose={() => setAct(null)} />}
      {act?.kind === 'refund' && <RefundModal member={act.m} onClose={() => setAct(null)} />}
      {act?.kind === 'adjust' && <AdjustWalletModal member={act.m} onClose={() => setAct(null)} />}
      {act?.kind === 'history' && (
        <Modal open onClose={() => setAct(null)} title={t('Lịch sử số dư · {name}', { name: act.m.name })} footer={<Button variant="ghost" onClick={() => setAct(null)}>{t('Đóng')}</Button>}>
          <TxnList memberId={act.m.id} compact />
        </Modal>
      )}
      {f && (
        <Modal
          open
          onClose={() => setF(null)}
          title={f.id ? t('Sửa hội viên') : t('Thêm hội viên')}
          footer={
            <>
              <Button variant="ghost" onClick={() => setF(null)}>
                {t('Hủy')}
              </Button>
              <Button onClick={() => save.mutate(f)} loading={save.isPending} disabled={!f.name}>
                {t('Lưu')}
              </Button>
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Tên')} className="sm:col-span-2">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label={t('Điện thoại')}>
              <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            </Field>
            <Field label={t('Mã thẻ')}>
              <Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
            </Field>
            <Field label={t('Giảm tiền giờ (%)')}>
              <Input type="number" min={0} max={100} value={f.timeDiscountPct} onChange={(e) => setF({ ...f, timeDiscountPct: Number(e.target.value) })} />
            </Field>
            <Field label={t('Giảm tiền đồ (%)')}>
              <Input type="number" min={0} max={100} value={f.itemDiscountPct} onChange={(e) => setF({ ...f, itemDiscountPct: Number(e.target.value) })} />
            </Field>
            <Field label={t('Ghi chú')} className="sm:col-span-2">
              <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> {t('Đang hoạt động')}
            </label>
          </div>
        </Modal>
      )}
    </Card>
  );
}

function TxnList({ memberId, compact }: { memberId: string; compact?: boolean }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<WalletKind | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const qs = new URLSearchParams({ memberId, q, kind, from, to }).toString();
  const list = useQuery({ queryKey: ['wallet-txns', qs], queryFn: () => api.get<WalletTxnDto[]>(`/wallet/txns?${qs}`) });
  const exportCsv = () => {
    const rows = list.data ?? [];
    const head = [t('Thời điểm'), t('Hội viên'), t('Loại'), t('Số dư chính'), t('Khuyến mãi'), t('Tiền thật'), t('Hình thức'), t('Số dư sau'), t('Phiên'), t('Hóa đơn'), t('Ghi chú'), t('Người làm')];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [head, ...rows.map((r) => [new Date(r.createdAt).toISOString(), r.memberName, t(KIND[r.kind].label), r.amount, r.bonus, r.cashAmount, r.method, r.balanceAfter + r.bonusAfter, r.sessionCode, r.invoiceCode, r.promoName || r.note, r.userName])].map((r) => r.map(esc).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'giao-dich-so-du.csv';
    a.click();
  };
  const body = (
    <>
      {!compact && (
        <div className="mb-3 flex flex-wrap items-end gap-2">
          <Field label={t('Hội viên')}>
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Tìm tên, số điện thoại, mã…')} />
          </Field>
          <Field label={t('Loại')}>
            <Select value={kind} onChange={(e) => setKind(e.target.value as WalletKind | '')}>
              <option value="">{t('Tất cả')}</option>
              {(Object.keys(KIND) as WalletKind[]).map((k) => (
                <option key={k} value={k}>
                  {t(KIND[k].label)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('Từ ngày')}>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={t('Đến ngày')}>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <Button variant="outline" onClick={exportCsv}>
            <Download size={16} /> {t('Xuất CSV (mở bằng Excel)')}
          </Button>
        </div>
      )}
      {!list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty title={t('Chưa có giao dịch')} />
      ) : (
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-2">{t('Thời điểm')}</th>
                {!compact && <th>{t('Hội viên')}</th>}
                <th>{t('Loại')}</th>
                <th className="text-right">{t('Số dư chính')}</th>
                <th className="text-right">{t('Khuyến mãi')}</th>
                <th className="text-right">{t('Còn lại')}</th>
                <th className="pl-6">{t('Ghi chú')}</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="py-1.5 whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                  {!compact && <td>{r.memberName}</td>}
                  <td>
                    <Badge color={KIND[r.kind].color}>{t(KIND[r.kind].label)}</Badge>
                  </td>
                  <td className={`text-right tabular-nums ${r.amount < 0 ? 'text-red-600' : ''}`}>{r.amount ? fmtVnd(r.amount) : ''}</td>
                  <td className={`text-right tabular-nums ${r.bonus < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{r.bonus ? fmtVnd(r.bonus) : ''}</td>
                  <td className="text-right tabular-nums">{fmtVnd(r.balanceAfter + r.bonusAfter)}</td>
                  <td className="pl-6 text-xs text-slate-500">
                    {[r.promoName, r.invoiceCode, r.note, r.userName].filter(Boolean).join(' · ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
  return compact ? body : <Card>{body}</Card>;
}

function Promos() {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const list = useQuery({ queryKey: ['promos'], queryFn: () => api.get<PromoDto[]>('/promos') });
  const [f, setF] = useState<(Omit<PromoDto, 'id'> & { id: string | null }) | null>(null);
  const save = useMutation({
    mutationFn: (x: NonNullable<typeof f>) => (x.id ? api.put(`/promos/${x.id}`, x) : api.post('/promos', x)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['promos'] });
      setF(null);
      toast(t('Đã lưu'));
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-600">{t('Mỗi lần nạp áp một chương trình: chương trình đang bật có mức nạp tối thiểu cao nhất mà số nạp đạt tới. Tiền tặng vào số dư khuyến mãi (không hoàn).')}</p>
        {can('promo.manage') && (
          <Button onClick={() => setF({ id: null, name: '', minAmount: 100_000, bonusPct: 10, bonusFixed: 0, active: true })}>
            <Plus size={16} /> {t('Thêm khuyến mãi')}
          </Button>
        )}
      </div>
      {!list.data ? (
        <Loading />
      ) : list.data.length === 0 ? (
        <Empty title={t('Chưa có khuyến mãi nạp')} />
      ) : (
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-2">{t('Tên')}</th>
              <th className="text-right">{t('Nạp từ')}</th>
              <th className="text-right">{t('Tặng %')}</th>
              <th className="text-right">{t('Tặng thêm')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data.map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="py-2 font-medium">
                  {p.name} {!p.active && <Badge>{t('Ngừng')}</Badge>}
                </td>
                <td className="text-right tabular-nums">{fmtVnd(p.minAmount)}</td>
                <td className="text-right">{p.bonusPct}%</td>
                <td className="text-right tabular-nums">{fmtVnd(p.bonusFixed)}</td>
                <td className="text-right">
                  {can('promo.manage') && (
                    <Button size="xs" variant="outline" onClick={() => setF({ ...p })}>
                      {t('Sửa')}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {f && (
        <Modal
          open
          onClose={() => setF(null)}
          title={f.id ? t('Sửa khuyến mãi') : t('Thêm khuyến mãi')}
          footer={
            <>
              <Button variant="ghost" onClick={() => setF(null)}>
                {t('Hủy')}
              </Button>
              <Button onClick={() => save.mutate(f)} loading={save.isPending} disabled={!f.name}>
                {t('Lưu')}
              </Button>
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Tên')} className="sm:col-span-2">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label={t('Nạp từ (đồng)')}>
              <Input type="number" min={0} value={f.minAmount} onChange={(e) => setF({ ...f, minAmount: Math.max(0, Math.round(Number(e.target.value))) })} />
            </Field>
            <Field label={t('Tặng % số nạp')}>
              <Input type="number" min={0} max={100} value={f.bonusPct} onChange={(e) => setF({ ...f, bonusPct: Math.round(Number(e.target.value)) })} />
            </Field>
            <Field label={t('Tặng thêm (đồng)')}>
              <Input type="number" min={0} value={f.bonusFixed} onChange={(e) => setF({ ...f, bonusFixed: Math.max(0, Math.round(Number(e.target.value))) })} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> {t('Đang áp dụng')}
            </label>
          </div>
        </Modal>
      )}
    </Card>
  );
}
