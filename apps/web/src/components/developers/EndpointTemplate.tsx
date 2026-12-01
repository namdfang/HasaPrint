import React from 'react';
import { Lock } from '@/components/icons';

import CodeBlock from './CodeBlock';
import CodeTabs, { type CodeExamples } from './CodeTabs';
import MethodBadge from './MethodBadge';
import ParamTable, { type ParamRow } from './ParamTable';

interface EndpointTemplateProps {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  title: string;
  description: React.ReactNode;
  authRequired?: boolean;
  scope?: string;
  pathParams?: ParamRow[];
  queryParams?: ParamRow[];
  bodyParams?: ParamRow[];
  responseFields?: ParamRow[];
  examples: CodeExamples;
  successResponse: string;
  errorResponses?: { status: number; body: string }[];
}

const EndpointTemplate: React.FC<EndpointTemplateProps> = ({
  method,
  path,
  title,
  description,
  authRequired = true,
  scope,
  pathParams,
  queryParams,
  bodyParams,
  responseFields,
  examples,
  successResponse,
  errorResponses,
}) => {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_540px] gap-8">
      {/* Main content */}
      <article className="min-w-0">
        <header className="mb-6">
          <div className="flex items-center gap-3 mb-3">
            <MethodBadge method={method} />
            <h1 className="text-2xl font-bold text-white m-0">{title}</h1>
            {authRequired && <Lock size={14} className="text-amber-400" />}
          </div>
          <code className="block bg-stone-800 border border-stone-700 rounded px-3 py-2 text-sm text-stone-200 font-mono break-all">
            {path}
          </code>
          {scope && (
            <p className="text-xs text-stone-400 mt-2">
              Required scope: <code className="text-primary-300">{scope}</code>
            </p>
          )}
        </header>

        <section className="mb-8 text-stone-300 text-sm leading-relaxed">{description}</section>

        {authRequired && (
          <section className="mb-6">
            <h3 className="text-stone-300 text-sm font-semibold uppercase tracking-wider mb-2">Authorization</h3>
            <div className="bg-stone-800/50 border border-stone-700 rounded p-3 text-xs text-stone-300">
              HMAC signature required. Send headers:{' '}
              <code className="text-primary-300">X-Partner-Key</code>,{' '}
              <code className="text-primary-300">X-Timestamp</code>,{' '}
              <code className="text-primary-300">X-Nonce</code>,{' '}
              <code className="text-primary-300">X-Signature</code>.
              <br />
              See <a href="/developers/authentication" className="text-primary-400 underline">Authentication guide</a>.
            </div>
          </section>
        )}

        <ParamTable title="Path parameters" rows={pathParams || []} />
        <ParamTable title="Query parameters" rows={queryParams || []} />
        <ParamTable title="Body parameters" rows={bodyParams || []} />
        <ParamTable title="Response fields" rows={responseFields || []} />
      </article>

      {/* Right examples panel */}
      <aside className="xl:sticky xl:top-6 xl:self-start xl:max-h-screen xl:overflow-y-auto space-y-6">
        <section>
          <h3 className="text-stone-400 text-xs uppercase tracking-wider font-semibold mb-2">Example request</h3>
          <CodeTabs examples={examples} />
        </section>

        <section>
          <h3 className="text-stone-400 text-xs uppercase tracking-wider font-semibold mb-2">
            Example response — <span className="text-green-400">200 OK</span>
          </h3>
          <CodeBlock code={successResponse} language="json" filename="json" />
        </section>

        {errorResponses && errorResponses.length > 0 && (
          <section>
            <h3 className="text-stone-400 text-xs uppercase tracking-wider font-semibold mb-2">Error responses</h3>
            <div className="space-y-3">
              {errorResponses.map((er) => (
                <div key={er.status}>
                  <div className="text-xs text-red-400 mb-1">{er.status}</div>
                  <CodeBlock code={er.body} language="json" filename="json" />
                </div>
              ))}
            </div>
          </section>
        )}
      </aside>
    </div>
  );
};

export default EndpointTemplate;
