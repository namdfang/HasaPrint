import React, { useState } from 'react';
import { Tooltip } from '@/components/compat';
import { MessageSquareHeart } from '@/components/icons';

import FeedbackDrawer from './FeedbackDrawer';

const FeedbackFloatingButton: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* <Tooltip title="Sếp có gì hay ho/cay cú muốn nói? Click em đây nè" placement="left">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 cursor-pointer z-50 h-12 w-12 bg-[#1D1D1F]/85 dark:bg-white/85 text-white dark:text-[#1D1D1F] backdrop-blur-xl rounded-full shadow-card hover:bg-[#1D1D1F] dark:hover:bg-white active:scale-95 transition-all flex items-center justify-center border-none"
          aria-label="Mở feedback"
        >
          <MessageSquareHeart size={22} />
        </button>
      </Tooltip>
      <FeedbackDrawer isOpen={open} onClose={() => setOpen(false)} /> */}
    </>
  );
};

export default FeedbackFloatingButton;
