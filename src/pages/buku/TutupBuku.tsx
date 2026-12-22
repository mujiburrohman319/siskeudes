// Tutup buku tahunan (jurnal penutup, Laporan Kekayaan Milik Desa, saldo awal & SiLPA tahun berikut)
// dan narasi Catatan atas Laporan Keuangan (CaLK).
import { CheckCircleOutlined, LockOutlined, UnlockOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Col, Descriptions, Form, Input, List, Modal, Popconfirm, Row, Space, Table, Tag, Typography } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import { tglID } from '../../lib/format';
import { hitungNeraca, neracaAwal } from '../../lib/keuangan';
import * as L from '../../lib/aksi';
import { taDoc } from '../../lib/paths';
import { ROLE_ADMIN } from '../../lib/peran';
import { store } from '../../lib/store';
import { useDocu } from '../../lib/hooks';
import { useSaldoAwal, useTa } from '../../lib/useTa';
import type { Ledger, NarasiCalk, Neraca, PenutupanKas, TutupBuku } from '../../lib/types';

type Masalah = { level: 'error' | 'warning'; pesan: string };

const BARIS: [keyof Neraca, string, boolean?][] = [
  ['kasBank', 'Kas di Bank'], ['kasTunai', 'Kas Tunai'], ['panjar', 'Uang Muka/Panjar'], ['piutang', 'Piutang'],
  ['persediaan', 'Persediaan'], ['investasi', 'Penyertaan Modal Desa'], ['asetTetap', 'Aset Tetap'],
  ['danaCadangan', 'Dana Cadangan'], ['asetLain', 'Aset Lainnya'], ['totalAset', 'JUMLAH ASET', true],
  ['utangPajak', 'Utang Pajak'], ['utangLain', 'Utang Lainnya'], ['totalKewajiban', 'JUMLAH KEWAJIBAN', true],
  ['kekayaanBersih', 'KEKAYAAN BERSIH', true],
];

