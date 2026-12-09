// Đa ngôn ngữ (EN/VI) cho web: i18next + react-i18next.
// - Ngôn ngữ đang chọn nằm ở useLanguageStore (localStorage `hasaprint-language`); file này đồng bộ i18next,
//   dayjs locale và <html lang> theo store.
// - Chuỗi dịch: src/i18n/locales/{en,vi}/<khu-vực>.json, tự nạp hết. common.json nằm ở gốc (t('nav.orders')),
//   file khác nằm dưới tên file (auth.json → t('auth.login.title')). Thêm key vào CẢ HAI ngôn ngữ; thiếu bên vi thì hiện bản en.
// - Trong component: const { t } = useTranslation(). Ngoài component: import i18n from '@/i18n'.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import { MIN_TOPUP_AMOUNT, PASSWORD_MIN_LENGTH } from 'shared';
import { useLanguageStore, type Language } from '@/store/languageStore';

type Messages = Record<string, unknown>;

const files = import.meta.glob<{ default: Messages }>('./locales/*/*.json', { eager: true });

function messagesOf(language: Language): Messages {
  const result: Messages = {};
  Object.entries(files).forEach(([file, mod]) => {
    const [, lang, name] = /\.\/locales\/([^/]+)\/([^/]+)\.json$/.exec(file) ?? [];
    if (lang !== language) return;
    if (name === 'common') Object.assign(result, mod.default);
    else result[name] = mod.default;
  });

  return result;
}

const en = messagesOf('en');
const vi = messagesOf('vi');

function applyLanguage(language: Language) {
  dayjs.locale(language);
  document.documentElement.lang = language;
}

const initial = useLanguageStore.getState().language;

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, vi: { translation: vi } },
  lng: initial,
  fallbackLng: 'en',
  // defaultVariables: hằng số dùng trong câu dịch mà không cần truyền tay (vd lỗi zod chỉ mang key)
  interpolation: { escapeValue: false, defaultVariables: { passwordMin: PASSWORD_MIN_LENGTH, minTopup: MIN_TOPUP_AMOUNT } },
  returnNull: false,
});
applyLanguage(initial);

useLanguageStore.subscribe((state, prev) => {
  if (state.language === prev.language) return;
  i18n.changeLanguage(state.language);
  applyLanguage(state.language);
});

export default i18n;
