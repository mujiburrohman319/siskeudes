// Bukti potong PPh untuk Coretax: rekap pajak yang dipungut per masa, unduh XML BPPU/BP21 atau Excel.
import { DownloadOutlined, FileExcelOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Select, Space, Table, Tag, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { BULAN, sum, tglID } from '../../lib/format';
import { bupotKeExcel, cekBupot, kumpulkanBupot, LABEL_BUPOT, SKEMA_CORETAX, xmlBp21, xmlBppu, type BarisBupot } from '../../lib/coretax';
import { useDocu } from '../../lib/hooks';
import { P } from '../../lib/paths';
import { useTa } from '../../lib/useTa';
import type { ProfilDesa, Spp } from '../../lib/types';

function unduh(isi: BlobPart, nama: string, type: string) {
  const url = URL.createObjectURL(new Blob([isi], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function BuktiPotong() {
  const { ctx, ta, konfig, hak } = useApp();
  const aksi = useAksi();
  const { data: spp } = useTa<Spp>('spp');
  const { data: profil } = useDocu<ProfilDesa>(ctx ? `${P.desa(ctx)}/umum/profil` : null);
  const [bulan, setBulan] = useState<number>(0); // 0 = semua masa
  const rows = useMemo(() => kumpulkanBupot(spp, ta, bulan || undefined), [spp, ta, bulan]);
  const kode = konfig.kodeObjekPajak ?? {};
  const pemotong = { npwp: profil?.npwp, nitku: profil?.nitku };
  const masalah = useMemo(() => cekBupot(rows, pemotong, kode), [rows, pemotong.npwp, pemotong.nitku, kode]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ctx) return null;
  const masa = bulan ? `${ta}${String(bulan).padStart(2, '0')}` : `${ta}`;
  const ada21 = rows.some((r) => r.jenis === 'PPH21');
  const adaUnif = rows.some((r) => r.jenis !== 'PPH21');
  const xml = (jenis: 'bppu' | 'bp21') => aksi(async () => {
    if (masalah.length) throw new Error(masalah.join('\n'));
    if (jenis === 'bppu') unduh(xmlBppu(rows, pemotong, kode), `BPPU_${masa}.xml`, 'application/xml');
    else unduh(xmlBp21(rows, pemotong, kode), `BP21_${masa}.xml`, 'application/xml');
  });

  return (
    <Card title="Bukti Potong PPh (Coretax)" extra={
      <Space>
        <Select style={{ width: 160 }} value={bulan} onChange={setBulan} options={[{ value: 0, label: 'Semua masa' }, ...BULAN.map((b, i) => ({ value: i + 1, label: `Masa ${b}` }))]} />
        {hak('pajak', 'cetak') && <>
          <Button icon={<DownloadOutlined />} disabled={!adaUnif} onClick={() => xml('bppu')}>XML BPPU</Button>
          <Button icon={<DownloadOutlined />} disabled={!ada21} onClick={() => xml('bp21')}>XML BP21</Button>
          <Button icon={<FileExcelOutlined />} disabled={!rows.length} onClick={() => aksi(async () => unduh(await bupotKeExcel(rows, kode), `BuktiPotong_${masa}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))}>Excel</Button>
        </>}
      </Space>
    }>
      <Typography.Paragraph type="secondary">
        Data diambil dari potongan PPh 21, 22, 23, dan 4(2) pada SPP yang sudah dicairkan (atau SPJ panjar) di masa terpilih. DPP = nilai bukti dikurangi PPN.
      </Typography.Paragraph>
      <Alert type="warning" showIcon style={{ marginBottom: 12 }}
        message={`Format XML mengikuti skema ${SKEMA_CORETAX}.`}
        description="Cocokkan dengan templat XML terbaru di pajak.go.id (menu Coretax › Template XML dan Converter) sebelum diimpor. Bila Coretax menolak, gunakan file Excel lalu converter Excel→XML resmi DJP." />
      {masalah.length > 0 && rows.length > 0 && <Alert type="error" showIcon style={{ marginBottom: 12 }} message="Lengkapi sebelum mengunduh XML" description={<ul style={{ margin: 0, paddingLeft: 18 }}>{masalah.map((m) => <li key={m}>{m}</li>)}</ul>} />}
      <Table<BarisBupot> size="small" rowKey="id" dataSource={rows} pagination={false} scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Tidak ada pemotongan PPh pada masa ini' }}
        columns={[
          { title: 'Tgl Potong', dataIndex: 'tglPotong', render: tglID, width: 95 },
          { title: 'Jenis', dataIndex: 'jenis', render: (j: BarisBupot['jenis']) => <Tag>{LABEL_BUPOT[j]}</Tag> },
          { title: 'Kode Objek', render: (_, r) => kode[r.jenis] || <Typography.Text type="danger">belum diisi</Typography.Text> },
          { title: 'Penerima', dataIndex: 'penerima' },
          { title: 'NPWP/NIK', dataIndex: 'idPenerima', render: (v: string) => (v.length === 16 ? v : <Typography.Text type="danger">{v || 'kosong'}</Typography.Text>) },
          { title: 'Dokumen', render: (_, r) => `${r.noDokumen} (${r.noSpp})` },
          { title: 'DPP', dataIndex: 'dpp', align: 'right', render: (v: number) => <Uang v={v} /> },
          { title: 'Tarif', dataIndex: 'tarif', align: 'right', render: (v: number) => `${v}%` },
          { title: 'PPh', dataIndex: 'pph', align: 'right', render: (v: number) => <Uang v={v} /> },
        ]}
        summary={() => rows.length ? <Table.Summary.Row><Table.Summary.Cell index={0} colSpan={6} align="right"><b>Jumlah</b></Table.Summary.Cell><Table.Summary.Cell index={1} align="right"><Uang v={sum(rows, (r) => r.dpp)} /></Table.Summary.Cell><Table.Summary.Cell index={2} /><Table.Summary.Cell index={3} align="right"><Uang v={sum(rows, (r) => r.pph)} tebal /></Table.Summary.Cell></Table.Summary.Row> : null} />
    </Card>
  );
}
