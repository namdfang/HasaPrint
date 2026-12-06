import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type ThemeMode = 'light' | 'dark';

interface ThemeStore {
  mode: ThemeMode;
  toggleMode: () => void;
  setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      mode: 'light',
      toggleMode: () => {
        const next = get().mode === 'light' ? 'dark' : 'light';
        set({ mode: next });
        applyThemeClass(next);
      },
      setMode: (mode) => {
        set({ mode });
        applyThemeClass(mode);
      },
    }),
    {
      name: 'hasaprint-theme',
      // không khôi phục chế độ đã lưu — app luôn sáng (toggle chỉ còn ở /dev/ui)
      merge: (_persisted, current) => current,
    },
  ),
);

function applyThemeClass(mode: ThemeMode) {
  if (mode === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

// Đã bỏ chế độ tối (R19): luôn giao diện sáng, bỏ qua giá trị cũ đã lưu.
document.documentElement.classList.remove('dark');
try {
  localStorage.removeItem('hasaprint-theme');
} catch {
  // bỏ qua khi storage bị chặn
}
