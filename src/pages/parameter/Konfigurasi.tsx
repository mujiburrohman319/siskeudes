import { Alert, Button, Card, Form, Input, Select, Space, Switch, Typography } from 'antd';
import { useEffect } from 'react';
import { useAksi, useApp } from '../../context/App';
import { P } from '../../lib/paths';
import { DASAR_HUKUM_PERDES, dasarHukumKhusus } from '../../lib/referensi';
import { store } from '../../lib/store';

export default function Konfigurasi() {
  const { pemda, ta, konfig, kegiatanRef, readOnly } = useApp();
  const [form] = Form.useForm();
  const aksi = useAksi();
  useEffect(() => { form.setFieldsValue({ ...konfig, dasarHukumTeks: (dasarHukumKhusus(konfig.dasarHukumPerdes) ?? []).join('\n') }); }, [konfig, form]);
  const teksHukum = String(Form.useWatch('dasarHukumTeks', form) ?? '');
  const kutipPp43 = /Nomor 43 Tahun 2014/i.test(teksHukum) && ta >= 2027;
  if (!pemda) return null;
  const opsiKeg = kegiatanRef.filter((k) => k.level === 'KEGIATAN').map((k) => ({ value: k.kode, label: `${k.kode} ${k.nama}` }));
  return (
    <Card title={`Setting Konfigurasi Kabupaten — TA ${ta}`}>
      <Form form={form} layout="vertical" style={{ maxWidth: 720 }} disabled={readOnly}
        onFinish={(v) => aksi(() => store.set(P.konfigurasi(pemda.id, ta), {
          ...v, dasarHukumPerdes: String(v.dasarHukumTeks ?? '').split('\n').map((x: string) => x.trim()).filter(Boolean), dasarHukumTeks: undefined,
        }, true), 'Konfigurasi tersimpan')}>
        <Form.Item name="kontrolRAK" label="Kontrol Anggaran Kas (RAK) saat membuat SPP" valuePropName="checked"
          extra="Bila aktif, pagu SPP hanya sebesar RAK kumulatif sampai bulan SPP (fitur 2.0.8 no. 11).">
          <Switch />
        </Form.Item>
        <Form.Item name="kegiatanWajib" label="Kegiatan wajib dianggarkan sebelum Posting Awal Tahun"
          extra="Status hijau/merah tampil di menu Posting (fitur 2.0.8 no. 9).">
          <Select mode="multiple" options={opsiKeg} optionFilterProp="label" />
        </Form.Item>
        <Form.Item name="kontrolRkp" label="Kontrol RKP Desa dan pagu indikatif saat Posting Awal Tahun" valuePropName="checked"
          extra="Bila aktif, posting ditolak bila ada kegiatan belanja di luar RKP Desa atau pendapatan per sumber dana melebihi pagu indikatif. Bila nonaktif, hanya peringatan.">
          <Switch />
        </Form.Item>
        <Typography.Text strong>Kode Objek Pajak untuk XML bukti potong Coretax</Typography.Text>
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>Isi sesuai daftar Kode Objek Pajak di Coretax/pajak.go.id (format NN-NNN-NN). Unduhan XML ditolak selama kode untuk jenis pajak yang dipakai masih kosong.</Typography.Paragraph>
        <Space wrap>
          {(['PPH21', 'PPH22', 'PPH23', 'PPH4_2'] as const).map((j) => (
            <Form.Item key={j} name={['kodeObjekPajak', j]} label={{ PPH21: 'PPh 21 bukan pegawai', PPH22: 'PPh 22', PPH23: 'PPh 23', PPH4_2: 'PPh 4(2)' }[j]}
              rules={[{ pattern: /^\d{2}-\d{3}-\d{2}$/, message: 'Format NN-NNN-NN' }]}><Input style={{ width: 150 }} placeholder="NN-NNN-NN" /></Form.Item>
          ))}
        </Space>
        <Form.Item name="kertas" label="Ukuran kertas cetak">
          <Select options={[{ value: 'A4', label: 'A4 (210 × 297 mm)' }, { value: 'F4', label: 'F4/Folio (215 × 330 mm)' }]} />
        </Form.Item>
        <Form.Item name="wajibLampiran" label="Wajibkan tautan bukti (lampiran) pada transaksi" valuePropName="checked"><Switch /></Form.Item>
        <Form.Item name="dasarHukumTeks" label="Dasar hukum (Mengingat) pada Perdes/Perkades APBDes"
          extra="Satu peraturan per baris. Kosongkan untuk memakai daftar bawaan menurut tanggal peraturan: PP 43/2014 sebelum 27 Maret 2026, PP 16/2026 sesudahnya. Perbup tentang pengelolaan keuangan desa perlu diisi sendiri.">
          <Input.TextArea rows={6} placeholder={DASAR_HUKUM_PERDES.join('\n')} />
        </Form.Item>
        <Space style={{ marginBottom: 16 }}><Button onClick={() => form.setFieldValue('dasarHukumTeks', DASAR_HUKUM_PERDES.join('\n'))}>Isi dengan daftar bawaan (PP 16/2026)</Button></Space>
        {kutipPp43 && <Alert style={{ marginBottom: 16 }} type="warning" showIcon message="Daftar ini masih mengutip PP 43/2014, yang sudah dicabut PP 16/2026 sejak 27 Maret 2026." />}
        <Button type="primary" htmlType="submit">Simpan</Button>
      </Form>
      <Typography.Paragraph type="secondary" style={{ marginTop: 16 }}>Konfigurasi berlaku untuk seluruh desa di kabupaten pada tahun anggaran terpilih.</Typography.Paragraph>
    </Card>
  );
}
