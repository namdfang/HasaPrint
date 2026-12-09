import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Globe } from '@/components/icons';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LANGUAGES, useLanguageStore } from '@/store/languageStore';
import { cn } from '@/utils';

/** Nút chọn ngôn ngữ EN/VI trên TopNav; lựa chọn lưu ở localStorage (useLanguageStore). */
export function LanguageSwitcher() {
  const { t } = useTranslation();
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('language.label')}
          title={t('language.label')}
          className="flex h-9 items-center gap-1.5 rounded-full border-0 bg-transparent px-2.5 text-[13px] font-semibold uppercase text-ink-primary/80 outline-none transition-colors hover:bg-black/[0.05] hover:text-ink-primary dark:hover:bg-white/[0.08]"
        >
          <Globe size={16} />
          {language}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-[168px] rounded-2xl p-1.5">
        {LANGUAGES.map((code) => (
          <DropdownMenuItem
            key={code}
            onClick={() => setLanguage(code)}
            className={cn(
              'cursor-pointer gap-2.5 rounded-lg py-2 text-[13px]',
              code === language && 'font-semibold text-ink-primary',
            )}
          >
            <span className="w-6 text-[11px] font-semibold uppercase text-ink-tertiary">{code}</span>
            <span>{t(`language.${code}`)}</span>
            {code === language && <Check size={14} className="ml-auto text-primary-600 dark:text-primary-400" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
