// Pagu ADD per desa (PMK 82/2026, F-30): diisi admin kabupaten dari Perbup pembagian ADD (Pasal 4)
// dan keputusan DJPK tentang rincian potongan DAU per desa (Pasal 6 ayat 7).
import { SaveOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Input, Select, Space, Table, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { MoneyInput, Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { sum } from '../../lib/format';
import { P } from '../../lib/paths';
import { store } from '../../lib/store';
import type { Desa, PaguAddDesa } from '../../lib/types';

export default function PaguAddPage() {
  const { pemda, ta, konfig, desaList, kecamatan, readOnly } = useApp();
  const aksi = useAksi();
  const [nilai, setNilai] = useState<Record<string, PaguAddDesa>>({});
  const [perbup, setPerbup] = useState('');
  const [kec, setKec] = useState<string | undefined>();
  const kecMap = useMemo(() => new Map(kecamatan.map((k) => [k.id, k.nama])), [kecamatan]);
  useEffect(() => {
    setNilai(Object.fromEntries((konfig.paguAdd ?? []).map((x) => [x.desaId, x])));
    setPerbup(konfig.perbupAdd ?? '');
  }, [konfig.paguAdd, konfig.perbupAdd]);
  const rows = desaList.filter((d) => !kec || d.kecId === kec).sort((a, b) => a.kode.localeCompare(b.kode));
  const ubah = (d: Desa, f: 'pagu' | 'paguPusat', v?: number) => setNilai((n) => ({ ...n, [d.id]: { ...(n[d.id] ?? { desaId: d.id, pagu: 0 }), [f]: v ?? 0 } }));
  const semua = Object.values(nilai);
  const simpan = () => aksi(async () => {
    if (!pemda) return;
    const salah = semua.find((x) => (x.paguPusat ?? 0) > x.pagu);
    if (salah) throw new Error(`Bagian pusat melebihi pagu ADD untuk desa ${desaList.find((d) => d.id === salah.desaId)?.nama ?? salah.desaId}.`);
    const paguAdd = semua.filter((x) => x.pagu > 0 || (x.paguPusat ?? 0) > 0)
      .map((x) => ({ desaId: x.desaId, pagu: Math.round(x.pagu), ...(x.paguPusat ? { paguPusat: Math.round(x.paguPusat) } : {}) }));
    await store.set(P.konfigurasi(pemda.id, ta), { paguAdd, perbupAdd: perbup.trim() }, true);
  }, 'Pagu ADD tersimpan');
  return (
    <Card title={`Pagu Alokasi Dana Desa per Desa — TA ${ta}`} extra={
      <Space wrap>
        <Select allowClear placeholder="Semua kecamatan" style={{ width: 200 }} value={kec} onChange={setKec} options={kecamatan.map((k) => ({ value: k.id, label: k.nama }))} />
        {!readOnly && <Button type="primary" icon={<SaveOutlined />} onClick={simpan}>Simpan</Button>}
      </Space>
    }>
      <Typography.Paragraph type="secondary">
        PMK 82/2026: ADD paling sedikit 10% dari DAU dan DBH kabupaten/kota (Pasal 3). Pembagian per desa ditetapkan dengan peraturan bupati/wali kota (Pasal 4).
        Sebagian ADD disalurkan langsung dari pusat ke rekening kas desa sebagai potongan DAU bulanan untuk Penghasilan Tetap (Pasal 5–6); isi bagian itu dari keputusan DJPK.
        Desa melihat pagu ini di Posting, Penerimaan, dan laporan Realisasi ADD per Jalur; anggaran ADD yang berbeda dari pagu diberi peringatan.
      </Typography.Paragraph>
      <Space style={{ marginBottom: 12 }} wrap>
        <span>Nomor Perbup/Perwali pembagian ADD</span>
        <Input style={{ width: 360 }} value={perbup} onChange={(e) => setPerbup(e.target.value)} placeholder="mis. Peraturan Bupati Nomor 5 Tahun 2027" disabled={readOnly} />
      </Space>
      {!desaList.length && <Alert type="info" showIcon message="Belum ada desa. Tambahkan desa di Data Wilayah." />}
      <Table<Desa> size="small" rowKey="id" dataSource={rows} pagination={{ pageSize: 50 }} scroll={{ x: 'max-content' }}
        summary={() => (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={3}><b>Jumlah {kec ? 'kecamatan ini' : 'kabupaten'}</b></Table.Summary.Cell>
            <Table.Summary.Cell index={3} align="right"><Uang v={sum(rows, (d) => nilai[d.id]?.pagu ?? 0)} tebal /></Table.Summary.Cell>
            <Table.Summary.Cell index={4} align="right"><Uang v={sum(rows, (d) => nilai[d.id]?.paguPusat ?? 0)} tebal /></Table.Summary.Cell>
            <Table.Summary.Cell index={5} align="right"><Uang v={sum(rows, (d) => (nilai[d.id]?.pagu ?? 0) - (nilai[d.id]?.paguPusat ?? 0))} tebal /></Table.Summary.Cell>
          </Table.Summary.Row>
        )}
        columns={[
          { title: 'Kode', dataIndex: 'kode', width: 120 },
          { title: 'Desa', dataIndex: 'nama' },
          { title: 'Kecamatan', render: (_, d) => kecMap.get(d.kecId) ?? '' },
          { title: 'Pagu ADD (Perbup)', width: 190, render: (_, d) => <MoneyInput value={nilai[d.id]?.pagu} onChange={(v) => ubah(d, 'pagu', v)} disabled={readOnly} /> },
          { title: 'Bagian pusat (potongan DAU)', width: 190, render: (_, d) => <MoneyInput value={nilai[d.id]?.paguPusat} onChange={(v) => ubah(d, 'paguPusat', v)} disabled={readOnly} /> },
          { title: 'Disalurkan kabupaten', align: 'right', width: 150, render: (_, d) => <Uang v={(nilai[d.id]?.pagu ?? 0) - (nilai[d.id]?.paguPusat ?? 0)} /> },
        ]} />
    </Card>
  );
}
