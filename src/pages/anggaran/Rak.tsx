import { Alert, Badge, Button, Card, Col, Modal, Row, Select, Space, Statistic, Switch, Table, Tag, Typography } from 'antd';
import { useSearchParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { MoneyInput, Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { BULAN, sum } from '../../lib/format';
import { bagiRata, cekRabRak, cmpKode, type BarisCekRak, type GrupCekRak } from '../../lib/keuangan';
import * as L from '../../lib/aksi';
import { useTa } from '../../lib/useTa';
import type { KelompokAnggaran, RincianAnggaran } from '../../lib/types';

const LABEL: Record<KelompokAnggaran, string> = { PENDAPATAN: 'Pendapatan', BELANJA: 'Belanja', PEMBIAYAAN1: 'Penerimaan Pembiayaan', PEMBIAYAAN2: 'Pengeluaran Pembiayaan' };

export default function Rak() {
  const { sesi, akunMap, hak, readOnly, kegiatanMap } = useApp();
  const [param, setParam] = useSearchParams();
  const [hanyaSelisih, setHanyaSelisih] = useState(false);
  const bukaCek = param.get('cek') === '1';
  const setBukaCek = (v: boolean) => setParam(v ? { cek: '1' } : {}, { replace: true });
  const aksi = useAksi();
  const { data } = useTa<RincianAnggaran>('rincian');
  const [kel, setKel] = useState<KelompokAnggaran>('BELANJA');
  const [draft, setDraft] = useState<Record<string, number[]>>({});
  useEffect(() => { setDraft({}); }, [data]);
  const ro = readOnly || !hak('rak', 'ubah');

  const rakOf = (r: RincianAnggaran) => draft[r.id] ?? r.rak ?? Array(12).fill(0);
  // Cek RAB vs RAK dihitung dari isian yang sedang diketik (belum disimpan), agar selisih terlihat saat menyusun RAK.
  const cek = useMemo(() => cekRabRak(data.map((r) => ({ ...r, rak: draft[r.id] ?? r.rak ?? [] }))), [data, draft]);
  const selisihPerKel = (k: KelompokAnggaran) => cek.baris.filter((b) => b.kelompok === k && b.selisih).length;
  const rows = useMemo(() => data.filter((r) => r.kelompok === kel && (!hanyaSelisih || sum(draft[r.id] ?? r.rak ?? [], (x) => x) !== r.nilai))
    .sort((a, b) => cmpKode(a.kdKeg ?? '0', b.kdKeg ?? '0') || cmpKode(a.kdRek, b.kdRek)), [data, kel, hanyaSelisih, draft]);
  const namaKeg = (kd?: string) => (kd ? kegiatanMap.get(kd) ?? '' : '');
  const setBulan = (r: RincianAnggaran, i: number, v: number) => setDraft((d) => ({ ...d, [r.id]: rakOf(r).map((x, j) => (j === i ? v : x)) }));
  const ubah = Object.keys(draft).length;

  const simpan = () => aksi(async () => {
    for (const [id, rak] of Object.entries(draft)) await L.simpanRak(sesi!, id, rak);
  }, 'RAK tersimpan');

  return (
    <Card title="Rencana Anggaran Kas Desa (RAK)" extra={
      <Space>
        <Button onClick={() => setBukaCek(true)}>Cek RAB vs RAK</Button>
        <Select value={kel} onChange={setKel} style={{ width: 250 }} options={(Object.keys(LABEL) as KelompokAnggaran[]).map((k) => ({ value: k, label: <Space>{LABEL[k]}{selisihPerKel(k) > 0 && <Badge count={selisihPerKel(k)} />}</Space> }))} />
        {!ro && <Button onClick={() => setDraft(Object.fromEntries(rows.map((r) => [r.id, bagiRata(r.nilai)])))}>Bagi rata semua</Button>}
        {!ro && <Button type="primary" disabled={!ubah} onClick={simpan}>Simpan ({ubah})</Button>}
      </Space>
    }>
      <Typography.Paragraph type="secondary">
        Jumlah RAK setiap rincian wajib sama dengan anggarannya (RAB); posting APBDes ditolak selama masih ada selisih. Bila kontrol RAK aktif, SPP hanya dapat diajukan sebesar RAK kumulatif sampai bulan SPP.
      </Typography.Paragraph>
      <Row gutter={16} style={{ marginBottom: 12 }} align="middle">
        <Col xs={12} md={5}><Statistic title="Total RAB" value={cek.total.rab} groupSeparator="." /></Col>
        <Col xs={12} md={5}><Statistic title="Total RAK" value={cek.total.rak} groupSeparator="." /></Col>
        <Col xs={12} md={5}><Statistic title="Selisih (RAB − RAK)" value={cek.total.selisih} groupSeparator="." valueStyle={{ color: cek.total.selisih ? '#cf1322' : undefined }} /></Col>
        <Col xs={12} md={5}><Statistic title="Rincian belum klop" value={cek.total.jmlSelisih} suffix={`/ ${cek.total.jmlRincian}`} valueStyle={{ color: cek.klop ? '#389e0d' : '#cf1322' }} /></Col>
        <Col xs={24} md={4}><Space><Switch checked={hanyaSelisih} onChange={setHanyaSelisih} />Hanya yang selisih</Space></Col>
      </Row>
      {ubah > 0 && <Alert style={{ marginBottom: 12 }} type="info" showIcon message={`Ada ${ubah} rincian yang diubah dan belum disimpan; angka cek di atas sudah memperhitungkannya.`} />}
      <Table<RincianAnggaran> size="small" rowKey="id" dataSource={rows} pagination={false} scroll={{ x: 'max-content', y: 600 }}
        columns={[
          { title: 'Kegiatan', dataIndex: 'kdKeg', fixed: 'left', width: 70 },
          { title: 'Rekening', dataIndex: 'kdRek', fixed: 'left', width: 220, render: (k: string, r) => <span title={akunMap.get(k)}>{k} {(akunMap.get(k) ?? '').slice(0, 24)} ({r.sumberDana})</span> },
          { title: 'Anggaran', dataIndex: 'nilai', width: 130, align: 'right', render: (v: number) => <Uang v={v} /> },
          ...BULAN.map((b, i) => ({
            title: b.slice(0, 3), key: `b${i}`, width: 130,
            render: (_: unknown, r: RincianAnggaran) => ro ? <Uang v={rakOf(r)[i]} /> : <MoneyInput value={rakOf(r)[i]} onChange={(v) => setBulan(r, i, v)} />,
          })),
          {
            title: 'Selisih', key: 'sel', width: 120, fixed: 'right', align: 'right',
            render: (_: unknown, r: RincianAnggaran) => { const d = r.nilai - sum(rakOf(r), (x) => x); return <Typography.Text type={d ? 'danger' : 'success'}><Uang v={d} /></Typography.Text>; },
          },
          { title: '', key: 'a', width: 90, fixed: 'right', render: (_: unknown, r: RincianAnggaran) => !ro && <Button size="small" onClick={() => setDraft((d) => ({ ...d, [r.id]: bagiRata(r.nilai) }))}>Bagi rata</Button> },
        ]} />
      <Modal open={bukaCek} onCancel={() => setBukaCek(false)} footer={null} width={980} title="Cek RAB vs RAK">
        {cek.klop
          ? <Alert type="success" showIcon message={`RAB dan RAK klop untuk seluruh ${cek.total.jmlRincian} rincian (total Rp ${cek.total.rab.toLocaleString('id-ID')}). APBDes siap diposting dari sisi RAK.`} />
          : <Alert type="error" showIcon message={`${cek.total.jmlSelisih} dari ${cek.total.jmlRincian} rincian belum klop; selisih total Rp ${cek.total.selisih.toLocaleString('id-ID')}. Posting APBDes ditolak sampai semuanya klop.`} />}
        <Typography.Title level={5} style={{ marginTop: 16 }}>Per kegiatan / kelompok</Typography.Title>
        <Table<GrupCekRak> size="small" rowKey="kunci" pagination={false} dataSource={cek.grup} scroll={{ y: 260 }}
          rowClassName={(g) => (g.selisih || g.jmlSelisih ? 'sk-baris-salah' : '')}
          columns={[
            { title: 'Kelompok / Kegiatan', key: 'k', render: (_, g) => g.kdKeg ? `${g.kdKeg} ${namaKeg(g.kdKeg)}` : LABEL[g.kelompok] },
            { title: 'RAB', dataIndex: 'rab', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'RAK', dataIndex: 'rak', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'Selisih', dataIndex: 'selisih', align: 'right', sorter: (a, b) => Math.abs(a.selisih) - Math.abs(b.selisih), render: (v: number) => <Typography.Text type={v ? 'danger' : 'success'}><Uang v={v} /></Typography.Text> },
            { title: 'Rincian selisih', dataIndex: 'jmlSelisih', align: 'center', render: (v: number) => (v ? <Tag color="red">{v}</Tag> : <Tag color="green">klop</Tag>) },
          ]} />
        {!cek.klop && <>
          <Typography.Title level={5} style={{ marginTop: 16 }}>Rincian yang belum klop</Typography.Title>
          <Table<BarisCekRak> size="small" rowKey="id" pagination={false} scroll={{ y: 260 }} dataSource={cek.baris.filter((b) => b.selisih)}
            onRow={(b) => ({ style: { cursor: 'pointer' }, onClick: () => { setKel(b.kelompok); setHanyaSelisih(true); setBukaCek(false); } })}
            columns={[
              { title: 'Kegiatan', dataIndex: 'kdKeg', width: 80 },
              { title: 'Rekening', key: 'r', render: (_, b) => `${b.kdRek} ${(akunMap.get(b.kdRek) ?? '').slice(0, 40)} (${b.sumberDana})` },
              { title: 'RAB', dataIndex: 'rab', align: 'right', render: (v: number) => <Uang v={v} /> },
              { title: 'RAK', dataIndex: 'rak', align: 'right', render: (v: number) => <Uang v={v} /> },
              { title: 'Selisih', dataIndex: 'selisih', align: 'right', render: (v: number) => <Typography.Text type="danger"><Uang v={v} /></Typography.Text> },
            ]} />
          <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>Klik baris untuk membuka rincian tersebut di tabel RAK.</Typography.Paragraph>
        </>}
      </Modal>
    </Card>
  );
}
