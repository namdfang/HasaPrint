import { toast } from 'sonner';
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
  const copyToClipboard = () => {
    const tempInput = document.createElement('input');
    tempInput.value = content;
    document.body.appendChild(tempInput);

    tempInput.select();
    tempInput.setSelectionRange(0, 99999);

    try {
      document.execCommand('copy');
      toast.success(`Copied`);
    } catch (err) {
      toast.error(`${err} copy!`);
    }

    document.body.removeChild(tempInput);
  };

  return (
    <Tooltip title="Copy">
      <Copy className="cursor-pointer" size={size} onClick={copyToClipboard} color={color} />
    </Tooltip>
  );
}
