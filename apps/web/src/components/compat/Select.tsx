import { Check, ChevronDown, Loader2, X } from '@/components/icons';
import React from 'react';
import { Command, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/utils';

type RawValue = string | number | null;

export interface LabeledValue {
  key?: string;
  label?: React.ReactNode;
  value: RawValue;
}

export interface DefaultOptionType {
  label?: any;
  value?: any;
  disabled?: boolean;
  children?: React.ReactNode;
  title?: string;
  className?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}
export type BaseOptionType = DefaultOptionType;

export type FilterFunc<OptionType = DefaultOptionType> = (
  inputValue: string,
  option?: OptionType,
) => boolean;

export interface RefSelectProps {
  focus: () => void;
  blur: () => void;
  nativeElement: HTMLButtonElement | null;
}

export interface SelectProps<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ValueType = any,
  OptionType extends DefaultOptionType = DefaultOptionType,
> {
  value?: ValueType;
  defaultValue?: ValueType;
  onChange?: (value: ValueType, option?: OptionType | OptionType[]) => void;
  options?: OptionType[];
  children?: React.ReactNode;
  mode?: 'multiple' | 'tags';
  placeholder?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  allowClear?: boolean | { clearIcon?: React.ReactNode };
  showSearch?: boolean;
  autoClearSearchValue?: boolean;
  filterOption?: boolean | FilterFunc<OptionType>;
  optionFilterProp?: string;
  optionLabelProp?: string;
  onSearch?: (value: string) => void;
  searchValue?: string;
  labelInValue?: boolean;
  maxTagCount?: number | 'responsive';
  maxTagPlaceholder?: React.ReactNode | ((omittedValues: LabeledValue[]) => React.ReactNode);
  notFoundContent?: React.ReactNode;
  dropdownRender?: (menu: React.ReactElement) => React.ReactNode;
  dropdownStyle?: React.CSSProperties;
  popupClassName?: string;
  /** Deprecated antd alias of popupClassName */
  dropdownClassName?: string;
  popupMatchSelectWidth?: boolean | number;
  /** Accepted for API compat — dropdown always portals to body (Radix Portal). */
  getPopupContainer?: (triggerNode: HTMLElement) => HTMLElement;
  open?: boolean;
  defaultOpen?: boolean;
  onDropdownVisibleChange?: (open: boolean) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onSelect?: (value: any, option: OptionType) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onDeselect?: (value: any, option: OptionType) => void;
  onClear?: () => void;
  optionRender?: (
    option: OptionType & { data: OptionType },
    info: { index: number },
  ) => React.ReactNode;
  tagRender?: (props: {
    label: React.ReactNode;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    value: any;
    closable: boolean;
    disabled?: boolean;
    onClose: (event?: React.MouseEvent) => void;
  }) => React.ReactElement;
  /** cmdk highlights the first item by default; accepted for API compat. */
  defaultActiveFirstOption?: boolean;
  size?: 'large' | 'middle' | 'small';
  status?: 'error' | 'warning';
  variant?: 'outlined' | 'borderless' | 'filled';
  bordered?: boolean;
  /** Accepted for API compat — list is not virtualized. */
  virtual?: boolean;
  listHeight?: number;
  suffixIcon?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  id?: string;
  tabIndex?: number;
  onFocus?: React.FocusEventHandler<HTMLButtonElement>;
  onBlur?: React.FocusEventHandler<HTMLButtonElement>;
  onKeyDown?: React.KeyboardEventHandler<HTMLButtonElement>;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  onMouseEnter?: React.MouseEventHandler<HTMLButtonElement>;
  onMouseLeave?: React.MouseEventHandler<HTMLButtonElement>;
  'aria-label'?: string;
}

export interface OptionProps extends Omit<DefaultOptionType, 'label'> {
  value?: RawValue;
  label?: React.ReactNode;
  children?: React.ReactNode;
}

/** Stub — never rendered directly; parsed by <Select> into option data. */
function Option(_props: OptionProps): React.ReactElement | null {
  return null;
}
Option.isSelectOption = true;

function OptGroup(_props: { label?: React.ReactNode; children?: React.ReactNode }): React.ReactElement | null {
  return null;
}
OptGroup.isSelectOptGroup = true;

function flattenOptionElements(nodes: React.ReactNode): React.ReactElement[] {
  const out: React.ReactElement[] = [];
  React.Children.forEach(nodes, (child) => {
    if (!React.isValidElement(child)) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const props = child.props as any;
    if (child.type === React.Fragment || (child.type as { isSelectOptGroup?: boolean })?.isSelectOptGroup) {
      out.push(...flattenOptionElements(props?.children));
      return;
    }
    out.push(child);
  });
  return out;
}

function optionsFromChildren(children: React.ReactNode): DefaultOptionType[] {
  return flattenOptionElements(children)
    .filter((child) => child.props && typeof child.props === 'object' && 'value' in (child.props as object))
    .map((child) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const props = child.props as any;
      return { ...props, label: props.label ?? props.children };
    });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toLabeledArray(raw: any, labelInValue?: boolean): LabeledValue[] {
  if (raw === undefined || raw === null) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr
    .filter((item) => item !== undefined && item !== null)
    .map((item) =>
      labelInValue && typeof item === 'object'
        ? { value: item.value, label: item.label, key: item.key }
        : { value: item },
    );
}

function nodeToString(node: React.ReactNode): string {
  if (node === undefined || node === null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeToString).join('');
  return '';
}

// Heights aligned 1:1 with compat Input / ui Input (h-8 / h-10 / h-11) so
// Select and Input line up in filter bars. `min-h` (not `h`) keeps multi-select
// tag rows able to grow past a single line.
const SIZE_CLS: Record<'large' | 'middle' | 'small', string> = {
  small: 'min-h-8 px-2 text-sm',
  middle: 'min-h-10 px-3 text-sm',
  large: 'min-h-11 px-3 text-base',
};

const InternalSelect = React.forwardRef<RefSelectProps, SelectProps>((props, ref) => {
  const {
    value: valueProp,
    defaultValue,
    onChange,
    options,
    children,
    mode,
    placeholder,
    disabled,
    loading,
    allowClear,
    showSearch,
    autoClearSearchValue = true,
    filterOption,
    optionFilterProp,
    optionLabelProp,
    onSearch,
    searchValue,
    labelInValue,
    maxTagCount,
    maxTagPlaceholder,
    notFoundContent,
    dropdownRender,
    dropdownStyle,
    popupClassName,
    dropdownClassName,
    popupMatchSelectWidth = true,
    getPopupContainer: _getPopupContainer,
    open: openProp,
    defaultOpen,
    onDropdownVisibleChange,
    onSelect,
    onDeselect,
    onClear,
    optionRender,
    tagRender,
    defaultActiveFirstOption: _defaultActiveFirstOption,
    size = 'middle',
    status,
    variant,
    bordered = true,
    virtual: _virtual,
    listHeight,
    suffixIcon,
    className,
    style,
    id,
    tabIndex,
    onFocus,
    onBlur,
    onKeyDown,
    onClick,
    onMouseEnter,
    onMouseLeave,
    ...rest
  } = props;

  const multiple = mode === 'multiple' || mode === 'tags';
  const searchable = !!showSearch || mode === 'tags';
  const isControlled = 'value' in props;

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  React.useImperativeHandle(ref, () => ({
    focus: () => triggerRef.current?.focus(),
    blur: () => triggerRef.current?.blur(),
    nativeElement: triggerRef.current,
  }));

  // ----- open state -----
  const [innerOpen, setInnerOpen] = React.useState(!!defaultOpen);
  const open = openProp !== undefined ? openProp : innerOpen;

  // ----- search state -----
  const [innerSearch, setInnerSearch] = React.useState('');
  const search = searchValue !== undefined ? searchValue : innerSearch;
  const handleSearch = (next: string) => {
    setInnerSearch(next);
    onSearch?.(next);
  };

  const setOpen = (next: boolean) => {
    if (disabled) return;
    if (openProp === undefined) setInnerOpen(next);
    onDropdownVisibleChange?.(next);
    if (!next && innerSearch) setInnerSearch('');
  };

  // ----- value state -----
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [innerValue, setInnerValue] = React.useState<any>(defaultValue);
  const rawValue = isControlled ? valueProp : innerValue;
  const selected = React.useMemo(() => toLabeledArray(rawValue, labelInValue), [rawValue, labelInValue]);

  // ----- options -----
  const listOptions = React.useMemo<DefaultOptionType[]>(
    () => options ?? optionsFromChildren(children),
    [options, children],
  );

  const findOption = (val: RawValue | undefined) => listOptions.find((opt) => opt.value === val);
  const isSelected = (val: RawValue | undefined) => selected.some((s) => s.value === val);

  const optionDisplayLabel = (opt: DefaultOptionType): React.ReactNode => {
    if (optionLabelProp && opt[optionLabelProp] !== undefined) return opt[optionLabelProp];
    return opt.label ?? opt.children ?? String(opt.value ?? '');
  };

  const displayLabel = (sel: LabeledValue): React.ReactNode => {
    const opt = findOption(sel.value);
    if (opt) return optionDisplayLabel(opt);
    return sel.label ?? String(sel.value ?? '');
  };

  // ----- filtering -----
  const defaultFilter: FilterFunc = (input, option) => {
    const prop = optionFilterProp ?? 'label';
    const source = option?.[prop] ?? option?.label ?? option?.children ?? option?.value;
    const text =
      typeof source === 'string' || typeof source === 'number' ? String(source) : nodeToString(source as React.ReactNode);
    return text.toLowerCase().includes(input.toLowerCase());
  };
  const filterFn: FilterFunc | null =
    filterOption === false ? null : typeof filterOption === 'function' ? (filterOption as FilterFunc) : defaultFilter;
  const visibleOptions = search && filterFn ? listOptions.filter((opt) => filterFn(search, opt)) : listOptions;

  const trimmedSearch = search.trim();
  const createOption: DefaultOptionType | null =
    mode === 'tags' && trimmedSearch && !listOptions.some((opt) => String(opt.value) === trimmedSearch)
      ? { value: trimmedSearch, label: trimmedSearch }
      : null;

  // ----- change plumbing -----
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const outValue = (sel: LabeledValue): any =>
    labelInValue ? { value: sel.value, label: sel.label ?? displayLabel(sel) } : sel.value;

  const triggerChange = (next: LabeledValue[]) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let nextRaw: any;
    if (multiple) nextRaw = next.map(outValue);
    else nextRaw = next.length ? outValue(next[0]) : undefined;

    if (!isControlled) setInnerValue(nextRaw);

    const matched = next.map((sel) => findOption(sel.value) ?? { value: sel.value, label: sel.label ?? sel.value });
    onChange?.(nextRaw, multiple ? matched : matched[0]);
  };

  const handleSelectOption = (opt: DefaultOptionType) => {
    const sel: LabeledValue = { value: opt.value ?? null, label: optionDisplayLabel(opt) };
    if (multiple) {
      if (isSelected(opt.value)) {
        onDeselect?.(outValue(sel), opt);
        triggerChange(selected.filter((s) => s.value !== opt.value));
      } else {
        onSelect?.(outValue(sel), opt);
        triggerChange([...selected, sel]);
      }
      if (autoClearSearchValue && search) handleSearch('');
    } else {
      onSelect?.(outValue(sel), opt);
      if (!(selected.length === 1 && selected[0].value === opt.value)) triggerChange([sel]);
      setOpen(false);
    }
  };

  const removeValue = (val: RawValue, event?: React.MouseEvent) => {
    event?.stopPropagation();
    if (disabled) return;
    const sel = selected.find((s) => s.value === val);
    if (!sel) return;
    const opt = findOption(val) ?? { value: val, label: sel.label ?? val };
    onDeselect?.(outValue(sel), opt);
    triggerChange(selected.filter((s) => s.value !== val));
  };

  const handleClear = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    triggerChange([]);
    onClear?.();
    if (innerSearch) setInnerSearch('');
  };

  // ----- trigger content -----
  const hasValue = selected.length > 0;
  const showClear = !!allowClear && !disabled && hasValue;

  const renderTag = (sel: LabeledValue) => {
    const label = displayLabel(sel);
    if (tagRender) {
      return (
        <React.Fragment key={String(sel.value)}>
          {tagRender({
            label,
            value: sel.value,
            closable: !disabled,
            disabled,
            onClose: (e) => removeValue(sel.value, e),
          })}
        </React.Fragment>
      );
    }
    return (
      <span
        key={String(sel.value)}
        className="inline-flex max-w-[95%] items-center gap-1 rounded border border-surface-border bg-surface-subtle px-1.5 py-px text-xs text-ink-secondary"
      >
        <span className="truncate">{label}</span>
        {!disabled && (
          <X
            size={12}
            className="shrink-0 cursor-pointer text-ink-secondary transition-colors hover:text-ink-primary"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => removeValue(sel.value, e)}
          />
        )}
      </span>
    );
  };

  let triggerContent: React.ReactNode;
  if (!hasValue) {
    triggerContent = (
      <span className="flex-1 truncate text-muted-foreground">{placeholder ?? ''}</span>
    );
  } else if (multiple) {
    const limit = typeof maxTagCount === 'number' ? maxTagCount : selected.length;
    const shown = selected.slice(0, limit);
    const omitted = selected.slice(limit);
    triggerContent = (
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1 py-0.5">
        {shown.map(renderTag)}
        {omitted.length > 0 && (
          <span className="inline-flex items-center rounded border border-surface-border bg-surface-subtle px-1.5 py-px text-xs text-ink-secondary">
            {typeof maxTagPlaceholder === 'function'
              ? maxTagPlaceholder(omitted)
              : maxTagPlaceholder ?? `+${omitted.length} ...`}
          </span>
        )}
      </span>
    );
  } else {
    triggerContent = <span className="flex-1 truncate text-ink-primary">{displayLabel(selected[0])}</span>;
  }

  const borderless = variant === 'borderless' || bordered === false;

  // ----- dropdown menu -----
  const isEmpty = visibleOptions.length === 0 && !createOption;
  const menu = (
    <Command shouldFilter={false} loop>
      <div className={cn(!searchable && 'sr-only')}>
        <CommandInput
          value={search}
          onValueChange={searchable ? handleSearch : () => undefined}
          placeholder={typeof placeholder === 'string' ? placeholder : 'Search...'}
        />
      </div>
      <CommandList style={listHeight ? { maxHeight: listHeight } : undefined}>
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-4 text-sm text-ink-secondary">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading...
          </div>
        ) : (
          <>
            {isEmpty && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                {notFoundContent ?? 'No data'}
              </div>
            )}
            {createOption && (
              <CommandItem
                key="__create__"
                value="__create__"
                onSelect={() => handleSelectOption(createOption)}
                className="cursor-pointer"
              >
                <span className="flex-1 truncate">{createOption.label}</span>
              </CommandItem>
            )}
            {visibleOptions.map((opt, index) => {
              const active = isSelected(opt.value);
              return (
                <CommandItem
                  key={`${String(opt.value)}-${index}`}
                  value={`${index}-${String(opt.value)}`}
                  disabled={opt.disabled}
                  onSelect={() => handleSelectOption(opt)}
                  title={opt.title}
                  className={cn('cursor-pointer', active && 'font-medium', opt.className)}
                >
                  <span className="min-w-0 flex-1 truncate">
                    {optionRender
                      ? optionRender({ ...opt, data: opt }, { index })
                      : opt.label ?? opt.children ?? String(opt.value ?? '')}
                  </span>
                  {active && <Check className="ml-auto h-4 w-4 shrink-0 text-primary-600 dark:text-primary-400" />}
                </CommandItem>
              );
            })}
          </>
        )}
      </CommandList>
    </Command>
  );

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          {...rest}
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-expanded={open}
          id={id}
          tabIndex={tabIndex}
          disabled={disabled}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          onClick={onClick}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className={cn(
            'group inline-flex w-full items-center gap-1 rounded-lg border border-transparent bg-surface-raised shadow-field dark:shadow-field-dark text-left outline-none transition-[color,box-shadow]',
            'hover:shadow-field-hover',
            'focus-visible:shadow-[inset_0_0_0_1.5px_hsl(var(--ring))] focus-visible:ring-4 focus-visible:ring-primary-500/15',
            'disabled:cursor-not-allowed disabled:opacity-50',
            SIZE_CLS[size],
            borderless && 'border-transparent bg-transparent shadow-none',
            variant === 'filled' && 'border-transparent bg-surface-subtle',
            status === 'error' && 'border-destructive focus-visible:ring-destructive',
            status === 'warning' && 'border-amber-500 dark:border-amber-400',
            className,
          )}
          style={style}
        >
          {triggerContent}
          <span className="relative ml-auto flex shrink-0 items-center text-muted-foreground">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180', showClear && 'group-hover:opacity-0')} />
                {showClear && (
                  <span
                    role="button"
                    aria-label="Clear"
                    className="absolute inset-0 hidden items-center justify-center rounded transition-colors hover:text-ink-primary group-hover:flex"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleClear}
                  >
                    <X className="h-4 w-4" />
                  </span>
                )}
              </>
            )}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className={cn('hasaprint-popover w-auto min-w-[var(--radix-popover-trigger-width)] p-0', popupClassName, dropdownClassName)}
        style={{
          width:
            popupMatchSelectWidth === false
              ? undefined
              : typeof popupMatchSelectWidth === 'number'
                ? popupMatchSelectWidth
                : 'var(--radix-popover-trigger-width)',
          ...dropdownStyle,
        }}
      >
        {dropdownRender ? dropdownRender(menu) : menu}
      </PopoverContent>
    </Popover>
  );
});
InternalSelect.displayName = 'CompatSelect';

type CompoundedSelect = typeof InternalSelect & {
  Option: typeof Option;
  OptGroup: typeof OptGroup;
};

export const Select = Object.assign(InternalSelect, { Option, OptGroup }) as CompoundedSelect;

export default Select;
