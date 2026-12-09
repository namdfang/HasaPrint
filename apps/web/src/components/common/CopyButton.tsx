import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Tooltip } from '@/components/compat';
import { Copy } from '@/components/icons';
import React from 'react';

export default function CopyButton({
  content,
  size = 16,
  color = 'black',
}: {
  content: string;
  size?: number;
  color?: string;
}) {
  const { t } = useTranslation();
  const copyToClipboard = () => {
    const tempInput = document.createElement('input');
    tempInput.value = content;
    document.body.appendChild(tempInput);

    tempInput.select();
    tempInput.setSelectionRange(0, 99999);

    try {
      document.execCommand('copy');
      toast.success(t('copied'));
    } catch (err) {
      toast.error(`${t('copyFailed')}: ${err}`);
    }

    document.body.removeChild(tempInput);
  };

  return (
    <Tooltip title={t('copy')}>
      <Copy className="cursor-pointer" size={size} onClick={copyToClipboard} color={color} />
    </Tooltip>
  );
}
