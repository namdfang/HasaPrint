import type { Category } from 'shared';

export interface CategoryNode {
  id: string;
  name: string;
  depth: number;
  children: CategoryNode[];
}

export interface CategoryOption {
  value: string;
  label: string;
  depth: number;
}

type CategoryLike = Pick<Category, '_id' | 'name' | 'parentId' | 'createdAt'> & { parent?: { _id: string } | null };

const parentIdOf = (c: CategoryLike) => c.parent?._id ?? c.parentId ?? null;

const byCreatedAt = (a: CategoryLike, b: CategoryLike) =>
  new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime() || a.name.localeCompare(b.name);

/** Cây category nhiều cấp; anh em xếp theo thứ tự tạo (cũ → mới). */
export function buildCategoryTree(categories: CategoryLike[]): CategoryNode[] {
  const ids = new Set(categories.map((c) => c._id));
  const childrenOf = new Map<string | null, CategoryLike[]>();
  categories.forEach((c) => {
    const pid = parentIdOf(c);
    const key = pid && ids.has(pid) ? pid : null;
    childrenOf.set(key, [...(childrenOf.get(key) ?? []), c]);
  });

  const build = (parentId: string | null, depth: number, seen: Set<string>): CategoryNode[] =>
    [...(childrenOf.get(parentId) ?? [])]
      .filter((c) => !seen.has(c._id))
      .sort(byCreatedAt)
      .map((c) => ({
        id: c._id,
        name: c.name,
        depth,
        children: build(c._id, depth + 1, new Set([...seen, c._id])),
      }));

  return build(null, 1, new Set());
}

/** Option cho Select: nhãn là đường dẫn đầy đủ ("Cha › Con › Cháu"), thứ tự theo cây. */
export function buildCategoryOptions(categories: CategoryLike[]): CategoryOption[] {
  const options: CategoryOption[] = [];
  const walk = (nodes: CategoryNode[], prefix: string[]) =>
    nodes.forEach((node) => {
      const path = [...prefix, node.name];
      options.push({ value: node.id, label: path.join(' › '), depth: node.depth });
      walk(node.children, path);
    });
  walk(buildCategoryTree(categories), []);
  return options;
}

/** Id của category và mọi con/cháu của nó. */
export function collectCategoryIds(node: CategoryNode): string[] {
  return [node.id, ...node.children.flatMap(collectCategoryIds)];
}

/** Chuỗi node từ gốc tới category có id cho trước (rỗng nếu không thấy). */
export function findCategoryPath(nodes: CategoryNode[], id: string): CategoryNode[] {
  for (const node of nodes) {
    if (node.id === id) return [node];
    const sub = findCategoryPath(node.children, id);
    if (sub.length) return [node, ...sub];
  }
  return [];
}
