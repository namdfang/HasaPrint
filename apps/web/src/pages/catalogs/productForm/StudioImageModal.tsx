import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { ResImage, StudioMeta, StudioSettings } from 'shared';
import { CloudUpload, Download, ImagePlus, Loader2, Send, Sparkles } from '@/components/icons';
import { Button, Modal, Select } from '@/components/compat';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { RepositoryRemote } from '@/services';
import { cn, handleAxiosError } from '@/utils';

export interface StudioImageModalProps {
  open: boolean;
  onClose: () => void;
  images: { _id?: string; url?: string; previewUrl?: string; thumbUrl?: string }[];
  title?: string;
  description?: string;
  productionTime: [number | null | undefined, number | null | undefined];
  onAdd: (images: ResImage[], asMain: boolean) => void;
}

type Source = { key: string; value: string; preview: string };
type Rendered = { thumbnail: string; clean: string | null };
type LogItem = { role: 'user' | 'claude' | 'error'; text: string };

const MADE_IN = ['US', 'VN', 'CN', 'UK', 'EU'].map((v) => ({ label: v, value: v }));

const DEFAULT_SETTINGS: StudioSettings = {
  madeIn: 'US',
  badges: [
    { icon: 'Sparkle', line1: 'PREMIUM', line2: 'QUALITY' },
    { icon: 'Printer', line1: 'CUSTOM PRINT', line2: 'YOUR DESIGN' },
    { icon: 'Clock', line1: '', line2: 'PRODUCTION' },
  ],
  layout: { scale: 1, offsetX: 0, offsetY: 0 },
  rembgModel: 'isnet-general-use',
  removeBackground: true,
};

// Link ảnh gốc nếu có (ảnh vừa upload trong form có url = thumbUrl → dùng previewUrl).
const sourceUrlOf = (img: StudioImageModalProps['images'][number]) =>
  img.url && /^https?:\/\//.test(img.url) && !img.url.includes('/images-thumb/')
    ? img.url
    : img.previewUrl || img.url || '';

// Mô tả HTML có thể nhúng ảnh base64 — chỉ gửi chữ cho Claude
const plainText = (html?: string) =>
  (html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 4000);

// Tên file tải về: slug tên sản phẩm + loại ảnh + kích thước (ảnh dựng luôn 1200×1200)
const downloadName = (title: string | undefined, kind: 'thumbnail' | 'clean') => {
  const slug = (title || 'hasaprint')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return `${slug || 'hasaprint'}-${kind}-1200x1200.jpg`;
};

const productionLabel = ([min, max]: StudioImageModalProps['productionTime']) => {
  if (min === undefined || min === null || String(min) === '') return '';

  return max !== undefined && max !== null && max !== min ? `${min}–${max} DAYS` : `${min} DAYS`;
};

