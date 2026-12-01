import { create } from 'zustand';

import { RepositoryRemote } from '../services';

interface ToolStore {
  // Danh sách tool key user hiện tại được thấy (SuperAdmin = tất cả). null = chưa load.
  myTools: string[] | null;
  fetchMyTools: () => Promise<void>;
  resetTools: () => void;
}

export const useToolStore = create<ToolStore>((set) => ({
  myTools: null,
  fetchMyTools: async () => {
    try {
      const resp = await RepositoryRemote.tool.getMyTools();
      set({ myTools: resp?.data?.data?.tools ?? [] });
    } catch {
      set({ myTools: [] });
    }
  },
  resetTools: () => set({ myTools: null }),
}));
