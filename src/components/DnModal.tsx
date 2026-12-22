// Penyusun Daftar Nominatif untuk SPP definitif: muat dari data perangkat atau impor Excel,
// sunting nilai/PPh 21, lalu terapkan sebagai bukti pengeluaran per penerima.
import { DeleteOutlined, DownloadOutlined, TeamOutlined, UploadOutlined } from '@ant-design/icons';
import { Alert, Button, Col, InputNumber, Modal, Row, Select, Space, Table, Typography, Upload } from 'antd';
import { useState } from 'react';
import { useAksi } from '../context/App';
import { buktiDariDn, dnDariExcel, dnDariPerangkat, dnKeExcel, totalDn, type BarisDn, type KomponenDn } from '../lib/dn';
import type { BuktiPengeluaran, Perangkat } from '../lib/types';
import { MoneyInput, Uang } from './Input';

export interface RekDn { key: string; kdRek: string; sumberDana: string; tersedia: number }

export default function DnModal(p: {
  rek: RekDn[];
  akunMap: Map<string, string>;
  perangkat: Perangkat[];
  tgl: string;
  uraian: string;
  onApply: (key: string, bukti: BuktiPengeluaran[], total: number) => void;
  onClose: () => void;
}) {
  const aksi = useAksi();
  const [key, setKey] = useState<string | undefined>(p.rek[0]?.key);
  const [komponen, setKomponen] = useState<KomponenDn>('siltap');
  const [bulan, setBulan] = useState(1);
  const [rows, setRows] = useState<BarisDn[]>([]);
  const rek = p.rek.find((r) => r.key === key);
  const t = totalDn(rows);
  const ubah = (i: number, patch: Partial<BarisDn>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const unduh = async () => {
    const buf = await dnKeExcel(rows);
    const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `daftar-nominatif${rek ? `-${rek.kdRek}` : ''}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const terapkan = () => aksi(async () => {
    if (!rek) throw new Error('Pilih rekening.');
    const bukti = buktiDariDn(rows, { kdRek: rek.kdRek, sumberDana: rek.sumberDana, tgl: p.tgl, uraian: p.uraian || (p.akunMap.get(rek.kdRek) ?? '') });
    if (t.bruto > rek.tersedia) throw new Error(`Jumlah DN ${t.bruto.toLocaleString('id-ID')} melebihi pagu tersedia ${rek.tersedia.toLocaleString('id-ID')}.`);
    p.onApply(rek.key, bukti, t.bruto);
    p.onClose();
  });

  return (
    <Modal open width={1000} title="Daftar Nominatif (DN)" okText="Terapkan ke SPP" cancelText="Batal" onOk={terapkan} onCancel={p.onClose} okButtonProps={{ disabled: !rows.length || !rek }}>
      <Typography.Paragraph type="secondary">Satu baris = satu penerima = satu kuitansi. Bukti rekening terpilih di SPP akan diganti dengan daftar ini, dan nilai SPP rekening tersebut = jumlah DN.</Typography.Paragraph>
      <Row gutter={12} align="bottom">
        <Col span={10}><Typography.Text type="secondary">Rekening</Typography.Text>
          <Select style={{ width: '100%' }} value={key} onChange={setKey} options={p.rek.map((r) => ({ value: r.key, label: `${r.kdRek} ${p.akunMap.get(r.kdRek) ?? ''} (${r.sumberDana})` }))} />
        </Col>
        <Col span={5}><Typography.Text type="secondary">Komponen</Typography.Text>
          <Select style={{ width: '100%' }} value={komponen} onChange={setKomponen} options={[{ value: 'siltap', label: 'Penghasilan tetap' }, { value: 'tunjangan', label: 'Tunjangan' }]} />
        </Col>
        <Col span={3}><Typography.Text type="secondary">Jumlah bulan</Typography.Text><InputNumber style={{ width: '100%' }} min={1} max={12} value={bulan} onChange={(v) => setBulan(Number(v) || 1)} /></Col>
        <Col span={6}><Button block icon={<TeamOutlined />} onClick={() => aksi(async () => {
          const r = dnDariPerangkat(p.perangkat, komponen, bulan);
          if (!r.length) throw new Error(`Belum ada perangkat dengan nilai ${komponen === 'siltap' ? 'penghasilan tetap' : 'tunjangan'}. Isi di Data Umum Desa › Perangkat Desa, atau impor Excel.`);
          setRows(r);
        })}>Muat dari Perangkat Desa</Button></Col>
      </Row>
      <Space style={{ margin: '12px 0' }}>
        <Upload accept=".xlsx" showUploadList={false} beforeUpload={(f) => { aksi(async () => setRows(await dnDariExcel(await f.arrayBuffer())), 'Daftar nominatif terbaca'); return false; }}>
          <Button icon={<UploadOutlined />}>Impor Excel</Button>
        </Upload>
        <Button icon={<DownloadOutlined />} onClick={() => aksi(unduh)}>{rows.length ? 'Ekspor Excel' : 'Unduh templat Excel'}</Button>
        <Button onClick={() => setRows([...rows, { nama: '', nilai: 0, pph21: 0 }])}>Tambah baris</Button>
      </Space>
      {rek && t.bruto > rek.tersedia && <Alert type="error" showIcon style={{ marginBottom: 8 }} message={`Jumlah DN melebihi pagu tersedia (${rek.tersedia.toLocaleString('id-ID')}).`} />}
      <Table size="small" rowKey="_i" pagination={false} dataSource={rows.map((r, _i) => ({ ...r, _i }))} scroll={{ y: 340 }}
        columns={[
          { title: 'No', width: 45, render: (_, r) => r._i + 1 },
          { title: 'Nama', render: (_, r) => (r.nama ? r.nama : <input className="ant-input" placeholder="Nama" onBlur={(e) => ubah(r._i, { nama: e.target.value })} />) },
          { title: 'Jabatan', dataIndex: 'jabatan' },
          { title: 'Rekening bank', render: (_, r) => [r.bank, r.noRekening].filter(Boolean).join(' ') },
          { title: 'Bruto', width: 150, render: (_, r) => <MoneyInput value={r.nilai} onChange={(v) => ubah(r._i, { nilai: v })} /> },
          { title: 'PPh 21', width: 130, render: (_, r) => <MoneyInput value={r.pph21} onChange={(v) => ubah(r._i, { pph21: v })} /> },
          { title: 'Neto', align: 'right', width: 110, render: (_, r) => <Uang v={r.nilai - (r.pph21 ?? 0)} /> },
          { title: '', width: 40, render: (_, r) => <Button size="small" type="text" danger icon={<DeleteOutlined />} onClick={() => setRows(rows.filter((_, j) => j !== r._i))} /> },
        ]}
        summary={() => rows.length ? (
          <Table.Summary.Row>
            <Table.Summary.Cell index={0} colSpan={4} align="right"><b>Jumlah ({rows.length} penerima)</b></Table.Summary.Cell>
            <Table.Summary.Cell index={1} align="right"><Uang v={t.bruto} tebal /></Table.Summary.Cell>
            <Table.Summary.Cell index={2} align="right"><Uang v={t.pph21} /></Table.Summary.Cell>
            <Table.Summary.Cell index={3} align="right"><Uang v={t.bruto - t.pph21} tebal /></Table.Summary.Cell>
            <Table.Summary.Cell index={4} />
          </Table.Summary.Row>
        ) : null} />
    </Modal>
  );
}
