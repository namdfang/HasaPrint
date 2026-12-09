// Dịch câu lỗi API trả về (response.data.message) theo ngôn ngữ đang chọn — API không đổi, web tra từ điển.
// - Từ điển: ./apiErrors/vi.json (câu tiếng Anh → tiếng Việt), ./apiErrors/en.json (câu API viết sẵn tiếng Việt → tiếng Anh).
//   Khoá là nguyên văn câu lỗi; phần động viết {{tên}} (vd "Order {{code}} is not paid").
// - Thứ tự tra: khớp nguyên câu → khớp mẫu {{…}} → lỗi zod "trường - câu lỗi" (chỉ dịch phần sau) → giữ nguyên.
import type { Language } from '@/store/languageStore';
import i18n from '@/i18n';
import en from './apiErrors/en.json';
import vi from './apiErrors/vi.json';

type Dictionary = Record<string, string>;

interface Pattern {
  regex: RegExp;
  names: string[];
  template: string;
}

const PLACEHOLDER = /\{\{(\w+)\}\}/g;

function compile(dict: Dictionary): Pattern[] {
  return Object.keys(dict)
    .filter((key) => key.includes('{{'))
    .sort((a, b) => b.replace(PLACEHOLDER, '').length - a.replace(PLACEHOLDER, '').length)
    .map((key) => {
      const names: string[] = [];
      const source = key
        .split(PLACEHOLDER)
        .map((part, i) => {
          if (i % 2 === 1) {
            names.push(part);
            return '([\\s\\S]+?)';
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('');
      return { regex: new RegExp(`^${source}$`), names, template: dict[key] };
    });
}

const DICTIONARIES: Record<Language, { exact: Dictionary; patterns: Pattern[] }> = {
  en: { exact: en, patterns: compile(en) },
  vi: { exact: vi, patterns: compile(vi) },
};

function lookup(message: string, language: Language): string | undefined {
  const { exact, patterns } = DICTIONARIES[language];
  if (Object.prototype.hasOwnProperty.call(exact, message)) return exact[message];

  for (const { regex, names, template } of patterns) {
    const match = regex.exec(message);
    if (match) return template.replace(PLACEHOLDER, (_, name: string) => match[names.indexOf(name) + 1] ?? '');
  }

  return undefined;
}

export function translateApiError(message: string): string {
  const text = String(message).trim();
  const language: Language = i18n.language === 'vi' ? 'vi' : 'en';

  const direct = lookup(text, language);
  if (direct !== undefined) return direct;

  const field = /^(\S+) - ([\s\S]+)$/.exec(text);
  if (field) {
    const reason = lookup(field[2], language);
    if (reason !== undefined) return `${field[1]} - ${reason}`;
  }

  return text;
}
