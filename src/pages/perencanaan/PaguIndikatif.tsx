// Pagu indikatif desa per sumber dana (surat pagu dari kabupaten) — batas atas pendapatan saat menyusun APBDes.
import { Card, Table, Tag } from 'antd';
import { useMemo } from 'react';
import { CrudPage } from '../../components/CrudPage';
import { SumberDanaSelect, Uang } from '../../components/Input';
import { useApp } from '../../context/App';
import { sum } from '../../lib/format';
import { rkpPerSumberDana } from '../../lib/keuangan';
import { taCol } from '../../lib/paths';
import { useAnggaran, useTa } from '../../lib/useTa';
import type { PaguIndikatif, RincianAnggaran, RkpKegiatan } from '../../lib/types';

export default function PaguIndikatifPage() {
  const { ctx, ta, sumberDana } = useApp();
  const { data: pagu } = useTa<PaguIndikatif>('paguIndikatif');
  const { data: rkp } = useTa<RkpKegiatan>('rkp');
  const { data: rincian } = useTa<RincianAnggaran>('rincian');
  const { posting } = useAnggaran();
  const nama = useMemo(() => new Map(sumberDana.map((s) => [s.kode, s.nama])), [sumberDana]);
  const banding = useMemo(() => rkpPerSumberDana(rkp, pagu).map((x) => ({
    ...x,
    pendapatan: sum((posting?.rincian ?? rincian).filter((r) => r.kelompok === 'PENDAPATAN' && r.sumberDana === x.sumberDana), (r) => r.nilai),
  })), [rkp, pagu, rincian, posting]);
  if (!ctx) return null;
  return (
    <>
      <CrudPage<PaguIndikatif> title={`Pagu Indikatif Desa TA ${ta}`} menuKey="pagu" col={taCol(ctx, 'paguIndikatif')}
        deskripsi="Isi sesuai surat pemberitahuan pagu indikatif dari kabupaten. Pagu menjadi batas pendapatan per sumber dana saat posting APBDes dan acuan penyusunan RKP Desa."
        idFrom={(v) => v.sumberDana!}
        sort={(a, b) => a.sumberDana.localeCompare(b.sumberDana)}
        summary={(rows) => <tr><td style={{ textAlign: 'right', fontWeight: 600, padding: 8 }} colSpan={2}>Jumlah</td><td style={{ textAlign: 'right', padding: 8 }}><Uang v={sum(rows, (r) => r.nilai)} tebal /></td><td colSpan={2} /></tr>}
        fields={[
          { name: 'sumberDana', label: 'Sumber Dana', required: true, width: 110, input: <SumberDanaSelect /> },
          { name: 'id', label: 'Nama', form: false, render: (_, r) => nama.get(r.sumberDana) ?? '' },
          { name: 'nilai', label: 'Pagu Indikatif', type: 'money', required: true },
          { name: 'keterangan', label: 'Keterangan (no. surat)' },
        ]} />
      <Card title="Pagu Indikatif, RKP Desa, dan Anggaran Pendapatan">
        <Table size="small" pagination={false} rowKey="sumberDana" dataSource={banding}
          columns={[
            { title: 'Sumber Dana', dataIndex: 'sumberDana', render: (k: string) => `${k} ${nama.get(k) ?? ''}` },
            { title: 'Pagu Indikatif', dataIndex: 'pagu', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'Rencana di RKP', dataIndex: 'rkp', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'Pendapatan APBDes', dataIndex: 'pendapatan', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'Status', render: (_, r) => (r.pagu && r.pendapatan > r.pagu ? <Tag color="red">Pendapatan melebihi pagu</Tag> : r.pagu && r.rkp > r.pagu ? <Tag color="gold">RKP melebihi pagu</Tag> : <Tag color="green">Sesuai</Tag>) },
          ]} />
      </Card>
    </>
  );
}
