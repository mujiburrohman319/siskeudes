// Ekspor OMSPAN (F-16): realisasi s.d. tanggal cut-off untuk desa aktif atau (kabupaten) banyak desa sekaligus.
import { FileExcelOutlined } from '@ant-design/icons';
import { Alert, Button, Card, DatePicker, Radio, Select, Space, Table, Typography } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useState } from 'react';
import { Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { dataOmspan, omspanKeExcel, VERSI_OMSPAN, type DataOmspan } from '../../lib/omspan';
import { taCol, type Ctx } from '../../lib/paths';
import { store } from '../../lib/store';
import type { KegiatanAnggaran, Ledger, Penerimaan, Posting } from '../../lib/types';

async function muatDesa(ctx: Ctx, desa: { kode: string; nama: string }, cutoff: string, sd: string[]): Promise<DataOmspan> {
  const [postings, ledger, penerimaan, kegiatan] = await Promise.all([
    store.list<Posting>(taCol(ctx, 'posting')), store.list<Ledger>(taCol(ctx, 'ledger')),
    store.list<Penerimaan>(taCol(ctx, 'penerimaan')), store.list<KegiatanAnggaran>(taCol(ctx, 'kegiatan')),
  ]);
  return dataOmspan({ desa, cutoff, postings, ledger, penerimaan, kegiatan, sumberDanaKegiatan: sd });
}

export default function Omspan() {
  const { pemda, ta, desa, desaList, kecamatan, isKab, sumberDana } = useApp();
  const aksi = useAksi();
  const [cutoff, setCutoff] = useState<Dayjs>(() => { const t = dayjs(); return t.year() === ta ? t : dayjs(`${ta}-12-31`); });
  const [cakupan, setCakupan] = useState<'desa' | 'kab'>(desa ? 'desa' : 'kab');
  const [kec, setKec] = useState<string | undefined>();
  const [sd, setSd] = useState<string[]>(['DDS']);
  const [hasil, setHasil] = useState<DataOmspan[]>([]);
  const [proses, setProses] = useState<string | null>(null);
  if (!pemda) return null;
  const tgl = cutoff.format('YYYY-MM-DD');

  const proses1 = () => aksi(async () => {
    const target = cakupan === 'desa' && desa ? [desa] : desaList.filter((d) => !kec || d.kecId === kec);
    if (!target.length) throw new Error('Tidak ada desa yang dipilih.');
    const out: DataOmspan[] = [];
    for (const [i, d] of target.entries()) {
      setProses(`${i + 1}/${target.length} ${d.nama}`);
      out.push(await muatDesa({ pemdaId: pemda.id, desaId: d.id, ta }, d, tgl, sd));
    }
    setProses(null);
    setHasil(out);
    const buf = await omspanKeExcel(out, ta);
    const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a');
    a.href = url; a.download = `OMSPAN_${cakupan === 'desa' && desa ? desa.kode : pemda.id}_${tgl}.xlsx`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, 'File OMSPAN dibuat');

  const sdRows = hasil.flatMap((d) => d.sumberDana.map((s) => ({ ...s, desa: d.desa.nama, key: `${d.desa.kode}-${s.sumberDana}` })));
  return (
    <Card title="Ekspor Data OMSPAN">
      <Typography.Paragraph type="secondary">
        Realisasi pendapatan dan belanja s.d. tanggal cut-off, memakai APBDes yang berlaku pada tanggal itu. Isi: realisasi per kegiatan, per sumber dana, dan penyaluran Dana Desa per tahap.
      </Typography.Paragraph>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={`Tata letak file mengikuti format ${VERSI_OMSPAN}.`}
        description="Angka sama dengan LRA per sumber dana pada tanggal cut-off. Susunan kolom belum dicocokkan dengan templat unggah OMSPAN terbaru dari DJPb/KPPN; sesuaikan bila templat berbeda." />
      <Space wrap align="end" style={{ marginBottom: 16 }}>
        <div><div>Tanggal cut-off</div><DatePicker value={cutoff} onChange={(v) => v && setCutoff(v)} format="DD/MM/YYYY" allowClear={false} disabledDate={(d) => d.year() !== ta} /></div>
        {isKab && (
          <div><div>Cakupan</div>
            <Radio.Group value={cakupan} onChange={(e) => setCakupan(e.target.value)} optionType="button"
              options={[{ value: 'desa', label: 'Desa aktif', disabled: !desa }, { value: 'kab', label: 'Banyak desa' }]} />
          </div>
        )}
        {isKab && cakupan === 'kab' && <div><div>Kecamatan</div><Select allowClear placeholder="Semua kecamatan" style={{ width: 220 }} value={kec} onChange={setKec} options={kecamatan.map((k) => ({ value: k.id, label: k.nama }))} /></div>}
        <div><div>Sumber dana lembar kegiatan</div><Select mode="multiple" allowClear placeholder="Semua" style={{ minWidth: 220 }} value={sd} onChange={setSd} options={sumberDana.map((s) => ({ value: s.kode, label: `${s.kode} ${s.nama}` }))} /></div>
        <Button type="primary" icon={<FileExcelOutlined />} loading={!!proses} disabled={cakupan === 'desa' && !desa} onClick={proses1}>{proses ? `Memproses ${proses}` : 'Buat file Excel'}</Button>
      </Space>
      {!!hasil.length && (
        <Table size="small" rowKey="key" dataSource={sdRows} pagination={{ pageSize: 20 }} title={() => `Ringkasan per sumber dana s.d. ${hasil[0].cutoff}`}
          columns={[
            ...(hasil.length > 1 ? [{ title: 'Desa', dataIndex: 'desa' }] : []),
            { title: 'Sumber Dana', dataIndex: 'sumberDana' },
            { title: 'Anggaran Pendapatan', dataIndex: 'pendapatanA', align: 'right' as const, render: (v: number) => <Uang v={v} /> },
            { title: 'Realisasi Pendapatan', dataIndex: 'pendapatanR', align: 'right' as const, render: (v: number) => <Uang v={v} /> },
            { title: 'Anggaran Belanja', dataIndex: 'belanjaA', align: 'right' as const, render: (v: number) => <Uang v={v} /> },
            { title: 'Realisasi Belanja', dataIndex: 'belanjaR', align: 'right' as const, render: (v: number) => <Uang v={v} /> },
          ]} />
      )}
    </Card>
  );
}
