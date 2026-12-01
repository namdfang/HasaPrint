import { ArrowLeft } from '@/components/icons';
import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function ContentHeader({ title }: { title: string }) {
  const navigate = useNavigate();

  return (
    <div className="mt-4 flex gap-3 items-center">
      <button
        onClick={() => navigate(-1)}
        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-stone-100 transition-colors border-none bg-transparent cursor-pointer text-stone-500"
      >
        <ArrowLeft size={18} />
      </button>
      <h2 className="text-lg font-semibold text-stone-800">{title}</h2>
    </div>
  );
}
