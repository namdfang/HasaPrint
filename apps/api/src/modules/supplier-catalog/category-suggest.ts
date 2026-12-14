import type { SupplierCategorySuggestion } from 'shared';

// Gợi ý category HasaPrint cho một nhóm nguồn. Category nguồn rất thô ("Household items" chứa cả cốc, cờ, tranh)
// và hay sai (váy nằm trong "T-shirts"), nên dựa chủ yếu vào tên nhóm. Luật xét theo thứ tự, luật đầu khớp thắng;
// `name`/`parent` là tên category HasaPrint — có sẵn thì dùng, chưa có thì gợi ý tạo mới dưới `parent`.

interface CategoryRule {
  test: RegExp;
  name: string;
  parent: string;
}

const HOME = 'Home Decor & Living';
const SOFT = 'Soft Home Decor';
const WALL = 'Wall & Outdoor Decor';
const RUGS = 'Rugs & Mats';
const HOLIDAY = 'Seasonal & Holiday Decor';
const APPAREL = '2D Apparel';
const ACCESSORIES = 'Accessories';
const DRINKWARE = 'Drinkware';

const RULES: CategoryRule[] = [
  // Đồ nhà cửa trước: tên chúng hay chứa chữ của quần áo ("tree skirt", "pillow case")
  { test: /tree skirt/, name: 'Christmas Tree Skirt', parent: HOLIDAY },
  { test: /ornament|pendant/, name: 'Ornament', parent: HOLIDAY },
  { test: /shower curtain|bathroom \d?-?\s?piece/, name: 'Shower Curtain', parent: SOFT },
  { test: /tablecloth|placemat/, name: 'Table Linen', parent: SOFT },
  { test: /table runner|table flag/, name: 'Table Runner', parent: SOFT },
  { test: /curtain|window cover/, name: 'Curtain', parent: SOFT },
  { test: /tapestry|background fabric/, name: 'Tapestry', parent: SOFT },
  { test: /blanket/, name: 'Blanket', parent: SOFT },
  { test: /pillow|cushion/, name: 'Pillow', parent: SOFT },
  { test: /beach towel|sunshade cloth/, name: 'Beach Towel', parent: SOFT },
  { test: /\brugs?\b|carpet/, name: 'Rug', parent: RUGS },
  { test: /\bmats?\b|doormat/, name: 'Floor Mat', parent: RUGS },
  { test: /license plate/, name: 'License Plate', parent: WALL },
  { test: /flag|banner/, name: 'Flag', parent: WALL },
  { test: /suncatcher/, name: 'Suncatcher', parent: WALL },
  { test: /calendar/, name: 'Calendar', parent: WALL },
  { test: /clock/, name: 'Wall Clock', parent: WALL },
  { test: /metal sign|tin sign|tin painting|iron (sheet|plate)|alumin(i)?um plate/, name: 'Metal Sign', parent: WALL },
  // Túi trước tranh: "Canvas Tote Bag" không phải tranh canvas
  { test: /tote|canvas bag|drawstring bag|shoulder.*bag/, name: 'Tote Bag', parent: ACCESSORIES },
  { test: /\bbags?\b|wallet|card (case|holder)|cigarette case|storage box|lunch box/, name: 'Bags & Wallets', parent: ACCESSORIES },
  { test: /painting|frameless|unframed|poster|picture|scroll|triptych|canvas/, name: 'Wall Art', parent: WALL },
  { test: /acrylic lamp|night light/, name: 'Acrylic Lamp', parent: HOME },
  { test: /acrylic|photo holder/, name: 'Acrylic Plaque', parent: HOME },
  { test: /mirror/, name: 'Mirror', parent: HOME },
  // Đồ uống
  { test: /\bmugs?\b|coffee cup|eggshell cup/, name: 'Mug', parent: DRINKWARE },
  { test: /tumbler|thermos|\bcup\b/, name: 'Tumbler', parent: DRINKWARE },
  { test: /\b(wine|beer|drinking) glass/, name: 'Glass', parent: DRINKWARE },
  // Phụ kiện
  { test: /mouse pad/, name: 'Mouse Pad', parent: ACCESSORIES },
  { test: /backpack/, name: 'Backpack', parent: ACCESSORIES },
  { test: /notebook|plan book|laptop|journal/, name: 'Notebook', parent: ACCESSORIES },
  { test: /puzzle/, name: 'Jigsaw Puzzle', parent: ACCESSORIES },
  { test: /sticker/, name: 'Sticker', parent: ACCESSORIES },
  { test: /lighter/, name: 'Lighter', parent: ACCESSORIES },
  { test: /graduation|stole|shawl/, name: 'Graduation Stole', parent: ACCESSORIES },
  { test: /\bpets?\b/, name: 'Pet Apparel', parent: ACCESSORIES },
  { test: /washed.*baseball cap/, name: 'Washed Baseball Cap', parent: ACCESSORIES },
  { test: /\b(caps?|hats?|beanie|visor)\b/, name: 'Hats & Caps', parent: ACCESSORIES },
  // Quần áo
  { test: /\bzip/, name: 'Zip Hoodie', parent: APPAREL },
  { test: /hoodie|hooded/, name: 'Hoodie', parent: APPAREL },
  { test: /sweatshirt|crewneck/, name: 'Sweatshirt', parent: APPAREL },
  { test: /long sleeve/, name: 'Long Sleeves', parent: APPAREL },
  { test: /haha clothes|romper|onesie|bodysuit|infant/, name: 'Infant Apparel', parent: APPAREL },
  { test: /toddler/, name: 'Toddler Apparel', parent: APPAREL },
  { test: /child|\bkids?\b|youth|girls?'?|boys?'?/, name: 'Youth Apparel', parent: APPAREL },
  { test: /dress|skirt|nightgown|swimwear|underwear|bikini|blouse|women|lady|ladies/, name: 'Women', parent: APPAREL },
  { test: /tank top|\bvest\b/, name: 'Tank Top', parent: APPAREL },
  { test: /\bshorts\b|pants|trousers|leggings|joggers/, name: 'Pants', parent: APPAREL },
  { test: /t-?shirt|\btee\b|jersey|short sleeve/, name: 'T-Shirt', parent: APPAREL },
];

