import { Alert, Card, Table } from 'antd';
import { useMemo } from 'react';
import { CrudPage } from '../../components/CrudPage';
import { AkunSelect, KasSelect, SumberDanaSelect, Uang } from '../../components/Input';
import { useApp } from '../../context/App';
import { hariIni } from '../../lib/format';
import { adalahAdd, cmpKode, JALUR_ADD, JALUR_ADD_LABEL, jalurAddWajib, peringatanAdd } from '../../lib/keuangan';
import * as L from '../../lib/aksi';
import { taCol } from '../../lib/paths';
import { useAnggaran } from '../../lib/useTa';
import type { Ledger, Penerimaan } from '../../lib/types';
import { useTa } from '../../lib/useTa';
import LampiranInput from '../../components/LampiranInput';

export default function PenerimaanPage() {
  const { ctx, sesi, akunMap, konfig, desa } = useApp();
  const { data: ledger } = useTa<Ledger>('ledger');
  const { posting } = useAnggaran();
  const { data: terima } = useTa<Penerimaan>('penerimaan');
  const rekTerima = useMemo(() => [...new Set((posting?.rincian ?? []).filter((r) => r.kelompok === 'PENDAPATAN' || r.kelompok === 'PEMBIAYAAN1').map((r) => r.kdRek))], [posting]);
  const target = useMemo(() => {
    const m = new Map<string, { kode: string; sd: string; anggaran: number; realisasi: number }>();
    for (const r of posting?.rincian ?? []) {
      if (r.kelompok !== 'PENDAPATAN' && r.kelompok !== 'PEMBIAYAAN1') continue;
      m.set(`${r.kdRek}|${r.sumberDana}`, { kode: r.kdRek, sd: r.sumberDana, anggaran: r.nilai, realisasi: 0 });
    }
    for (const t of terima) {
      const x = m.get(`${t.kdRek}|${t.sumberDana}`);
      if (x) x.realisasi += t.nilai;
    }
    return [...m.values()].sort((a, b) => cmpKode(a.kode, b.kode));
  }, [posting, terima]);
  // PMK 82/2026: ADD per jalur dan peringatan kelebihan salur.
  const add = useMemo(() => {
    const t = Object.fromEntries(JALUR_ADD.map((j) => [j, 0])) as Record<(typeof JALUR_ADD)[number], number>;
    for (const p of terima) if (adalahAdd(p.kdRek)) t[p.jalurAdd ?? 'KABUPATEN'] += p.nilai;
    const warn = posting ? peringatanAdd({ rincian: posting.rincian, ledger, pagu: konfig.paguAdd?.find((x) => x.desaId === desa?.id) }) : [];
    return { t, warn };
  }, [terima, posting, ledger, konfig, desa]);
  if (!ctx) return null;
  return (
    <>
      <CrudPage<Penerimaan> title="Penerimaan Desa (Pendapatan & Penerimaan Pembiayaan)" menuKey="penerimaan" col={taCol(ctx, 'penerimaan')}
        deskripsi="Penerimaan dicatat ke Buku Kas Umum dan Buku Pembantu Bank/Tunai. Penerimaan SiLPA (6.1.1.01) dan swadaya non-kas hanya mencatat realisasi, tanpa mengubah kas."
        defaults={{ tgl: hariIni(), kas: 'BANK' }}
        sort={(a, b) => b.tgl.localeCompare(a.tgl) || b.noBukti.localeCompare(a.noBukti)}
        onSave={async (v, e) => {
          const x = { ...(e ?? {}), ...(v as Penerimaan), id: e?.id } as Omit<Penerimaan, 'kas'> & { kas: string };
          const nonKas = x.kas === 'NONKAS';
          await L.simpanPenerimaan(sesi!, { ...x, kas: nonKas ? 'TUNAI' : (x.kas as Penerimaan['kas']), nonKas: nonKas || undefined, tahap: x.sumberDana === 'DDS' && x.kdRek.startsWith('4.2.1') ? x.tahap : undefined, jalurAdd: adalahAdd(x.kdRek) ? x.jalurAdd : undefined });
        }}
        toForm={(r) => ({ ...r, kas: r.nonKas ? 'NONKAS' : r.kas })}
        onDelete={(r) => L.hapusTransaksi(sesi!, 'penerimaan', r.id)}
        fields={[
          { name: 'noBukti', label: 'No. Bukti (TBP)', width: 130, help: 'Kosongkan untuk penomoran otomatis' },
          { name: 'tgl', label: 'Tanggal', type: 'date', required: true, width: 100 },
          { name: 'kdRek', label: 'Rekening', required: true, input: <AkunSelect pilihan={rekTerima} />, render: (v) => `${v} ${akunMap.get(v as string) ?? ''}` },
          { name: 'sumberDana', label: 'Sumber Dana', required: true, width: 90, input: <SumberDanaSelect /> },
          { name: 'uraian', label: 'Uraian', required: true },
          { name: 'penyetor', label: 'Penyetor', table: false },
          { name: 'tahap', label: 'Tahap DD', width: 80, type: 'select', options: [1, 2, 3].map((t) => ({ value: t, label: `Tahap ${t}` })), help: 'Isi untuk penerimaan Dana Desa (4.2.1) — dipakai laporan realisasi DD per tahap', render: (v) => (v ? `Tahap ${v}` : '') },
          { name: 'jalurAdd', label: 'Jalur ADD', width: 150, type: 'select', options: JALUR_ADD.map((j) => ({ value: j, label: JALUR_ADD_LABEL[j] })),
            help: `Isi untuk penerimaan Alokasi Dana Desa (4.2.3)${jalurAddWajib(ctx.ta) ? ' — wajib' : ''}. PMK 82/2026: potongan DAU dari pusat langsung ke rekening kas desa, sisanya dari kabupaten.`,
            render: (v) => (v ? JALUR_ADD_LABEL[v as keyof typeof JALUR_ADD_LABEL] : '') },
          { name: 'kas', label: 'Kas', required: true, width: 90, input: <KasSelect nonKas />, help: 'Non-kas hanya untuk swadaya barang/tenaga (4.1.3)', render: (v, r) => (r.nonKas ? 'Non-kas' : v === 'BANK' ? 'Bank' : 'Tunai') },
          { name: 'nilai', label: 'Nilai', type: 'money', required: true },
          { name: 'lampiranUrl', label: 'Bukti (tautan atau file)', table: false, input: <LampiranInput /> },
        ]} />
      {(add.t.PUSAT_DAU + add.t.KABUPATEN + add.t.PUSAT_SANKSI > 0 || add.warn.length > 0) && (
        <Card title="Alokasi Dana Desa per jalur (PMK 82/2026)" style={{ marginBottom: 16 }}>
          <Table size="small" pagination={false} rowKey="j" dataSource={JALUR_ADD.map((j) => ({ j, v: add.t[j] }))}
            columns={[{ title: 'Jalur', dataIndex: 'j', render: (j: keyof typeof JALUR_ADD_LABEL) => JALUR_ADD_LABEL[j] }, { title: 'Diterima', dataIndex: 'v', align: 'right', render: (v: number) => <Uang v={v} /> }]} />
          {add.warn.map((w) => <Alert key={w} type="warning" showIcon style={{ marginTop: 8 }} message={w} />)}
        </Card>
      )}
      <Card title="Target dan Realisasi Penerimaan">
        <Table size="small" pagination={false} rowKey={(r) => r.kode + r.sd} dataSource={target}
          columns={[
            { title: 'Rekening', dataIndex: 'kode', render: (k: string) => `${k} ${akunMap.get(k) ?? ''}` },
            { title: 'Sumber', dataIndex: 'sd' },
            { title: 'Anggaran', dataIndex: 'anggaran', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'Realisasi', dataIndex: 'realisasi', align: 'right', render: (v: number) => <Uang v={v} /> },
            { title: 'Sisa', align: 'right', render: (_, r) => <Uang v={r.anggaran - r.realisasi} /> },
          ]} />
      </Card>
    </>
  );
}
