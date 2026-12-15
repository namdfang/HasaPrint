import axios from 'axios';

import type {
  SupplierComboItem,
  SupplierNamedValue,
  SupplierPrintSpec,
} from './supplier-catalog.entity';

// nexus: API public của SPA, không cần đăng nhập (giá giống hệt API distribution có token).
// Host nằm ở env (NEXUS_WEB_URL, NEXUS_IMAGE_HOSTS) — không ghi tên miền nguồn trong code.
export const NEXUS_SOURCE = 'nexus';

export const nexusWebUrl = (): string => (process.env.NEXUS_WEB_URL || '').replace(/\/+$/, '');

export const nexusImageHosts = (): string[] =>
  (process.env.NEXUS_IMAGE_HOSTS || '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean);

export const isNexusImage = (url: string): boolean => nexusImageHosts().some((host) => url.startsWith(host));

const nexusApiUrl = (): string => {
  const base = nexusWebUrl();

  if (!base) throw new Error('NEXUS_WEB_URL is not configured');

  return `${base}/req/frontend/basicProduct`;
};
const NEXUS_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

// ---------- Dịch tiếng Trung ----------

// Cụm dài đặt trước cụm ngắn chứa nó.
const NEXUS_TERMS: Array<[string, string]> = [
  ['胸围1/2', 'Half chest'],
  ['腰围1/2', 'Half waist'],
  ['臀围1/2', 'Half hip'],
  ['下单专用地址', ' order address'],
  ['详细地址', 'Address'],
  ['邮政编码', 'Zip code'],
  ['联系电话', 'Phone'],
  ['联系人', 'Contact'],
  ['城市', 'City'],
  ['州', 'State'],
  ['地址', ' address'],
  ['工厂', ' factory'],
  ['衣长', 'Length'],
  ['裤长', 'Pants length'],
  ['袖长', 'Sleeve length'],
  ['肩宽', 'Shoulder width'],
  ['胸围', 'Chest'],
  ['腰围', 'Waist'],
  ['臀围', 'Hip'],
  ['帽围', 'Head circumference'],
  ['帽檐', 'Brim'],
  ['容量', 'Capacity'],
  ['厚度', 'Thickness'],
  ['直径', 'Diameter'],
  ['重量', 'Weight'],
  ['长', 'Length'],
  ['宽', 'Width'],
  ['高', 'Height'],
  ['UV喷印', 'UV printing'],
  ['热转印', 'Heat transfer'],
  ['烫画', 'Heat transfer'],
  ['数码直喷', 'DTG'],
  ['直喷', 'DTG'],
  ['刺绣', 'Embroidery'],
  ['热升华', 'Sublimation'],
  ['升华', 'Sublimation'],
  ['数码印花', 'Digital printing'],
  ['丝印', 'Screen printing'],
  ['激光雕刻', 'Laser engraving'],
  ['激光', 'Laser'],
  ['亚克力', 'Acrylic'],
  ['涤棉', 'Poly-cotton'],
  ['仿棉', 'Cotton-like'],
  ['纯棉', 'Cotton'],
  ['棉', 'Cotton'],
  ['涤纶', 'Polyester'],
  ['聚酯纤维', 'Polyester'],
  ['法兰绒', 'Flannel'],
  ['帆布', 'Canvas'],
  ['皮革', 'Leather'],
  ['陶瓷', 'Ceramic'],
  ['不锈钢', 'Stainless steel'],
  ['马口铁', 'Tinplate'],
  ['铝', 'Aluminum'],
  ['铁', 'Iron'],
  ['玻璃', 'Glass'],
  ['亚麻', 'Linen'],
  ['木', 'Wood'],
  ['毛绒', 'Plush'],
  ['塑料', 'Plastic'],
  ['纸', 'Paper'],
  ['均码', 'One Size'],
  // Màu
  ['米白色', 'Off White'],
  ['藏青色', 'Navy'],
  ['卡其色', 'Khaki'],
  ['咖啡色', 'Coffee'],
  ['白色', 'White'],
  ['黑色', 'Black'],
  ['灰色', 'Grey'],
  ['红色', 'Red'],
  ['蓝色', 'Blue'],
  ['粉色', 'Pink'],
  ['绿色', 'Green'],
  ['黄色', 'Yellow'],
  ['紫色', 'Purple'],
  ['杏色', 'Apricot'],
  ['棕色', 'Brown'],
  ['橙色', 'Orange'],
  ['彩色', 'Multicolor'],
  ['透明', 'Clear'],
];

const NEXUS_PUNCTUATION: Record<string, string> = {
  '（': ' (',
  '）': ')',
  '：': ': ',
  '，': ', ',
  '；': '; ',
  '。': '. ',
  '、': ', ',
  '【': '',
  '】': ': ',
};

const CJK_RE = /[⺀-鿿豈-﫿＀-／　-〿]/;
const CJK_GLOBAL_RE = /[⺀-鿿豈-﫿　-〿]+/g;

export const hasCjk = (text: string): boolean => CJK_RE.test(text);

// Dịch theo bảng thuật ngữ; phần không dịch được giữ nguyên (tool Nexus Clone cho người dùng sửa ở form)
export const translateNexus = (text: string): string =>
  NEXUS_TERMS.reduce((acc, [cn, en]) => acc.split(cn).join(en), text)
    .replace(/[（）：，；。、【】]/g, (char) => NEXUS_PUNCTUATION[char] ?? char)
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

// Bản dùng cho catalog: dịch rồi XOÁ mọi ký tự CJK còn sót (không bao giờ để tiếng Trung lên catalog)
export const toEnglish = (text: string): { text: string; stripped: boolean } => {
  const translated = translateNexus(text);
  const stripped = hasCjk(translated);

  return {
    text: translated
      .replace(CJK_GLOBAL_RE, ' ')
      .replace(/\(\s*\)/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .trim(),
    stripped,
  };
};

export const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// "blackish  green" -> "Blackish Green"
export const tidyOption = (value: string): string =>
  value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/(^|[\s\-(/])([a-z])/g, (_, sep: string, char: string) => sep + char.toUpperCase());

// Size thống nhất giữa các xưởng: XXL → 2XL, xs → XS, onesize → One Size
export const normalizeSize = (value: string): string => {
  const tidy = tidyOption(value);
  const upper = tidy.toUpperCase().replace(/\s+/g, '');
  const multiX = /^(X{2,5})L$/.exec(upper);

  if (multiX) return `${multiX[1].length}XL`;
  if (/^(\d)XL$|^X{0,1}[SML]$|^XS$|^XL$/.test(upper)) return upper;
  if (/^(ONESIZE|ALL|FREESIZE)$/.test(upper)) return 'One Size';

  const dims = /^(\d+(?:\.\d+)?)\s*[*×xX]\s*(\d+(?:\.\d+)?)\s*(inch(es)?|in|"|cm)?$/i.exec(tidy);

  if (dims) return `${dims[1]}x${dims[2]} ${dims[3] && /cm/i.test(dims[3]) ? 'cm' : 'Inch'}`;

  const oz = /^(\d+(?:\.\d+)?)\s*oz$/i.exec(tidy);

  if (oz) return `${oz[1]} oz`;

  return tidy.replace(/(\d)\s*[*×xX]\s*(\d)/g, '$1x$2');
};

export const isGenericSize = (size: string): boolean => size === 'One Size';

// ---------- Tách tên listing (tiếng Trung, nội bộ) ----------

const CITY_STATE: Array<[string, string]> = [
  ['洛杉矶', 'CA'],
  ['萨克拉门托', 'CA'],
  ['弗里蒙特', 'CA'],
  ['旧金山', 'CA'],
  ['圣地亚哥', 'CA'],
  ['纽约', 'NY'],
  ['新泽西', 'NJ'],
  ['德克萨斯', 'TX'],
  ['休斯顿', 'TX'],
  ['达拉斯', 'TX'],
  ['亚特兰大', 'GA'],
  ['拉斯维加斯', 'NV'],
  ['田纳西', 'TN'],
  ['芝加哥', 'IL'],
  ['迈阿密', 'FL'],
  ['佛罗里达', 'FL'],
  ['西雅图', 'WA'],
  ['俄亥俄', 'OH'],
  ['犹他', 'UT'],
];

// Size nằm bất kỳ đâu trong tên: 60x80in, 53*53inch/135*135cm, 4x6ft, 40oz, tỷ lệ 3:4 (khung tranh)
const SIZE_TOKEN_RE =
  /\d+(?:\.\d+)?\s*(?:x|\*|×)\s*\d+(?:\.\d+)?\s*(?:inch|in|cm|ft|m|英寸)?(?:\s*\/\s*\d+(?:\.\d+)?\s*(?:x|\*|×)\s*\d+(?:\.\d+)?\s*(?:cm|m)?)?|\d+\s*[:：]\s*\d+|\d+(?:\.\d+)?\s*oz/gi;
const SIZE_LEADING_RE = /^\s*(?:\d+(?:\.\d+)?\s*(?:x|\*|×)\s*\d+(?:\.\d+)?\s*(?:inch|in|cm|ft)?|\d+(?:\.\d+)?\s*oz)\s*/i;
// Mặt in ở cuối tên: trước/sau/2 mặt (+ tay áo); quần short: ống trái/phải/cả hai
const SIDE_RE = /[-\s]?(正面|前面|背面|后面|双面定制|双面|左腿|右腿|双腿)(\+双面袖子)?$/;
const COLOR_SUFFIX_RE = /-(手柄)?([一-龥]{1,3}色)$/;
const COLOR_PAREN_RE = /[（(]\s*[一-龥]{1,3}色\s*[)）]/g;

export interface ParsedListingName {
  factoryKey: string; // khoá xưởng (nội bộ)
  factoryState: string; // đoán từ tên thành phố
  printSide: string | null;
  sideRank: number; // ưu tiên chọn listing làm mặt chính: trước < sau
  nameSize?: string;
  groupKey: string;
}

export function parseListingName(rawName: string): ParsedListingName {
  let name = rawName.trim().replace(/\s+/g, ' ');

  // (美国直发-洛杉矶八号工厂) ở cuối = xưởng
  let factoryPart = '';
  const paren = /[（(]([^()（）]*)[)）]\s*$/.exec(name);

  if (paren && /美国|工厂|直发/.test(paren[1])) {
    factoryPart = paren[1];
    name = name.slice(0, paren.index).trim();
  }

  const blank = factoryPart.includes('无印刷图案');
  const factoryKey = factoryPart
    .replace(/无印刷图案\/?/g, '')
    .replace(/美国直发/g, '')
    .replace(/-?支持走uni渠道/gi, '')
    .replace(/工厂/g, '')
    .replace(/[\s\-/]/g, '');
  const factoryState = CITY_STATE.find(([city]) => factoryKey.includes(city))?.[1] ?? '';

  let printSide: string | null = null;
  let sideRank = 0;
  const side = SIDE_RE.exec(name);

  if (side) {
    const both = /^双/.test(side[1]);
    printSide = `${both ? '2 side' : '1 side'}${side[2] ? ' + sleeves' : ''}`;
    sideRank = /背面|后面|右腿/.test(side[1]) ? 1 : 0;
    name = name.slice(0, side.index).trim();
  }

  // Size ở đầu tên → dùng làm nhãn size khi listing chỉ có "One Size"; mọi size token đều bỏ khỏi khoá nhóm
  name = name.replace(/^[a-z]{0,3}\//i, '');
  const leading = SIZE_LEADING_RE.exec(name)?.[0]?.trim();
  const tokens = name.match(SIZE_TOKEN_RE) ?? [];
  const nameSize = leading || tokens.find((token) => !/[:：]/.test(token));

  name = name
    .replace(SIZE_TOKEN_RE, ' ')
    .replace(COLOR_PAREN_RE, '')
    .replace(/多尺寸/g, '')
    .replace(/[（）()]/g, '')
    .replace(/\s+/g, '')
    .replace(/-+/g, '-')
    .replace(COLOR_SUFFIX_RE, '')
    .replace(/^[-/]+|[-/]+$/g, '');

  return {
    factoryKey,
    factoryState,
    printSide,
    sideRank,
    nameSize: nameSize ? normalizeSize(nameSize.replace(/英寸/, 'in').replace(/\s+/g, '')) : undefined,
    groupKey: `${name.toLowerCase()}${blank ? '|blank' : ''}`,
  };
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'for', 'of', 'or', 'the', 'to', 'with', 'in', 'on']);

// "men's double-sided printed t-shirt (gsm180g) - dtf process" -> "Men's Printed T-Shirt (GSM180g)"
export function cleanTitle(enName: string): string {
  const { text } = toEnglish(enName);
  const cleaned = text
    // "(Made in the USA - Sacramento Factory No. 1)", "(American straight hair)" = kho/xưởng gửi thẳng — không được lộ
    .replace(/\s*[(（][^()（）]*(straight hair|made in|factory|direct (ship|deliver)|warehouse|uni channel)[^()（）]*([)）]|$)/gi, ' ')
    .replace(/[-–,\s]*\b[a-z .]*factory no\.?\s*\d+\b/gi, ' ')
    .replace(/\b(american|us|usa|polish|poland)?\s*straight hair\b/gi, ' ')
    .replace(/\(?\s*\b(american straight hair|american direct( shipping| delivery)?|u\.?s\.?a?\.?|made in (the )?u\.?s\.?a?)\b\s*\)?/gi, ' ')
    .replace(/\(?\b(single|double|two|one)[- ]?sided?\b( print(ed|ing)?)?\)?/gi, ' ')
    .replace(/\b\d+\s*:\s*\d+\b/g, ' ')
    .replace(/\(?\b(front|back)( side)?( print(ed|ing)?)?\)?\s*$/i, ' ')
    .replace(/[-–|,\s]*\bDTF\b( process(ing)?)?/gi, ' ')
    .replace(/\(?\b\d+(?:\.\d+)?\s*[x*×]\s*\d+(?:\.\d+)?\s*(inch(es)?|in|cm|ft)?\b\)?/gi, ' ')
    .replace(/\(?\b\d+(?:\.\d+)?\s*oz\b\)?/gi, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\(\s*\|/g, '|')
    .replace(/\(([^)]*)$/, '$1')
    .replace(/(\s*[-–|,/]\s*)+$/g, '')
    .replace(/^\s*[-–|,]\s*/g, '')
    .replace(/\s*\|\s*/g, ' | ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return cleaned
    .split(' ')
    .map((word, index) => {
      if (/[A-Z]{2,}|\d/.test(word)) return word; // GSM, DTF, 180g giữ nguyên
      const lower = word.toLowerCase();

      if (index > 0 && SMALL_WORDS.has(lower)) return lower;

      return lower.replace(/(^|[-(/])([a-z])/g, (_, sep: string, char: string) => sep + char.toUpperCase());
    })
    .join(' ');
}

// ---------- HTTP ----------

export async function nexusGet<T>(path: string, params?: Record<string, string | number>): Promise<T | null> {
  const resp = await axios.get(`${nexusApiUrl()}${path}`, {
    params,
    timeout: 30_000,
    headers: { 'User-Agent': NEXUS_USER_AGENT, accept: 'application/json, text/plain, */*' },
  });

  return resp.data?.status_code === 200 ? (resp.data.data as T) : null;
}

export interface NexusListItem {
  id: number;
  name: string;
  purchase_price: string | number;
  deliver_goods_text?: string;
  delivery_rate_twenty_four?: string;
  delivery_rate_forty_eight?: string;
  colors?: Array<{ id: number; name?: string; en_name?: string }>;
  sizes?: Array<{ id: number; name?: string; en_name?: string }>;
  can_sale_sku?: Record<string, number[]>;
  design_product_image?: string;
}

// Toàn bộ listing kho Mỹ trong 1 request (per_page lớn — chia trang bị trùng/sót vì sort không ổn định)
export async function nexusFetchUsList(): Promise<NexusListItem[]> {
  const data = await nexusGet<{ data: NexusListItem[]; total: number }>('', {
    zone: 'oversea',
    produce_area: 2,
    per_page: 2000,
    page: 1,
    category_id: 0,
    search_source: 1,
  });

  if (!data) throw new Error('Nexus list API failed');

  return data.data;
}

export const parseDays = (text?: string): [number, number] | undefined => {
  const match = /(\d+)\s*[-~]\s*(\d+)/.exec(text ?? '') ?? /(\d+)/.exec(text ?? '');

  if (!match) return undefined;

  const from = Number(match[1]);

  return [from, Number(match[2] ?? from)];
};

export const toRate = (value: unknown): number | null => {
  const number = Number.parseFloat(String(value ?? ''));

  // nguồn trả phần trăm (0–100) → lưu tỷ lệ 0–1
  return Number.isFinite(number) && String(value ?? '').trim() !== ''
    ? Math.round(Math.min(Math.max(number, 0), 100) * 100) / 10000
    : null;
};

const imageOriginal = (url: string): string => url.split('?')[0];

const VIEW_NAMES: Record<string, string> = { A: 'Front', B: 'Back', C: 'Left sleeve', D: 'Right sleeve' };

export interface NexusDetailParsed {
  title: string;
  description: string;
  material: string;
  technology: string;
  categoryPath: string[];
  colors: SupplierNamedValue[];
  sizes: SupplierNamedValue[];
  saleable: Record<string, number[]>;
  items: SupplierComboItem[];
  priceCny: number;
  rate24h: number | null;
  rate48h: number | null;
  productionDays?: [number, number];
  images: Array<{ url: string; colorId?: number }>;
  sizeGuide: string;
  printSpecs: SupplierPrintSpec[];
  addressState: string;
  addressStreet: string;
  addressCity: string;
  addressZip: string;
  contactKey: string;
  issues: string[];
}

interface NexusAttrValue {
  size_id: number;
  attr_value?: Array<{ attr_name: string; attr_value: string; sort?: number }>;
}

// Mô tả tiếng Anh của nguồn → HTML sạch: bỏ ảnh/link, bỏ dòng gợi ý pixel (đã có printGuide), bỏ mọi chữ Trung
function cleanDescription(html: string): { html: string; stripped: boolean } {
  let stripped = false;
  const blocks = html
    .replace(/<img[^>]*>/gi, '')
    .replace(/<a\b[^>]*>(.*?)<\/a>/gi, '$1')
    .split(/<\/(?:h\d|p|div|li)>|<br\s*\/?>/i)
    .map((block) => block.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim())
    .map((block) => {
      const english = toEnglish(block);
      stripped ||= english.stripped;

      return english.text.replace(/^[·•]\s*/, '');
    })
    // mặt in do trục Print side quyết định → bỏ câu "Design Description: Single-sided printing"
    .filter(
      (block) =>
        block &&
        !/(suggested|recommended|proposed)\s+(design\s+|image\s+)?(pixel|resolution)|pixel requirement|建议/i.test(block) &&
        !/(pixel|resolution)[^.]*\d+\s*[x*×]\s*\d+/i.test(block) &&
        !/^(design description\s*:?\s*)?((single|double|one|two)[- ]?sided|front|back)?( print(ing|ed)?)?\s*[.。]?$/i.test(block),
    )
    .filter((block) => block.length > 1);

  return { html: blocks.map((block) => `<p>${escapeHtml(block)}</p>`).join(''), stripped };
}

function sizeGuideHtml(data: Record<string, any>, sizes: SupplierNamedValue[]): string {
  const nameOf = (sizeId: number) => sizes.find((size) => size.id === sizeId)?.name ?? '';
  const rows = ((data.attr_values ?? []) as NexusAttrValue[])
    .map((row) => {
      const values = [...(row.attr_value ?? [])]
        .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
        .map((attr) => `${toEnglish(attr.attr_name).text}: ${toEnglish(String(attr.attr_value)).text}`)
        .filter((value) => !/^:|:\s*$/.test(value));
      const size = nameOf(row.size_id);

      return values.length && size ? `<p><strong>${escapeHtml(size)}</strong> — ${escapeHtml(values.join(' · '))}</p>` : '';
    })
    .filter(Boolean);

  return rows.length ? ['<p><strong>Size chart</strong></p>', ...rows].join('') : '';
}

// Tên thành phố nguồn gõ tay không thống nhất ("SEl Monte", "LA", "Las Vegas Nevada") → tên chuẩn, viết hoa chữ đầu
const CITY_FIXES: Record<string, string> = {
  'sel monte': 'South El Monte',
  la: 'Los Angeles',
  industry: 'City of Industry',
  'las vegas nevada': 'Las Vegas',
};

export function normalizeCity(raw: string): string {
  const city = raw.trim().replace(/\s+/g, ' ');

  return (
    CITY_FIXES[city.toLowerCase()] ??
    city.replace(/\b([a-z])([a-z]*)/gi, (_, first: string, rest: string) => first.toUpperCase() + rest.toLowerCase()).replace(/\bOf\b/g, 'of')
  );
}

// Số nhà gõ tay: viết hoa chữ đầu các từ chữ thường ("305 cox street" → "305 Cox Street"), giữ "FM", "137b"
export function normalizeStreet(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b([a-z])([a-z]*)\b/g, (_, first: string, rest: string) => first.toUpperCase() + rest);
}

// Kích thước file in (px) theo từng mặt: actual_width (mm) × dpi, chiều cao theo tỉ lệ vùng in
function printSpecs(data: Record<string, any>): SupplierPrintSpec[] {
  const dpi = Number(data.dpi) || 300;
  const viewLetters = String(data.views ?? '')
    .split(/[,，]/)
    .map((view) => view.trim().charAt(0).toUpperCase());
  const areas = (data.print_areas ?? []) as Array<{ view_id: number; width: string; height: string }>;
  const actual = (data.actual_sizes ?? []) as Array<{ view_id: number; actual_width: string }>;

  return areas
    .map((area, index) => {
      const ratio = (Number(area.height) || 0) / (Number(area.width) || 1);
      const widths = actual
        .filter((row) => row.view_id === area.view_id)
        .map((row) => Math.round(((Number(row.actual_width) || 0) / 25.4) * dpi))
        .filter((width) => width > 0);

      if (!widths.length || !ratio) return null;

      const widthPx: [number, number] = [Math.min(...widths), Math.max(...widths)];
      const letter = viewLetters[index] ?? '';

      return {
        view: VIEW_NAMES[letter] ?? `Area ${letter || index + 1}`,
        widthPx,
        heightPx: [Math.round(widthPx[0] * ratio), Math.round(widthPx[1] * ratio)] as [number, number],
        dpi,
      };
    })
    .filter((spec): spec is SupplierPrintSpec => spec !== null);
}

export function parseNexusDetail(data: Record<string, any>): NexusDetailParsed {
  const issues: string[] = [];
  const englishName = (value: { name?: string; en_name?: string }, kind: string) => {
    const raw = String(value.en_name || value.name || '').trim();
    const english = toEnglish(raw);

    if (english.stripped || !english.text) issues.push(`${kind} "${english.text || '?'}" had Chinese text`);

    return english.text;
  };

  const colors = ((data.colors ?? []) as Array<{ id: number; name?: string; en_name?: string }>).map((color) => ({
    id: color.id,
    name: tidyOption(englishName(color, 'Color')) || `Color ${color.id}`,
  }));
  const sizes = ((data.sizes ?? []) as Array<{ id: number; name?: string; en_name?: string }>).map((size) => ({
    id: size.id,
    name: normalizeSize(englishName(size, 'Size')) || `Size ${size.id}`,
  }));

  const title = String(data.en_name ?? '').trim();
  const titleEnglish = toEnglish(title);

  if (!title || titleEnglish.stripped) issues.push('Missing English title');

  const description = cleanDescription(String(data.en_desc || ''));

  if (description.stripped) issues.push('Chinese text removed from description');

  const stockItems = (data.stock_sku?.stock_sku_items ?? []) as Array<{
    color_id: number;
    size_id: number;
    code?: string;
    weight?: number;
  }>;
  const items: SupplierComboItem[] = stockItems.map((item) => ({
    colorId: item.color_id,
    sizeId: item.size_id,
    itemCode: item.code,
    weight: item.weight,
  }));

  const images: Array<{ url: string; colorId?: number }> = [];
  const seen = new Set<string>();
  const multiColor = colors.length > 1;

  for (const group of (data.product_show_images ?? []) as Array<{
    color_id?: number;
    images?: Array<{ src?: string; big_src?: string }>;
  }>) {
    for (const image of group.images ?? []) {
      const url = imageOriginal(image.big_src || image.src || '');

      if (url && !seen.has(url)) {
        seen.add(url);
        images.push({ url, colorId: multiColor ? group.color_id : undefined });
      }
    }
  }

  const address = String(data.ship_address ?? '');
  const addressState = /【\s*州\s*】\s*([A-Za-z]{2})\b/.exec(address)?.[1]?.toUpperCase() ?? '';
  const contactKey = (/【\s*联系人\s*】\s*(.+)/.exec(address)?.[1] ?? '').replace(/工厂|\s/g, '');
  // Lấy số nhà + thành phố + ZIP (không lấy điện thoại, tên xưởng); chỉ nhận chữ Latin
  let addressStreet = normalizeStreet(/【\s*详细地址\s*】\s*([^\n【]+)/.exec(address)?.[1] ?? '');
  let addressCity = normalizeCity(/【\s*城市\s*】\s*([A-Za-z][A-Za-z .'-]{1,40})/.exec(address)?.[1] ?? '');
  // Nguồn có khi gõ tên thành phố vào cuối số nhà ("17901 Arenth Ave City of Industy")
  const cityInStreet = /\s+City of Indust\w*$/i;

  if (cityInStreet.test(addressStreet)) {
    addressStreet = addressStreet.replace(cityInStreet, '');
    addressCity = 'City of Industry';
  }
  const addressZip = /【\s*邮政编码\s*】\s*(\d{5})/.exec(address)?.[1] ?? '';

  return {
    title: titleEnglish.text,
    description: description.html,
    material: toEnglish(String(data.product_material_text ?? '')).text,
    technology: toEnglish(String(data.product_technology_text ?? '')).text,
    categoryPath: ((data.stock_sku_category_parents?.[0] ?? []) as Array<{ en_name?: string }>)
      .map((category) => toEnglish(String(category.en_name ?? '')).text)
      .filter(Boolean),
    colors,
    sizes,
    saleable: (data.can_sale_sku ?? {}) as Record<string, number[]>,
    items,
    priceCny: Number(data.purchase_price) || 0,
    rate24h: toRate(data.delivery_rate_twenty_four),
    rate48h: toRate(data.delivery_rate_forty_eight),
    productionDays: parseDays(data.deliver_goods_text),
    images,
    sizeGuide: sizeGuideHtml(data, sizes),
    printSpecs: printSpecs(data),
    addressState,
    addressStreet: hasCjk(addressStreet) ? '' : addressStreet.slice(0, 120),
    addressCity,
    addressZip,
    contactKey,
    issues,
  };
}

interface NexusLogistic {
  name: string;
  category?: number; // 3 = nội địa TQ
  type?: number; // 101 = hàng lô FBA
  amount?: string;
  day_from?: number;
  day_to?: number;
}

// Ship By Seller = tuyến rẻ nhất xưởng tự mua label (bỏ tuyến label của seller: 面单 / 在线, tự lấy, FBA, nội địa TQ)
export async function nexusShipping(
  sourceId: number,
  colorId: number,
  sizeId: number,
): Promise<{ sellerCny: number | null; days?: [number, number] }> {
  const data = await nexusGet<{ logistics?: NexusLogistic[] }>(`/logistics/${sourceId}`, {
    color_id: colorId,
    size_id: sizeId,
    country: 'US',
  });
  const routes = (data?.logistics ?? []).filter(
    (route) => route.category !== 3 && route.type !== 101 && !/自提|空派|红单/.test(route.name),
  );
  const cheapest = (list: NexusLogistic[]) =>
    [...list].sort((a, b) => (Number(a.amount) || 0) - (Number(b.amount) || 0))[0] as NexusLogistic | undefined;
  const seller = cheapest(routes.filter((route) => !/面单|在线/.test(route.name)));
  const timeRoute = seller ?? cheapest(routes);

  return {
    sellerCny: seller ? Number(seller.amount) || 0 : null,
    days: timeRoute?.day_from ? [timeRoute.day_from, timeRoute.day_to || timeRoute.day_from] : undefined,
  };
}

export async function nexusComboPrice(sourceId: number, colorId: number, sizeId: number): Promise<number | null> {
  const data = await nexusGet<{ unit_price?: number }>(`/getPurchasePrice/${sourceId}`, {
    color_id: colorId,
    size_id: sizeId,
  });

  return data?.unit_price ? Number(data.unit_price) : null;
}

// Chạy fn trên từng phần tử với tối đa `limit` request song song
export async function mapWithLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      // eslint-disable-next-line no-await-in-loop
      results[index] = await fn(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));

  return results;
}
