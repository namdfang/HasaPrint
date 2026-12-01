import React from 'react';

export interface ParamRow {
  name: string;
  type: string;
  required?: boolean;
  description: React.ReactNode;
}

interface ParamTableProps {
  title?: string;
  rows: ParamRow[];
}

const ParamTable: React.FC<ParamTableProps> = ({ title, rows }) => {
  if (!rows.length) return null;

  return (
    <div className="mb-6">
      {title && <h4 className="text-stone-300 text-sm font-semibold mb-2 uppercase tracking-wider">{title}</h4>}
      <div className="border border-stone-700 rounded-md overflow-hidden">
        <table className="w-full text-sm">
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.name} className={i < rows.length - 1 ? 'border-b border-stone-700' : ''}>
                <td className="p-3 align-top w-1/3 bg-stone-800/30">
                  <div className="font-mono text-primary-300">{row.name}</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {row.type}
                    {row.required && <span className="text-red-400 ml-1">required</span>}
                  </div>
                </td>
                <td className="p-3 text-stone-300 text-xs leading-relaxed">{row.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ParamTable;