function StudioImageModal({ open, onClose, images, title, description, productionTime, onAdd }: StudioImageModalProps) {
  const [meta, setMeta] = useState<StudioMeta | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [localSources, setLocalSources] = useState<Source[]>([]);
  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [rendering, setRendering] = useState(false);
  const [pick, setPick] = useState({ thumbnail: true, clean: true });
  const [asMain, setAsMain] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [asking, setAsking] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [log, setLog] = useState<LogItem[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const renderSeq = useRef(0);

  const productSources: Source[] = images
    .map((img, i) => ({
      key: img._id || `img-${i}`,
      value: sourceUrlOf(img),
      preview: img.thumbUrl || img.previewUrl || img.url || '',
    }))
    .filter((s) => /^https?:\/\//.test(s.value));
  const allSources = [...localSources, ...productSources];

  // Thẻ 3 luôn là số ngày sản xuất lấy từ form
  const days = productionLabel(productionTime);
  const effective: StudioSettings = {
    ...settings,
    badges: [settings.badges[0], settings.badges[1], { icon: 'Clock', line1: days, line2: 'PRODUCTION' }],
  };

  useEffect(() => {
    if (!open) return;
    setRendered(null);
    setLog([]);
    setSource((prev) => prev ?? productSources[0] ?? null);
    (async () => {
      try {
        const resp = await RepositoryRemote.tool.studioMeta();
        setMeta(resp.data.data);
      } catch (error) {
        handleAxiosError(error);
      }
    })();
  }, [open]);

  const render = useCallback(
    async (next: StudioSettings = effective, src: Source | null = source) => {
      if (!src) {
        toast.error('Chọn ảnh phôi trước');

        return;
      }
      if (next.badges.some((b) => !b.line1.trim())) {
        toast.error(
          days ? 'Điền dòng 1 cho thẻ 1 và 2' : 'Điền Production time của sản phẩm trước (thẻ 3 lấy số ngày từ đó)',
        );

        return;
      }
      const seq = ++renderSeq.current;
      setRendering(true);
      try {
        const resp = await RepositoryRemote.tool.studioRender({ source: src.value, settings: next });
        if (seq === renderSeq.current) setRendered(resp.data.data);
      } catch (error) {
        if (seq === renderSeq.current) handleAxiosError(error);
      }
      if (seq === renderSeq.current) setRendering(false);
    },
    [source, settings, days],
  );

  // Đã có ảnh dựng thì kéo thanh trượt / đổi model sẽ tự dựng lại (debounce)
  const autoTimer = useRef<ReturnType<typeof setTimeout>>();
  const updateSettings = (patch: Partial<StudioSettings>, auto = false) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (auto && rendered) {
      clearTimeout(autoTimer.current);
      autoTimer.current = setTimeout(
        () => render({ ...next, badges: [next.badges[0], next.badges[1], effective.badges[2]] }),
        500,
      );
    }
  };

  const setBadge = (i: number, patch: Partial<StudioSettings['badges'][number]>) => {
    const badges = settings.badges.map((b, idx) => (idx === i ? { ...b, ...patch } : b)) as StudioSettings['badges'];
    updateSettings({ badges });
  };

  const chooseSource = (s: Source) => {
    setSource(s);
    setRendered(null);
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Ảnh tối đa 10MB');

      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result);
      const s = { key: `local-${Date.now()}`, value, preview: value };
      setLocalSources((prev) => [s, ...prev]);
      chooseSource(s);
    };
    reader.readAsDataURL(file);
  };

  const askClaude = async (text: string) => {
    if (!source || !text.trim()) return;
    setAsking(true);
    setLog((prev) => [...prev, { role: 'user', text }]);
    try {
      const resp = await RepositoryRemote.tool.studioAi({
        source: source.value,
        settings: effective,
        prompt: text,
        title: title || undefined,
        description: plainText(description) || undefined,
      });
      const { settings: next, message } = resp.data.data as { settings: StudioSettings; message: string };
      setSettings(next);
      setLog((prev) => [...prev, { role: 'claude', text: message }]);
      setPrompt('');
      await render({ ...next, badges: [next.badges[0], next.badges[1], effective.badges[2]] });
    } catch (error) {
      const msg = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setLog((prev) => [...prev, { role: 'error', text: msg || 'Claude lỗi, thử lại' }]);
    }
    setAsking(false);
  };

  const push = async () => {
    if (!rendered) return;
    const chosen = [pick.thumbnail && rendered.thumbnail, pick.clean && rendered.clean].filter(Boolean) as string[];
    if (!chosen.length) {
      toast.error('Chọn ít nhất 1 ảnh');

      return;
    }
    setPushing(true);
    try {
      const resp = await RepositoryRemote.tool.studioPush(chosen);
      onAdd(resp.data.data, asMain && pick.thumbnail);
      toast.success(`Đã đẩy ${chosen.length} ảnh lên R2 và thêm vào sản phẩm — bấm Save để lưu`);
      onClose();
    } catch (error) {
      handleAxiosError(error);
    }
    setPushing(false);
  };

  const busy = rendering || asking || pushing;
  const iconOptions = (meta?.icons ?? ['Sparkle', 'Printer', 'Clock']).map((v) => ({ label: v, value: v }));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={1180}
      maskClosable={false}
      title={
        <span className="flex items-center gap-2">
          <Sparkles size={18} className="text-primary-500" /> Dựng ảnh chuẩn HasaPrint
        </span>
      }
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-ink-secondary">
            <Checkbox checked={asMain} onCheckedChange={(v) => setAsMain(v === true)} disabled={!pick.thumbnail} />
            Đặt ảnh khung thương hiệu làm ảnh chính
          </label>
          <div className="flex gap-2">
            <Button onClick={onClose}>Đóng</Button>
            <Button
              type="primary"
              icon={<CloudUpload size={16} />}
              loading={pushing}
              disabled={!rendered || busy}
              onClick={push}
            >
              Đẩy lên R2 &amp; thêm vào ảnh
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        {/* Cột trái: nguồn + thông số */}
        <div className="flex flex-col gap-5">
          <section>
            <p className="mb-2 text-sm font-semibold">1. Ảnh phôi</p>
            <div className="flex flex-wrap gap-2">
              {allSources.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  aria-label="Chọn ảnh phôi này"
                  onClick={() => chooseSource(s)}
                  className={cn(
                    'h-16 w-16 overflow-hidden rounded-lg border bg-surface-muted transition-shadow',
                    source?.key === s.key ? 'border-primary-500 ring-2 ring-primary-500/30' : 'border-surface-border',
                  )}
                >
                  <img src={s.preview} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-16 w-16 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-primary-400 text-[11px] text-primary-600 hover:bg-primary-50"
              >
                <ImagePlus size={18} />
                Từ máy
              </button>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onPickFile} />
            </div>
            <p className="mt-2 text-xs text-ink-tertiary">
              Dùng ảnh phôi trơn, 1 sản phẩm. PNG đã tách nền sẵn thì bỏ qua bước tách nền.
              {meta && !meta.rembg && ' Máy chủ chưa cài rembg — chỉ dùng được PNG đã tách nền, hoặc tắt Tách nền.'}
            </p>
          </section>

          <section>
            <p className="mb-2 text-sm font-semibold">2. Ba thẻ trên ảnh</p>
            <div className="flex flex-col gap-3">
              {effective.badges.map((b, i) => (
                // eslint-disable-next-line react/no-array-index-key
                <div key={i} className="grid grid-cols-[120px_1fr] gap-2">
                  <Select
                    showSearch
                    value={b.icon}
                    options={iconOptions}
                    disabled={i === 2}
                    onChange={(v: string) => setBadge(i, { icon: v })}
                  />
                  <div className="flex flex-col gap-1.5">
                    <Input
                      value={b.line1}
                      maxLength={30}
                      disabled={i === 2}
                      placeholder={i === 2 ? 'Chưa có Production time' : 'DÒNG 1 (≤ 15 ký tự)'}
                      className="uppercase"
                      onChange={(e) => setBadge(i, { line1: e.target.value.toUpperCase() })}
                    />
                    <Input
                      value={b.line2}
                      maxLength={30}
                      disabled={i === 2}
                      placeholder="DÒNG 2 (≤ 18 ký tự)"
                      className="uppercase"
                      onChange={(e) => setBadge(i, { line2: e.target.value.toUpperCase() })}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-tertiary">Thẻ 3 tự lấy Production time của sản phẩm.</p>
          </section>

          <section>
            <p className="mb-2 text-sm font-semibold">3. Bố cục</p>
            <div className="grid grid-cols-[90px_1fr] items-center gap-x-3 gap-y-2 text-sm">
              <span>Made in</span>
              <Select
                value={settings.madeIn}
                options={MADE_IN}
                onChange={(v: string) => updateSettings({ madeIn: v }, true)}
              />
              {(
                [
                  ['scale', 'Cỡ', 0.5, 1.3, 0.02],
                  ['offsetX', 'Dịch ngang', -200, 200, 5],
                  ['offsetY', 'Dịch dọc', -250, 150, 5],
                ] as const
              ).map(([key, label, min, max, step]) => (
                <React.Fragment key={key}>
                  <span>
                    {label} <span className="text-xs text-ink-tertiary">{settings.layout[key]}</span>
                  </span>
                  <input
                    type="range"
                    aria-label={label}
                    min={min}
                    max={max}
                    step={step}
                    value={settings.layout[key]}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-border accent-primary-500 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-primary-500 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500 [&::-webkit-slider-thumb]:shadow"
                    onChange={(e) =>
                      updateSettings({ layout: { ...settings.layout, [key]: Number(e.target.value) } }, true)
                    }
                  />
                </React.Fragment>
              ))}
              <span>Tách nền</span>
              <label className="flex items-center gap-2">
                <Switch
                  checked={settings.removeBackground}
                  aria-label="Tách nền"
                  onCheckedChange={(v) => updateSettings({ removeBackground: v }, true)}
                />
                <span className="text-xs text-ink-tertiary">
                  {settings.removeBackground ? 'Bật — tách nền rồi ghép vào khung' : 'Tắt — dùng nguyên ảnh gốc'}
                </span>
              </label>
              <span>Model</span>
              <Select
                value={settings.rembgModel}
                disabled={!settings.removeBackground}
                options={(meta?.models ?? [settings.rembgModel]).map((v) => ({ label: v, value: v }))}
                onChange={(v: StudioSettings['rembgModel']) => updateSettings({ rembgModel: v }, true)}
              />
            </div>
            <p className="mt-2 text-xs text-ink-tertiary">
              Đã dựng thì kéo thanh trượt sẽ tự dựng lại. birefnet-general đẹp nhất nhưng chậm. Tắt tách nền thì không
              có bóng đổ và không dựng ảnh nền trơn.
            </p>
          </section>

          <Button
            type="primary"
            icon={<Sparkles size={16} />}
            loading={rendering}
            disabled={!source || busy}
            onClick={() => render()}
          >
            {rendered ? 'Dựng lại' : 'Dựng ảnh'}
          </Button>
        </div>

        {/* Cột phải: xem trước + Claude */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-[2fr_1fr] gap-4">
            {(['thumbnail', 'clean'] as const).map((k) => (
              <figure
                key={k}
                className="relative m-0 overflow-hidden rounded-2xl border border-surface-border bg-surface-muted"
              >
                {rendered?.[k] ? (
                  <img src={rendered[k] ?? ''} alt={k} className="block aspect-square w-full object-contain" />
                ) : (
                  <div className="flex aspect-square w-full items-center justify-center p-4 text-center text-xs text-ink-tertiary">
                    {k === 'thumbnail' && 'Chọn ảnh phôi, điền thẻ rồi bấm Dựng ảnh'}
                    {k === 'clean' && (settings.removeBackground ? 'Ảnh nền trơn' : 'Tắt tách nền — không dựng ảnh nền trơn')}
                  </div>
                )}
                {rendering && (
                  <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[2px] dark:bg-black/50">
                    <Loader2 size={28} className="animate-spin text-primary-500" />
                  </div>
                )}
                <figcaption className="flex items-center justify-between border-t border-surface-border px-3 py-2 text-xs">
                  <span>{k === 'thumbnail' ? 'Khung thương hiệu' : 'Nền trơn'}</span>
                  <span className="flex items-center gap-3">
                    {rendered?.[k] && (
                      <a
                        href={rendered[k] ?? ''}
                        download={downloadName(title, k)}
                        className="flex items-center gap-1 text-primary-600 hover:underline dark:text-primary-400"
                        title="Tải ảnh JPG 1200×1200"
                      >
                        <Download size={14} />
                        Tải 1200×1200
                      </a>
                    )}
                    <label className="flex items-center gap-1.5">
                      <Checkbox
                        checked={pick[k] && (k === 'thumbnail' || !!rendered?.clean)}
                        disabled={k === 'clean' && rendered !== null && !rendered.clean}
                        onCheckedChange={(v) => setPick((p) => ({ ...p, [k]: v === true }))}
                      />
                      Thêm
                    </label>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>

          <section className="rounded-2xl border border-surface-border p-4">
            <div className="mb-2 flex flex-wrap items-baseline gap-2">
              <span className="text-sm font-semibold">✦ Nhờ Claude</span>
              <span className="text-xs text-ink-tertiary">
                {meta?.claude === false
                  ? 'Chỉ có khi API chạy trên máy có Claude Code (local).'
                  : 'Claude xem ảnh, sửa thẻ/bố cục theo yêu cầu rồi dựng lại · 10–60 giây'}
              </span>
            </div>
            <Textarea
              rows={2}
              value={prompt}
              disabled={!meta?.claude || busy}
              placeholder="VD: phóng to sản phẩm một chút, đổi thẻ 2 thành DTF PRINT, tách nền lại bằng model khác…"
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) askClaude(prompt);
              }}
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button
                disabled={!meta?.claude || !source || busy}
                onClick={() =>
                  askClaude(
                    'Xem ảnh và tên/mô tả sản phẩm, đề xuất thẻ 1 và thẻ 2 phù hợp nhất (chỉ điều nhìn thấy hoặc có trong mô tả), chỉnh cỡ/vị trí nếu cần.',
                  )
                }
              >
                Gợi ý thẻ từ ảnh
              </Button>
              <Button
                type="primary"
                icon={<Send size={14} />}
                loading={asking}
                disabled={!meta?.claude || !prompt.trim() || busy}
                onClick={() => askClaude(prompt)}
              >
                Gửi yêu cầu
              </Button>
            </div>
            {log.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                {log.map((m, i) => (
                  <div
                    // eslint-disable-next-line react/no-array-index-key
                    key={i}
                    className={cn(
                      'whitespace-pre-wrap rounded-xl px-3 py-2 text-sm',
                      m.role === 'user' &&
                        'self-end bg-primary-50 text-primary-800 dark:bg-primary-500/15 dark:text-primary-200',
                      m.role === 'claude' && 'bg-surface-muted',
                      m.role === 'error' && 'bg-red-50 text-red-600 dark:bg-red-500/10',
                    )}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </Modal>
  );
}

export default StudioImageModal;
