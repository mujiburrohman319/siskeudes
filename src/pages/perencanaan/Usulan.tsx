// Daftar Usulan RKP Desa (DU-RKP): usulan musyawarah dusun/desa yang diseleksi lalu dimasukkan ke RKP.
import { CheckOutlined, CloseOutlined } from '@ant-design/icons';
import { App, Button, Input, Modal, Space, Tag } from 'antd';
import { useState } from 'react';
import { CrudPage } from '../../components/CrudPage';
import { KegiatanSelect, SumberDanaSelect, Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { sum, uid } from '../../lib/format';
import { taCol, taDoc } from '../../lib/paths';
import { store } from '../../lib/store';
import type { AsalUsulan, StatusUsulan, UsulanRkp } from '../../lib/types';

const ASAL: Record<AsalUsulan, string> = { MUSDUS: 'Musyawarah Dusun', MUSDES: 'Musyawarah Desa', RPJM: 'RPJM Desa', LAINNYA: 'Lainnya' };
const WARNA: Record<StatusUsulan, string> = { USULAN: 'blue', DITERIMA: 'green', DITOLAK: 'red' };

/** Usulan yang tersimpan sebelum status bawaan ikut dicatat dianggap masih berupa usulan. */
const statusUsulan = (u: UsulanRkp): StatusUsulan => u.status ?? 'USULAN';

export default function UsulanPage() {
  const { ctx, ta, kegiatanMap, hak, readOnly } = useApp();
  const aksi = useAksi();
  const { message } = App.useApp();
  const [tolak, setTolak] = useState<UsulanRkp | null>(null);
  const [alasan, setAlasan] = useState('');
  if (!ctx) return null;
  const ro = readOnly || !hak('usulan', 'ubah');

  const terima = (u: UsulanRkp) => aksi(async () => {
    if (!u.kdKeg) throw new Error('Pilih kode kegiatan pada usulan sebelum dimasukkan ke RKP.');
    const rkpId = uid('k');
    await store.write([
      { type: 'set', path: taDoc(ctx, 'rkp', rkpId), data: { usulanId: u.id, jenis: 'KEGIATAN', kdKeg: u.kdKeg, uraian: u.uraian, lokasi: u.lokasi, volume: u.volume, sasaran: u.sasaran, biaya: u.biaya, sumberDana: u.sumberDana, pola: 'SWAKELOLA', prioritas: u.prioritas ?? 1 } },
      { type: 'set', path: taDoc(ctx, 'usulan', u.id), data: { status: 'DITERIMA', rkpId, alasan: null }, merge: true },
    ]);
    message.success('Usulan dimasukkan ke RKP Desa');
  });

  const batal = (u: UsulanRkp) => aksi(async () => {
    await store.write([
      ...(u.rkpId ? [{ type: 'delete' as const, path: taDoc(ctx, 'rkp', u.rkpId) }] : []),
      { type: 'set', path: taDoc(ctx, 'usulan', u.id), data: { status: 'USULAN', rkpId: null, alasan: null }, merge: true },
    ]);
  }, 'Usulan dikembalikan');

  return (
    <>
      <CrudPage<UsulanRkp> title={`Daftar Usulan RKP Desa (DU-RKP) TA ${ta}`} menuKey="usulan" col={taCol(ctx, 'usulan')} modalWidth={760}
        deskripsi="Catat usulan dari musyawarah dusun dan musyawarah desa, beri prioritas, lalu terima untuk memasukkannya ke RKP Desa. Kegiatan APBDes ditarik dari RKP (menu Kegiatan › Ambil dari RKPDes)."
        defaults={{ asal: 'MUSDUS', status: 'USULAN', prioritas: 1 }}
        sort={(a, b) => (a.prioritas ?? 99) - (b.prioritas ?? 99) || a.uraian.localeCompare(b.uraian)}
        summary={(rows) => <tr><td colSpan={5} style={{ textAlign: 'right', fontWeight: 600, padding: 8 }}>Jumlah usulan</td><td style={{ textAlign: 'right', padding: 8 }}><Uang v={sum(rows, (r) => r.biaya)} tebal /></td><td colSpan={4} /></tr>}
        rowActions={(u) => !ro && (
          <Space size={4}>
            {statusUsulan(u) === 'USULAN' && <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => terima(u)}>Ke RKP</Button>}
            {statusUsulan(u) === 'USULAN' && <Button size="small" danger icon={<CloseOutlined />} onClick={() => { setAlasan(''); setTolak(u); }} />}
            {statusUsulan(u) !== 'USULAN' && <Button size="small" onClick={() => batal(u)}>Kembalikan</Button>}
          </Space>
        )}
        fields={[
          { name: 'prioritas', label: 'Prioritas', type: 'number', width: 80 },
          { name: 'asal', label: 'Asal', type: 'select', required: true, width: 130, options: (Object.keys(ASAL) as AsalUsulan[]).map((k) => ({ value: k, label: ASAL[k] })), render: (v) => ASAL[v as AsalUsulan] },
          { name: 'pengusul', label: 'Pengusul (dusun/RT/lembaga)', required: true },
          { name: 'kdKeg', label: 'Kegiatan', input: <KegiatanSelect allowClear />, render: (v) => (v ? `${v} ${kegiatanMap.get(v as string) ?? ''}` : '') },
          { name: 'uraian', label: 'Uraian usulan', required: true },
          { name: 'biaya', label: 'Perkiraan biaya', type: 'money', required: true },
          { name: 'sumberDana', label: 'Sumber dana', input: <SumberDanaSelect />, width: 90 },
          { name: 'status', label: 'Status', form: false, width: 100, render: (_, r) => <Tag color={WARNA[statusUsulan(r)]} title={r.alasan}>{statusUsulan(r)}</Tag> },
          { name: 'lokasi', label: 'Lokasi', table: false },
          { name: 'volume', label: 'Volume', table: false },
          { name: 'sasaran', label: 'Sasaran/penerima manfaat', table: false },
        ]} />
      <Modal open={!!tolak} title="Tolak usulan" okText="Tolak" okButtonProps={{ danger: true }} cancelText="Batal" onCancel={() => setTolak(null)}
        onOk={async () => {
          await aksi(() => store.set(taDoc(ctx, 'usulan', tolak!.id), { status: 'DITOLAK', alasan }, true), 'Usulan ditolak');
          setTolak(null);
        }}>
        <Input.TextArea rows={3} placeholder="Alasan (mis. tidak termasuk kewenangan desa, dana tidak cukup)" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
      </Modal>
    </>
  );
}
