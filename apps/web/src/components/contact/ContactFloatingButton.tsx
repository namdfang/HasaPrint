import React, { useEffect, useRef, useState } from 'react';
import { Send, X } from '@/components/icons';

import telegramQr from '../../assets/images/telegram-contact.png';

const TELEGRAM_URL = 'https://t.me/PRINT_VERSE';

// Nút liên hệ nổi góc dưới phải: icon Telegram, bấm mở card QR @PRINT_VERSE (pop từ góc, đóng khi click ngoài/Esc).
const ContactFloatingButton: React.FC = () => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="fixed bottom-6 right-6 z-50">
      {/* Card QR — luôn mount để transition mở/đóng mượt (pop từ góc dưới phải) */}
      <div
        className={`absolute bottom-full right-0 mb-3 w-[264px] origin-bottom-right rounded-[22px] border border-black/[0.06] dark:border-white/10 bg-white/85 dark:bg-[#1C1C1E]/85 backdrop-blur-2xl p-3 shadow-modal transition-all duration-300 ease-out ${
          open
            ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-3 scale-90 opacity-0'
        }`}
        role="dialog"
        aria-hidden={!open}
      >
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[14px] font-semibold text-ink-primary">Liên hệ HasaPrint</p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid h-6 w-6 cursor-pointer place-items-center rounded-full border-none bg-transparent text-ink-tertiary transition-colors hover:bg-surface-subtle hover:text-ink-primary"
            aria-label="Đóng"
          >
            <X size={14} />
          </button>
        </div>
        <img
          src={telegramQr}
          alt="QR Telegram @PRINT_VERSE"
          className="w-full rounded-xl bg-white"
          draggable={false}
        />
        <a
          href={TELEGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 flex items-center justify-center gap-1.5 rounded-full bg-primary-600 py-2 text-[13px] font-medium text-white no-underline transition-colors hover:bg-primary-500"
        >
          <Send size={14} /> @PRINT_VERSE
        </a>
        <p className="mb-0 mt-1.5 text-center text-[11px] text-ink-tertiary">Quét QR hoặc bấm để mở Telegram</p>
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={open ? undefined : 'Liên hệ Telegram'}
        aria-label="Liên hệ Telegram"
        className="relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-none bg-primary-600 text-white shadow-card transition-all duration-300 hover:bg-primary-500 active:scale-95"
      >
        <span className="relative block h-[22px] w-[22px]">
          <Send
            size={22}
            className={`absolute inset-0 transition-all duration-300 ${
              open ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'
            }`}
          />
          <X
            size={22}
            className={`absolute inset-0 transition-all duration-300 ${
              open ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0'
            }`}
          />
        </span>
      </button>
    </div>
  );
};

export default ContactFloatingButton;
