// Impor database Siskeudes 2.0.8 desktop (F-15) ke desa aktif yang masih kosong untuk TA aktif.
import { DatabaseOutlined, UploadOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Col, DatePicker, Descriptions, Input, List, Progress, Result, Row, Select, Space, Steps, Table, Tag, Typography, Upload } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useMemo, useState } from 'react';
import { Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { bacaMdb, daftarDesaDesktop, imporKeDesa, petakanDesktop, type HasilImpor, type HasilPeta, type TabelDesktop } from '../../lib/desktop';
import { ROLE_ADMIN, ROLE_TULIS_DESA } from '../../lib/peran';

export default function ImporDesktop() {
  const { sesi, desa, ta, profile, readOnly } = useApp();
  const aksi = useAksi();
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [tabel, setTabel] = useState<TabelDesktop | null>(null);
  const [kdDesa, setKdDesa] = useState<string | undefined>();
  const [tahun, setTahun] = useState<number>(ta);
  const [tglPosting, setTglPosting] = useState<Dayjs>(dayjs(`${ta}-01-02`));
  const [dasarHukum, setDasarHukum] = useState(`Perdes Nomor 1 Tahun ${ta}`);
  const [jalan, setJalan] = useState<{ pesan: string; i: number; n: number } | null>(null);
  const [hasil, setHasil] = useState<HasilImpor | null>(null);
  const daftar = useMemo(() => (tabel ? daftarDesaDesktop(tabel) : null), [tabel]);
  const peta: HasilPeta | null = useMemo(() => (tabel && kdDesa ? petakanDesktop(tabel, { kdDesa, ta: tahun }) : null), [tabel, kdDesa, tahun]);
  const boleh = !!profile && !readOnly && (ROLE_ADMIN.includes(profile.role) || ROLE_TULIS_DESA.includes(profile.role));
  if (!sesi || !desa) return null;

  const baca = () => aksi(async () => {
    if (!file) throw new Error('Pilih file database.');
    const t = await bacaMdb(await file.arrayBuffer(), password || undefined);
    if (!Object.keys(t).some((k) => /^ta_/i.test(k))) throw new Error('Tidak ditemukan tabel Ta_* — pastikan ini database Siskeudes (DataAPBDES).');
    setTabel(t);
    const dd = daftarDesaDesktop(t);
    setKdDesa(dd.desa.find((d) => d.kode === desa.kode)?.kode ?? dd.desa[0]?.kode);
    if (dd.tahun.length && !dd.tahun.includes(ta)) setTahun(dd.tahun.at(-1)!);
  }, 'Database terbaca');

  const impor = () => aksi(async () => {
    if (!peta) return;
    if (tahun !== ta) throw new Error(`Tahun data desktop (${tahun}) berbeda dengan TA aktif (${ta}). Ganti TA aktif di bagian atas layar.`);
    const r = await imporKeDesa(sesi, peta, { tglPosting: tglPosting.format('YYYY-MM-DD'), dasarHukum }, (pesan, i, n) => setJalan({ pesan, i, n }));
    setJalan(null);
    setHasil(r);
  });

  const langkah = hasil ? 3 : peta ? 2 : tabel ? 1 : 0;
  return (
    <Card title="Impor Database Siskeudes Desktop">
      <Steps size="small" current={langkah} style={{ marginBottom: 16 }} items={[{ title: 'Baca file' }, { title: 'Pilih desa & tahun' }, { title: 'Periksa & impor' }, { title: 'Selesai' }]} />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message={`Tujuan: ${desa.nama} (${desa.kode}), TA ${ta}`}
        description="Impor hanya untuk desa-tahun yang masih kosong. Data dibaca di browser Anda (file tidak diunggah); transaksi dicatat lewat aturan yang sama dengan entri manual, sehingga yang melanggar (mis. saldo kas tidak cukup) dilaporkan dan dilewati." />
      {!boleh && <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="Peran Anda tidak dapat mengimpor data ke desa ini." />}

      {!hasil && (
        <Row gutter={16}>
          <Col xs={24} md={10}>
            <Typography.Title level={5}>1. File database</Typography.Title>
            <Space direction="vertical" style={{ width: '100%' }}>
              <Upload accept=".mde,.mdb,.accdb" maxCount={1} beforeUpload={(f) => { setFile(f); setTabel(null); setKdDesa(undefined); return false; }} onRemove={() => { setFile(null); setTabel(null); }}>
                <Button icon={<UploadOutlined />}>Pilih file .mde / .mdb</Button>
              </Upload>
              <Input.Password placeholder="Password database (bila terkunci)" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="primary" icon={<DatabaseOutlined />} disabled={!file} onClick={baca}>Baca database</Button>
              {tabel && <Typography.Text type="secondary">{Object.keys(tabel).length} tabel terbaca.</Typography.Text>}
            </Space>
          </Col>
          {daftar && (
            <Col xs={24} md={14}>
              <Typography.Title level={5}>2. Desa dan tahun di file</Typography.Title>
              <Space wrap>
                <Select style={{ width: 340 }} value={kdDesa} onChange={setKdDesa} placeholder="Pilih desa" options={daftar.desa.map((d) => ({ value: d.kode, label: `${d.kode} ${d.nama}` }))} />
                <Select style={{ width: 110 }} value={tahun} onChange={setTahun} options={(daftar.tahun.length ? daftar.tahun : [ta]).map((y) => ({ value: y, label: y }))} />
              </Space>
              {kdDesa && kdDesa !== desa.kode && <Alert style={{ marginTop: 8 }} type="warning" showIcon message={`Kode desa di file (${kdDesa}) berbeda dengan desa tujuan (${desa.kode}). Pastikan desa tujuan sudah benar.`} />}
            </Col>
          )}
        </Row>
      )}

      {peta && !hasil && (
        <>
          <Typography.Title level={5} style={{ marginTop: 24 }}>3. Pratinjau dan rekonsiliasi</Typography.Title>
          <Descriptions size="small" bordered column={{ xs: 1, md: 3 }} items={[
            { label: 'Anggaran pendapatan', children: <Uang v={peta.total.PENDAPATAN} /> },
            { label: 'Anggaran belanja', children: <Uang v={peta.total.BELANJA} /> },
            { label: 'Pembiayaan netto', children: <Uang v={peta.total.PEMBIAYAAN1 - peta.total.PEMBIAYAAN2} /> },
            { label: 'Kegiatan / rincian', children: `${peta.kegiatan.length} / ${peta.rincian.length}` },
            { label: 'Penerimaan', children: <>{peta.penerimaan.length} bukti, <Uang v={peta.penerimaan.reduce((t, p) => t + p.nilai, 0)} /></> },
            { label: 'SPP dicairkan', children: <>{peta.spp.length} SPP, <Uang v={peta.spp.reduce((t, x) => t + x.rincian.reduce((a, r) => a + r.nilai, 0), 0)} /></> },
            { label: 'Saldo awal kas', children: peta.saldoAwal ? <>Bank <Uang v={peta.saldoAwal.kasBank} />, tunai <Uang v={peta.saldoAwal.kasTunai} /></> : 'tidak ada' },
          ]} />
          <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>Cocokkan angka di atas dengan Laporan APBDes dan LRA dari Siskeudes desktop sebelum mengimpor.</Typography.Paragraph>
          {!!peta.catatan.length && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="Catatan pemetaan" description={<ul style={{ margin: 0, paddingLeft: 18 }}>{peta.catatan.map((c) => <li key={c}>{c}</li>)}</ul>} />}
          <Table size="small" rowKey={(r) => `${r.kdKeg}|${r.kdRek}|${r.sumberDana}`} dataSource={peta.rincian} pagination={{ pageSize: 10 }} title={() => 'Rincian anggaran yang akan dibuat'}
            columns={[
              { title: 'Kelompok', dataIndex: 'kelompok', render: (v: string) => <Tag>{v}</Tag> },
              { title: 'Kegiatan', dataIndex: 'kdKeg' },
              { title: 'Rekening', dataIndex: 'kdRek' },
              { title: 'Sumber Dana', dataIndex: 'sumberDana' },
              { title: 'Baris RAB', render: (_, r) => r.rab.length },
              { title: 'Anggaran', dataIndex: 'nilai', align: 'right', render: (v: number) => <Uang v={v} /> },
            ]} />
          <Space wrap align="end" style={{ marginTop: 12 }}>
            <div><div>Tanggal posting APBDes</div><DatePicker value={tglPosting} onChange={(v) => v && setTglPosting(v)} format="DD/MM/YYYY" allowClear={false} /></div>
            <div><div>Dasar hukum (Perdes APBDes)</div><Input style={{ width: 280 }} value={dasarHukum} onChange={(e) => setDasarHukum(e.target.value)} /></div>
            <Button type="primary" disabled={!boleh || !!jalan} loading={!!jalan} onClick={impor}>Impor ke {desa.nama}</Button>
          </Space>
          {jalan && <div style={{ marginTop: 12 }}><Progress percent={Math.round((jalan.i / jalan.n) * 100)} /><Typography.Text type="secondary">{jalan.pesan}</Typography.Text></div>}
        </>
      )}

      {hasil && (
        <Result status={hasil.gagal.length ? 'warning' : 'success'} title={hasil.gagal.length ? `Impor selesai dengan ${hasil.gagal.length} data dilewati` : 'Impor selesai'}
          subTitle={Object.entries(hasil.berhasil).map(([k, v]) => `${k}: ${v}`).join(' · ')}
          extra={<Button onClick={() => { setHasil(null); setTabel(null); setFile(null); }}>Selesai</Button>}>
          {!!hasil.gagal.length && <List size="small" bordered header="Data yang dilewati" dataSource={hasil.gagal} renderItem={(g) => <List.Item><b>{g.ref}</b>: {g.pesan}</List.Item>} />}
        </Result>
      )}
    </Card>
  );
}
