// Isian bukti: tautan (Drive/arsip) atau unggah file PDF/JPG/PNG. Dipakai sebagai input Form.Item "lampiranUrl".
import { EyeOutlined, PaperClipOutlined, UploadOutlined } from '@ant-design/icons';
import { App, Button, Input, Space, Tooltip, Upload } from 'antd';
import { useState } from 'react';
import { useApp } from '../context/App';
import { bukaLampiran, unggahLampiran } from '../lib/lampiran';
import { store } from '../lib/store';

interface Props {
  value?: string;
  onChange?: (v: string) => void;
  disabled?: boolean;
}

export default function LampiranInput({ value, onChange, disabled }: Props) {
  const { ctx } = useApp();
  const { message } = App.useApp();
  const [sibuk, setSibuk] = useState(false);
  const berkas = !!value && (value.startsWith('data:') || value.includes('firebasestorage.googleapis.com'));

  const unggah = (file: File) => {
    if (!ctx) {
      message.error('Pilih desa terlebih dahulu.');
      return false;
    }
    setSibuk(true);
    unggahLampiran(store, ctx, file)
      .then((url) => { onChange?.(url); message.success(`Bukti "${file.name}" terunggah.`); })
      .catch((e: unknown) => message.error(e instanceof Error ? e.message : String(e)))
      .finally(() => setSibuk(false));
    return false;
  };

  return (
    <Space.Compact style={{ width: '100%' }}>
      <Input
        value={berkas ? '' : value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={berkas ? 'File bukti terlampir' : 'https://… atau unggah PDF/JPG/PNG'}
        prefix={berkas ? <PaperClipOutlined /> : undefined}
        disabled={disabled}
        allowClear
      />
      {value && (
        <Tooltip title="Lihat bukti">
          <Button icon={<EyeOutlined />} onClick={() => void bukaLampiran(value)} />
        </Tooltip>
      )}
      <Upload accept=".pdf,.jpg,.jpeg,.png" showUploadList={false} beforeUpload={unggah} disabled={disabled || sibuk}>
        <Button icon={<UploadOutlined />} loading={sibuk} disabled={disabled}>Unggah</Button>
      </Upload>
    </Space.Compact>
  );
}
