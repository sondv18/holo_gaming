// SPDX-License-Identifier: GPL-3.0-or-later
// Cài đặt: thông tin quán, giao diện & ngôn ngữ, tài khoản & điều khoản.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { minToHHMM, hhmmToMin, type ShopDto } from '@gaming/shared';
import { api, download, errMsg } from '../lib/api.ts';
import { t } from '../lib/i18n.ts';
import { toast, useApp } from '../lib/store.ts';
import { OnboardingSettingsCard } from '../onboarding/index.ts';
import { Appearance } from '../components/Appearance.tsx';
import { LegalSummary } from '../components/Terms.tsx';
import { Button, Card, Field, Input, Loading, PageHeader, Select, Switch, Tabs, TimeInput } from '../components/ui.tsx';

type Tab = 'shop' | 'data' | 'appearance' | 'account';

export default function Settings() {
  const can = useApp((s) => s.can);
  const [sp, setSp] = useSearchParams();
  const items: { id: Tab; label: string }[] = [
    ...(can('settings.manage') ? [{ id: 'shop' as Tab, label: t('Quán') }] : []),
    ...(can('backup.manage') ? [{ id: 'data' as Tab, label: t('Dữ liệu & sao lưu') }] : []),
    { id: 'appearance', label: t('Giao diện & ngôn ngữ') },
    { id: 'account', label: t('Tài khoản & điều khoản') },
  ];
  const want = sp.get('tab') ?? '';
  const tab: Tab = items.find((i) => i.id === want)?.id ?? items[0]!.id;
  const setTab = (v: Tab) => setSp({ tab: v }, { replace: true });
  return (
    <div>
      <PageHeader title={t('Cài đặt')} />
      <Tabs value={tab} onChange={setTab} items={items} />
      {tab === 'shop' && <Shop />}
      {tab === 'data' && <DataTab />}
      {tab === 'appearance' && <Appearance />}
      {tab === 'account' && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="space-y-4">
            <Account />
            <OnboardingSettingsCard />
          </div>
          <Card title={t('Điều khoản sử dụng và miễn trừ trách nhiệm')}>
            <LegalSummary />
          </Card>
        </div>
      )}
    </div>
  );
}

