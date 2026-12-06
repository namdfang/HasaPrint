import React, { useEffect, useRef } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
  type Variants,
} from 'framer-motion';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Clock,
  Coffee,
  Eye,
  Factory,
  Gift,
  Globe,
  Home,
  ImagePlus,
  Layers,
  MapPin,
  Mail,
  Package,
  Palette,
  PenTool,
  PlugZap,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Upload,
  Users,
  type LucideIcon,
} from '@/components/icons';
import LogoMark from '../../assets/images/hasaprint-mark.svg';
import LogoDark from '../../assets/images/hasaprint-logo-dark.svg';
import { WELCOME_DISCOUNT_AMOUNT, WELCOME_DISCOUNT_ORDERS } from 'shared';
import { PATHS } from '@/constants/paths';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/utils';
import WorldDotMap from './WorldDotMap';

const EASE = [0.16, 1, 0.3, 1] as const;

/** Hiện dần khi cuộn tới (materialize + un-blur); reduced-motion chỉ fade. */
function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  const variants: Variants = reduce
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.3 } } }
    : {
        hidden: { opacity: 0, y: 24, filter: 'blur(6px)' },
        show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.7, ease: EASE, delay } },
      };
  return (
    <motion.div className={className} variants={variants} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }}>
      {children}
    </motion.div>
  );
}

/** Lơ lửng nhẹ liên tục. */
function Float({ children, className, duration = 6, delay = 0, distance = 10 }: {
  children: React.ReactNode;
  className?: string;
  duration?: number;
  delay?: number;
  distance?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      animate={reduce ? undefined : { y: [0, -distance, 0] }}
      transition={{ duration, delay, repeat: Infinity, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  );
}

/** Số đếm tăng dần khi cuộn tới; giá trị không phải số (vd "24–48h") giữ nguyên. */
function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const reduce = useReducedMotion();
  const match = /^([\d,]+)(\D*)$/.exec(value);

  useEffect(() => {
    if (!match || !inView || reduce || !ref.current) return;
    const target = Number(match[1].replace(/,/g, ''));
    const node = ref.current;
    const controls = animate(0, target, {
      duration: 1.8,
      ease: EASE,
      onUpdate: (v) => {
        node.textContent = `${Math.round(v).toLocaleString('en-US')}${match[2]}`;
      },
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reduce]);

  return (
    <span ref={ref} className="tabular-nums">
      {match && !reduce ? `0${match[2]}` : value}
    </span>
  );
}

function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('text-[12px] font-semibold uppercase tracking-[0.12em] text-primary-600 dark:text-primary-400', className)}>
      {children}
    </p>
  );
}

const STATS = [
  { value: '5,000+', label: 'Sellers fulfilling with us' },
  { value: '300+', label: 'Customizable products' },
  { value: '24–48h', label: 'Average production time' },
  { value: '8+', label: 'Years of POD experience' },
  { value: '99%', label: 'On-time fulfillment' },
];

const SERVICES: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Shirt, title: 'Print on demand', desc: 'One piece or thousands — every order is printed fresh at our US facility.' },
  { icon: Sparkles, title: 'Build a brand from one product', desc: 'Launch a single design, then grow it into a full product line. No minimums.' },
  { icon: Store, title: 'Marketplace fulfillment', desc: 'TikTok Shop, Amazon FBM, Etsy and eBay orders shipped to each platform’s rules.' },
  { icon: ShieldCheck, title: 'Quality check & packing', desc: 'Every unit is inspected by hand and packed to arrive marketplace-ready.' },
  { icon: PlugZap, title: 'Order tools & API', desc: 'Bulk import, store sync, or connect your own system through the Partner API.' },
  { icon: Truck, title: 'Domestic shipping & tracking', desc: 'USPS, UPS and FedEx hand-off with tracking pushed back to your store.' },
];

const STEPS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: PlugZap, title: 'Connect', desc: 'Sync your store or import orders' },
  { icon: Palette, title: 'Design', desc: 'Upload artwork, pick variants' },
  { icon: Factory, title: 'Produce', desc: 'Printed on demand in the US' },
  { icon: ShieldCheck, title: 'Inspect', desc: 'Checked and packed by hand' },
  { icon: Truck, title: 'Deliver', desc: 'Shipped with live tracking' },
];

const HERO_POINTS = [
  'Printed and shipped inside the US for fast, local delivery',
  'No inventory, no minimum order quantity',
  'Live status for every order, from import to doorstep',
];

const JOURNEY = ['Imported', 'Paid', 'In production', 'Packaging', 'In transit', 'Delivered'];

