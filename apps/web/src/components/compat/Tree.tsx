import { Check, ChevronRight, Minus } from '@/components/icons';
import React, { useMemo, useState } from 'react';
import { cn } from '@/utils';

export interface TreeDataNode {
  title?: React.ReactNode;
  key: React.Key;
  children?: TreeDataNode[];
  disabled?: boolean;
  disableCheckbox?: boolean;
}

type CheckedKeysValue = React.Key[] | { checked: React.Key[]; halfChecked: React.Key[] };

export interface TreeProps {
  treeData?: TreeDataNode[];
  checkable?: boolean;
  checkedKeys?: CheckedKeysValue;
  defaultCheckedKeys?: React.Key[];
  onCheck?: (checkedKeys: React.Key[], info: { checked: boolean; node: TreeDataNode }) => void;
  expandedKeys?: React.Key[];
  defaultExpandedKeys?: React.Key[];
  onExpand?: (expandedKeys: React.Key[], info: { expanded: boolean; node: TreeDataNode }) => void;
  selectable?: boolean;
  selectedKeys?: React.Key[];
  onSelect?: (selectedKeys: React.Key[], info: { selected: boolean; node: TreeDataNode }) => void;
  defaultExpandAll?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function collectKeys(node: TreeDataNode, out: React.Key[] = []): React.Key[] {
  out.push(node.key);
  node.children?.forEach((child) => collectKeys(child, out));
  return out;
}

function allKeys(nodes: TreeDataNode[]): React.Key[] {
  const out: React.Key[] = [];
  nodes.forEach((n) => collectKeys(n, out));
  return out;
}

/** Post-order pass: a parent is checked iff all of its children are checked. */
function normalizeParents(nodes: TreeDataNode[], checked: Set<React.Key>) {
  const visit = (node: TreeDataNode) => {
    if (!node.children || node.children.length === 0) return;
    node.children.forEach(visit);
    if (node.children.every((c) => checked.has(c.key))) checked.add(node.key);
    else checked.delete(node.key);
  };
  nodes.forEach(visit);
}

function isHalfChecked(node: TreeDataNode, checked: Set<React.Key>): boolean {
  if (checked.has(node.key) || !node.children?.length) return false;
  const keys = allKeys(node.children);
  return keys.some((k) => checked.has(k));
}

export function Tree({
  treeData = [],
  checkable,
  checkedKeys,
  defaultCheckedKeys,
  onCheck,
  expandedKeys,
  defaultExpandedKeys,
  onExpand,
  selectable = true,
  selectedKeys,
  onSelect,
  defaultExpandAll,
  className,
  style,
}: TreeProps) {
  const [internalChecked, setInternalChecked] = useState<React.Key[]>(defaultCheckedKeys || []);
  const [internalExpanded, setInternalExpanded] = useState<React.Key[]>(() =>
    defaultExpandAll ? allKeys(treeData) : defaultExpandedKeys || [],
  );
  const [internalSelected, setInternalSelected] = useState<React.Key[]>([]);

  const checkedArray = useMemo(() => {
    const source = checkedKeys !== undefined ? checkedKeys : internalChecked;
    return Array.isArray(source) ? source : source.checked;
  }, [checkedKeys, internalChecked]);
  const checkedSet = useMemo(() => new Set(checkedArray), [checkedArray]);
  const expanded = new Set(expandedKeys !== undefined ? expandedKeys : internalExpanded);
  const selected = new Set(selectedKeys !== undefined ? selectedKeys : internalSelected);

  const handleCheck = (node: TreeDataNode) => {
    const next = new Set(checkedSet);
    const subtree = collectKeys(node);
    const nowChecked = !checkedSet.has(node.key);
    subtree.forEach((k) => (nowChecked ? next.add(k) : next.delete(k)));
    normalizeParents(treeData, next);
    const result = Array.from(next);
    setInternalChecked(result);
    onCheck?.(result, { checked: nowChecked, node });
  };

  const handleExpand = (node: TreeDataNode) => {
    const next = new Set(expanded);
    const nowExpanded = !next.has(node.key);
    if (nowExpanded) next.add(node.key);
    else next.delete(node.key);
    const result = Array.from(next);
    setInternalExpanded(result);
    onExpand?.(result, { expanded: nowExpanded, node });
  };

  const handleSelect = (node: TreeDataNode) => {
    if (!selectable || node.disabled) return;
    const nowSelected = !selected.has(node.key);
    const result = nowSelected ? [node.key] : [];
    setInternalSelected(result);
    onSelect?.(result, { selected: nowSelected, node });
  };

  const renderNodes = (nodes: TreeDataNode[], depth: number): React.ReactNode => (
    <ul className={cn('list-none m-0 p-0', depth > 0 && 'pl-6')}>
      {nodes.map((node) => {
        const hasChildren = !!node.children?.length;
        const isExpanded = expanded.has(node.key);
        const isChecked = checkedSet.has(node.key);
        const half = isHalfChecked(node, checkedSet);

        return (
          <li key={node.key}>
            <div
              className={cn(
                'flex items-center gap-1.5 py-1 rounded-md',
                node.disabled && 'opacity-50 pointer-events-none',
              )}
            >
              <button
                type="button"
                aria-label={isExpanded ? 'Collapse' : 'Expand'}
                onClick={() => handleExpand(node)}
                className={cn(
                  'inline-flex items-center justify-center w-5 h-5 shrink-0 bg-transparent border-0 p-0 text-ink-tertiary hover:text-ink-primary cursor-pointer transition-transform',
                  isExpanded && 'rotate-90',
                  !hasChildren && 'invisible',
                )}
              >
                <ChevronRight size={14} />
              </button>

              {checkable && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={half ? 'mixed' : isChecked}
                  disabled={node.disableCheckbox}
                  onClick={() => handleCheck(node)}
                  className={cn(
                    'inline-flex items-center justify-center w-4 h-4 shrink-0 rounded-sm border cursor-pointer p-0 transition-colors',
                    isChecked || half
                      ? 'bg-primary-500 border-primary-500 text-white'
                      : 'bg-surface-raised border-surface-border hover:border-primary-400 text-transparent',
                    node.disableCheckbox && 'opacity-50 cursor-not-allowed',
                  )}
                >
                  {half ? <Minus size={11} strokeWidth={3} /> : <Check size={11} strokeWidth={3} />}
                </button>
              )}

              <span
                onClick={() => handleSelect(node)}
                className={cn(
                  'px-1.5 py-0.5 rounded text-sm text-ink-primary select-none',
                  selectable && 'cursor-pointer hover:bg-surface-subtle',
                  selected.has(node.key) && 'bg-primary-100 dark:bg-primary-500/20',
                )}
              >
                {node.title}
              </span>
            </div>
            {hasChildren && isExpanded && renderNodes(node.children!, depth + 1)}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className={className} style={style}>
      {renderNodes(treeData, 0)}
    </div>
  );
}