function Shop() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['shop'], queryFn: () => api.get<ShopDto>('/shop') });
  const [f, setF] = useState<ShopDto | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (q.data) setF(q.data);
  }, [q.data]);
  if (!f) return <Loading />;
  const dirty = JSON.stringify(f) !== JSON.stringify(q.data);
  const save = async () => {
    setBusy(true);
    try {
      await api.put('/shop', f);
      await qc.invalidateQueries({ queryKey: ['shop'] });
      toast(t('Đã lưu'));
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">{t('Hiện trên giao diện và hóa đơn in.')}</p>
        <Button data-tour="settings-save" onClick={save} loading={busy} disabled={!dirty}>
          {dirty ? t('Lưu thay đổi') : t('Đã lưu')}
        </Button>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card tour="settings-shop" title={t('Thông tin quán')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Tên quán')} className="sm:col-span-2">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label={t('Địa chỉ')}>
              <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
            </Field>
            <Field label={t('Số điện thoại')}>
              <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            </Field>
            <Field label={t('Múi giờ')} hint={t('Dùng để tính ngày của đơn. Để trống: theo giờ của máy chạy phần mềm.')} className="sm:col-span-2">
              <Input value={f.timezone} placeholder="Asia/Ho_Chi_Minh" onChange={(e) => setF({ ...f, timezone: e.target.value })} />
            </Field>
          </div>
        </Card>
        <Card tour="settings-bank" title={t('Tài khoản nhận chuyển khoản')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Mã BIN ngân hàng')} hint={t('6 chữ số theo chuẩn VietQR.')}>
              <Input value={f.bankBin} onChange={(e) => setF({ ...f, bankBin: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
            </Field>
            <Field label={t('Số tài khoản')}>
              <Input value={f.bankAccountNo} onChange={(e) => setF({ ...f, bankAccountNo: e.target.value.trim() })} />
            </Field>
            <Field label={t('Tên chủ tài khoản')} className="sm:col-span-2">
              <Input value={f.bankAccountName} onChange={(e) => setF({ ...f, bankAccountName: e.target.value.toUpperCase() })} />
            </Field>
          </div>
        </Card>
        <Card tour="settings-ops" title={t('Vận hành')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Giờ mở cửa')} hint={t('Dùng tính công suất máy.')}>
              <TimeInput value={minToHHMM(f.openMin)} onChange={(v) => setF({ ...f, openMin: hhmmToMin(v) || 0 })} />
            </Field>
            <Field label={t('Giờ đóng cửa')} hint={t('Nhỏ hơn giờ mở nghĩa là qua đêm; 24:00 = nửa đêm.')}>
              <Input value={minToHHMM(f.closeMin)} onChange={(e) => { const v = hhmmToMin(e.target.value); if (!Number.isNaN(v)) setF({ ...f, closeMin: v }); }} />
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={f.requireShift} onChange={(e) => setF({ ...f, requireShift: e.target.checked })} /> {t('Bắt buộc mở ca thu ngân trước khi thu cọc / nạp tiền / thanh toán')}
            </label>
            <Field label={t('Cảnh báo sắp hết tiền (phút)')} hint={t('Máy của hội viên trừ số dư chuyển đỏ khi số dư còn đủ chơi dưới số phút này; 0 = tắt.')}>
              <Input type="number" min={0} max={240} value={f.walletWarnMinutes} onChange={(e) => setF({ ...f, walletWarnMinutes: Math.max(0, Math.round(Number(e.target.value))) })} />
            </Field>
          </div>
        </Card>
        <Card title={t('In hóa đơn')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Khổ giấy máy in nhiệt')}>
              <Select value={f.paperWidth} onChange={(e) => setF({ ...f, paperWidth: e.target.value as '80' | '58' })}>
                <option value="80">80 mm (K80)</option>
                <option value="58">58 mm (K58)</option>
              </Select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" checked={f.autoPrint} onChange={(e) => setF({ ...f, autoPrint: e.target.checked })} /> {t('Tự in hóa đơn sau khi thanh toán')}
            </label>
            <Field label={t('Lời chào cuối hóa đơn')} className="sm:col-span-2">
              <Input value={f.receiptFooter} onChange={(e) => setF({ ...f, receiptFooter: e.target.value })} />
            </Field>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Account() {
  const me = useApp((s) => s.me)!;
  const [f, setF] = useState({ current: '', next: '', next2: '' });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (f.next !== f.next2) return toast(t('Hai mật khẩu không khớp'), 'error');
    setBusy(true);
    try {
      await api.post('/auth/password', { current: f.current, next: f.next });
      setF({ current: '', next: '', next2: '' });
      toast(t('Đã đổi mật khẩu'));
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card title={t('Đổi mật khẩu · {name}', { name: `${me.fullName} (@${me.username})` })}>
      <div className="space-y-3">
        <Field label={t('Mật khẩu hiện tại')}>
          <Input type="password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" />
        </Field>
        <Field label={t('Mật khẩu mới')}>
          <Input type="password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} autoComplete="new-password" />
        </Field>
        <Field label={t('Nhập lại mật khẩu mới')}>
          <Input type="password" value={f.next2} onChange={(e) => setF({ ...f, next2: e.target.value })} autoComplete="new-password" />
        </Field>
        <Button onClick={save} loading={busy} disabled={!f.current || f.next.length < 8}>
          {t('Đổi mật khẩu')}
        </Button>
      </div>
    </Card>
  );
}

function DataTab() {
  const qc = useQueryClient();
  const backups = useQuery({ queryKey: ['backups'], queryFn: () => api.get<{ name: string; size: number; createdAt: number }[]>('/backups') });
  const [busy, setBusy] = useState('');
  const run = async (what: 'backup' | 'demo') => {
    setBusy(what);
    try {
      if (what === 'backup') {
        const r = await api.post<{ file: string }>('/backups');
        toast(t('Đã sao lưu: {f}', { f: r.file }));
        await qc.invalidateQueries({ queryKey: ['backups'] });
      } else {
        if (!confirm(t('Tạo dữ liệu mẫu (khu vực, bảng giá, máy, thực đơn, hội viên)? Chỉ làm được khi quán chưa có máy.'))) return;
        const r = await api.post<{ tables: number }>('/demo/seed');
        toast(t('Đã tạo {n} máy mẫu', { n: r.tables }));
        await qc.invalidateQueries();
      }
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy('');
    }
  };
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card title={t('Sao lưu')} actions={<Button size="sm" onClick={() => void run('backup')} loading={busy === 'backup'}>{t('Sao lưu ngay')}</Button>}>
        <p className="mb-2 text-sm text-slate-500">{t('Tự sao lưu mỗi ngày, trước khi nâng cấp và khi thoát. Bản sao nằm trong thư mục dữ liệu / backups.')}</p>
        {!backups.data ? <Loading /> : (
          <ul className="max-h-72 space-y-1 overflow-y-auto text-sm">
            {backups.data.map((b) => <li key={b.name} className="flex justify-between gap-2"><span className="truncate font-mono text-xs">{b.name}</span><span className="text-xs text-slate-500">{Math.round(b.size / 1024)} KB</span></li>)}
          </ul>
        )}
      </Card>
      <OrdersExcelCard />
      <Card title={t('Dữ liệu mẫu')}>
        <p className="mb-3 text-sm text-slate-500">{t('Dùng thử nhanh: tạo 2 khu vực, 3 bảng giá (thường / cao điểm), 11 máy, thực đơn, đồ cho thuê và 2 hội viên.')}</p>
        <Button variant="outline" onClick={() => void run('demo')} loading={busy === 'demo'}>{t('Tạo dữ liệu mẫu')}</Button>
      </Card>
    </div>
  );
}

/** Excel đơn hàng hằng ngày: tùy chọn sao lưu (mặc định bật), danh sách 5 file gần nhất và nút tải về. */
function OrdersExcelCard() {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const xl = useQuery({
    queryKey: ['orders-excel'],
    queryFn: () => api.get<{ enabled: boolean; keep: number; items: { name: string; size: number; createdAt: number }[] }>('/backups/orders-excel'),
  });
  const save = async (on: boolean) => {
    try {
      await api.put('/backups/orders-excel', { enabled: on });
      toast(on ? t('Đã bật xuất Excel đơn hàng hằng ngày') : t('Đã tắt xuất Excel đơn hàng hằng ngày'));
      await qc.invalidateQueries({ queryKey: ['orders-excel'] });
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };
  const keep = xl.data?.keep ?? 5;
  return (
    <Card title={t('Excel đơn hàng hằng ngày')}>
      <div className="space-y-3 text-sm" data-tour="orders-excel">
        {!xl.data ? (
          <Loading />
        ) : can('settings.manage') ? (
          <div className="flex items-start gap-3">
            <Switch checked={xl.data.enabled} onChange={(v) => void save(v)} label={t('Xuất Excel danh sách đơn hàng mỗi ngày')} />
            <div>
              <div className="font-medium">{t('Xuất Excel danh sách đơn hàng mỗi ngày')}</div>
              <p className="text-slate-500">
                {t('Sau mỗi ngày bán, tự lưu file Excel các đơn của ngày đó cạnh bản sao lưu. Giữ {n} bản gần nhất. Mở được bằng Excel hoặc Google Sheets mà không cần phần mềm.', { n: keep })}
              </p>
            </div>
          </div>
        ) : (
          <div>{xl.data.enabled ? t('Đang bật: tự lưu Excel đơn hàng mỗi ngày, giữ {n} bản gần nhất.', { n: keep }) : t('Đang tắt')}</div>
        )}
        {xl.data && xl.data.items.length > 0 ? (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {xl.data.items.map((f) => (
              <li key={f.name} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="font-mono text-xs">{f.name}</span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-slate-500">{Math.max(1, Math.round(f.size / 1024))} KB</span>
                  <Button size="sm" variant="outline" onClick={() => void download(`/backups/orders-excel/${encodeURIComponent(f.name)}/download`, f.name).catch((e) => toast(errMsg(e), 'error'))}>
                    {t('Tải về')}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : xl.data ? (
          <div className="text-slate-500">{t('Chưa có file nào. File của một ngày được tạo sau khi ngày đó kết thúc (ngày không có đơn thì không tạo file).')}</div>
        ) : null}
      </div>
    </Card>
  );
}