const PAIN_POINTS: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Clock, title: 'Orders stuck in a queue', desc: 'An accepted order isn’t a produced order — and nobody tells you why it’s late.' },
  { icon: Eye, title: 'No visibility', desc: 'You hear about a problem only after the buyer has already messaged you.' },
  { icon: Layers, title: 'Orders split across vendors', desc: 'Different print shops, different quality, nowhere to see the whole picture.' },
  { icon: ShieldCheck, title: 'Uneven quality', desc: 'Buyers remember your store’s name — not the print shop behind it.' },
  { icon: Users, title: 'Everything on one pair of shoulders', desc: 'Selling, designing and chasing suppliers, all at the same time.' },
];

const PRINCIPLES = [
  { title: 'Tell you first', desc: 'When something goes wrong, you hear it from us — not from your buyer.' },
  { title: 'Show, don’t promise', desc: 'Live order statuses, tracking and a full transaction history instead of vague ETAs.' },
  { title: 'Your store is our reputation', desc: 'Every unit is checked as if it were shipping under our own name.' },
];

const PLATFORMS = ['TikTok Shop', 'Amazon FBM', 'Etsy', 'eBay', 'USPS', 'UPS', 'FedEx', 'CSV import', 'Partner API'];

/* ───────────────────────── Hero banner: ghép sản phẩm, lơ lửng + parallax theo chuột ───────────────────────── */

const PRODUCT_TILES: { icon: LucideIcon; label: string; className: string; depth: number; delay: number }[] = [
  { icon: Coffee, label: 'Mugs', className: 'left-0 top-[12%] w-[150px]', depth: 18, delay: 0 },
  { icon: ShoppingBag, label: 'Tote bags', className: 'left-[29%] top-0 w-[145px]', depth: 12, delay: 1.6 },
  { icon: Home, label: 'Home décor', className: 'left-[19%] top-[50%] w-[165px]', depth: 28, delay: 0.8 },
  { icon: Gift, label: 'Accessories', className: 'right-0 bottom-0 w-[145px]', depth: 22, delay: 0.4 },
];

function ParallaxLayer({ mx, my, depth, className, children }: {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  depth: number;
  className?: string;
  children: React.ReactNode;
}) {
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  return (
    <motion.div style={{ x, y }} className={className}>
      {children}
    </motion.div>
  );
}

function ProductTile({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="rounded-[20px] bg-white p-3 shadow-[0_18px_40px_-18px_rgba(0,40,120,0.45)] ring-1 ring-black/[0.04] dark:bg-[#1c1c1e] dark:ring-white/10">
      <div className="grid aspect-[4/3] place-items-center rounded-[14px] bg-gradient-to-br from-primary-50 to-sky-100 text-primary-600 dark:from-primary-500/15 dark:to-sky-500/10 dark:text-primary-300">
        <Icon size={40} weight="duotone" />
      </div>
      <p className="mt-2 px-1 text-[13px] font-semibold text-ink-primary">{label}</p>
    </div>
  );
}

function HoodieHero() {
  return (
    <div className="relative rounded-[28px] bg-[#1d1d1f] p-6 shadow-[0_30px_60px_-24px_rgba(0,30,90,0.6)] ring-1 ring-white/10">
      <Shirt size={170} weight="fill" className="mx-auto text-[#2c2c2e]" />
      <div className="absolute left-1/2 top-[38%] w-[96px] -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-dashed border-primary-400 bg-primary-500/10 py-3 text-center text-[10px] font-bold uppercase leading-tight tracking-wider text-white">
        Your
        <br />
        design
        <br />
        here
        {['-left-1 -top-1', '-right-1 -top-1', '-left-1 -bottom-1', '-right-1 -bottom-1'].map((pos) => (
          <span key={pos} className={cn('absolute h-2 w-2 rounded-[2px] bg-white', pos)} />
        ))}
      </div>
      <p className="mt-2 text-center text-[13px] font-semibold text-white/80">Hoodies &amp; tees</p>
    </div>
  );
}

