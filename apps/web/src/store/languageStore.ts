import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const LANGUAGES = ['en', 'vi'] as const;
export type Language = (typeof LANGUAGES)[number];

// Lần đầu mở app: trình duyệt tiếng Việt → vi, còn lại → en.
function detectLanguage(): Language {
  const langs = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];

  return langs.some((l) => l?.toLowerCase().startsWith('vi')) ? 'vi' : 'en';
}

interface LanguageStore {
  language: Language;
  setLanguage: (language: Language) => void;
}

export const useLanguageStore = create<LanguageStore>()(
  persist(
    (set) => ({
      language: detectLanguage(),
      setLanguage: (language) => set({ language }),
    }),
    { name: 'hasaprint-language' },
  ),
);