export interface CategoryLite {
  _id: string;
  name: string;
  parentId?: string;
}

const tokens = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2)
    .map((word) => word.replace(/(es|s)$/, ''));

export class CategorySuggester {
  private readonly byName = new Map<string, CategoryLite>();
  private readonly byId = new Map<string, CategoryLite>();

  constructor(private readonly categories: CategoryLite[]) {
    categories.forEach((category) => {
      this.byName.set(category.name.trim().toLowerCase(), category);
      this.byId.set(category._id, category);
    });
  }

  pathOf(categoryId: string): string {
    const names: string[] = [];
    let current = this.byId.get(categoryId);

    while (current && names.length < 5) {
      names.unshift(current.name);
      current = current.parentId ? this.byId.get(current.parentId) : undefined;
    }

    return names.join(' › ');
  }

  suggest(title: string, sourcePath: string[] = []): SupplierCategorySuggestion | null {
    const text = title.toLowerCase();
    const rule = RULES.find((item) => item.test.test(text));

    if (rule) {
      const existing = this.byName.get(rule.name.toLowerCase());

      if (existing) return { categoryId: existing._id, name: existing.name, path: this.pathOf(existing._id), isNew: false };

      const parent = this.byName.get(rule.parent.toLowerCase());

      return {
        name: rule.name,
        path: parent ? `${this.pathOf(parent._id)} › ${rule.name}` : rule.name,
        parentId: parent?._id,
        isNew: true,
      };
    }

    // Không luật nào khớp: category lá có đủ mọi từ trong tên nhóm (hoặc category nguồn)
    const words = new Set([...tokens(title), ...sourcePath.flatMap(tokens)]);
    const parents = new Set(this.categories.map((category) => category.parentId).filter(Boolean));
    const match = this.categories
      .filter((category) => !parents.has(category._id))
      .map((category) => ({ category, own: tokens(category.name) }))
      .filter(({ own }) => own.length > 0 && own.every((word) => words.has(word)))
      .sort((a, b) => b.own.length - a.own.length)[0];

    return match
      ? { categoryId: match.category._id, name: match.category.name, path: this.pathOf(match.category._id), isNew: false }
      : null;
  }
}

// Code category 8 ký tự in hoa (CodeZod): chữ đầu của tên + phần ngẫu nhiên
export const categoryCode = (name: string): string => {
  const head = name
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
  const random = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '');

  return `${head}${random}`.padEnd(8, 'X').slice(0, 8);
};
