// Pengawasan (F-18): pemeriksa (APIP/kecamatan/admin kab) mencatat temuan per transaksi; desa menanggapi;
// pemeriksa menyatakan selesai atau membuka kembali. Semua tulisan lewat layanan (server).
import { CheckOutlined, DeleteOutlined, EditOutlined, MessageOutlined, PlusOutlined, RollbackOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Col, DatePicker, Form, Input, Modal, Popconfirm, Row, Select, Space, Table, Tag, Timeline, Typography } from 'antd';
import dayjs from 'dayjs';
import { useMemo, useState } from 'react';
import LampiranInput from '../../components/LampiranInput';
import { MoneyInput, Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import * as L from '../../lib/aksi';
import { hariIni, tglID } from '../../lib/format';
import { ROLE_PENGAWAS, ROLE_ADMIN, ROLE_TULIS_DESA } from '../../lib/peran';
import { useTa } from '../../lib/useTa';
import type { Jurnal, KategoriTemuan, Mutasi, Penerimaan, Pengembalian, RefTemuan, SetorPajak, Spp, StatusTemuan, Temuan, TingkatTemuan } from '../../lib/types';

export const LABEL_REF: Record<RefTemuan, string> = {
  spp: 'SPP / Pencairan', penerimaan: 'Penerimaan', setorPajak: 'Penyetoran Pajak', mutasi: 'Mutasi Kas',
  pengembalian: 'Pengembalian Belanja', jurnal: 'Jurnal', anggaran: 'APBDes / Anggaran', umum: 'Umum (tidak terkait transaksi)',
};
const LABEL_KATEGORI: Record<KategoriTemuan, string> = { ADMINISTRASI: 'Administrasi', KEUANGAN: 'Keuangan', PAJAK: 'Perpajakan', ASET: 'Aset', LAINNYA: 'Lainnya' };
const WARNA_TINGKAT: Record<TingkatTemuan, string> = { RENDAH: 'default', SEDANG: 'orange', TINGGI: 'red' };
const WARNA_STATUS: Record<StatusTemuan, string> = { TERBUKA: 'red', DITANGGAPI: 'gold', SELESAI: 'green' };
const LABEL_STATUS: Record<StatusTemuan, string> = { TERBUKA: 'Terbuka', DITANGGAPI: 'Ditanggapi', SELESAI: 'Selesai' };

export default function TemuanPage() {
  const { sesi, profile, desa } = useApp();
  const aksi = useAksi();
  const { data: temuan } = useTa<Temuan>('temuan');
  const { data: spp } = useTa<Spp>('spp');
  const { data: penerimaan } = useTa<Penerimaan>('penerimaan');
  const { data: setorPajak } = useTa<SetorPajak>('setorPajak');
  const { data: mutasi } = useTa<Mutasi>('mutasi');
  const { data: pengembalian } = useTa<Pengembalian>('pengembalian');
  const { data: jurnal } = useTa<Jurnal>('jurnal');
  const [status, setStatus] = useState<StatusTemuan | 'AKTIF' | undefined>('AKTIF');
  const [edit, setEdit] = useState<Partial<Temuan> | null>(null);
  const [tanggap, setTanggap] = useState<Temuan | null>(null);
  const [buka, setBuka] = useState<Temuan | null>(null);
  const [form] = Form.useForm();
  const [formT] = Form.useForm();
  const refJenis = Form.useWatch('refJenis', form) as RefTemuan | undefined;

  const role = profile?.role;
  const pemeriksa = !!role && ROLE_PENGAWAS.includes(role);
  const bisaTanggap = !!role && (ROLE_TULIS_DESA.includes(role) || ROLE_ADMIN.includes(role));

  const opsiRef = useMemo(() => {
    const f = (n: number) => n.toLocaleString('id-ID');
    const m: Partial<Record<RefTemuan, { value: string; label: string }[]>> = {
      spp: spp.map((x) => ({ value: x.id, label: `${x.noSpp} — ${x.uraian} (${f(x.rincian.reduce((t, r) => t + r.nilai, 0))})` })),
      penerimaan: penerimaan.map((x) => ({ value: x.id, label: `${x.noBukti} — ${x.uraian} (${f(x.nilai)})` })),
      setorPajak: setorPajak.map((x) => ({ value: x.id, label: `${x.noBukti} — ${x.jenis} (${f(x.nilai)})` })),
      mutasi: mutasi.map((x) => ({ value: x.id, label: `${x.noBukti} — ${x.uraian ?? ''} (${f(x.nilai)})` })),
      pengembalian: pengembalian.map((x) => ({ value: x.id, label: `${x.noBukti} — ${x.uraian ?? ''} (${f(x.nilai)})` })),
      jurnal: jurnal.map((x) => ({ value: x.id, label: `${x.no} — ${x.uraian}` })),
    };
    return m;
  }, [spp, penerimaan, setorPajak, mutasi, pengembalian, jurnal]);

  const rows = useMemo(() => [...temuan]
    .filter((t) => !status || (status === 'AKTIF' ? t.status !== 'SELESAI' : t.status === status))
    .sort((a, b) => b.tgl.localeCompare(a.tgl) || b.no.localeCompare(a.no)), [temuan, status]);
  if (!sesi || !desa) return null;

  const bukaForm = (t: Partial<Temuan> | null) => {
    const v = t ?? { tgl: hariIni(), refJenis: 'spp' as RefTemuan, kategori: 'ADMINISTRASI' as KategoriTemuan, tingkat: 'SEDANG' as TingkatTemuan };
    setEdit(v);
    form.resetFields();
    form.setFieldsValue({ ...v, tgl: v.tgl ? dayjs(v.tgl) : undefined, batasTgl: v.batasTgl ? dayjs(v.batasTgl) : undefined });
  };
  const simpan = async () => {
    const v = await form.validateFields();
    const refLabel = v.refId ? opsiRef[v.refJenis as RefTemuan]?.find((o) => o.value === v.refId)?.label : undefined;
    const ok = await aksi(() => L.simpanTemuan(sesi, {
      id: edit?.id, tgl: v.tgl.format('YYYY-MM-DD'), refJenis: v.refJenis, refId: v.refId, refLabel, kategori: v.kategori, tingkat: v.tingkat,
      uraian: v.uraian, rekomendasi: v.rekomendasi, nilai: v.nilai, batasTgl: v.batasTgl?.format('YYYY-MM-DD'),
    }), 'Temuan tersimpan');
    if (ok) setEdit(null);
  };
  const kirimTanggapan = async () => {
    const v = await formT.validateFields();
    if (tanggap && await aksi(() => L.tanggapiTemuan(sesi, tanggap.id, v), 'Tanggapan terkirim')) setTanggap(null);
  };
  const bukaKembali = async () => {
    const v = await formT.validateFields();
    if (buka && await aksi(() => L.tutupTemuan(sesi, buka.id, false, v.teks), 'Temuan dibuka kembali')) setBuka(null);
  };

  const terbuka = temuan.filter((t) => t.status !== 'SELESAI').length;
  const lewat = temuan.filter((t) => t.status !== 'SELESAI' && t.batasTgl && t.batasTgl < hariIni()).length;
  return (
    <Card title={`Pengawasan — Temuan Pemeriksaan (${desa.nama})`} extra={
      <Space wrap>
        <Select style={{ width: 170 }} value={status} onChange={setStatus} allowClear placeholder="Semua status"
          options={[{ value: 'AKTIF', label: 'Belum selesai' }, ...(['TERBUKA', 'DITANGGAPI', 'SELESAI'] as StatusTemuan[]).map((x) => ({ value: x, label: LABEL_STATUS[x] }))]} />
        {pemeriksa && <Button type="primary" icon={<PlusOutlined />} onClick={() => bukaForm(null)}>Catat Temuan</Button>}
      </Space>
    }>
      <Typography.Paragraph type="secondary">
        {pemeriksa
          ? 'Catat temuan atas transaksi desa beserta rekomendasinya. Desa menanggapi di sini; nyatakan selesai bila tindak lanjut memadai, atau buka kembali dengan catatan.'
          : 'Temuan dari pemeriksa (APIP/kecamatan). Kirim tanggapan dan bukti tindak lanjut; pemeriksa yang menyatakan temuan selesai.'}
      </Typography.Paragraph>
      {terbuka > 0 && <Alert type={lewat ? 'error' : 'warning'} showIcon style={{ marginBottom: 12 }} message={`${terbuka} temuan belum selesai${lewat ? `, ${lewat} melewati batas waktu tindak lanjut` : ''}.`} />}
      <Table<Temuan> size="small" rowKey="id" dataSource={rows} pagination={{ pageSize: 30 }} scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Tidak ada temuan' }}
        expandable={{
          rowExpandable: (t) => t.tanggapan.length > 0 || !!t.rekomendasi || !!t.ditutup,
          expandedRowRender: (t) => (
            <div style={{ padding: '4px 8px' }}>
              <Typography.Paragraph style={{ marginBottom: 4 }}><b>Uraian:</b> <span style={{ whiteSpace: 'pre-line' }}>{t.uraian}</span>{t.nilai ? <> — nilai Rp {t.nilai.toLocaleString('id-ID')}</> : null}{t.batasTgl ? <> — batas tindak lanjut {tglID(t.batasTgl)}</> : null}</Typography.Paragraph>
              {t.rekomendasi && <Typography.Paragraph><b>Rekomendasi:</b> <span style={{ whiteSpace: 'pre-line' }}>{t.rekomendasi}</span></Typography.Paragraph>}
              <Timeline items={[
                { color: 'red', children: <><b>{t.pemeriksa}</b> mencatat temuan, {tglID(t.tgl)}</> },
                ...t.tanggapan.map((x) => ({
                  color: x.pemeriksa ? 'red' : 'blue',
                  children: <><b>{x.oleh}</b> {x.pemeriksa ? 'membuka kembali' : 'menanggapi'}, {tglID(x.waktu.slice(0, 10))}<div style={{ whiteSpace: 'pre-line' }}>{x.teks}</div>{x.lampiranUrl && <a href={x.lampiranUrl} target="_blank" rel="noreferrer">Lampiran</a>}</>,
                })),
                ...(t.ditutup ? [{ color: 'green', children: <><b>{t.ditutup.oleh}</b> menyatakan selesai, {tglID(t.ditutup.tgl)}{t.ditutup.catatan && <div>{t.ditutup.catatan}</div>}</> }] : []),
              ]} />
            </div>
          ),
        }}
        columns={[
          { title: 'No', dataIndex: 'no', width: 120 },
          { title: 'Tanggal', dataIndex: 'tgl', render: tglID, width: 95 },
          { title: 'Objek', render: (_, t) => <><Tag>{LABEL_REF[t.refJenis]}</Tag>{t.refLabel && <div style={{ fontSize: 12, maxWidth: 260 }}>{t.refLabel}</div>}</> },
          { title: 'Kategori', render: (_, t) => LABEL_KATEGORI[t.kategori] },
          { title: 'Tingkat', render: (_, t) => <Tag color={WARNA_TINGKAT[t.tingkat]}>{t.tingkat}</Tag> },
          { title: 'Uraian', dataIndex: 'uraian', render: (v: string) => <div style={{ maxWidth: 340, whiteSpace: 'pre-line' }}>{v}</div> },
          { title: 'Nilai', dataIndex: 'nilai', align: 'right', render: (v?: number) => (v ? <Uang v={v} /> : '') },
          { title: 'Batas', dataIndex: 'batasTgl', render: (v: string | undefined, t) => v && <Typography.Text type={t.status !== 'SELESAI' && v < hariIni() ? 'danger' : undefined}>{tglID(v)}</Typography.Text> },
          { title: 'Status', render: (_, t) => <Tag color={WARNA_STATUS[t.status]}>{LABEL_STATUS[t.status]}{t.tanggapan.length ? ` · ${t.tanggapan.filter((x) => !x.pemeriksa).length} tanggapan` : ''}</Tag> },
          {
            title: '', fixed: 'right', render: (_, t) => (
              <Space size={4} wrap>
                {bisaTanggap && t.status !== 'SELESAI' && <Button size="small" icon={<MessageOutlined />} onClick={() => { formT.resetFields(); setTanggap(t); }}>Tanggapi</Button>}
                {pemeriksa && t.status !== 'SELESAI' && <Button size="small" icon={<EditOutlined />} onClick={() => bukaForm(t)} />}
                {pemeriksa && t.status !== 'SELESAI' && (
                  <Popconfirm title="Nyatakan temuan ini selesai?" onConfirm={() => aksi(() => L.tutupTemuan(sesi, t.id, true), 'Temuan selesai')}>
                    <Button size="small" type="primary" ghost icon={<CheckOutlined />}>Selesai</Button>
                  </Popconfirm>
                )}
                {pemeriksa && t.status !== 'TERBUKA' && <Button size="small" icon={<RollbackOutlined />} onClick={() => { formT.resetFields(); setBuka(t); }}>Buka kembali</Button>}
                {pemeriksa && !t.tanggapan.length && (
                  <Popconfirm title="Hapus temuan ini?" onConfirm={() => aksi(() => L.hapusTemuan(sesi, t.id), 'Temuan dihapus')}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]} />

      <Modal open={!!edit} width={760} title={edit?.id ? `Ubah Temuan ${edit.no}` : 'Catat Temuan'} okText="Simpan" cancelText="Batal" onOk={simpan} onCancel={() => setEdit(null)} destroyOnHidden>
        <Form form={form} layout="vertical">
          <Row gutter={12}>
            <Col span={6}><Form.Item name="tgl" label="Tanggal" rules={[{ required: true }]}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={8}><Form.Item name="refJenis" label="Objek pemeriksaan" rules={[{ required: true }]}><Select onChange={() => form.setFieldValue('refId', undefined)} options={(Object.keys(LABEL_REF) as RefTemuan[]).map((k) => ({ value: k, label: LABEL_REF[k] }))} /></Form.Item></Col>
            <Col span={5}><Form.Item name="kategori" label="Kategori" rules={[{ required: true }]}><Select options={(Object.keys(LABEL_KATEGORI) as KategoriTemuan[]).map((k) => ({ value: k, label: LABEL_KATEGORI[k] }))} /></Form.Item></Col>
            <Col span={5}><Form.Item name="tingkat" label="Tingkat" rules={[{ required: true }]}><Select options={(['RENDAH', 'SEDANG', 'TINGGI'] as TingkatTemuan[]).map((k) => ({ value: k, label: k }))} /></Form.Item></Col>
            {refJenis && opsiRef[refJenis] && (
              <Col span={24}><Form.Item name="refId" label="Transaksi" rules={[{ required: true, message: 'Pilih transaksi' }]}>
                <Select showSearch optionFilterProp="label" options={opsiRef[refJenis]} placeholder="Cari nomor bukti atau uraian" />
              </Form.Item></Col>
            )}
            <Col span={24}><Form.Item name="uraian" label="Uraian temuan" rules={[{ required: true }]}><Input.TextArea rows={3} /></Form.Item></Col>
            <Col span={24}><Form.Item name="rekomendasi" label="Rekomendasi / tindak lanjut yang diminta"><Input.TextArea rows={2} /></Form.Item></Col>
            <Col span={12}><Form.Item name="nilai" label="Nilai temuan (Rp, opsional)"><MoneyInput /></Form.Item></Col>
            <Col span={12}><Form.Item name="batasTgl" label="Batas waktu tindak lanjut"><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
        </Form>
      </Modal>

      <Modal open={!!tanggap || !!buka} title={tanggap ? `Tanggapi Temuan ${tanggap.no}` : `Buka Kembali Temuan ${buka?.no ?? ''}`} okText={tanggap ? 'Kirim tanggapan' : 'Buka kembali'} cancelText="Batal"
        onOk={tanggap ? kirimTanggapan : bukaKembali} onCancel={() => { setTanggap(null); setBuka(null); }} destroyOnHidden>
        <Typography.Paragraph type="secondary" style={{ whiteSpace: 'pre-line' }}>{(tanggap ?? buka)?.uraian}</Typography.Paragraph>
        <Form form={formT} layout="vertical">
          <Form.Item name="teks" label={tanggap ? 'Tanggapan / tindak lanjut' : 'Alasan dibuka kembali'} rules={[{ required: true }]}><Input.TextArea rows={4} /></Form.Item>
          {tanggap && <Form.Item name="lampiranUrl" label="Bukti tindak lanjut (opsional)"><LampiranInput /></Form.Item>}
        </Form>
      </Modal>
    </Card>
  );
}
