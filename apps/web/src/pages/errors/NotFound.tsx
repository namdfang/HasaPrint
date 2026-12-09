import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { TopNav } from '@/components/shell/TopNav';
import { PATHS } from '../../constants/paths';

export default function NotFound() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col bg-surface-base">
      <TopNav />
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-[17px] font-semibold text-primary-600 dark:text-primary-400">{t('notFound.code')}</p>
        <h1 className="mt-3 max-w-xl text-[40px] font-bold leading-[1.08] tracking-[-0.03em] text-ink-primary md:text-[56px]">
          {t('notFound.title')}
        </h1>
        <p className="mt-4 max-w-md text-[17px] leading-snug text-ink-secondary md:text-[19px]">
          {t('notFound.desc')}
        </p>
        <Button size="lg" className="mt-8" onClick={() => navigate(PATHS.HOME)}>
          {t('notFound.back')}
          <ArrowRight size={18} />
        </Button>
      </div>
    </div>
  );
}
