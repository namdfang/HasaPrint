import React from 'react';
import { Button } from '@/components/compat';

type SectionTitleProps = {
  title: string;
  count?: number;
  isShowButton?: boolean;
  buttonLabel?: string;
  handleButton?: () => void;
  className?: string;
};

function SectionTitle({ title, count, isShowButton, buttonLabel, handleButton, className }: SectionTitleProps) {
  return (
    <div className={`flex items-center justify-between${className ? ` ${className}` : ''}`}>
      <h2 className="text-xl font-semibold text-ink-primary tracking-tight">
        {title}
        {count !== undefined && (
          <span className="ml-2 text-sm font-medium text-primary-500 bg-primary-50 px-2.5 py-0.5 rounded-full">
            {count > 0 ? count : 0}
          </span>
        )}
      </h2>
      {isShowButton && buttonLabel && handleButton && (
        <Button type="primary" onClick={handleButton}>
          {buttonLabel}
        </Button>
      )}
    </div>
  );
}

export default SectionTitle;
