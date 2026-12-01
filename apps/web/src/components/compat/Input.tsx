import React from 'react';
import { Eye, EyeOff, Loader2, Search as SearchIcon, X } from '@/components/icons';
import { cn } from '@/utils';

type AntdSize = 'large' | 'middle' | 'small';
type AntdStatus = '' | 'error' | 'warning';

export type InputRef = HTMLInputElement;
export type TextAreaRef = HTMLTextAreaElement;

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'> {
  size?: AntdSize;
  status?: AntdStatus;
  allowClear?: boolean | { clearIcon?: React.ReactNode };
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  addonBefore?: React.ReactNode;
  addonAfter?: React.ReactNode;
  showCount?: boolean;
  onPressEnter?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

function sizeClasses(size?: AntdSize) {
  if (size === 'small') return 'h-8 px-2 text-sm';
  if (size === 'large') return 'h-11 px-3 text-base';
  return 'h-10 px-3 text-base md:text-sm';
}

function statusFrameClasses(status?: AntdStatus) {
  if (status === 'error') return 'border-destructive focus-within:ring-destructive';
  if (status === 'warning') return 'border-amber-500 focus-within:ring-amber-500/30';
  return '';
}

function statusPlainClasses(status?: AntdStatus) {
  if (status === 'error') return 'border-destructive focus-visible:ring-destructive';
  if (status === 'warning') return 'border-[#FF9F0A] focus-visible:ring-[#FF9F0A]';
  return '';
}

const ADDON_CLASS =
  'flex items-center border border-surface-border bg-surface-subtle px-3 text-sm text-muted-foreground whitespace-nowrap';

function composeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T | null) => {
    refs.forEach((r) => {
      if (!r) return;
      if (typeof r === 'function') r(node);
      else (r as React.MutableRefObject<T | null>).current = node;
    });
  };
}

function toDisplayString(v: InputProps['value']): string {
  if (v === undefined || v === null) return '';
  return String(v);
}

const InternalInput = React.forwardRef<HTMLInputElement, InputProps>((props, ref) => {
  const {
    size,
    status,
    allowClear,
    prefix,
    suffix,
    addonBefore,
    addonAfter,
    showCount,
    onPressEnter,
    onChange,
    onKeyDown,
    className,
    style,
    disabled,
    value,
    defaultValue,
    maxLength,
    ...rest
  } = props;

  const innerRef = React.useRef<HTMLInputElement>(null);
  const [innerValue, setInnerValue] = React.useState<string>(() =>
    toDisplayString(value !== undefined ? value : defaultValue),
  );
  React.useEffect(() => {
    if (value !== undefined) setInnerValue(toDisplayString(value));
  }, [value]);

  const mergedValue = value !== undefined ? toDisplayString(value) : innerValue;
  const hasAffix = prefix != null || suffix != null || !!allowClear || !!showCount;
  const hasAddon = addonBefore != null || addonAfter != null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInnerValue(e.target.value);
    onChange?.(e);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') onPressEnter?.(e);
    onKeyDown?.(e);
  };

  const handleReset = (e: React.MouseEvent<HTMLElement>) => {
    const el = innerRef.current;
    setInnerValue('');
    if (!el) return;
    el.value = '';
    el.focus();
    if (onChange) {
      const changeEvent = Object.create(e, {
        target: { value: el, enumerable: true },
        currentTarget: { value: el, enumerable: true },
        type: { value: 'click', enumerable: true },
      }) as unknown as React.ChangeEvent<HTMLInputElement>;
      onChange(changeEvent);
    }
  };

  const clearIcon =
    typeof allowClear === 'object' && allowClear.clearIcon ? allowClear.clearIcon : <X size={14} />;

  const clearNode =
    allowClear && !disabled && mergedValue.length > 0 ? (
      <span
        role="button"
        tabIndex={-1}
        aria-label="clear"
        className="flex shrink-0 cursor-pointer items-center text-muted-foreground transition-colors hover:text-foreground"
        onMouseDown={(e) => e.preventDefault()}
        onClick={handleReset}
      >
        {clearIcon}
      </span>
    ) : null;

  const countNode = showCount ? (
    <span className="shrink-0 text-xs text-muted-foreground">
      {mergedValue.length}
      {maxLength != null ? ` / ${maxLength}` : ''}
    </span>
  ) : null;

  const addonRounding = cn(
    addonBefore != null && 'rounded-l-none border-l-0',
    addonAfter != null && 'rounded-r-none border-r-0',
  );

  let core: React.ReactNode;
  if (hasAffix) {
    core = (
      <div
        className={cn(
          'flex w-full items-center gap-2 rounded-lg border border-transparent bg-surface-raised shadow-field dark:shadow-field-dark outline-none transition-[color,box-shadow]',
          'hover:shadow-field-hover',
          'focus-within:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-within:ring-4 focus-within:ring-primary-500/15',
          sizeClasses(size),
          statusFrameClasses(status),
          disabled && 'cursor-not-allowed opacity-50',
          hasAddon ? addonRounding : className,
        )}
        style={hasAddon ? undefined : style}
      >
        {prefix != null && (
          <span className="flex shrink-0 items-center text-muted-foreground">{prefix}</span>
        )}
        <input
          ref={composeRefs(ref, innerRef)}
          className="h-full w-full min-w-0 flex-1 border-0 bg-transparent p-0 outline-none placeholder:text-ink-tertiary disabled:cursor-not-allowed"
          disabled={disabled}
          maxLength={maxLength}
          value={value !== undefined ? mergedValue : undefined}
          defaultValue={value === undefined ? toDisplayString(defaultValue) : undefined}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          {...rest}
        />
        {clearNode}
        {countNode}
        {suffix != null && (
          <span className="flex shrink-0 items-center text-muted-foreground">{suffix}</span>
        )}
      </div>
    );
  } else {
    core = (
      <input
        ref={composeRefs(ref, innerRef)}
        className={cn(
          'flex w-full rounded-lg border border-transparent bg-surface-raised shadow-field dark:shadow-field-dark outline-none transition-[color,box-shadow] placeholder:text-ink-tertiary',
          'hover:shadow-field-hover',
          'focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15',
          'disabled:cursor-not-allowed disabled:opacity-50',
          sizeClasses(size),
          statusPlainClasses(status),
          hasAddon ? addonRounding : className,
        )}
        style={hasAddon ? undefined : style}
        disabled={disabled}
        maxLength={maxLength}
        value={value !== undefined ? mergedValue : undefined}
        defaultValue={value === undefined ? toDisplayString(defaultValue) : undefined}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        {...rest}
      />
    );
  }

  if (!hasAddon) return <>{core}</>;

  return (
    <span className={cn('flex w-full items-stretch', className)} style={style}>
      {addonBefore != null && (
        <span className={cn(ADDON_CLASS, 'rounded-l-lg border-r-0')}>{addonBefore}</span>
      )}
      {core}
      {addonAfter != null && (
        <span className={cn(ADDON_CLASS, 'rounded-r-lg border-l-0')}>{addonAfter}</span>
      )}
    </span>
  );
});
InternalInput.displayName = 'CompatInput';