function HeroBanner() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const mxRaw = useMotionValue(0);
  const myRaw = useMotionValue(0);
  const mx = useSpring(mxRaw, { stiffness: 80, damping: 18 });
  const my = useSpring(myRaw, { stiffness: 80, damping: 18 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const collageY = useTransform(scrollYProgress, [0, 1], reduce ? [0, 0] : [50, -50]);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    mxRaw.set((e.clientX - r.left) / r.width - 0.5);
    myRaw.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mxRaw.set(0);
    myRaw.set(0);
  };

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="relative overflow-hidden rounded-[32px] bg-gradient-brand-deep px-6 py-10 md:px-12 md:py-14 lg:min-h-[460px]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -left-20 -top-24 h-80 w-80 rounded-full bg-white/20 blur-3xl" />
        <div className="absolute -bottom-32 right-10 h-96 w-96 rounded-full bg-sky-200/30 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.18)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>

      <div className="relative grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <Reveal>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/75">Your brand · Our factory</p>
          <h2 className="mt-3 text-[32px] font-bold leading-[1.05] tracking-[-0.03em] text-white md:text-[48px]">
            Build your brand.
            <br />
            We&apos;ll build the product.
          </h2>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-white/80">
            Apparel, drinkware, accessories and home décor — customized per order and shipped from the USA.
          </p>
          <Link
            to={PATHS.CATALOG}
            className="group mt-7 inline-flex h-11 items-center gap-2 rounded-full bg-[#fff] px-6 text-[15px] font-medium text-primary-700 shadow-pop transition-transform hover:scale-[1.03]"
          >
            Explore the catalog
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </Reveal>

        {/* Desktop: collage tự do */}
        <motion.div style={{ y: collageY }} className="relative hidden h-[380px] lg:block">
          {PRODUCT_TILES.map((t) => (
            <ParallaxLayer key={t.label} mx={mx} my={my} depth={t.depth} className={cn('absolute', t.className)}>
              <Float delay={t.delay} duration={6 + t.delay}>
                <ProductTile icon={t.icon} label={t.label} />
              </Float>
            </ParallaxLayer>
          ))}
          <ParallaxLayer mx={mx} my={my} depth={36} className="absolute left-[51%] top-0 w-[220px]">
            <Float duration={7} distance={14}>
              <HoodieHero />
            </Float>
          </ParallaxLayer>
          <ParallaxLayer mx={mx} my={my} depth={8} className="absolute bottom-[3%] left-[48%]">
            <div className="flex items-center gap-2 rounded-full bg-white px-4 py-2 shadow-pop dark:bg-[#1c1c1e]">
              <img src={LogoMark} alt="" className="h-6 w-6" />
              <span className="text-[14px] font-bold tracking-tight text-ink-primary">HasaPrint</span>
            </div>
          </ParallaxLayer>
        </motion.div>

        {/* Mobile / tablet: lưới */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:hidden">
          <div className="col-span-2 sm:col-span-1 sm:row-span-2">
            <HoodieHero />
          </div>
          {PRODUCT_TILES.map((t, i) => (
            <Reveal key={t.label} delay={0.08 * i}>
              <ProductTile icon={t.icon} label={t.label} />
            </Reveal>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Mission collage: thẻ giao diện mô phỏng ───────────────────────── */

function EditorCard() {
  return (
    <div className="overflow-hidden rounded-[22px] bg-surface-raised shadow-pop ring-1 ring-black/[0.06] dark:ring-white/10">
      <div className="flex items-center gap-1.5 border-b border-surface-border px-4 py-3">
        {['bg-[#FF5F57]', 'bg-[#FEBC2E]', 'bg-[#28C840]'].map((c) => (
          <span key={c} className={cn('h-2.5 w-2.5 rounded-full', c)} />
        ))}
        <span className="ml-2 text-[12px] font-semibold text-ink-tertiary">Design editor</span>
      </div>
      <div className="relative grid place-items-center bg-surface-subtle px-3 py-6 sm:px-6 sm:py-8">
        <Shirt size={150} weight="fill" className="h-auto w-full max-w-[150px] text-ink-primary/85 dark:text-white/85" />
        <div className="absolute left-1/2 top-[44%] w-[78px] -translate-x-1/2 -translate-y-1/2 rounded border-2 border-dashed border-primary-500 bg-white/90 py-2 text-center text-[9px] font-bold uppercase leading-tight text-primary-700 dark:bg-black/70 dark:text-primary-300">
          Your
          <br />
          design
        </div>
      </div>
      <div className="flex items-center justify-around border-t border-surface-border px-1 py-2.5 text-ink-tertiary sm:px-3">
        {[Layers, PenTool, ImagePlus, Palette, Upload].map((Icon, i) => (
          <span key={i} className={cn('grid h-7 w-7 place-items-center rounded-lg sm:h-8 sm:w-8', i === 1 && 'bg-primary-50 text-primary-600 dark:bg-primary-500/15 dark:text-primary-300')}>
            <Icon size={16} />
          </span>
        ))}
      </div>
    </div>
  );
}

function SalesCard() {
  const reduce = useReducedMotion();
  const line = 'M0 62 C 20 58, 30 40, 48 44 S 78 60, 96 36 S 130 30, 148 18 S 180 12, 200 4';
  return (
    <div className="rounded-[22px] bg-ink-primary p-5 text-white shadow-pop dark:bg-[#1c1c1e] dark:ring-1 dark:ring-white/10">
      <p className="text-[12px] font-semibold text-white/60">Items sold · this week</p>
      <p className="mt-1 text-[28px] font-bold tracking-tight">
        <CountUp value="1,284" />
      </p>
      <svg viewBox="0 0 200 70" className="mt-3 h-16 w-full overflow-visible">
        <defs>
          <linearGradient id="about-sales" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#2997FF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#2997FF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.path
          d={`${line} L200 70 L0 70 Z`}
          fill="url(#about-sales)"
          initial={reduce ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.9 }}
        />
        <motion.path
          d={line}
          fill="none"
          stroke="#2997FF"
          strokeWidth={3}
          strokeLinecap="round"
          initial={reduce ? false : { pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.6, ease: EASE, delay: 0.2 }}
        />
      </svg>
    </div>
  );
}

function SyncCard() {
  const reduce = useReducedMotion();
  const nodes = [
    { label: 'TikTok Shop', x: 18, y: 18 },
    { label: 'Amazon', x: 82, y: 18 },
    { label: 'Etsy', x: 18, y: 82 },
    { label: 'eBay', x: 82, y: 82 },
  ];
  return (
    <div className="rounded-[22px] bg-surface-raised p-5 shadow-pop ring-1 ring-black/[0.06] dark:ring-white/10">
      <p className="text-[12px] font-semibold text-ink-tertiary">Orders syncing</p>
      <div className="relative mt-2 aspect-square">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
          {nodes.map((n, i) => (
            <motion.line
              key={n.label}
              x1={n.x}
              y1={n.y}
              x2={50}
              y2={50}
              className="stroke-primary-500"
              strokeWidth={0.8}
              strokeDasharray="2 2.5"
              animate={reduce ? undefined : { strokeDashoffset: [0, -9] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'linear', delay: i * 0.15 }}
            />
          ))}
        </svg>
        <div className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-primary-600 shadow-pop">
          <img src={LogoMark} alt="" className="h-8 w-8 brightness-0 invert" />
        </div>
        {nodes.map((n) => (
          <span
            key={n.label}
            style={{ left: `${n.x}%`, top: `${n.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-surface-subtle px-2.5 py-1 text-[11px] font-semibold text-ink-primary ring-1 ring-black/[0.06] dark:ring-white/10"
          >
            {n.label}
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-center gap-1.5">
        {['API', 'CSV', 'Manual'].map((t) => (
          <span key={t} className="rounded-md bg-primary-50 px-2 py-0.5 text-[10.5px] font-semibold text-primary-700 dark:bg-primary-500/15 dark:text-primary-300">
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

function MissionCollage() {
  return (
    <div className="relative mx-auto grid max-w-[560px] grid-cols-2 gap-4">
      <Reveal className="mt-16" delay={0.05}>
        <Float duration={7} distance={8}>
          <EditorCard />
        </Float>
      </Reveal>
      <div className="flex flex-col gap-4">
        <Reveal delay={0.15}>
          <Float duration={6} delay={0.6} distance={8}>
            <SalesCard />
          </Float>
        </Reveal>
        <Reveal delay={0.25}>
          <Float duration={8} delay={1.2} distance={8}>
            <SyncCard />
          </Float>
        </Reveal>
      </div>
    </div>
  );
}

/* ───────────────────────── Dải logo nền tảng chạy ngang ───────────────────────── */

function PlatformMarquee({ reverse = false }: { reverse?: boolean }) {
  const reduce = useReducedMotion();
  const items = [...PLATFORMS, ...PLATFORMS];
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
      <motion.div
        className={cn('flex w-max gap-3', reduce && 'flex-wrap justify-center')}
        animate={reduce ? undefined : { x: reverse ? ['-50%', '0%'] : ['0%', '-50%'] }}
        transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
      >
        {(reduce ? PLATFORMS : items).map((p, i) => (
          <span
            key={`${p}-${i}`}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-surface-raised px-5 text-[15px] font-semibold tracking-tight text-ink-secondary ring-1 ring-black/[0.06] dark:ring-white/10"
          >
            <BadgeCheck size={16} className="text-primary-600 dark:text-primary-400" />
            {p}
          </span>
        ))}
      </motion.div>
    </div>
  );
}

/* ───────────────────────── Trang ───────────────────────── */

function AboutUs() {
  const stepsRef = useRef<HTMLDivElement>(null);
  const stepsInView = useInView(stepsRef, { once: true, margin: '-100px' });
  const reduce = useReducedMotion();
  const location = useLocation();
  const profile = useAuthStore((st) => st.profile);

  // Tab "How it works" / link "#contact": cuộn tới đúng phần sau khi trang chuyển xong
  useEffect(() => {
    if (!location.hash) return;
    const t = window.setTimeout(() => {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    }, 120);
    return () => window.clearTimeout(t);
  }, [location.hash, location.key, reduce]);

  return (
    <div className="flex flex-col gap-24 md:gap-32">
      {/* ── Hero ── */}
      <section className="flex flex-col gap-10 pt-6 md:gap-14 md:pt-12">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
          <Reveal>
            <Eyebrow>About HasaPrint</Eyebrow>
            <h1 className="mt-4 text-[44px] font-bold leading-[1.02] tracking-[-0.035em] text-ink-primary md:text-[72px]">
              We print, pack
              <br />
              and ship. You <span className="text-primary-600 dark:text-primary-400">sell.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="text-[16px] leading-relaxed text-ink-secondary md:text-[17px]">
              HasaPrint is a print-on-demand fulfillment partner for sellers targeting the US market. No inventory and no
              minimums — connect your store and we handle production, quality, packing and delivery from our domestic
              facility.
            </p>
            <ul className="mt-5 space-y-2.5">
              {HERO_POINTS.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5 text-[15px] text-ink-primary">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary-600 text-white">
                    <Check size={12} weight="bold" />
                  </span>
                  {pt}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={PATHS.CATALOG}
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-gradient-brand px-6 text-[15px] font-medium text-white transition-[filter] hover:brightness-110"
              >
                Browse products
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#journey"
                className="inline-flex h-11 items-center rounded-full border border-surface-border px-5 text-[15px] font-medium text-ink-primary transition-colors hover:border-primary-300 hover:text-primary-600 dark:hover:text-primary-400"
              >
                See how it works
              </a>
              <a
                href="#contact"
                className="inline-flex h-11 items-center rounded-full px-4 text-[15px] font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/10"
              >
                Talk to our team ›
              </a>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.2}>
          <HeroBanner />
        </Reveal>
        <Reveal delay={0.1}>
          <OrderJourneyBar />
        </Reveal>
      </section>

      {/* ── Pain points ── */}
      <section className="-mx-4 bg-surface-subtle px-4 py-20 md:-mx-8 md:px-8 md:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="max-w-2xl">
            <Eyebrow>What sellers juggle alone</Eyebrow>
            <h2 className="mt-3 text-[34px] font-bold leading-[1.08] tracking-[-0.03em] text-ink-primary md:text-[48px]">
              Selling is half the job. The other half shouldn&apos;t keep you up at night.
            </h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-ink-secondary">
              Most sellers we talk to are fighting the same problems behind the storefront.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PAIN_POINTS.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.05}>
                <div className="flex h-full flex-col rounded-[22px] bg-surface-raised p-6 ring-1 ring-black/[0.05] dark:ring-white/10">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#FF3B30]/[0.08] text-[#D70015] dark:text-[#FF6961]">
                    <p.icon size={19} />
                  </span>
                  <p className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em] text-ink-primary">{p.title}</p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-ink-secondary">{p.desc}</p>
                </div>
              </Reveal>
            ))}
            <Reveal delay={PAIN_POINTS.length * 0.05}>
              <a
                href="#journey"
                className="group flex h-full flex-col justify-between rounded-[22px] bg-gradient-brand-deep p-6 text-white transition-[filter] hover:brightness-110"
              >
                <div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15">
                    <Sparkles size={19} />
                  </span>
                  <p className="mt-4 text-[16.5px] font-semibold tracking-[-0.01em]">HasaPrint takes the back half</p>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-white/80">
                    Production, quality checks, packing and shipping in one place — so you can keep selling.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[14px] font-semibold">
                  See how it works
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </a>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── Mission ── */}
      <section className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <Eyebrow>Our mission</Eyebrow>
          <h2 className="mt-3 text-[34px] font-bold leading-[1.08] tracking-[-0.03em] text-ink-primary md:text-[52px]">
            Selling custom products should be simple.
          </h2>
          <div className="mt-6 space-y-4 text-[15.5px] leading-relaxed text-ink-secondary">
            <p>
              HasaPrint exists to make custom product selling simpler, safer and more affordable. A great idea — not a
              warehouse lease — is all it should take to launch a product line in the US.
            </p>
            <p>
              We want to be the quiet engine behind ambitious sellers: you focus on the storefront and the marketing, we turn
              every order into a finished, packed and shipped product.
            </p>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              { title: 'Mission', desc: 'Remove inventory risk so anyone can sell custom products.' },
              { title: 'Vision', desc: 'The most dependable US fulfillment partner for global sellers.' },
            ].map((m) => (
              <div key={m.title} className="rounded-2xl bg-surface-raised p-4 ring-1 ring-black/[0.06] dark:ring-white/10">
                <p className="text-[13px] font-semibold text-primary-600 dark:text-primary-400">{m.title}</p>
                <p className="mt-1 text-[14px] leading-snug text-ink-primary">{m.desc}</p>
              </div>
            ))}
          </div>
        </Reveal>
        <MissionCollage />
      </section>

      {/* ── Stats ── */}
      <section className="relative pb-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] bg-[#0B1B33] px-6 pb-16 pt-12 text-white md:px-12 md:pb-20 md:pt-14">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-primary-500/30 blur-3xl" />
              <div className="absolute -bottom-32 left-1/4 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl" />
              <img src={LogoMark} alt="" className="absolute -bottom-10 -left-10 h-64 w-64 opacity-[0.06] brightness-0 invert" />
            </div>
            <h2 className="relative text-center text-[28px] font-semibold tracking-[-0.02em] md:text-[40px]">
              Let&apos;s talk numbers
            </h2>
            <div className="relative mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-5">
              {STATS.map((s) => (
                <div key={s.label} className="text-center md:text-left">
                  <p className="bg-gradient-to-r from-sky-300 to-primary-400 bg-clip-text text-[34px] font-bold tracking-[-0.03em] text-transparent md:text-[46px]">
                    <CountUp value={s.value} />
                  </p>
                  <p className="mt-1 text-[13px] text-white/65">{s.label}</p>
                </div>
              ))}
            </div>
            <p className="relative mx-auto mt-10 max-w-2xl text-center text-[14px] leading-relaxed text-white/55">
              We don&apos;t promise that nothing will ever go wrong. We promise to keep mistakes rare — and to tell you first
              when one happens.
            </p>
          </div>
        </Reveal>
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
        <motion.div
          initial={reduce ? false : { y: 24, opacity: 0, scale: 0.9 }}
          whileInView={{ y: 0, opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ type: 'spring', stiffness: 200, damping: 18, delay: 0.4 }}
          className="flex items-center gap-3 whitespace-nowrap rounded-full bg-surface-raised py-2.5 pl-2.5 pr-6 shadow-pop ring-1 ring-black/[0.06] dark:ring-white/10"
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-primary-600 text-white">
            <Factory size={20} />
          </span>
          <span>
            <span className="block text-[15px] font-bold leading-tight text-ink-primary">100% US fulfillment</span>
            <span className="block text-[12px] text-ink-tertiary">Made &amp; shipped domestically</span>
          </span>
        </motion.div>
        </div>
      </section>

      {/* ── Services ── */}
      <section className="-mx-3 bg-surface-subtle px-3 py-20 md:-mx-8 md:px-8 md:py-24">
        <Reveal className="text-center">
          <Eyebrow>What we do for you</Eyebrow>
          <h2 className="mx-auto mt-3 max-w-3xl text-[34px] font-bold tracking-[-0.03em] text-ink-primary md:text-[52px]">
            Six things we handle, so you only have to sell
          </h2>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.06}>
              <div className="group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-surface-raised p-6 ring-1 ring-black/[0.05] transition-all duration-500 ease-apple hover:-translate-y-1.5 hover:shadow-pop dark:ring-white/10">
                <span className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-primary-600 transition-transform duration-500 ease-apple group-hover:scale-x-100" />
                <div className="flex items-start justify-between">
                  <span className="bg-gradient-brand bg-clip-text text-[40px] font-bold leading-none tracking-[-0.04em] text-transparent">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-50 text-primary-600 transition-colors duration-300 group-hover:bg-primary-600 group-hover:text-white dark:bg-primary-500/15 dark:text-primary-300">
                    <s.icon size={20} />
                  </span>
                </div>
                <p className="mt-5 text-[17px] font-semibold tracking-[-0.01em] text-ink-primary">{s.title}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">{s.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── Global ── */}
      <section className="relative">
        <div className="grid items-center gap-8 lg:grid-cols-[0.75fr_1.25fr]">
          <Reveal>
            <Eyebrow>Global reach</Eyebrow>
            <h2 className="mt-3 text-[34px] font-bold leading-[1.08] tracking-[-0.03em] text-ink-primary md:text-[52px]">
              Sell to the US <span className="text-primary-600 dark:text-primary-400">from anywhere</span> in the world.
            </h2>
            <p className="mt-5 max-w-md text-[15.5px] leading-relaxed text-ink-secondary">
              Sellers in Vietnam, Europe, the UK and Australia use HasaPrint as their domestic footprint — orders are
              produced and shipped inside the US, so buyers get fast, local delivery.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <WorldDotMap />
          </Reveal>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="journey" className="scroll-mt-24">
        <Reveal className="text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mx-auto mt-3 max-w-2xl text-[34px] font-bold tracking-[-0.03em] text-ink-primary md:text-[52px]">
            From sale to doorstep in five steps
          </h2>
        </Reveal>
        <div ref={stepsRef} className="relative mx-auto mt-14 max-w-5xl">
          <div aria-hidden className="absolute left-[10%] right-[10%] top-7 hidden h-[2px] bg-surface-border md:block">
            <motion.div
              className="h-full origin-left bg-primary-600"
              initial={{ scaleX: reduce ? 1 : 0 }}
              animate={{ scaleX: stepsInView ? 1 : reduce ? 1 : 0 }}
              transition={{ duration: 1.6, ease: EASE }}
            />
          </div>
          <div className="grid gap-8 md:grid-cols-5 md:gap-4">
            {STEPS.map((s, i) => (
              <motion.div
                key={s.title}
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={stepsInView || reduce ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.6, ease: EASE, delay: 0.25 + i * 0.28 }}
                className="flex items-center gap-4 md:flex-col md:text-center"
              >
                <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-surface-raised text-primary-600 shadow-card ring-1 ring-black/[0.06] dark:text-primary-300 dark:ring-white/10">
                  <s.icon size={22} />
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-primary-600 text-[10.5px] font-bold text-white">
                    {i + 1}
                  </span>
                </span>
                <div>
                  <p className="text-[16px] font-semibold text-ink-primary">{s.title}</p>
                  <p className="mt-0.5 text-[13.5px] text-ink-secondary">{s.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Platforms ── */}
      <section className="-mx-3 bg-surface-subtle py-16 md:-mx-8 md:py-20">
        <Reveal className="px-3 text-center md:px-8">
          <Eyebrow>Works with</Eyebrow>
          <h2 className="mt-3 text-[28px] font-bold tracking-[-0.03em] text-ink-primary md:text-[40px]">
            The marketplaces and carriers you rely on
          </h2>
        </Reveal>
        <div className="mt-10 flex flex-col gap-3">
          <PlatformMarquee />
          <PlatformMarquee reverse />
        </div>
      </section>

      {/* ── Principles ── */}
      <section>
        <Reveal className="text-center">
          <Eyebrow>How we work</Eyebrow>
          <h2 className="mx-auto mt-3 max-w-2xl text-[34px] font-bold tracking-[-0.03em] text-ink-primary md:text-[48px]">
            Three promises behind every order
          </h2>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-3">
          {PRINCIPLES.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.08}>
              <div className="h-full rounded-[22px] bg-surface-raised p-6 ring-1 ring-black/[0.05] dark:ring-white/10">
                <span className="block h-1 w-10 rounded-full bg-gradient-brand" />
                <p className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-ink-primary">{p.title}</p>
                <p className="mt-2 text-[14.5px] leading-relaxed text-ink-secondary">{p.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="text-center">
        <Reveal>
          <h2 className="mx-auto max-w-3xl text-[34px] font-bold tracking-[-0.03em] text-ink-primary md:text-[52px]">
            Open an account and run your first order
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15.5px] leading-relaxed text-ink-secondary">
            Sign up in minutes — no minimums, no inventory. New accounts get ${WELCOME_DISCOUNT_AMOUNT} off each of their
            first {WELCOME_DISCOUNT_ORDERS} orders.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={profile ? PATHS.CATALOG : PATHS.REGISTER}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-gradient-brand px-7 text-[15px] font-semibold text-white shadow-pop transition-opacity hover:opacity-90"
            >
              {profile ? 'Browse products' : 'Create your free account'}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a
              href="mailto:support@hasaprint.com"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-surface-border px-6 text-[15px] font-medium text-ink-primary transition-colors hover:border-primary-300"
            >
              <Mail size={16} />
              Message our team
            </a>
          </div>
        </Reveal>
      </section>

      <AboutFooter />
    </div>
  );
}

const FOOTER_FEATURES: { icon: LucideIcon; title: string; desc: string }[] = [
  { icon: Package, title: 'Production-ready catalogue', desc: 'Products, variants and prices kept up to date' },
  { icon: Store, title: 'Built for growing brands', desc: 'Choose products, upload orders, scale fulfilment' },
];

const FOOTER_EXPLORE: { label: string; to: string; external?: boolean }[] = [
  { label: 'All products', to: PATHS.CATALOG },
  { label: 'Create an account', to: PATHS.REGISTER },
  { label: 'API documentation', to: PATHS.DEVELOPERS },
  { label: 'Order portal', to: PATHS.LOGIN, external: true },
];

const FOOTER_SUPPORT: { icon: LucideIcon; label: string; href?: string }[] = [
  { icon: MapPin, label: 'Made & shipped in the USA' },
  { icon: Mail, label: 'support@hasaprint.com', href: 'mailto:support@hasaprint.com' },
  { icon: Globe, label: 'hasaprint.com', href: 'https://hasaprint.com' },
];

/** Thanh hành trình đơn: các mốc sáng lần lượt khi cuộn tới (6 bước chính của OrderStatus). */
function OrderJourneyBar() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const reduce = useReducedMotion();
  const on = inView || !!reduce;

  return (
    <div ref={ref} className="rounded-[22px] bg-surface-raised p-5 ring-1 ring-black/[0.06] dark:ring-white/10 md:px-8 md:py-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-primary-600 dark:text-primary-400">
          Order journey
        </p>
        <p className="text-[13px] text-ink-tertiary">Every stage is visible in your dashboard.</p>
      </div>
      <div className="relative mt-6">
        <div aria-hidden className="absolute left-[6px] right-[6px] top-[5px] hidden h-[2px] rounded-full bg-surface-border md:block">
          <motion.div
            className="h-full origin-left rounded-full bg-gradient-brand"
            initial={{ scaleX: reduce ? 1 : 0 }}
            animate={{ scaleX: on ? 1 : 0 }}
            transition={{ duration: 2.2, ease: EASE }}
          />
        </div>
        <ol className="relative grid grid-cols-3 gap-y-5 md:grid-cols-6">
          {JOURNEY.map((step, i) => (
            <li key={step} className="flex flex-col items-start gap-2.5">
              <motion.span
                className="h-3 w-3 rounded-full ring-4 ring-surface-raised"
                initial={false}
                animate={{ backgroundColor: on ? '#0071E3' : '#D2D2D7' }}
                transition={{ duration: 0.3, delay: reduce ? 0 : 0.2 + i * 0.36 }}
              />
              <span className="text-[13px] font-medium text-ink-primary">{step}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** Chân trang About Us — đích của tab "How it works" (id how-it-works) và link "Talk to our team" (id contact). */
function AboutFooter() {
  return (
    <footer
      id="how-it-works"
      className="relative -mb-10 ml-[calc(50%-50vw)] w-screen scroll-mt-16 bg-[#0B1B33] text-white md:-mb-16"
    >
      <div className="mx-auto max-w-[1440px] px-4 md:px-8">
        <div className="grid border-b border-white/10 md:grid-cols-2">
          {FOOTER_FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={cn(
                'flex items-start gap-4 py-6 md:px-8',
                i > 0 && 'border-t border-white/10 md:border-l md:border-t-0',
              )}
            >
              <f.icon size={22} className="mt-0.5 shrink-0 text-sky-300" />
              <div>
                <p className="text-[16px] font-semibold tracking-[-0.01em]">{f.title}</p>
                <p className="mt-0.5 text-[13.5px] text-white/60">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-12 py-14 md:grid-cols-[1.6fr_1fr_1.2fr] md:gap-10 md:py-16">
          <div className="max-w-sm">
            <img src={LogoDark} alt="HasaPrint" className="h-10 w-auto select-none" />
            <p className="mt-1 pl-0.5 text-[12px] tracking-wide text-white/50">Print. Pack. Ship.</p>
            <p className="mt-6 text-[15px] leading-relaxed text-white/65">
              A production-focused print-on-demand partner for apparel, drinkware and custom goods — made and shipped in
              the USA.
            </p>
          </div>

          <nav aria-label="Explore">
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-sky-300">Explore</p>
            <ul className="mt-6 space-y-3">
              {FOOTER_EXPLORE.map((l) => (
                <li key={l.label}>
                  <Link
                    to={l.to}
                    className="group inline-flex items-center gap-1.5 text-[14.5px] text-white/85 transition-colors hover:text-white"
                  >
                    {l.label}
                    {l.external && (
                      <ArrowUpRight
                        size={13}
                        className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div id="contact" className="scroll-mt-24">
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-sky-300">Support</p>
            <ul className="mt-6 space-y-3">
              {FOOTER_SUPPORT.map((s) => {
                const body = (
                  <>
                    <s.icon size={15} className="shrink-0 text-white/60" />
                    {s.label}
                  </>
                );
                return (
                  <li key={s.label}>
                    {s.href ? (
                      <a
                        href={s.href}
                        className="inline-flex items-center gap-2 text-[14.5px] text-white/85 transition-colors hover:text-white"
                      >
                        {body}
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-2 text-[14.5px] text-white/85">{body}</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 max-w-xs text-[12.5px] leading-relaxed text-white/45">
              Product availability and pricing may change as the catalogue is updated.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <p className="py-5 text-center text-[12.5px] text-white/45">
          © {new Date().getFullYear()} HasaPrint. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

export default AboutUs;
