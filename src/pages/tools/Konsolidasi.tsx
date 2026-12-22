// Konsolidasi kabupaten (F-17): LRA gabungan seluruh desa dan persentase serapan per desa,
// dari ringkasan yang ditulis server ke dokumen monitoring tiap desa.
import { ReloadOutlined, FileExcelOutlined } from '@ant-design/icons';
import { Alert, Button, Card, Col, Progress, Row, Select, Space, Statistic, Table, Tabs, Tag, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { Uang } from '../../components/Input';
import { useAksi, useApp } from '../../context/App';
import * as L from '../../lib/aksi';
import { BULAN, sum, tglID } from '../../lib/format';
import { DateInput } from '../../components/Input';
import { useCol } from '../../lib/hooks';
import { gabungRingkasan, JALUR_ADD, JALUR_ADD_LABEL, KATEGORI_SILTAP_LABEL, kebutuhanSiltap, persen, ringkasanPadaTanggal, type AR, type KategoriSiltap, type RingkasanRealisasi } from '../../lib/keuangan';
import { desaCol, P, taCol, taDoc } from '../../lib/paths';
import { ROLE_ADMIN } from '../../lib/peran';
import { store } from '../../lib/store';
import type { Desa, Ledger, Monitoring, Perangkat, Posting, SaldoAwal } from '../../lib/types';

const warna = (p: number) => (p >= 75 ? '#16a34a' : p >= 40 ? '#d97706' : '#dc2626');
const Serapan = ({ x }: { x: AR }) => <Progress percent={persen(x)} size="small" strokeColor={warna(persen(x))} format={(p) => `${p}%`} style={{ minWidth: 120, margin: 0 }} />;

interface BarisDesa { desa: Desa; kec?: string; m?: Monitoring; r?: RingkasanRealisasi }

async function unduhExcel(rows: BarisDesa[], ta: number) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Serapan ${ta}`);
  ws.addRow(['Kode Desa', 'Desa', 'Kecamatan', 'Kas Ditutup s.d.', 'Anggaran Pendapatan', 'Realisasi Pendapatan', '% Pendapatan', 'Anggaran Belanja', 'Realisasi Belanja', '% Belanja', 'Kas Bank', 'Kas Tunai', 'Diperbarui']).font = { bold: true };
  for (const x of rows) {
    const r = x.r;
    ws.addRow([x.desa.kode, x.desa.nama, x.kec ?? '', x.m?.tutupBuku ? 'Tutup buku' : x.m?.bulanTutup ? BULAN[x.m.bulanTutup - 1] : r ? '-' : 'belum ada data',
      r?.kelompok.PENDAPATAN.a ?? 0, r?.kelompok.PENDAPATAN.r ?? 0, r ? persen(r.kelompok.PENDAPATAN) / 100 : 0,
      r?.kelompok.BELANJA.a ?? 0, r?.kelompok.BELANJA.r ?? 0, r ? persen(r.kelompok.BELANJA) / 100 : 0,
      r?.kas.bank ?? 0, r?.kas.tunai ?? 0, x.m?.diperbarui?.slice(0, 10) ?? '']);
  }
  [5, 6, 8, 9, 11, 12].forEach((c) => { ws.getColumn(c).numFmt = '#,##0'; });
  [7, 10].forEach((c) => { ws.getColumn(c).numFmt = '0.0%'; });
  [16, 30, 20, 11, 18, 18, 11, 18, 18, 11, 16, 14, 12].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = `Serapan_Desa_${ta}.xlsx`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** F-31: rekap kebutuhan Penghasilan Tetap seluruh desa (bahan data Kemendagri, PMK 82/2026 Pasal 21). */
async function unduhKebutuhanSiltap(pemdaId: string, ta: number, rows: BarisDesa[]) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Kebutuhan Siltap ${ta}`);
  const kat = Object.keys(KATEGORI_SILTAP_LABEL) as KategoriSiltap[];
  ws.addRow(['Kode Desa', 'Desa', 'Kecamatan', ...kat.flatMap((k) => [`Jumlah ${KATEGORI_SILTAP_LABEL[k]}`, `Siltap/bulan ${KATEGORI_SILTAP_LABEL[k]}`]), 'Jumlah aparatur', 'Siltap per bulan', 'Kebutuhan setahun', 'Belum diisi siltap']).font = { bold: true };
  for (const x of rows) {
    const per = await store.list<Perangkat>(desaCol({ pemdaId, desaId: x.desa.id }, 'perangkat'));
    const k = kebutuhanSiltap(per);
    ws.addRow([x.desa.kode, x.desa.nama, x.kec ?? '', ...k.baris.flatMap((b) => [b.jumlah, b.bulan]), k.jumlah, k.bulan, k.tahun, sum(k.baris, (b) => b.tanpaSiltap)]);
  }
  for (let c = 4; c <= 3 + kat.length * 2 + 3; c++) ws.getColumn(c).numFmt = '#,##0';
  [16, 28, 20].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url; a.download = `Kebutuhan_Siltap_${ta}.xlsx`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function Konsolidasi() {
  const { pemda, ta, desaList, kecamatan, profile, kegiatanMap, sumberDana, setDesaId, konfig } = useApp();
  const aksi = useAksi();
  const { data } = useCol<Monitoring>(pemda ? P.monitoring(pemda.id) : null);
  const [kec, setKec] = useState<string | undefined>();
  const [proses, setProses] = useState<string | null>(null);
  // Per tanggal (2.0.9.1): dihitung langsung dari posting & ledger tiap desa, bukan dari ringkasan tersimpan.
  const [tgl, setTgl] = useState<string | undefined>();
  const [perTgl, setPerTgl] = useState<{ tgl: string; data: Map<string, RingkasanRealisasi> } | null>(null);
  const kecMap = useMemo(() => new Map(kecamatan.map((k) => [k.id, k.nama])), [kecamatan]);
  const sdMap = useMemo(() => new Map(sumberDana.map((s) => [s.kode, s.nama])), [sumberDana]);

  const rows: BarisDesa[] = useMemo(() => desaList.filter((d) => !kec || d.kecId === kec).map((d) => {
    const m = data.find((x) => x.id === `${ta}_${d.id}`);
    return { desa: d, kec: kecMap.get(d.kecId), m, r: perTgl ? perTgl.data.get(d.id) : m?.ringkasan };
  }), [desaList, data, ta, kec, kecMap, perTgl]);
  const ada = rows.filter((x) => x.r).map((x) => x.r!);
  const g = useMemo(() => gabungRingkasan(ada), [ada]); // eslint-disable-line react-hooks/exhaustive-deps
  const bolehHitung = !!profile && ROLE_ADMIN.includes(profile.role);

  const hitungUlang = () => aksi(async () => {
    if (!pemda || !profile) return;
    let gagal = 0;
    for (const [i, x] of rows.entries()) {
      setProses(`${i + 1}/${rows.length} ${x.desa.nama}`);
      try { await L.perbaruiRingkasan({ store, ctx: { pemdaId: pemda.id, desaId: x.desa.id, ta }, oleh: profile.nama || profile.email }); } catch { gagal++; }
    }
    setProses(null);
    if (gagal) throw new Error(`${gagal} desa gagal dihitung ulang.`);
  }, 'Ringkasan semua desa diperbarui');

  const hitungTanggal = (t: string | undefined) => aksi(async () => {
    setTgl(t);
    if (!t || !pemda) { setPerTgl(null); return; }
    if (!t.startsWith(String(ta))) throw new Error(`Tanggal harus di Tahun Anggaran ${ta}.`);
    const hasil = new Map<string, RingkasanRealisasi>();
    let gagal = 0;
    for (const [i, x] of rows.entries()) {
      setProses(`${i + 1}/${rows.length} ${x.desa.nama}`);
      try {
        const c = { pemdaId: pemda.id, desaId: x.desa.id, ta };
        const [pst, led, awal] = await Promise.all([store.list<Posting>(taCol(c, 'posting')), store.list<Ledger>(taCol(c, 'ledger')), store.get<SaldoAwal>(taDoc(c, 'saldoAwal', 'main'))]);
        if (pst.length || led.length) hasil.set(x.desa.id, ringkasanPadaTanggal(pst, led, awal, ta, t));
      } catch { gagal++; }
    }
    setProses(null);
    setPerTgl({ tgl: t, data: hasil });
    if (gagal) throw new Error(`${gagal} desa gagal dibaca.`);
  });

  const tabelLra = [
    { k: 'Pendapatan', x: g.kelompok.PENDAPATAN, tebal: true },
    { k: 'Belanja', x: g.kelompok.BELANJA, tebal: true },
    { k: 'Surplus/(Defisit)', x: { a: g.kelompok.PENDAPATAN.a - g.kelompok.BELANJA.a, r: g.kelompok.PENDAPATAN.r - g.kelompok.BELANJA.r }, tebal: true, tanpaPersen: true },
    { k: 'Penerimaan Pembiayaan', x: g.kelompok.PEMBIAYAAN1 },
    { k: 'Pengeluaran Pembiayaan', x: g.kelompok.PEMBIAYAAN2 },
    { k: 'Pembiayaan Netto', x: { a: g.kelompok.PEMBIAYAAN1.a - g.kelompok.PEMBIAYAAN2.a, r: g.kelompok.PEMBIAYAAN1.r - g.kelompok.PEMBIAYAAN2.r }, tebal: true, tanpaPersen: true },
  ];
  const kolAR = (judul: string, get: (r: { x: AR }) => AR) => [
    { title: `Anggaran ${judul}`, align: 'right' as const, render: (_: unknown, r: { x: AR }) => <Uang v={get(r).a} /> },
    { title: `Realisasi ${judul}`, align: 'right' as const, render: (_: unknown, r: { x: AR }) => <Uang v={get(r).r} /> },
  ];

  return (
    <Card title={`Konsolidasi Realisasi Desa — TA ${ta}`} extra={
      <Space wrap>
        <Select allowClear placeholder="Semua kecamatan" style={{ width: 220 }} value={kec} onChange={(v) => { setKec(v); setPerTgl(null); setTgl(undefined); }} options={kecamatan.map((k) => ({ value: k.id, label: k.nama }))} />
        <span style={{ width: 170, display: 'inline-block' }}><DateInput value={tgl} onChange={(v) => { void hitungTanggal(v || undefined); }} placeholder="Per tanggal (terkini)" /></span>
        {bolehHitung && <Button icon={<ReloadOutlined />} loading={!!proses} onClick={hitungUlang}>{proses ? `Menghitung ${proses}` : 'Hitung ulang'}</Button>}
        <Button icon={<FileExcelOutlined />} disabled={!rows.length} onClick={() => aksi(() => unduhExcel(rows, ta))}>Excel</Button>
        <Button icon={<FileExcelOutlined />} disabled={!rows.length || !pemda} onClick={() => aksi(() => unduhKebutuhanSiltap(pemda!.id, ta, rows), 'Rekap kebutuhan siltap diunduh')}>Kebutuhan Siltap</Button>
      </Space>
    }>
      <Typography.Paragraph type="secondary">
        Angka per desa memuat seluruh transaksi yang tercatat dan diperbarui otomatis saat posting APBDes, penutupan kas bulanan, dan tutup buku.
        {bolehHitung && ' Tombol "Hitung ulang" menghitung ulang semua desa yang tampil dari data terkini.'}
      </Typography.Paragraph>
      {perTgl && <Alert type="success" showIcon style={{ marginBottom: 12 }} message={`Posisi per ${tglID(perTgl.tgl)}: anggaran dari posting APBDes terakhir yang berlaku pada tanggal itu, realisasi dan saldo kas dari transaksi s.d. tanggal itu.`} />}
      {ada.length < rows.length && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={perTgl ? `${rows.length - ada.length} dari ${rows.length} desa belum memiliki posting atau transaksi.` : `${rows.length - ada.length} dari ${rows.length} desa belum memiliki ringkasan (belum posting/tutup kas sejak fitur ini aktif).`} />}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}><Statistic title="Desa dengan data" value={`${ada.length}/${rows.length}`} /></Col>
        <Col xs={12} md={6}><Statistic title="Serapan pendapatan" value={persen(g.kelompok.PENDAPATAN)} suffix="%" /></Col>
        <Col xs={12} md={6}><Statistic title="Serapan belanja" value={persen(g.kelompok.BELANJA)} suffix="%" valueStyle={{ color: warna(persen(g.kelompok.BELANJA)) }} /></Col>
        <Col xs={12} md={6}><Statistic title="Saldo kas seluruh desa" value={g.kas.bank + g.kas.tunai} formatter={(v) => <Uang v={Number(v)} />} /></Col>
      </Row>
      <Tabs items={[
        {
          key: 'desa', label: 'Serapan per desa', children: (
            <Table<BarisDesa> size="small" rowKey={(x) => x.desa.id} dataSource={rows} pagination={{ pageSize: 50 }} scroll={{ x: 'max-content' }}
              onRow={(x) => ({ onDoubleClick: () => setDesaId(x.desa.id) })}
              columns={[
                { title: 'Kode', render: (_, x) => x.desa.kode, width: 120, sorter: (a, b) => a.desa.kode.localeCompare(b.desa.kode) },
                { title: 'Desa', render: (_, x) => x.desa.nama },
                { title: 'Kecamatan', dataIndex: 'kec' },
                { title: 'Kas ditutup', render: (_, x) => (x.r ? (x.m?.tutupBuku ? <Tag color="blue">Tutup buku</Tag> : x.m?.bulanTutup ? `s.d. ${BULAN[x.m.bulanTutup - 1]}` : <Tag>Belum</Tag>) : <Tag color="red">Belum ada data</Tag>) },
                { title: 'Diperbarui', render: (_, x) => (x.m?.diperbarui ? tglID(x.m.diperbarui.slice(0, 10)) : '-') },
                { title: 'Anggaran Belanja', align: 'right', render: (_, x) => <Uang v={x.r?.kelompok.BELANJA.a} />, sorter: (a, b) => (a.r?.kelompok.BELANJA.a ?? 0) - (b.r?.kelompok.BELANJA.a ?? 0) },
                { title: 'Realisasi Belanja', align: 'right', render: (_, x) => <Uang v={x.r?.kelompok.BELANJA.r} /> },
                { title: '% Belanja', width: 160, render: (_, x) => x.r && <Serapan x={x.r.kelompok.BELANJA} />, sorter: (a, b) => (a.r ? persen(a.r.kelompok.BELANJA) : -1) - (b.r ? persen(b.r.kelompok.BELANJA) : -1), defaultSortOrder: 'ascend' },
                { title: '% Pendapatan', width: 160, render: (_, x) => x.r && <Serapan x={x.r.kelompok.PENDAPATAN} /> },
                { title: 'Diperbarui', render: (_, x) => tglID(x.m?.diperbarui?.slice(0, 10)) },
              ]} />
          ),
        },
        {
          key: 'add', label: 'ADD per jalur', children: (
            <>
              <Typography.Paragraph type="secondary">PMK 82/2026: pagu dari menu Pagu ADD per Desa; penerimaan dari catatan desa per jalur. Ringkasan lama tanpa rincian jalur tampil "-" sampai dihitung ulang.</Typography.Paragraph>
              <Table<BarisDesa> size="small" rowKey={(x) => x.desa.id} dataSource={rows} pagination={{ pageSize: 50 }} scroll={{ x: 'max-content' }}
                columns={[
                  { title: 'Desa', render: (_, x) => `${x.desa.kode} ${x.desa.nama}` },
                  { title: 'Pagu ADD (Perbup)', align: 'right', render: (_, x) => { const v = konfig.paguAdd?.find((p) => p.desaId === x.desa.id)?.pagu; return v === undefined ? '-' : <Uang v={v} />; } },
                  { title: 'Anggaran ADD desa', align: 'right', render: (_, x) => { const v = x.r?.sumberDana.find((s) => s.kode === 'ADD')?.pendapatan.a; return v === undefined ? '-' : <Uang v={v} />; } },
                  ...JALUR_ADD.map((j) => ({ title: JALUR_ADD_LABEL[j], align: 'right' as const, render: (_: unknown, x: BarisDesa) => (x.r?.add ? <Uang v={x.r.add[j]} /> : '-') })),
                  { title: 'Selisih diterima − pagu', align: 'right', render: (_, x) => {
                    const pg = konfig.paguAdd?.find((p) => p.desaId === x.desa.id)?.pagu;
                    if (!x.r?.add || pg === undefined) return '-';
                    const d = sum(JALUR_ADD, (j) => x.r!.add![j]) - pg;
                    return <span style={{ color: d > 0 ? '#dc2626' : undefined }}><Uang v={d} /></span>;
                  } },
                ]} />
            </>
          ),
        },
        {
          key: 'lra', label: 'LRA gabungan', children: (
            <Table size="small" rowKey="k" pagination={false} dataSource={tabelLra}
              columns={[
                { title: 'Uraian', render: (_, r) => (r.tebal ? <b>{r.k}</b> : r.k) },
                ...kolAR('', (r) => r.x),
                { title: 'Lebih/(Kurang)', align: 'right', render: (_, r) => <Uang v={r.x.r - r.x.a} /> },
                { title: '%', width: 160, render: (_, r) => !r.tanpaPersen && <Serapan x={r.x} /> },
              ]} />
          ),
        },
        {
          key: 'sd', label: 'Per sumber dana', children: (
            <Table size="small" rowKey="kode" pagination={false} dataSource={g.sumberDana.map((s) => ({ ...s, x: s.belanja }))}
              columns={[
                { title: 'Sumber Dana', render: (_, r) => `${r.kode} ${sdMap.get(r.kode) ?? ''}` },
                { title: 'Anggaran Pendapatan', align: 'right', render: (_, r) => <Uang v={r.pendapatan.a} /> },
                { title: 'Realisasi Pendapatan', align: 'right', render: (_, r) => <Uang v={r.pendapatan.r} /> },
                ...kolAR('Belanja', (r) => r.x),
                { title: '% Belanja', width: 160, render: (_, r) => <Serapan x={r.belanja} /> },
              ]} />
          ),
        },
        {
          key: 'bidang', label: 'Belanja per bidang', children: (
            <Table size="small" rowKey="kode" pagination={false} dataSource={g.bidang.map((b) => ({ ...b, x: b as AR }))}
              columns={[
                { title: 'Bidang', render: (_, r) => `${r.kode} ${kegiatanMap.get(r.kode) ?? ''}` },
                ...kolAR('', (r) => r.x),
                { title: '%', width: 160, render: (_, r) => <Serapan x={r.x} /> },
              ]} />
          ),
        },
        {
          key: 'bulan', label: 'Belanja per bulan', children: (
            <Table size="small" rowKey="b" pagination={false} dataSource={g.belanjaBulanan.map((v, i) => ({ b: i, v, kum: g.belanjaBulanan.slice(0, i + 1).reduce((t, x) => t + x, 0) }))}
              columns={[
                { title: 'Bulan', render: (_, r) => BULAN[r.b] },
                { title: 'Realisasi belanja', align: 'right', render: (_, r) => <Uang v={r.v} /> },
                { title: 'Kumulatif', align: 'right', render: (_, r) => <Uang v={r.kum} /> },
                { title: '% kumulatif dari anggaran', width: 200, render: (_, r) => <Serapan x={{ a: g.kelompok.BELANJA.a, r: r.kum }} /> },
              ]} />
          ),
        },
      ]} />
      <div style={{ color: '#888', fontSize: 12 }}>Klik dua kali baris desa untuk membuka desa tersebut.</div>
    </Card>
  );
}