export default function TutupBukuPage() {
  const { ctx, sesi, ta, profile, readOnly, hak } = useApp();
  const aksi = useAksi();
  const { modal } = App.useApp();
  const { data: ledger } = useTa<Ledger>('ledger');
  const { data: tutupKas } = useTa<PenutupanKas>('penutupanKas');
  const { data: awal } = useSaldoAwal();
  const { data: tb } = useDocu<TutupBuku>(ctx ? taDoc(ctx, 'tutupBuku', 'main') : null);
  const { data: narasi } = useDocu<NarasiCalk>(ctx ? taDoc(ctx, 'calk', 'main') : null);
  const [masalah, setMasalah] = useState<Masalah[] | null>(null);
  const [batal, setBatal] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [form] = Form.useForm<NarasiCalk>();
  const admin = !!profile && ROLE_ADMIN.includes(profile.role);
  const ro = readOnly || !hak('tutupbuku', 'ubah');

  useEffect(() => { form.setFieldsValue(narasi ?? {}); }, [narasi, form]);
  useEffect(() => {
    if (!sesi || readOnly) return;
    let hidup = true;
    L.cekTutupBuku(sesi).then((m) => { if (hidup) setMasalah(m); }).catch(() => { if (hidup) setMasalah(null); });
    return () => { hidup = false; };
  }, [sesi, readOnly, tutupKas.length, tb?.tgl]);

  const akhir = useMemo(() => tb?.neraca ?? hitungNeraca(ledger, awal), [tb, ledger, awal]);
  const mula = useMemo(() => neracaAwal(awal), [awal]);
  if (!ctx || !sesi) return <Alert type="info" showIcon message="Pilih desa terlebih dahulu." />;

  const error = (masalah ?? []).filter((m) => m.level === 'error');
  const jalankan = () => aksi(async () => {
    const r = await L.tutupBuku(sesi);
    if (r.peringatan.length) modal.info({ title: 'Tutup buku selesai dengan catatan', content: <ul>{r.peringatan.map((p) => <li key={p}>{p}</li>)}</ul> });
    return r;
  }, `Tutup buku TA ${ta} selesai. Saldo awal TA ${ta + 1} sudah disiapkan.`);

  return (
    <div className="sk-tumpuk">
      <Card title={`Tutup Buku Tahun Anggaran ${ta}`} extra={tb ? <Tag icon={<LockOutlined />} color="green">Sudah tutup buku</Tag> : <Tag>Belum</Tag>}>
        {tb ? (
          <>
            <Descriptions size="small" column={{ xs: 1, md: 3 }} items={[
              { label: 'Tanggal', children: tglID(tb.tgl) },
              { label: 'Oleh', children: tb.oleh },
              { label: 'SiLPA', children: <Space wrap>{Object.entries(tb.silpa).map(([sd, v]) => <Tag key={sd}>{sd}: <Uang v={v} /></Tag>)}</Space> },
            ]} />
            <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
              Jurnal penutup sudah diposting. Saldo awal dan SiLPA per sumber dana dibawa ke TA {ta + 1} (rincian 6.1.1.01 terisi otomatis lewat tombol SiLPA di Isian Data Anggaran).
            </Typography.Paragraph>
            {admin && !readOnly && <Button icon={<UnlockOutlined />} danger onClick={() => { setAlasan(''); setBatal(true); }}>Batalkan tutup buku</Button>}
          </>
        ) : (
          <>
            <Typography.Paragraph>
              Tutup buku membuat jurnal penutup, menyimpan Laporan Kekayaan Milik Desa per 31 Desember {ta}, lalu menulis saldo awal dan SiLPA per sumber dana untuk TA {ta + 1}. Setelah itu TA {ta} terkunci.
            </Typography.Paragraph>
            {masalah && (
              <List size="small" bordered style={{ marginBottom: 12 }} dataSource={masalah.length ? masalah : [{ level: 'ok', pesan: 'Semua syarat terpenuhi.' } as unknown as Masalah]}
                renderItem={(m) => (
                  <List.Item>
                    <Space>{m.level === 'error' ? <Tag color="red">Wajib</Tag> : m.level === 'warning' ? <Tag color="gold">Catatan</Tag> : <CheckCircleOutlined style={{ color: '#0f7a4d' }} />}{m.pesan}</Space>
                  </List.Item>
                )} />
            )}
            {!ro && (
              <Popconfirm title={`Tutup buku TA ${ta}?`} description="Tahun anggaran akan terkunci." okText="Tutup buku" cancelText="Batal" onConfirm={jalankan} disabled={!!error.length || !masalah}>
                <Button type="primary" icon={<LockOutlined />} disabled={!!error.length || !masalah}>Tutup buku</Button>
              </Popconfirm>
            )}
          </>
        )}
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title={`Kekayaan Milik Desa ${tb ? `per 31/12/${ta}` : '(sementara)'}`} size="small">
            <Table size="small" pagination={false} rowKey={(r) => r[0]} dataSource={BARIS}
              columns={[
                { title: 'Uraian', render: (_, r) => <span style={{ fontWeight: r[2] ? 700 : 400 }}>{r[1]}</span> },
                { title: `31/12/${ta}`, align: 'right', render: (_, r) => <Uang v={akhir[r[0]] as number} tebal={r[2]} /> },
                { title: `01/01/${ta}`, align: 'right', render: (_, r) => <Uang v={mula[r[0]] as number} tebal={r[2]} /> },
              ]} />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>Cetak lengkap: Laporan › Laporan Kekayaan Milik Desa (Neraca).</Typography.Text>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="Narasi CaLK" size="small" extra={<Typography.Text type="secondary" style={{ fontSize: 12 }}>Kosongkan untuk teks otomatis</Typography.Text>}>
            <Form form={form} layout="vertical" disabled={ro} onFinish={(v) => aksi(() => store.set(taDoc(ctx, 'calk', 'main'), v, true), 'Narasi CaLK tersimpan')}>
              <Form.Item name="pendahuluan" label="Bab I Pendahuluan"><Input.TextArea rows={2} /></Form.Item>
              <Form.Item name="ekonomi" label="Bab II Kebijakan keuangan desa"><Input.TextArea rows={2} /></Form.Item>
              <Form.Item name="kebijakan" label="Bab IV Kebijakan akuntansi"><Input.TextArea rows={2} /></Form.Item>
              <Form.Item name="penjelasan" label="Bab V Penjelasan tambahan pos-pos laporan"><Input.TextArea rows={3} /></Form.Item>
              <Form.Item name="penutup" label="Bab VI Penutup"><Input.TextArea rows={2} /></Form.Item>
              {!ro && <Button type="primary" htmlType="submit">Simpan narasi</Button>}
            </Form>
          </Card>
        </Col>
      </Row>

      <Modal open={batal} title={`Batalkan tutup buku TA ${ta}`} okText="Batalkan tutup buku" okButtonProps={{ danger: true }} cancelText="Tutup"
        onCancel={() => setBatal(false)}
        onOk={async () => { const r = await aksi(async () => { await L.batalTutupBuku(sesi, alasan); return true; }, 'Tutup buku dibatalkan'); if (r) setBatal(false); }}>
        <Typography.Paragraph>Jurnal penutup dihapus. Saldo awal TA {ta + 1} yang dibawa otomatis juga dihapus (selama TA {ta + 1} belum menutup kas).</Typography.Paragraph>
        <Input.TextArea rows={3} placeholder="Alasan pembatalan" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
      </Modal>
    </div>
  );
}
