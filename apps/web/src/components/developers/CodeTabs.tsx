import React, { useState } from 'react';

import CodeBlock from './CodeBlock';

export interface CodeExamples {
  curl?: string;
  nodejs?: string;
  python?: string;
  php?: string;
}

const LABELS: Record<keyof CodeExamples, string> = {
  curl: 'cURL',
  nodejs: 'Node.js',
  python: 'Python',
  php: 'PHP',
};

interface CodeTabsProps {
  examples: CodeExamples;
  defaultTab?: keyof CodeExamples;
}

const CodeTabs: React.FC<CodeTabsProps> = ({ examples, defaultTab = 'curl' }) => {
  const tabs = (Object.keys(examples) as (keyof CodeExamples)[]).filter((k) => examples[k]);
  const [active, setActive] = useState<keyof CodeExamples>(tabs.includes(defaultTab) ? defaultTab : tabs[0]);

  if (tabs.length === 0) return null;

  return (
    <div>
      <div className="flex gap-1 border-b border-stone-700">
        {tabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActive(tab)}
            className={`px-3 py-1.5 text-xs font-semibold border-none cursor-pointer transition-colors ${
              active === tab
                ? 'text-primary-300 bg-stone-800 border-b-2 border-primary-500'
                : 'text-stone-400 bg-transparent hover:text-stone-200'
            }`}
          >
            {LABELS[tab]}
          </button>
        ))}
      </div>
      <div className="mt-2">
        <CodeBlock code={examples[active] || ''} language={active} />
      </div>
    </div>
  );
};

export default CodeTabs;
