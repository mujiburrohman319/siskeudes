import { Alert, Button, Card, Col, Form, Input, Popconfirm, Row, Select, Table, Tag, Typography } from 'antd';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DateInput, Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { hariIni, tglID } from '../../lib/format';
import { statusKegiatanWajib, validasiPerencanaan, validasiPosting, peringatanAdd, batasBelanja7030 } from '../../lib/keuangan';
import * as L from '../../lib/aksi';
import { useAnggaran, useTa } from '../../lib/useTa';
import type { JenisPosting, PaguIndikatif, Posting as TPosting, RincianAnggaran, RkpKegiatan } from '../../lib/types';

const JENIS: Record<JenisPosting, string> = { AWAL: 'Awal Tahun (Perdes APBDes)', PERGESERAN: 'Pergeseran (Perkades)', PERUBAHAN: 'Perubahan (Perdes Perubahan APBDes)' };

const persenID = (v: number) => `${v.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

export default function Posting() {
  const { sesi, konfig, kegiatanMap, hak, readOnly, desa } = useApp();
  const aksi = useAksi();
  const nav = useNavigate();
  const [form] = Form.useForm();
  const { data: rincian } = useTa<RincianAnggaran>('rincian');
  const { data: rkp } = useTa<RkpKegiatan>('rkp');
  const { data: pagu } = useTa<PaguIndikatif>('paguIndikatif');
  const { postings, posting } = useAnggaran();
  const jenis = Form.useWatch('jenis', form) as JenisPosting | undefined;
  const masalah = useMemo(() => {
    const j = jenis ?? (posting ? 'PERGESERAN' : 'AWAL');
    return [...validasiPosting(rincian, konfig.kegiatanWajib, j, postings.length > 0), ...validasiPerencanaan(rincian, rkp, pagu, !!konfig.kontrolRkp && j === 'AWAL')];
  }, [rincian, konfig, jenis, posting, postings.length, rkp, pagu]);
  // PMK 82/2026: peringatan ADD (tidak memblokir posting).
  const warnAdd = useMemo(() => peringatanAdd({ rincian, pagu: konfig.paguAdd?.find((x) => x.desaId === desa?.id) }), [rincian, konfig, desa]);
  const batas = useMemo(() => batasBelanja7030(rincian), [rincian]);
  const wajib = statusKegiatanWajib(rincian, konfig.kegiatanWajib);
  const ro = readOnly || !hak('posting', 'tambah');

  const kirim = async (v: { jenis: JenisPosting; tgl: string; dasarHukum: string; tglDasarHukum?: string }) => {
    const r = await aksi(() => L.postingApbdes(sesi!, v, konfig.kegiatanWajib, !!konfig.kontrolRkp), 'Posting APBDes berhasil');
    if (r?.peringatan.length) r.peringatan.forEach((p) => console.warn(p.pesan));
    if (r) form.resetFields();
  };

  return (
    <>
      <Row gutter={16}>
        <Col xs={24} lg={14}>
          <Card title="Posting APBDes">
            <Typography.Paragraph type="secondary">Posting mengunci salinan anggaran sebagai dasar pelaksanaan (SPP, pencairan, laporan). Perubahan berikutnya dilakukan lewat Pergeseran atau Perubahan.</Typography.Paragraph>
            {masalah.map((m, i) => <Alert key={i} style={{ marginBottom: 6 }} type={m.level} showIcon message={m.pesan} />)}
            {warnAdd.map((w) => <Alert key={w} style={{ marginBottom: 6 }} type="warning" showIcon message={`ADD (PMK 82/2026): ${w}`} />)}
            {batas.lebih && <Alert style={{ marginBottom: 6 }} type="warning" showIcon message={`Batas belanja 70:30: penghasilan tetap, tunjangan, jaminan sosial, dan operasional BPD ${persenID(batas.persen)} dari belanja, melebihi 30%.`}
              description={`Kelebihan Rp ${(batas.aparatur - batas.maks).toLocaleString('id-ID')}. Hanya boleh untuk program strategis nasional dengan persetujuan Bupati/Wali Kota (PP 16/2026 Pasal 121).`} />}
            {masalah.some((m) => m.pesan.startsWith('RAK ') || m.pesan.includes('Cek RAB vs RAK')) && <Button style={{ marginBottom: 6 }} onClick={() => nav('/anggaran/rak?cek=1')}>Buka Cek RAB vs RAK</Button>}
            {!masalah.length && <Alert style={{ marginBottom: 6 }} type="success" showIcon message="Rancangan anggaran siap diposting." />}
            <Form form={form} layout="vertical" disabled={ro} onFinish={kirim} initialValues={{ jenis: posting ? 'PERGESERAN' : 'AWAL', tgl: hariIni() }} style={{ marginTop: 12 }}>
              <Row gutter={12}>
                <Col span={12}><Form.Item name="jenis" label="Jenis Posting" rules={[{ required: true }]}>
                  <Select options={(Object.keys(JENIS) as JenisPosting[]).map((k) => ({ value: k, label: JENIS[k], disabled: k === 'AWAL' ? !!posting : !posting }))} />
                </Form.Item></Col>
                <Col span={12}><Form.Item name="tgl" label="Tanggal Posting" rules={[{ required: true }]}><DateInput /></Form.Item></Col>
                <Col span={12}><Form.Item name="dasarHukum" label="Nomor Perdes/Perkades" rules={[{ required: true }]}><Input placeholder="mis. Perdes No. 1 Tahun 2026" /></Form.Item></Col>
                <Col span={12}><Form.Item name="tglDasarHukum" label="Tanggal Perdes/Perkades"><DateInput /></Form.Item></Col>
              </Row>
              {!ro && <Button type="primary" htmlType="submit" disabled={masalah.some((m) => m.level === 'error')}>Posting</Button>}
            </Form>
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Status kegiatan wajib">
            <Table size="small" rowKey="kdKeg" pagination={false} dataSource={wajib}
              columns={[
                { title: 'Kegiatan', dataIndex: 'kdKeg', render: (k: string) => `${k} ${kegiatanMap.get(k) ?? ''}` },
                { title: '', dataIndex: 'sudah', width: 90, render: (v: boolean) => <Tag color={v ? 'green' : 'red'}>{v ? 'Sudah' : 'Belum'}</Tag> },
              ]} />
          </Card>
          <Card title="Batas belanja 70:30" extra={batas.total > 0 && <Tag color={batas.lebih ? 'red' : 'green'}>{batas.lebih ? 'Melebihi 30%' : 'Sesuai'}</Tag>}>
            <Table size="small" rowKey="nama" pagination={false}
              dataSource={[
                { nama: 'Siltap, tunjangan, jaminan sosial, operasional BPD (maks. 30%)', nilai: batas.aparatur, p: batas.persen },
                { nama: 'Belanja lainnya (min. 70%)', nilai: batas.lainnya, p: batas.total ? 100 - batas.persen : 0 },
              ]}
              columns={[
                { title: 'Kelompok', dataIndex: 'nama' },
                { title: 'Anggaran', dataIndex: 'nilai', align: 'right', render: (v: number) => <Uang v={v} /> },
                { title: '%', dataIndex: 'p', align: 'right', width: 80, render: (v: number) => persenID(v) },
              ]} />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>PP 16/2026 Pasal 121. Dihitung dari rekening 5.1 dan kegiatan 1.1.06 pada rancangan anggaran. Hasil tanah bengkok yang dikecualikan ayat (4) perlu dihitung terpisah.</Typography.Text>
          </Card>
        </Col>
      </Row>
      <Card title="Riwayat Posting" extra={!ro && posting && (
        <Popconfirm title="Batalkan posting terakhir?" description="Hanya bisa bila belum ada transaksi (untuk posting awal)." onConfirm={() => aksi(() => L.batalPostingTerakhir(sesi!), 'Posting dibatalkan')}>
          <Button danger>Batalkan Posting Terakhir</Button>
        </Popconfirm>
      )}>
        <Table<TPosting> size="small" rowKey="id" dataSource={postings} pagination={false}
          columns={[
            { title: 'No', dataIndex: 'no', width: 50 },
            { title: 'Jenis', dataIndex: 'jenis', render: (j: JenisPosting) => JENIS[j] },
            { title: 'Tanggal', dataIndex: 'tgl', render: tglID },
            { title: 'Dasar Hukum', dataIndex: 'dasarHukum' },
            { title: 'Pendapatan', align: 'right', render: (_, p) => <Uang v={p.total.pendapatan} /> },
            { title: 'Belanja', align: 'right', render: (_, p) => <Uang v={p.total.belanja} /> },
            { title: 'Pembiayaan Neto', align: 'right', render: (_, p) => <Uang v={p.total.pembiayaan1 - p.total.pembiayaan2} /> },
            { title: 'Oleh', dataIndex: 'oleh' },
          ]} />
      </Card>
    </>
  );
}
