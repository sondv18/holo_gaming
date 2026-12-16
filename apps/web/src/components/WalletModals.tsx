// SPDX-License-Identifier: GPL-3.0-or-later
// Hộp thoại tài khoản hội viên có số dư: nạp tiền (khuyến mãi tự áp), hoàn số dư, điều chỉnh, bù giờ máy lỗi.
// Mọi thao tác mang clientKey (useStableKey) để gửi lại an toàn khi mất mạng (BR-K04).
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PAY_METHOD_LABELS, PAY_METHODS, type MemberDto, type PayMethod, type PromoDto } from '@gaming/shared';
import { api, errMsg } from '../lib/api.ts';
import { useStableKey } from '../lib/live.ts';
import { t } from '../lib/i18n.ts';
import { fmtVnd } from '../lib/format.ts';
import { toast } from '../lib/store.ts';
import { Button, Field, Input, Modal, Select } from './ui.tsx';

type Who = Pick<MemberDto, 'id' | 'name' | 'balance' | 'bonusBalance'>;

function useWalletDone(onDone: () => void) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ['members'] });
    void qc.invalidateQueries({ queryKey: ['wallet-txns'] });
    void qc.invalidateQueries({ queryKey: ['map'] });
    void qc.invalidateQueries({ queryKey: ['order'] });
    void qc.invalidateQueries({ queryKey: ['shift'] });
    onDone();
  };
}

/** Khuyến mãi áp cho số nạp — cùng quy tắc với máy chủ (BR-W02), chỉ để xem trước. */
function previewBonus(promos: PromoDto[], amount: number): { name: string; bonus: number } | null {
  const p = promos.filter((x) => x.active && x.minAmount <= amount).sort((a, b) => b.minAmount - a.minAmount || b.bonusFixed + b.bonusPct - (a.bonusFixed + a.bonusPct))[0];
  if (!p) return null;
  const bonus = p.bonusFixed + Math.floor((amount * p.bonusPct) / 100);
  return bonus > 0 ? { name: p.name, bonus } : null;
}

