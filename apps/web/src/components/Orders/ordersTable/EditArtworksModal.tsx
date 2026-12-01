import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button, Modal, Tooltip } from '@/components/compat';
import { Input } from '@/components/ui/input';

import { RepositoryRemote } from '@/services';
import { handleAxiosError } from '@/utils';

// Sửa design/mockup GỐC của từng line item bằng URL mới (drive/CDN) — chỉ đơn CHƯA vào InProduction.
// Ô nào để trống thì giữ nguyên ảnh cũ; BE tự gỡ bản resize của mặt bị thay.
const SLOTS: Array<{ field: string; label: string; art: (item: any) => any }> = [
  { field: 'frontArtworkUrl', label: 'Front', art: (item) => item.frontArtwork },
  { field: 'backArtworkUrl', label: 'Back', art: (item) => item.backArtwork },
  { field: 'leftArtworkUrl', label: 'Left', art: (item) => item.leftArtwork },
  { field: 'rightArtworkUrl', label: 'Right', art: (item) => item.rightArtwork },
  { field: 'collarArtworkUrl', label: 'Collar', art: (item) => item.collarArtwork },
  { field: 'mockupUrl1', label: 'Mockup 1', art: (item) => item.mockups?.[0] },
  { field: 'mockupUrl2', label: 'Mockup 2', art: (item) => item.mockups?.[1] },
];

interface EditArtworksModalProps {
  open: boolean;
  order: any;
  onClose: () => void;
  onDone: () => void;
}

export default function EditArtworksModal({ open, order, onClose, onDone }: EditArtworksModalProps) {
  // values[lineItemId][field] = URL mới
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setValues({});
  }, [open, order?._id]);

  const setValue = (lineItemId: string, field: string, url: string) => {
    setValues((prev) => ({ ...prev, [lineItemId]: { ...prev[lineItemId], [field]: url } }));
  };

  const handleSave = async () => {
    const payloads = Object.entries(values)
      .map(([lineItemId, fields]) => ({
        lineItemId,
        ...Object.fromEntries(Object.entries(fields).filter(([, v]) => v.trim() !== '')),
      }))
      .filter((p) => Object.keys(p).length > 1);

    if (payloads.length === 0) {
      toast.error('Chưa nhập URL mới nào');
      return;
    }

    setSaving(true);
    try {
      for (const payload of payloads) {
        // eslint-disable-next-line no-await-in-loop
        await RepositoryRemote.order.updateLineItemArtworks(order._id, payload as Record<string, string>);
      }
      toast.success('Đã cập nhật design/mockup');
      onClose();
      onDone();
    } catch (error) {
      handleAxiosError(error);
    }
    setSaving(false);
  };

  const lineItems: any[] = order?.lineItems ?? [];

  return (
    <Modal
      title={`Sửa design / mockup — ${order?.externalId || order?.code || ''}`}
      open={open}
      footer={false}
      onCancel={onClose}
      width={720}
    >
      <div className="flex max-h-[65vh] flex-col gap-5 overflow-y-auto pr-1">
        {lineItems.map((item, idx) => (
          <div key={item._id} className="rounded-lg border border-surface-border p-3">
            <p className="mb-2 text-sm font-semibold text-ink-primary">
              Item {idx + 1}: {item.productTitle || ''}{' '}
              <span className="font-normal text-ink-tertiary">{item.variantLabel || ''}</span>
            </p>
            <div className="flex flex-col gap-2">
              {SLOTS.map(({ field, label, art }) => {
                const current = art(item);
                // Slot không có ảnh hiện tại: vẫn cho nhập để THÊM (vd đơn thiếu back design)
                return (
                  <div key={field} className="flex items-center gap-2">
                    {current?.thumbUrl ? (
                      <Tooltip title={current.url || ''}>
                        <a href={current.previewUrl || current.url} target="_blank" rel="noreferrer" className="shrink-0">
                          <img
                            src={current.thumbUrl}
                            alt={label}
                            className="h-10 w-10 rounded-md object-cover ring-1 ring-surface-border"
                          />
                        </a>
                      </Tooltip>
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-[9px] text-ink-tertiary">
                        —
                      </span>
                    )}
                    <span className="w-16 shrink-0 text-xs font-medium text-ink-secondary">{label}</span>
                    <Input
                      value={values[item._id]?.[field] ?? ''}
                      onChange={(e) => setValue(item._id, field, e.target.value)}
                      placeholder={current?.url ? 'URL mới (để trống = giữ nguyên)' : 'URL (thêm mới)'}
                      className="h-8 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>Hủy</Button>
        <Button type="primary" loading={saving} onClick={() => void handleSave()}>
          Lưu thay đổi
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-ink-tertiary">
        Chỉ sửa được khi đơn chưa vào In production. Mặt bị thay sẽ mất bản resize cũ — cần soát/resize lại nếu đã soát.
      </p>
    </Modal>
  );
}
