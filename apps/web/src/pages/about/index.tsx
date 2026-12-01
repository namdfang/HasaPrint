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
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Coffee,
  Factory,
  Gift,
  Home,
  ImagePlus,
  Layers,
  Mail,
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
  type LucideIcon,
} from '@/components/icons';
import LogoMark from '../../assets/images/hasaprint-mark.svg';
import { PATHS } from '@/constants/paths';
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
      className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-primary-600 via-primary-500 to-sky-400 px-6 py-10 md:px-12 md:py-14 lg:min-h-[460px]"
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

  return (
    <div className="flex flex-col gap-24 pb-10 md:gap-32">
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
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to={PATHS.CATALOG}
                className="group inline-flex h-11 items-center gap-2 rounded-full bg-primary-600 px-6 text-[15px] font-medium text-white transition-colors hover:bg-primary-500"
              >
                Browse products
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="#contact"
                className="inline-flex h-11 items-center rounded-full px-5 text-[15px] font-medium text-primary-600 transition-colors hover:bg-primary-50 dark:text-primary-400 dark:hover:bg-primary-500/10"
              >
                Talk to our team ›
              </a>
            </div>
          </Reveal>
        </div>
        <Reveal delay={0.2}>
          <HeroBanner />
        </Reveal>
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
          <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-primary-700 via-primary-600 to-primary-500 px-6 pb-16 pt-12 text-white md:px-12 md:pb-20 md:pt-14">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sky-300/30 blur-3xl" />
              <img src={LogoMark} alt="" className="absolute -bottom-10 -left-10 h-64 w-64 opacity-[0.07] brightness-0 invert" />
            </div>
            <h2 className="relative text-center text-[28px] font-semibold tracking-[-0.02em] md:text-[40px]">
              Let&apos;s talk numbers
            </h2>
            <div className="relative mt-10 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-5">
              {STATS.map((s) => (
                <div key={s.label} className="text-center">
                  <p className="text-[34px] font-bold tracking-[-0.03em] md:text-[44px]">
                    <CountUp value={s.value} />
                  </p>
                  <p className="mt-1 text-[13px] text-white/75">{s.label}</p>
                </div>
              ))}
            </div>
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
          <h2 className="mt-3 text-[34px] font-bold tracking-[-0.03em] text-ink-primary md:text-[52px]">Services</h2>
        </Reveal>
        <div className="mx-auto mt-12 grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.06}>
              <div className="group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-surface-raised p-6 ring-1 ring-black/[0.05] transition-all duration-500 ease-apple hover:-translate-y-1.5 hover:shadow-pop dark:ring-white/10">
                <span className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-primary-600 transition-transform duration-500 ease-apple group-hover:scale-x-100" />
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-50 text-primary-600 transition-colors duration-300 group-hover:bg-primary-600 group-hover:text-white dark:bg-primary-500/15 dark:text-primary-300">
                  <s.icon size={22} />
                </span>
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
      <section>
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

      {/* ── CTA ── */}
      <section id="contact" className="scroll-mt-24">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] bg-ink-primary px-6 py-14 text-center dark:bg-surface-raised dark:ring-1 dark:ring-white/10 md:px-12 md:py-20">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <div className="absolute -bottom-24 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-primary-500/35 blur-3xl" />
            </div>
            <div className="relative">
              <h2 className="mx-auto max-w-2xl text-[34px] font-bold tracking-[-0.03em] text-white dark:text-ink-primary md:text-[52px]">
                Ready to scale your POD business?
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/70 dark:text-ink-secondary">
                Connect your store and let HasaPrint handle production, packing and delivery.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to={PATHS.CATALOG}
                  className="group inline-flex h-11 items-center gap-2 rounded-full bg-primary-600 px-6 text-[15px] font-medium text-white transition-colors hover:bg-primary-500"
                >
                  Browse products
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="mailto:support@hasaprint.com"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-6 text-[14px] font-semibold text-white transition-colors hover:border-white/50 dark:border-surface-border dark:text-ink-primary"
                >
                  <Mail size={16} />
                  support@hasaprint.com
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

export default AboutUs;