export function TopupModal({ member, onClose }: { member: Who; onClose: () => void }) {
  const [amount, setAmount] = useState(50_000);
  const [method, setMethod] = useState<PayMethod>('cash');
  const [note, setNote] = useState('');
  const [key, resetKey] = useStableKey();
  const promos = useQuery({ queryKey: ['promos'], queryFn: () => api.get<PromoDto[]>('/promos') });
  const done = useWalletDone(onClose);
  const bonus = previewBonus(promos.data ?? [], amount);
  const m = useMutation({
    mutationFn: () => api.post<{ bonus: number }>('/wallet/topup', { memberId: member.id, clientKey: key(), amount, method, note }),
    onSuccess: (r) => {
      resetKey();
      toast(r.bonus ? t('Đã nạp {a}, tặng {b}', { a: fmtVnd(amount), b: fmtVnd(r.bonus) }) : t('Đã nạp {a}', { a: fmtVnd(amount) }));
      done();
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Nạp tiền · {name}', { name: member.name })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Hủy')}
          </Button>
          <Button onClick={() => m.mutate()} loading={m.isPending} disabled={amount <= 0}>
            {t('Nạp {v}', { v: fmtVnd(amount) })}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">
          {t('Số dư')}: <b>{fmtVnd(member.balance)}</b> · {t('Khuyến mãi')}: <b>{fmtVnd(member.bonusBalance)}</b>
        </p>
        <div className="flex flex-wrap gap-2">
          {[20_000, 50_000, 100_000, 200_000, 500_000].map((v) => (
            <Button key={v} size="xs" variant={amount === v ? 'primary' : 'outline'} onClick={() => setAmount(v)}>
              {fmtVnd(v)}
            </Button>
          ))}
        </div>
        <Field label={t('Số tiền nạp')}>
          <Input type="number" min={0} step={10_000} value={amount} onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value))))} autoFocus />
        </Field>
        {bonus && <p className="rounded-md bg-emerald-50 p-2 text-sm text-emerald-700">{t('Khuyến mãi "{name}": tặng {v}', { name: bonus.name, v: fmtVnd(bonus.bonus) })}</p>}
        <Field label={t('Hình thức')}>
          <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
            {PAY_METHODS.map((x) => (
              <option key={x} value={x}>
                {t(PAY_METHOD_LABELS[x])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Ghi chú')}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

export function RefundModal({ member, onClose }: { member: Who; onClose: () => void }) {
  const [amount, setAmount] = useState(member.balance);
  const [method, setMethod] = useState<PayMethod>('cash');
  const [reason, setReason] = useState('');
  const [key, resetKey] = useStableKey();
  const done = useWalletDone(onClose);
  const m = useMutation({
    mutationFn: () => api.post('/wallet/refund', { memberId: member.id, clientKey: key(), amount, method, reason }),
    onSuccess: () => {
      resetKey();
      toast(t('Đã hoàn {a}', { a: fmtVnd(amount) }));
      done();
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Hoàn số dư · {name}', { name: member.name })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Hủy')}
          </Button>
          <Button variant="danger" onClick={() => m.mutate()} loading={m.isPending} disabled={amount <= 0 || amount > member.balance || reason.trim().length < 3}>
            {t('Hoàn {v}', { v: fmtVnd(amount) })}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">{t('Chỉ hoàn số dư chính (tiền khách đã nạp); số dư khuyến mãi không hoàn. Tiền chi ra trừ vào ca thu ngân.')}</p>
        <Field label={t('Số tiền hoàn (tối đa {v})', { v: fmtVnd(member.balance) })}>
          <Input type="number" min={0} max={member.balance} value={amount} onChange={(e) => setAmount(Math.max(0, Math.round(Number(e.target.value))))} />
        </Field>
        <Field label={t('Hình thức')}>
          <Select value={method} onChange={(e) => setMethod(e.target.value as PayMethod)}>
            {PAY_METHODS.map((x) => (
              <option key={x} value={x}>
                {t(PAY_METHOD_LABELS[x])}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Lý do (bắt buộc)')}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

export function AdjustWalletModal({ member, onClose }: { member: Who; onClose: () => void }) {
  const [amount, setAmount] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [reason, setReason] = useState('');
  const [key, resetKey] = useStableKey();
  const done = useWalletDone(onClose);
  const m = useMutation({
    mutationFn: () => api.post('/wallet/adjust', { memberId: member.id, clientKey: key(), amount, bonus, reason }),
    onSuccess: () => {
      resetKey();
      toast(t('Đã điều chỉnh số dư'));
      done();
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Điều chỉnh số dư · {name}', { name: member.name })}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Hủy')}
          </Button>
          <Button onClick={() => m.mutate()} loading={m.isPending} disabled={(!amount && !bonus) || reason.trim().length < 3}>
            {t('Lưu điều chỉnh')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-amber-700">{t('Điều chỉnh không kèm tiền thật (sửa nhập sai). Số âm để trừ. Lưu người, lúc, lý do.')}</p>
        <Field label={t('Số dư chính (+/−)')}>
          <Input type="number" value={amount} onChange={(e) => setAmount(Math.round(Number(e.target.value)))} />
        </Field>
        <Field label={t('Số dư khuyến mãi (+/−)')}>
          <Input type="number" value={bonus} onChange={(e) => setBonus(Math.round(Number(e.target.value)))} />
        </Field>
        <Field label={t('Lý do (bắt buộc)')}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

export function CompModal({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const [minutes, setMinutes] = useState(15);
  const [reason, setReason] = useState('');
  const [key, resetKey] = useStableKey();
  const done = useWalletDone(onClose);
  const m = useMutation({
    mutationFn: () => api.post<{ amount: number }>(`/sessions/${sessionId}/comp`, { clientKey: key(), minutes, reason }),
    onSuccess: (r) => {
      resetKey();
      toast(t('Đã bù {v} vào số dư khuyến mãi', { v: fmtVnd(r.amount) }));
      done();
    },
    onError: (e) => toast(errMsg(e), 'error'),
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={t('Bù giờ (máy lỗi)')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Hủy')}
          </Button>
          <Button onClick={() => m.mutate()} loading={m.isPending} disabled={minutes <= 0 || reason.trim().length < 3}>
            {t('Bù giờ')}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600">{t('Số phút được quy ra tiền theo giá giờ hiện tại của máy và cộng vào số dư khuyến mãi của hội viên. Máy lỗi: chuyển khách sang máy khác rồi khóa máy lỗi ở Máy & bảng giá.')}</p>
        <Field label={t('Số phút bù')}>
          <Input type="number" min={1} max={600} value={minutes} onChange={(e) => setMinutes(Math.max(1, Math.round(Number(e.target.value))))} />
        </Field>
        <Field label={t('Lý do (bắt buộc)')}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('máy treo, mất mạng…')} />
        </Field>
      </div>
    </Modal>
  );
}
