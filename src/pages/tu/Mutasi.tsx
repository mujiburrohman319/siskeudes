import { BankOutlined } from '@ant-design/icons';
import { Button, Card, Col, Form, Input, Modal, Popconfirm, Row, Segmented, Select, Space, Statistic, Table, Tag } from 'antd';
import { useMemo, useState } from 'react';
import LampiranInput from '../../components/LampiranInput';
import { CrudPage } from '../../components/CrudPage';
import { DateInput, KasSelect, MoneyInput, Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { BULAN, bulanDari, hariIni, sum, tglID } from '../../lib/format';
import { saldoKas } from '../../lib/keuangan';
import * as L from '../../lib/aksi';
import { taCol } from '../../lib/paths';
import { useSaldoAwal, useTa } from '../../lib/useTa';
import type { Ledger, Mutasi, PenutupanKas } from '../../lib/types';

export default function MutasiPage() {
  const { ctx, sesi, hak, readOnly } = useApp();
  const aksi = useAksi();
  const { data: ledger } = useTa<Ledger>('ledger');
  const { data: tutup } = useTa<PenutupanKas>('penutupanKas');
  const { data: awal } = useSaldoAwal();
  const [setor, setSetor] = useState(false);
  const [fSetor] = Form.useForm();
  // Saring (2.0.9.1: sort, search, filter di Mutasi Kas dan Penutupan Kas Bulanan).
  const [fArah, setFArah] = useState<string | undefined>();
  const [fBulan, setFBulan] = useState<number | undefined>();
  const [fTutup, setFTutup] = useState<'SEMUA' | 'DITUTUP' | 'TERBUKA'>('SEMUA');
  const [cariBulan, setCariBulan] = useState('');
  const arus = useMemo(() => {
    const m = Array.from({ length: 12 }, () => ({ masuk: 0, keluar: 0, n: 0 }));
    for (const l of ledger) if (l.kas && l.bulan >= 1 && l.bulan <= 12 && !l.jenis.startsWith('MUTASI')) { const x = m[l.bulan - 1]; x.masuk += l.masuk; x.keluar += l.keluar; x.n++; }
    return m;
  }, [ledger]);
  if (!ctx) return null;
  const kas = saldoKas(ledger, awal);
  const maks = tutup.length ? Math.max(...tutup.map((t) => t.bulan)) : 0;
  const ro = readOnly || !hak('mutasi', 'ubah');
  const baris = BULAN.map((nama, i) => ({ bulan: i + 1, nama, t: tutup.find((x) => x.bulan === i + 1), ...arus[i] }))
    .filter((r) => (fTutup === 'SEMUA' || (fTutup === 'DITUTUP') === !!r.t) && (!cariBulan || r.nama.toLowerCase().includes(cariBulan.toLowerCase())));
  return (
    <>
      <Row gutter={16}>
        <Col span={8}><Card><Statistic title="Saldo Kas di Bank" value={kas.BANK} formatter={(v) => <Uang v={Number(v)} />} /></Card></Col>
        <Col span={8}><Card><Statistic title="Saldo Kas Tunai" value={kas.TUNAI} formatter={(v) => <Uang v={Number(v)} />} /></Card></Col>
        <Col span={8}><Card><Statistic title="Jumlah Kas" value={kas.BANK + kas.TUNAI} formatter={(v) => <Uang v={Number(v)} />} /></Card></Col>
      </Row>
      <CrudPage<Mutasi> title="Mutasi Kas (Bank ↔ Tunai)" menuKey="mutasi" col={taCol(ctx, 'mutasi')} editable={false}
        deskripsi="Pengambilan tunai dari bank dan penyetoran tunai ke bank. Mutasi tidak tampil di BKU (pindah kas internal), tetapi tercatat di Buku Pembantu Bank dan Kas Tunai."
        filter={(m) => (!fArah || `${m.dari}>${m.ke}` === fArah) && (!fBulan || bulanDari(m.tgl) === fBulan)}
        toolbar={<Space wrap>
          <Select allowClear placeholder="Arah mutasi" style={{ width: 150 }} value={fArah} onChange={setFArah} options={[{ value: 'BANK>TUNAI', label: 'Bank → Tunai' }, { value: 'TUNAI>BANK', label: 'Tunai → Bank' }]} />
          <Select allowClear placeholder="Bulan" style={{ width: 120 }} value={fBulan} onChange={setFBulan} options={BULAN.map((b, i) => ({ value: i + 1, label: b }))} />
          {!ro && hak('mutasi', 'tambah') && <Button icon={<BankOutlined />} onClick={() => { fSetor.resetFields(); fSetor.setFieldsValue({ tgl: hariIni(), nilai: kas.TUNAI > 0 ? kas.TUNAI : undefined, uraian: 'Penyetoran kas tunai ke rekening kas desa' }); setSetor(true); }}>Setor Tunai ke Bank</Button>}
        </Space>}
        defaults={{ tgl: hariIni(), dari: 'BANK', ke: 'TUNAI' }}
        sort={(a, b) => b.tgl.localeCompare(a.tgl)}
        onSave={async (v) => { await L.simpanMutasi(sesi!, v as Mutasi); }}
        onDelete={(r) => L.hapusTransaksi(sesi!, 'mutasi', r.id)}
        fields={[
          { name: 'noBukti', label: 'No. Bukti', form: false },
          { name: 'tgl', label: 'Tanggal', type: 'date', required: true },
          { name: 'dari', label: 'Dari', required: true, input: <KasSelect />, render: (v) => (v === 'BANK' ? 'Bank' : 'Tunai') },
          { name: 'ke', label: 'Ke', required: true, input: <KasSelect />, render: (v) => (v === 'BANK' ? 'Bank' : 'Tunai') },
          { name: 'uraian', label: 'Uraian', required: true },
          { name: 'nilai', label: 'Nilai', type: 'money', required: true },
          { name: 'noSlip', label: 'No. Slip Setoran', table: false },
          { name: 'lampiranUrl', label: 'Bukti (tautan atau file)', table: false, input: <LampiranInput /> },
        ]} />
      <Modal open={setor} title="Penyetoran Kas Tunai ke Bank" okText="Simpan setoran" cancelText="Batal" onCancel={() => setSetor(false)}
        onOk={async () => {
          const v = await fSetor.validateFields();
          const r = await aksi(async () => { await L.simpanMutasi(sesi!, { ...v, dari: 'TUNAI', ke: 'BANK' }); return true; }, 'Setoran tunai ke bank tercatat');
          if (r) setSetor(false);
        }}>
        <Form form={fSetor} layout="vertical">
          <Form.Item name="tgl" label="Tanggal setor" rules={[{ required: true }]}><DateInput /></Form.Item>
          <Form.Item name="nilai" label={`Nilai (saldo tunai ${kas.TUNAI.toLocaleString('id-ID')})`} rules={[{ required: true }]}><MoneyInput /></Form.Item>
          <Form.Item name="noSlip" label="No. slip setoran bank"><Input /></Form.Item>
          <Form.Item name="uraian" label="Uraian" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="lampiranUrl" label="Scan slip setoran"><LampiranInput /></Form.Item>
        </Form>
      </Modal>
      <Card title="Penutupan Kas Bulanan" extra={<Space wrap>
        <Input.Search allowClear placeholder="Cari bulan" style={{ width: 160 }} value={cariBulan} onChange={(e) => setCariBulan(e.target.value)} />
        <Segmented value={fTutup} onChange={(v) => setFTutup(v as typeof fTutup)} options={[{ value: 'SEMUA', label: 'Semua' }, { value: 'DITUTUP', label: 'Ditutup' }, { value: 'TERBUKA', label: 'Terbuka' }]} />
      </Space>}>
        <p style={{ marginTop: 0, color: 'var(--sk-teks-2, #6b7280)' }}>Tutup kas setiap bulan agar transaksi bulan tersebut terkunci. Penerimaan dan pengeluaran dihitung dari Buku Kas Umum (tanpa mutasi bank↔tunai).</p>
        <Table size="small" rowKey="bulan" pagination={false} dataSource={baris}
          summary={(rs) => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0}><b>Jumlah</b></Table.Summary.Cell>
              <Table.Summary.Cell index={1} />
              <Table.Summary.Cell index={2} align="right"><Uang v={sum([...rs], (r) => r.masuk)} tebal /></Table.Summary.Cell>
              <Table.Summary.Cell index={3} align="right"><Uang v={sum([...rs], (r) => r.keluar)} tebal /></Table.Summary.Cell>
              <Table.Summary.Cell index={4} colSpan={4} />
            </Table.Summary.Row>
          )}
          columns={[
            { title: 'Bulan', dataIndex: 'nama', sorter: (a, b) => a.bulan - b.bulan },
            { title: 'Status', render: (_, r) => (r.t ? <><Tag color="green">Ditutup</Tag>{r.t.dikunciKab && <Tag color="purple">Dikunci Kabupaten</Tag>}</> : <Tag>Terbuka</Tag>), sorter: (a, b) => Number(!!a.t) - Number(!!b.t) },
            { title: 'Penerimaan', align: 'right', render: (_, r) => <Uang v={r.masuk} />, sorter: (a, b) => a.masuk - b.masuk },
            { title: 'Pengeluaran', align: 'right', render: (_, r) => <Uang v={r.keluar} />, sorter: (a, b) => a.keluar - b.keluar },
            { title: 'Saldo Bank', align: 'right', render: (_, r) => (r.t ? <Uang v={r.t.saldoBank} /> : ''), sorter: (a, b) => (a.t?.saldoBank ?? 0) - (b.t?.saldoBank ?? 0) },
            { title: 'Saldo Tunai', align: 'right', render: (_, r) => (r.t ? <Uang v={r.t.saldoTunai} /> : ''), sorter: (a, b) => (a.t?.saldoTunai ?? 0) - (b.t?.saldoTunai ?? 0) },
            { title: 'Ditutup', render: (_, r) => (r.t ? `${r.t.oleh}, ${tglID(r.t.tgl)}` : '') },
            {
              title: '', render: (_, r) => !ro && (
                r.bulan === maks + 1 ? (
                  <Popconfirm title={`Tutup kas ${r.nama}?`} description="Transaksi bertanggal bulan ini tidak dapat diubah lagi." onConfirm={() => aksi(() => L.tutupKasBulanan(sesi!, r.bulan), 'Kas ditutup')}>
                    <Button size="small" type="primary">Tutup Kas</Button>
                  </Popconfirm>
                ) : r.bulan === maks && !r.t?.dikunciKab ? (
                  <Popconfirm title={`Buka kembali kas ${r.nama}?`} onConfirm={() => aksi(() => L.bukaTutupKas(sesi!, r.bulan), 'Penutupan dibuka')}>
                    <Button size="small">Buka</Button>
                  </Popconfirm>
                ) : null
              ),
            },
          ]} />
      </Card>
    </>
  );
}
