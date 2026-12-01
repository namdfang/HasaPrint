import { Check, Copy } from '@/components/icons';
import React, { useState } from 'react';
import { toast } from 'sonner';
import { cn } from '@/utils';

type TextType = 'success' | 'warning' | 'danger' | 'secondary';

type Copyable = boolean | { text?: string; tooltips?: React.ReactNode };

const TYPE_CLASSES: Record<TextType, string> = {
  success: 'text-emerald-600 dark:text-emerald-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-rose-600 dark:text-rose-400',
  secondary: 'text-ink-secondary',
};

function CopyButton({ copyable, fallbackText }: { copyable: Copyable; fallbackText: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const text = (typeof copyable === 'object' && copyable.text) || fallbackText;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copy failed');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label="Copy"
      className="ml-1 inline-flex items-center bg-transparent border-0 p-0 cursor-pointer align-middle text-primary-500 hover:text-primary-600 transition-colors"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
    </button>
  );
}

function nodeToString(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeToString).join('');
  if (React.isValidElement(node)) return nodeToString(node.props.children);
  return '';
}

export interface TextProps extends React.HTMLAttributes<HTMLSpanElement> {
  type?: TextType;
  strong?: boolean;
  italic?: boolean;
  underline?: boolean;
  delete?: boolean;
  code?: boolean;
  disabled?: boolean;
  ellipsis?: boolean;
  copyable?: Copyable;
}

const Text = React.forwardRef<HTMLSpanElement, TextProps>(
  (
    { type, strong, italic, underline, delete: del, code, disabled, ellipsis, copyable, className, children, ...rest },
    ref,
  ) => {
    let content: React.ReactNode = children;
    if (code)
      content = (
        <code className="rounded border border-surface-border bg-surface-subtle px-1 py-px text-[0.9em] font-mono">
          {content}
        </code>
      );
    if (del) content = <del>{content}</del>;
    if (underline) content = <u>{content}</u>;
    if (italic) content = <i>{content}</i>;

    return (
      <span
        ref={ref}
        className={cn(
          type ? TYPE_CLASSES[type] : 'text-ink-primary',
          strong && 'font-semibold',
          disabled && 'opacity-50 cursor-not-allowed select-none',
          ellipsis && 'block overflow-hidden text-ellipsis whitespace-nowrap',
          className,
        )}
        {...rest}
      >
        {content}
        {copyable && <CopyButton copyable={copyable} fallbackText={nodeToString(children)} />}
      </span>
    );
  },
);
Text.displayName = 'CompatTypographyText';

export interface TitleProps extends React.HTMLAttributes<HTMLHeadingElement> {
  level?: 1 | 2 | 3 | 4 | 5;
  type?: TextType;
  ellipsis?: boolean;
}

const TITLE_SIZES: Record<number, string> = {
  1: 'text-3xl',
  2: 'text-2xl',
  3: 'text-xl',
  4: 'text-lg',
  5: 'text-base',
};

const Title = React.forwardRef<HTMLHeadingElement, TitleProps>(
  ({ level = 1, type, ellipsis, className, children, ...rest }, ref) => {
    const Heading = `h${level}` as 'h1';
    return (
      <Heading
        ref={ref}
        className={cn(
          'font-semibold tracking-tight leading-snug m-0',
          TITLE_SIZES[level],
          type ? TYPE_CLASSES[type] : 'text-ink-primary',
          ellipsis && 'overflow-hidden text-ellipsis whitespace-nowrap',
          className,
        )}
        {...rest}
      >
        {children}
      </Heading>
    );
  },
);
Title.displayName = 'CompatTypographyTitle';

export interface ParagraphProps extends React.HTMLAttributes<HTMLParagraphElement> {
  type?: TextType;
  strong?: boolean;
  ellipsis?: boolean | { rows?: number };
  copyable?: Copyable;
}

const Paragraph = React.forwardRef<HTMLParagraphElement, ParagraphProps>(
  ({ type, strong, ellipsis, copyable, className, style, children, ...rest }, ref) => {
    const rows = typeof ellipsis === 'object' ? ellipsis.rows : undefined;
    const clampStyle: React.CSSProperties | undefined = rows
      ? {
          display: '-webkit-box',
          WebkitBoxOrient: 'vertical',
          WebkitLineClamp: rows,
          overflow: 'hidden',
          ...style,
        }
      : style;

    return (
      <p
        ref={ref}
        className={cn(
          'mb-3 leading-relaxed',
          type ? TYPE_CLASSES[type] : 'text-ink-primary',
          strong && 'font-semibold',
          ellipsis === true && 'overflow-hidden text-ellipsis whitespace-nowrap',
          className,
        )}
        style={clampStyle}
        {...rest}
      >
        {children}
        {copyable && <CopyButton copyable={copyable} fallbackText={nodeToString(children)} />}
      </p>
    );
  },
);
Paragraph.displayName = 'CompatTypographyParagraph';

export interface TypographyProps extends React.HTMLAttributes<HTMLDivElement> {}

function TypographyBase({ className, children, ...rest }: TypographyProps) {
  return (
    <div className={cn('text-ink-primary', className)} {...rest}>
      {children}
    </div>
  );
}

export const Typography = Object.assign(TypographyBase, { Text, Title, Paragraph });
