import React, { useState } from 'react';
import { Tooltip } from '@/components/compat';
import { Check, Copy } from '@/components/icons';

interface CodeBlockProps {
  code: string;
  language?: string;
  filename?: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ code, language, filename }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="rounded-md overflow-hidden border border-stone-700 bg-stone-950">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-stone-700 bg-stone-900">
        <span className="text-[10px] text-stone-400 uppercase tracking-wider font-semibold">
          {filename || language || 'code'}
        </span>
        <Tooltip title={copied ? 'Copied!' : 'Copy'}>
          <button
            type="button"
            onClick={handleCopy}
            className="text-stone-400 hover:text-white transition-colors p-1 rounded bg-transparent border-none cursor-pointer"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
          </button>
        </Tooltip>
      </div>
      <pre className="p-3 overflow-x-auto text-xs text-stone-200 font-mono leading-relaxed m-0">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export default CodeBlock;