/* ------------------------------- TextArea ------------------------------- */

export interface TextAreaProps
  extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> {
  size?: AntdSize;
  status?: AntdStatus;
  showCount?: boolean;
  autoSize?: boolean | { minRows?: number; maxRows?: number };
  onPressEnter?: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

const TextArea = React.forwardRef<HTMLTextAreaElement, TextAreaProps>((props, ref) => {
  const {
    size,
    status,
    showCount,
    autoSize,
    onPressEnter,
    onChange,
    onKeyDown,
    className,
    style,
    value,
    defaultValue,
    maxLength,
    rows = 3,
    ...rest
  } = props;

  const innerRef = React.useRef<HTMLTextAreaElement>(null);
  const [innerValue, setInnerValue] = React.useState<string>(() =>
    toDisplayString(value !== undefined ? value : defaultValue),
  );
  React.useEffect(() => {
    if (value !== undefined) setInnerValue(toDisplayString(value));
  }, [value]);

  const mergedValue = value !== undefined ? toDisplayString(value) : innerValue;

  const resize = React.useCallback(() => {
    const el = innerRef.current;
    if (!el || !autoSize) return;
    const cs = window.getComputedStyle(el);
    const lineHeight = parseFloat(cs.lineHeight) || 20;
    const vPadding = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const vBorder = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
    const opts = typeof autoSize === 'object' ? autoSize : {};
    const minH = opts.minRows ? opts.minRows * lineHeight + vPadding + vBorder : 0;
    const maxH = opts.maxRows ? opts.maxRows * lineHeight + vPadding + vBorder : Infinity;
    el.style.height = 'auto';
    const next = Math.min(Math.max(el.scrollHeight + vBorder, minH), maxH);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight + vBorder > maxH ? 'auto' : 'hidden';
  }, [autoSize]);

  React.useEffect(() => {
    resize();
  }, [mergedValue, resize]);

  const textarea = (
    <textarea
      ref={composeRefs(ref, innerRef)}
      rows={rows}
      className={cn(
        'flex min-h-[60px] w-full rounded-lg border border-transparent bg-surface-raised px-3 py-2 text-base shadow-field dark:shadow-field-dark outline-none transition-[color,box-shadow] placeholder:text-ink-tertiary md:text-sm',
        'hover:shadow-field-hover',
        'focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15',
        'disabled:cursor-not-allowed disabled:opacity-50',
        autoSize && 'resize-none',
        statusPlainClasses(status),
        !showCount && className,
      )}
      style={showCount ? undefined : style}
      maxLength={maxLength}
      value={value !== undefined ? mergedValue : undefined}
      defaultValue={value === undefined ? toDisplayString(defaultValue) : undefined}
      onChange={(e) => {
        setInnerValue(e.target.value);
        onChange?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onPressEnter?.(e);
        onKeyDown?.(e);
      }}
      {...rest}
    />
  );

  if (!showCount) return textarea;

  return (
    <div className={cn('w-full', className)} style={style}>
      {textarea}
      <div className="mt-1 text-right text-xs text-muted-foreground">
        {mergedValue.length}
        {maxLength != null ? ` / ${maxLength}` : ''}
      </div>
    </div>
  );
});
TextArea.displayName = 'CompatTextArea';

/* ------------------------------- Password ------------------------------- */

export interface PasswordProps extends InputProps {
  visibilityToggle?: boolean | { visible?: boolean; onVisibleChange?: (visible: boolean) => void };
  iconRender?: (visible: boolean) => React.ReactNode;
}

const Password = React.forwardRef<HTMLInputElement, PasswordProps>((props, ref) => {
  const { visibilityToggle = true, iconRender, suffix, ...rest } = props;
  const toggleObj = typeof visibilityToggle === 'object' ? visibilityToggle : undefined;
  const [innerVisible, setInnerVisible] = React.useState(false);
  const visible = toggleObj?.visible !== undefined ? toggleObj.visible : innerVisible;

  const toggle = () => {
    if (toggleObj?.visible === undefined) setInnerVisible(!visible);
    toggleObj?.onVisibleChange?.(!visible);
  };

  const icon = iconRender
    ? iconRender(visible)
    : visible
      ? <Eye size={16} />
      : <EyeOff size={16} />;

  const suffixNode = visibilityToggle ? (
    <span className="flex items-center gap-2">
      <span
        role="button"
        tabIndex={-1}
        aria-label={visible ? 'hide password' : 'show password'}
        className="flex cursor-pointer items-center text-muted-foreground transition-colors hover:text-foreground"
        onMouseDown={(e) => e.preventDefault()}
        onClick={toggle}
      >
        {icon}
      </span>
      {suffix}
    </span>
  ) : (
    suffix
  );

  return (
    <InternalInput ref={ref} {...rest} type={visible ? 'text' : 'password'} suffix={suffixNode} />
  );
});
Password.displayName = 'CompatInputPassword';

/* -------------------------------- Search -------------------------------- */

export interface SearchProps extends InputProps {
  onSearch?: (
    value: string,
    event?:
      | React.ChangeEvent<HTMLInputElement>
      | React.MouseEvent<HTMLElement>
      | React.KeyboardEvent<HTMLInputElement>,
  ) => void;
  enterButton?: React.ReactNode;
  loading?: boolean;
}

const Search = React.forwardRef<HTMLInputElement, SearchProps>((props, ref) => {
  const {
    onSearch,
    enterButton,
    loading,
    onPressEnter,
    onChange,
    className,
    style,
    disabled,
    ...rest
  } = props;

  const innerRef = React.useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // The clear button dispatches a synthetic change with type 'click' (antd behavior).
    if (e && e.target && e.type === 'click') onSearch?.('', e);
    onChange?.(e);
  };

  const triggerSearch = (
    e: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLInputElement>,
  ) => {
    onSearch?.(innerRef.current?.value ?? '', e);
  };

  const buttonContent = loading ? (
    <Loader2 size={16} className="animate-spin" />
  ) : enterButton == null || enterButton === true || enterButton === false ? (
    <SearchIcon size={16} />
  ) : (
    enterButton
  );

  return (
    <span className={cn('flex w-full items-stretch', className)} style={style}>
      <InternalInput
        ref={composeRefs(ref, innerRef)}
        {...rest}
        disabled={disabled}
        className="rounded-r-none"
        onChange={handleChange}
        onPressEnter={(e) => {
          onPressEnter?.(e);
          triggerSearch(e);
        }}
      />
      <button
        type="button"
        aria-label="search"
        disabled={disabled}
        onClick={triggerSearch}
        className={cn(
          '-ml-px flex shrink-0 items-center justify-center rounded-r-lg border border-transparent bg-surface-raised px-3 text-muted-foreground shadow-field dark:shadow-field-dark outline-none transition-[color,box-shadow]',
          'hover:shadow-field-hover hover:bg-primary-50 hover:text-primary-700 dark:hover:bg-primary-500/10 dark:hover:text-primary-300',
          'focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15',
          'disabled:cursor-not-allowed disabled:opacity-50',
          enterButton === true && 'border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground',
        )}
      >
        {buttonContent}
      </button>
    </span>
  );
});
Search.displayName = 'CompatInputSearch';

/* ------------------------------- Compound ------------------------------- */

export const Input = Object.assign(InternalInput, {
  TextArea,
  Password,
  Search,
});

export { TextArea, Password, Search };
