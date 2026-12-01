// Playground giao diện — CHỈ chạy ở môi trường dev (route /dev/ui đăng ký có điều kiện import.meta.env.DEV trong App.tsx).
// Dùng để duyệt component ui/ + compat/ ở mọi biến thể, sáng/tối, trong quá trình redesign
// (upgrate/hasaprint-redesign-plan.md, phase R0–R4). Không có trong menu, không build vào production.
import React, { useState } from 'react';
import { toast } from 'sonner';
import { Bell, Download, Moon, Package, Plus, Search, ShoppingCart, Sun, Trash2 } from '@/components/icons';
import {
  Alert as CAlert,
  Avatar as CAvatar,
  Badge as CBadge,
  Button as CButton,
  Checkbox as CCheckbox,
  DatePicker,
  Divider,
  Drawer,
  Empty,
  Input as CInput,
  InputNumber,
  Modal,
  Pagination,
  Popconfirm,
  Radio,
  Segmented,
  Select as CSelect,
  Skeleton as CSkeleton,
  Spin,
  Switch as CSwitch,
  Table,
  Tabs as CTabs,
  Tag,
  Timeline,
  Tooltip as CTooltip,
} from '@/components/compat';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { EmptyState, Skeleton, StatCard, StatusPill, Surface, TableSkeleton } from '@/components/ui';
import { PageShell } from '@/components/shell/PageShell';
import { useThemeStore } from '@/store/themeStore';
import * as AllIcons from '@/components/icons';

const ICON_ENTRIES = Object.entries(AllIcons).filter(
  ([name, v]) => name !== 'DEFAULT_ICON_WEIGHT' && typeof v === 'object' && v !== null,
) as [string, AllIcons.LucideIcon][];

