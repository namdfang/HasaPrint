import React, { useState } from 'react';
import { Button, Tooltip, Modal, Alert, Checkbox } from '@/components/compat';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Copy } from '@/components/icons';
import { ApiKeyEnv } from 'shared';

import { PATHS } from '@/constants/paths';

interface ShowSecretModalProps {
  isOpen: boolean;
  onClose: () => void;
  publicKey: string;
  secretKey: string;
  env: ApiKeyEnv;
}

const ShowSecretModal: React.FC<ShowSecretModalProps> = ({ isOpen, onClose, publicKey, secretKey, env }) => {
  const [acknowledged, setAcknowledged] = useState(false);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Đã copy ${label}`);
  };

  return (
    <Modal
      title={`API key của bạn (${env})`}
      open={isOpen}
      onCancel={undefined}
      closable={false}
      maskClosable={false}
      footer={
        <Button type="primary" disabled={!acknowledged} onClick={onClose}>
          Tôi đã lưu lại — Đóng
        </Button>
      }
      width={560}
    >
      <Alert
        type="warning"
        showIcon
        message="Secret key chỉ hiển thị MỘT LẦN"
        description="Copy ngay vào nơi an toàn. Mất là phải tạo key mới."
        className="mb-4"
      />

      <div className="space-y-3">
        <div>
          <label className="text-xs font-semibold text-gray-500 uppercase">Public Key</label>
          <div className="flex gap-2 items-center mt-1 bg-gray-50 border border-gray-200 rounded p-2">
            <code className="flex-1 text-xs break-all">{publicKey}</code>
            <Tooltip title="Copy">
              <Button size="small" icon={<Copy size={12} />} onClick={() => handleCopy(publicKey, 'public key')} />
            </Tooltip>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-red-500 uppercase">Secret Key (chỉ thấy lần này)</label>
          <div className="flex gap-2 items-center mt-1 bg-red-50 border border-red-200 rounded p-2">
            <code className="flex-1 text-xs break-all">{secretKey}</code>
            <Tooltip title="Copy">
              <Button size="small" danger icon={<Copy size={12} />} onClick={() => handleCopy(secretKey, 'secret key')} />
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="mt-5 p-3 bg-gray-50 rounded text-xs">
        <p className="font-semibold mb-1">Cách dùng:</p>
        <p className="text-gray-600">
          Mọi request tới <code>/api/v1/partner/*</code> phải có 4 headers: <code>X-Partner-Key</code>,{' '}
          <code>X-Timestamp</code>, <code>X-Nonce</code>, <code>X-Signature</code> (HMAC-SHA256). Xem hướng dẫn chi
          tiết tại{' '}
          <Link to={`${PATHS.DEVELOPERS}/authentication`} target="_blank" rel="noreferrer" className="text-primary">
            Developer Docs
          </Link>
          .
        </p>
      </div>

      <Checkbox className="mt-4" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)}>
        Tôi đã lưu secret vào nơi an toàn
      </Checkbox>
    </Modal>
  );
};

export default ShowSecretModal;