function IconGallery() {
  const [weight, setWeight] = useState<'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone'>(AllIcons.DEFAULT_ICON_WEIGHT as 'regular');
  return (
    <div className="flex flex-col gap-4">
      <Segmented
        value={weight}
        onChange={setWeight}
        options={['thin', 'light', 'regular', 'bold', 'fill', 'duotone'].map((w) => ({ label: w, value: w }))}
      />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-10">
        {ICON_ENTRIES.map(([name, Icon]) => (
          <div key={name} className="flex flex-col items-center gap-2 rounded-xl bg-surface-raised px-1 py-3 text-ink-primary">
            <Icon size={24} weight={weight} />
            <span className="w-full truncate text-center text-[10px] text-ink-tertiary" title={name}>{name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-ink-primary">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-micro uppercase text-ink-tertiary">{label}</span>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

type DemoOrder = { id: string; product: string; status: string; total: number; createdAt: string };
const DEMO_ORDERS: DemoOrder[] = Array.from({ length: 8 }, (_, i) => ({
  id: `HS_${(10234 + i).toString()}`,
  product: ['Unisex T-shirt', 'Hoodie 280g', '20oz Skinny', 'Blanket 300G'][i % 4],
  status: ['Pending', 'In Production', 'In Transit', 'Delivered', 'Canceled'][i % 5],
  total: 7 + i * 3.5,
  createdAt: `2026-11-${(10 + i).toString().padStart(2, '0')}`,
}));
const STATUS_VARIANT: Record<string, React.ComponentProps<typeof StatusPill>['variant']> = {
  Pending: 'pending',
  'In Production': 'processing',
  'In Transit': 'info',
  Delivered: 'success',
  Canceled: 'error',
};

const SECTIONS = [
  ['tokens', 'Màu token'],
  ['icons', 'Icon'],
  ['buttons', 'Button'],
  ['inputs', 'Ô nhập liệu'],
  ['choices', 'Chọn / bật tắt'],
  ['status', 'Tag / Badge / Status'],
  ['feedback', 'Thông báo / trạng thái'],
  ['overlays', 'Modal / Drawer / Popconfirm'],
  ['navigation', 'Tabs / Segmented / Pagination'],
  ['table', 'Table'],
  ['cards', 'Card / Surface / StatCard'],
] as const;

export default function DevUiPlayground() {
  const { mode, toggleMode } = useThemeStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [segment, setSegment] = useState<string | number>('all');
  const [page, setPage] = useState(1);
  const [selectedKeys, setSelectedKeys] = useState<React.Key[]>([]);
  const [radio, setRadio] = useState('a');

  const tokenSwatches = [
    ['primary', 'bg-primary'], ['primary-50', 'bg-primary-50'], ['primary-100', 'bg-primary-100'], ['primary-300', 'bg-primary-300'],
    ['primary-500', 'bg-primary-500'], ['primary-600', 'bg-primary-600'], ['primary-700', 'bg-primary-700'], ['primary-900', 'bg-primary-900'],
    ['copper (accent)', 'bg-copper'], ['background', 'bg-background'], ['card', 'bg-card'], ['muted', 'bg-muted'],
    ['accent', 'bg-accent'], ['border', 'bg-border'], ['destructive', 'bg-destructive'], ['surface-subtle', 'bg-surface-subtle'],
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-topBar border-b border-surface-border bg-surface-raised/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-4 px-4">
          <span className="font-semibold text-ink-primary">HasaPrint · UI Playground</span>
          <span className="text-xs text-ink-tertiary">chỉ có ở dev</span>
          <nav className="hidden flex-1 items-center gap-3 overflow-x-auto text-xs lg:flex">
            {SECTIONS.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="whitespace-nowrap text-ink-secondary hover:text-primary-600">
                {label}
              </a>
            ))}
          </nav>
          <Button variant="outline" size="sm" className="ml-auto" onClick={toggleMode}>
            {mode === 'dark' ? <Sun /> : <Moon />} {mode === 'dark' ? 'Sáng' : 'Tối'}
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-[1280px] flex-col gap-12 px-4 py-8">
        <PageShell
          title="UI Playground"
          description="Mọi component ui/ và compat/ ở các biến thể. Dùng để duyệt từng phase redesign R1–R4."
          actions={<CButton type="primary" icon={<Plus size={16} />}>Hành động chính</CButton>}
        >
          <span className="text-sm text-ink-secondary">PageShell hiện tại (5 trang đang dùng).</span>
        </PageShell>

        <Section id="tokens" title="Màu token">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {tokenSwatches.map(([name, cls]) => (
              <div key={name} className="flex flex-col gap-1">
                <div className={`h-12 rounded-lg border border-surface-border ${cls}`} />
                <span className="text-[11px] text-ink-secondary">{name}</span>
              </div>
            ))}
          </div>
          <Row label="Chữ">
            <span className="text-ink-primary">ink-primary</span>
            <span className="text-ink-secondary">ink-secondary</span>
            <span className="text-ink-tertiary">ink-tertiary</span>
            <span className="font-display text-2xl text-ink-primary">font-display</span>
            <span className="font-mono text-sm text-ink-primary">font-mono HS_10234</span>
            <a href="#tokens" className="text-primary-600 underline-offset-4 hover:underline">link</a>
          </Row>
          <div className="h-2 w-full rounded-full bg-gradient-brand" />
        </Section>

        <Section id="icons" title={`Icon — Phosphor (${ICON_ENTRIES.length} icon đang dùng, tên giữ theo lucide cũ)`}>
          <IconGallery />
        </Section>

        <Section id="buttons" title="Button">
          <Row label="ui/button — variant">
            <Button>Default</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
            <Button variant="destructive">Destructive</Button>
            <Button disabled>Disabled</Button>
          </Row>
          <Row label="ui/button — size">
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" aria-label="Tìm"><Search /></Button>
          </Row>
          <Row label="compat/Button — type">
            <CButton type="primary">Primary</CButton>
            <CButton>Default</CButton>
            <CButton type="dashed">Dashed</CButton>
            <CButton type="text">Text</CButton>
            <CButton type="link">Link</CButton>
            <CButton danger>Danger</CButton>
            <CButton type="primary" danger>Primary danger</CButton>
          </Row>
          <Row label="compat/Button — size / trạng thái">
            <CButton type="primary" size="small">Small</CButton>
            <CButton type="primary">Middle</CButton>
            <CButton type="primary" size="large">Large</CButton>
            <CButton type="primary" loading>Loading</CButton>
            <CButton type="primary" disabled>Disabled</CButton>
            <CButton icon={<Download size={16} />}>Export</CButton>
            <CButton type="primary" icon={<Plus size={16} />} />
          </Row>
        </Section>

        <Section id="inputs" title="Ô nhập liệu">
          <div className="grid gap-6 md:grid-cols-2">
            <Row label="ui/input + label + textarea">
              <div className="flex w-full flex-col gap-2">
                <Label htmlFor="pg-email">Email</Label>
                <Input id="pg-email" placeholder="you@example.com" />
                <Input placeholder="Lỗi" aria-invalid />
                <Input placeholder="Disabled" disabled />
                <Textarea placeholder="Ghi chú…" />
              </div>
            </Row>
            <Row label="compat/Input">
              <div className="flex w-full flex-col gap-2">
                <CInput placeholder="Input" allowClear />
                <CInput.Search placeholder="Search order ID" />
                <CInput.Password placeholder="Password" />
                <CInput size="small" placeholder="Small" />
                <CInput size="large" placeholder="Large" prefix={<Search size={14} />} />
              </div>
            </Row>
            <Row label="Select (ui + compat)">
              <div className="flex w-full flex-col gap-2">
                <Select>
                  <SelectTrigger><SelectValue placeholder="ui/select" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="production">In Production</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                  </SelectContent>
                </Select>
                <CSelect
                  placeholder="compat/Select"
                  allowClear
                  options={[{ label: 'USPS', value: 'usps' }, { label: 'FedEx', value: 'fedex' }, { label: 'UPS', value: 'ups' }]}
                />
                <CSelect
                  mode="multiple"
                  placeholder="compat/Select multiple"
                  defaultValue={['tshirt', 'hoodie']}
                  options={[{ label: 'T-shirt', value: 'tshirt' }, { label: 'Hoodie', value: 'hoodie' }, { label: 'Tumbler', value: 'tumbler' }]}
                />
              </div>
            </Row>
            <Row label="DatePicker / InputNumber">
              <div className="flex w-full flex-col gap-2">
                <DatePicker />
                <DatePicker.RangePicker />
                <InputNumber min={0} defaultValue={3} />
              </div>
            </Row>
          </div>
        </Section>

        <Section id="choices" title="Chọn / bật tắt">
          <Row label="ui">
            <label className="flex items-center gap-2 text-sm"><Checkbox defaultChecked /> Checkbox</label>
            <label className="flex items-center gap-2 text-sm"><Switch defaultChecked /> Switch</label>
            <RadioGroup value={radio} onValueChange={setRadio} className="flex gap-4">
              <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="a" /> A</label>
              <label className="flex items-center gap-2 text-sm"><RadioGroupItem value="b" /> B</label>
            </RadioGroup>
          </Row>
          <Row label="compat">
            <CCheckbox defaultChecked>Checkbox</CCheckbox>
            <CSwitch defaultChecked />
            <CSwitch size="small" />
            <Radio.Group defaultValue="label" options={[{ label: 'Label', value: 'label' }, { label: 'Seller ship', value: 'seller' }]} />
            <Radio.Group defaultValue="m" optionType="button" options={['s', 'm', 'l'].map((v) => ({ label: v.toUpperCase(), value: v }))} />
          </Row>
        </Section>

        <Section id="status" title="Tag / Badge / Status">
          <Row label="ui/StatusPill">
            {(['success', 'warning', 'error', 'info', 'pending', 'processing', 'accent', 'neutral'] as const).map((v) => (
              <StatusPill key={v} variant={v}>{v}</StatusPill>
            ))}
          </Row>
          <Row label="ui/badge">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </Row>
          <Row label="compat/Tag">
            {['default', 'success', 'processing', 'warning', 'error', 'gold', 'blue', 'purple'].map((c) => (
              <Tag key={c} color={c}>{c}</Tag>
            ))}
          </Row>
          <Row label="compat/Badge / Avatar / Tooltip">
            <CBadge count={5}><Bell size={20} /></CBadge>
            <CBadge dot><ShoppingCart size={20} /></CBadge>
            <CAvatar size={32}>HS</CAvatar>
            <CTooltip title="Tooltip nội dung"><span className="text-sm underline decoration-dotted">Rê chuột vào đây</span></CTooltip>
          </Row>
        </Section>

        <Section id="feedback" title="Thông báo / trạng thái">
          <div className="grid gap-4 md:grid-cols-2">
            <Alert>
              <AlertTitle>ui/alert</AlertTitle>
              <AlertDescription>Số dư sắp hết, hãy nạp thêm để tiếp tục thanh toán đơn.</AlertDescription>
            </Alert>
            <div className="flex flex-col gap-2">
              {(['info', 'success', 'warning', 'error'] as const).map((t) => (
                <CAlert key={t} type={t} showIcon message={`compat/Alert — ${t}`} />
              ))}
            </div>
          </div>
          <Row label="Toast (sonner)">
            <CButton onClick={() => toast.success('Đã lưu thay đổi')}>Success</CButton>
            <CButton onClick={() => toast.error('Có lỗi xảy ra')}>Error</CButton>
            <CButton onClick={() => toast('Thông báo thường')}>Default</CButton>
          </Row>
          <Row label="Đang tải">
            <Spin />
            <Spin size="large" />
            <Progress value={62} className="w-48" />
            <Skeleton className="h-10 w-48" />
          </Row>
          <div className="grid gap-4 md:grid-cols-2">
            <Surface padding="md"><TableSkeleton rows={3} columns={4} /></Surface>
            <Surface padding="md"><CSkeleton active /></Surface>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Surface padding="md">
              <EmptyState icon={<Package size={28} />} title="Chưa có đơn nào" description="Import file đơn để bắt đầu." action={<CButton type="primary">Import orders</CButton>} />
            </Surface>
            <Surface padding="md"><Empty /></Surface>
          </div>
          <Timeline
            items={[
              { children: 'Order created — 10/11/2026 09:12' },
              { children: 'Paid — 10/11/2026 09:15' },
              { children: 'In production — 11/11/2026' },
            ]}
          />
        </Section>

        <Section id="overlays" title="Modal / Drawer / Popconfirm">
          <Row label="compat">
            <CButton onClick={() => setModalOpen(true)}>Mở Modal</CButton>
            <CButton onClick={() => setDrawerOpen(true)}>Mở Drawer</CButton>
            <Popconfirm title="Huỷ đơn này?" description="Không hoàn tác được." onConfirm={() => toast('Đã xác nhận')}>
              <CButton danger icon={<Trash2 size={16} />}>Popconfirm</CButton>
            </Popconfirm>
          </Row>
          <Row label="ui/dialog">
            <Dialog>
              <DialogTrigger asChild><Button variant="outline">Mở Dialog</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>ui/dialog</DialogTitle>
                  <DialogDescription>Hộp thoại shadcn gốc.</DialogDescription>
                </DialogHeader>
                <DialogFooter><Button>Đồng ý</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </Row>
          <Modal open={modalOpen} title="compat/Modal" onOk={() => setModalOpen(false)} onCancel={() => setModalOpen(false)}>
            <p className="text-sm text-ink-secondary">Nội dung modal. Nút OK / Cancel ở footer mặc định.</p>
          </Modal>
          <Drawer open={drawerOpen} title="compat/Drawer" onClose={() => setDrawerOpen(false)} width={420}>
            <p className="text-sm text-ink-secondary">Nội dung drawer (chi tiết đơn dùng kiểu này).</p>
          </Drawer>
        </Section>

        <Section id="navigation" title="Tabs / Segmented / Pagination">
          <Tabs defaultValue="all">
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="delivered">Delivered</TabsTrigger>
            </TabsList>
            <TabsContent value="all" className="text-sm text-ink-secondary">ui/tabs — nội dung All</TabsContent>
            <TabsContent value="pending" className="text-sm text-ink-secondary">Pending</TabsContent>
            <TabsContent value="delivered" className="text-sm text-ink-secondary">Delivered</TabsContent>
          </Tabs>
          <CTabs
            items={[
              { key: 'all', label: 'All orders 40', children: <span className="text-sm text-ink-secondary">compat/Tabs line</span> },
              { key: 'pending', label: 'Pending 25' },
              { key: 'transit', label: 'In Transit 0' },
            ]}
          />
          <CTabs type="card" items={[{ key: 'a', label: 'Card A' }, { key: 'b', label: 'Card B' }]} />
          <Segmented value={segment} onChange={setSegment} options={[{ label: 'All', value: 'all' }, { label: 'Unpaid', value: 'unpaid' }, { label: 'Paid', value: 'paid' }]} />
          <Pagination current={page} total={345} pageSize={20} onChange={(p) => setPage(p)} showSizeChanger />
          <Divider />
        </Section>

        <Section id="table" title="Table">
          <Table<DemoOrder>
            rowKey="id"
            dataSource={DEMO_ORDERS}
            rowSelection={{ selectedRowKeys: selectedKeys, onChange: (keys: React.Key[]) => setSelectedKeys(keys) }}
            pagination={{ current: 1, pageSize: 5, total: DEMO_ORDERS.length }}
            columns={[
              { title: 'Order', dataIndex: 'id', key: 'id', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
              { title: 'Product', dataIndex: 'product', key: 'product' },
              { title: 'Status', dataIndex: 'status', key: 'status', render: (v: string) => <StatusPill variant={STATUS_VARIANT[v]}>{v}</StatusPill> },
              { title: 'Created', dataIndex: 'createdAt', key: 'createdAt' },
              { title: 'Total', dataIndex: 'total', key: 'total', align: 'right', render: (v: number) => `$${v.toFixed(2)}` },
            ]}
          />
          <Table<DemoOrder> rowKey="id" dataSource={[]} columns={[{ title: 'Order', dataIndex: 'id', key: 'id' }]} />
          <Table<DemoOrder> rowKey="id" loading dataSource={DEMO_ORDERS.slice(0, 2)} columns={[{ title: 'Order', dataIndex: 'id', key: 'id' }]} />
        </Section>

        <Section id="cards" title="Card / Surface / StatCard">
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard label="All orders" value="40" icon={<ShoppingCart size={16} />} trend={{ value: 12, label: 'vs last month' }} sparklineData={[3, 5, 4, 8, 6, 9, 12]} />
            <StatCard label="Revenue" value="$182.10" trend={{ value: -4 }} />
            <StatCard label="Items" value="48" />
            <StatCard label="Balance" value="$500.00" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {(['flat', 'raised', 'glass', 'outline', 'gradient'] as const).map((v) => (
              <Surface key={v} variant={v} padding="md"><span className="text-sm">Surface — {v}</span></Surface>
            ))}
          </div>
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>ui/card</CardTitle>
              <CardDescription>Mô tả ngắn của card.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-ink-secondary">Nội dung card.</CardContent>
            <CardFooter><Button size="sm">Hành động</Button></CardFooter>
          </Card>
        </Section>
      </main>
    </div>
  );
}
