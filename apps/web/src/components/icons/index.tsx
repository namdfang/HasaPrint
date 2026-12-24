// Bộ icon của HasaPrint: Phosphor (MIT) — https://phosphoricons.com
// File trung gian: giữ nguyên TÊN icon lucide cũ để trang chỉ cần đổi dòng import
//   from 'lucide-react'  →  from '@/components/icons'
// Props lucide vẫn dùng được: size (mặc định 24 như lucide), className, color, strokeWidth (→ độ dày Phosphor),
// fill khác 'none' hoặc class "fill-*" → kiểu đặc (weight "fill"). Có thể truyền thẳng weight của Phosphor.
// Thêm icon: thêm 1 dòng vào bảng bên dưới (tên lucide → icon Phosphor). Tra tên ở phosphoricons.com.
// Dropship/Stock vẫn import lucide-react (không được sửa các file đó) — xem upgrate/hasaprint-redesign-plan.md mục 3.3.
import * as React from 'react';
import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react';
import {
  AddressBookIcon,
  ArchiveIcon,
  ArrowClockwiseIcon,
  ArrowCounterClockwiseIcon,
  ArrowDownLeftIcon,
  ArrowLeftIcon,
  ArrowLineDownIcon,
  ArrowRightIcon,
  ArrowSquareOutIcon,
  ArrowUpRightIcon,
  ArrowsClockwiseIcon,
  ArrowsCounterClockwiseIcon,
  ArrowsLeftRightIcon,
  ArrowsOutIcon,
  AtIcon,
  BellIcon,
  BinocularsIcon,
  BriefcaseIcon,
  BugIcon,
  BuildingsIcon,
  CalendarBlankIcon,
  CalendarCheckIcon,
  CameraIcon,
  CardholderIcon,
  CaretDownIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CaretUpIcon,
  ChartBarIcon,
  ChatCenteredTextIcon,
  ChatCircleTextIcon,
  ChatTextIcon,
  CheckCircleIcon,
  CheckIcon,
  CircleDashedIcon,
  CircleIcon,
  CircleNotchIcon,
  ClipboardIcon,
  ClipboardTextIcon,
  ClockIcon,
  CloudArrowDownIcon,
  CloudArrowUpIcon,
  CoffeeIcon,
  CopyIcon,
  CopySimpleIcon,
  CreditCardIcon,
  CrownIcon,
  CubeIcon,
  CurrencyCircleDollarIcon,
  CurrencyDollarIcon,
  CursorClickIcon,
  DatabaseIcon,
  DotsThreeIcon,
  DotsThreeVerticalIcon,
  DownloadSimpleIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  PhoneIcon,
  EyeIcon,
  EyeSlashIcon,
  FactoryIcon,
  FileArrowDownIcon,
  FileArrowUpIcon,
  FileDashedIcon,
  FileXlsIcon,
  FilesIcon,
  FireIcon,
  FloppyDiskIcon,
  FolderIcon,
  FolderOpenIcon,
  FolderPlusIcon,
  FunnelIcon,
  GearSixIcon,
  GiftIcon,
  GlobeIcon,
  GridFourIcon,
  HandCoinsIcon,
  CoinsIcon,
  ClockCounterClockwiseIcon,
  ArrowCircleUpIcon,
  ArrowCircleDownIcon,
  HandshakeIcon,
  HashIcon,
  HouseIcon,
  ImageBrokenIcon,
  ImageSquareIcon,
  InfoIcon,
  KeyIcon,
  LightbulbIcon,
  LinkIcon,
  ListChecksIcon,
  ListDashesIcon,
  ListIcon,
  ListNumbersIcon,
  LockIcon,
  MagicWandIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  MinusIcon,
  MoneyIcon,
  MoonIcon,
  NotePencilIcon,
  PackageIcon,
  PaletteIcon,
  PaperPlaneTiltIcon,
  PaperclipIcon,
  PenNibIcon,
  PencilIcon,
  PencilSimpleIcon,
  PlugIcon,
  PlusCircleIcon,
  PlusIcon,
  ProhibitIcon,
  ReceiptIcon,
  RobotIcon,
  ScanIcon,
  SealCheckIcon,
  ShieldCheckIcon,
  ShieldIcon,
  ShieldWarningIcon,
  ShoppingBagIcon,
  ShoppingCartIcon,
  SignInIcon,
  SignOutIcon,
  SlidersHorizontalIcon,
  SparkleIcon,
  SquaresFourIcon,
  StackIcon,
  StackSimpleIcon,
  StorefrontIcon,
  SunIcon,
  TShirtIcon,
  TableIcon,
  TrashIcon,
  TrayIcon,
  TrendDownIcon,
  TrendUpIcon,
  TruckIcon,
  UploadSimpleIcon,
  UserCircleIcon,
  UserGearIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
  WalletIcon,
  WarningCircleIcon,
  WarningIcon,
  WarningOctagonIcon,
  WrenchIcon,
  XCircleIcon,
  XIcon,
  XSquareIcon,
} from '@phosphor-icons/react';
import { cn } from '@/utils';

/** Độ dày mặc định cho toàn bộ icon trang web. */
export const DEFAULT_ICON_WEIGHT: IconWeight = 'regular';

export interface IconProps extends Omit<React.SVGProps<SVGSVGElement>, 'ref'> {
  size?: number | string;
  color?: string;
  /** Tương thích lucide: <= 1.25 → light, >= 2.5 → bold, còn lại → độ dày mặc định. */
  strokeWidth?: number | string;
  absoluteStrokeWidth?: boolean;
  weight?: IconWeight;
  mirrored?: boolean;
}

/** Kiểu của một component icon (thay cho LucideIcon). */
export type LucideIcon = React.ForwardRefExoticComponent<IconProps & React.RefAttributes<SVGSVGElement>>;
export type LucideProps = IconProps;

function pickWeight(strokeWidth: IconProps['strokeWidth'], fill: IconProps['fill'], className?: string): IconWeight {
  if ((fill && fill !== 'none') || /(^|\s)fill-(?!none)/.test(className ?? '')) return 'fill';
  const sw = strokeWidth === undefined ? undefined : Number(strokeWidth);
  if (sw !== undefined && !Number.isNaN(sw)) {
    if (sw <= 1.25) return 'light';
    if (sw >= 2.5) return 'bold';
  }
  return DEFAULT_ICON_WEIGHT;
}

function wrap(Ph: PhosphorIcon, name: string): LucideIcon {
  const C = React.forwardRef<SVGSVGElement, IconProps>(
    ({ size = 24, strokeWidth, absoluteStrokeWidth: _abs, weight, fill, className, ...rest }, ref) => (
      <Ph
        ref={ref}
        size={size}
        weight={weight ?? pickWeight(strokeWidth, fill, className)}
        className={cn('hs-icon shrink-0', className)}
        aria-hidden={rest['aria-label'] ? undefined : true}
        {...(rest as Record<string, unknown>)}
      />
    ),
  );
  C.displayName = name;
  return C;
}

export const AlertTriangle = wrap(WarningIcon, 'AlertTriangle');
export const ArrowDownLeft = wrap(ArrowDownLeftIcon, 'ArrowDownLeft');
export const ArrowDownToLine = wrap(ArrowLineDownIcon, 'ArrowDownToLine');
export const ArrowLeft = wrap(ArrowLeftIcon, 'ArrowLeft');
export const ArrowLeftRight = wrap(ArrowsLeftRightIcon, 'ArrowLeftRight');
export const ArrowRight = wrap(ArrowRightIcon, 'ArrowRight');
export const ArrowRightLeft = wrap(ArrowsLeftRightIcon, 'ArrowRightLeft');
export const ArrowUpRight = wrap(ArrowUpRightIcon, 'ArrowUpRight');
export const AtSign = wrap(AtIcon, 'AtSign');
export const BadgeCheck = wrap(SealCheckIcon, 'BadgeCheck');
export const BadgeDollarSign = wrap(CurrencyCircleDollarIcon, 'BadgeDollarSign');
export const Ban = wrap(ProhibitIcon, 'Ban');
export const Banknote = wrap(MoneyIcon, 'Banknote');
export const BarChart3 = wrap(ChartBarIcon, 'BarChart3');
export const Bell = wrap(BellIcon, 'Bell');
export const BookUser = wrap(AddressBookIcon, 'BookUser');
export const Bot = wrap(RobotIcon, 'Bot');
export const Boxes = wrap(CubeIcon, 'Boxes');
export const BriefcaseBusiness = wrap(BriefcaseIcon, 'BriefcaseBusiness');
export const Bug = wrap(BugIcon, 'Bug');
export const Building2 = wrap(BuildingsIcon, 'Building2');
export const Calendar = wrap(CalendarBlankIcon, 'Calendar');
export const CalendarClock = wrap(CalendarCheckIcon, 'CalendarClock');
export const Camera = wrap(CameraIcon, 'Camera');
export const Check = wrap(CheckIcon, 'Check');
export const CheckCircle2 = wrap(CheckCircleIcon, 'CheckCircle2');
export const ChevronDown = wrap(CaretDownIcon, 'ChevronDown');
export const ChevronLeft = wrap(CaretLeftIcon, 'ChevronLeft');
export const ChevronRight = wrap(CaretRightIcon, 'ChevronRight');
export const ChevronUp = wrap(CaretUpIcon, 'ChevronUp');
export const Circle = wrap(CircleIcon, 'Circle');
export const CircleAlert = wrap(WarningCircleIcon, 'CircleAlert');
export const CircleCheck = wrap(CheckCircleIcon, 'CircleCheck');
export const CircleDashed = wrap(CircleDashedIcon, 'CircleDashed');
export const CircleDollarSign = wrap(CurrencyCircleDollarIcon, 'CircleDollarSign');
export const Coins = wrap(CoinsIcon, 'Coins');
export const History = wrap(ClockCounterClockwiseIcon, 'History');
export const CircleArrowUp = wrap(ArrowCircleUpIcon, 'CircleArrowUp');
export const CircleArrowDown = wrap(ArrowCircleDownIcon, 'CircleArrowDown');
export const CircleX = wrap(XCircleIcon, 'CircleX');
export const ClipboardCopy = wrap(ClipboardTextIcon, 'ClipboardCopy');
export const ClipboardList = wrap(ListChecksIcon, 'ClipboardList');
export const ClipboardPaste = wrap(ClipboardIcon, 'ClipboardPaste');
export const Clock = wrap(ClockIcon, 'Clock');
export const Clock3 = wrap(ClockIcon, 'Clock3');
export const CloudDownload = wrap(CloudArrowDownIcon, 'CloudDownload');
export const CloudUpload = wrap(CloudArrowUpIcon, 'CloudUpload');
export const Coffee = wrap(CoffeeIcon, 'Coffee');
export const Copy = wrap(CopyIcon, 'Copy');
export const CopyPlus = wrap(CopySimpleIcon, 'CopyPlus');
export const CreditCard = wrap(CreditCardIcon, 'CreditCard');
export const Crown = wrap(CrownIcon, 'Crown');
export const DatabaseZap = wrap(DatabaseIcon, 'DatabaseZap');
export const DollarSign = wrap(CurrencyDollarIcon, 'DollarSign');
export const Download = wrap(DownloadSimpleIcon, 'Download');
export const DownloadCloud = wrap(CloudArrowDownIcon, 'DownloadCloud');
export const DownloadIcon = wrap(DownloadSimpleIcon, 'DownloadIcon');
export const Edit = wrap(PencilSimpleIcon, 'Edit');
export const EllipsisVertical = wrap(DotsThreeVerticalIcon, 'EllipsisVertical');
export const ExternalLink = wrap(ArrowSquareOutIcon, 'ExternalLink');
export const Eye = wrap(EyeIcon, 'Eye');
export const EyeOff = wrap(EyeSlashIcon, 'EyeOff');
export const Factory = wrap(FactoryIcon, 'Factory');
export const FileDown = wrap(FileArrowDownIcon, 'FileDown');
export const FilePenLine = wrap(NotePencilIcon, 'FilePenLine');
export const FileQuestion = wrap(FileDashedIcon, 'FileQuestion');
export const FileSpreadsheet = wrap(FileXlsIcon, 'FileSpreadsheet');
export const FileStack = wrap(FilesIcon, 'FileStack');
export const FileUp = wrap(FileArrowUpIcon, 'FileUp');
export const Filter = wrap(FunnelIcon, 'Filter');
export const Flame = wrap(FireIcon, 'Flame');
export const Folder = wrap(FolderIcon, 'Folder');
export const FolderOpen = wrap(FolderOpenIcon, 'FolderOpen');
export const FolderPlus = wrap(FolderPlusIcon, 'FolderPlus');
export const Gift = wrap(GiftIcon, 'Gift');
export const Globe = wrap(GlobeIcon, 'Globe');
export const HandCoins = wrap(HandCoinsIcon, 'HandCoins');
export const Hash = wrap(HashIcon, 'Hash');
export const HeartHandshake = wrap(HandshakeIcon, 'HeartHandshake');
export const Home = wrap(HouseIcon, 'Home');
export const ImageOff = wrap(ImageBrokenIcon, 'ImageOff');
export const ImagePlus = wrap(ImageSquareIcon, 'ImagePlus');
export const Inbox = wrap(TrayIcon, 'Inbox');
export const Info = wrap(InfoIcon, 'Info');
export const KeyRound = wrap(KeyIcon, 'KeyRound');
export const Layers = wrap(StackIcon, 'Layers');
export const Layers3 = wrap(StackSimpleIcon, 'Layers3');
export const LayoutDashboard = wrap(SquaresFourIcon, 'LayoutDashboard');
export const LayoutGrid = wrap(GridFourIcon, 'LayoutGrid');
export const Lightbulb = wrap(LightbulbIcon, 'Lightbulb');
export const Link = wrap(LinkIcon, 'Link');
export const List = wrap(ListIcon, 'List');
export const ListOrdered = wrap(ListNumbersIcon, 'ListOrdered');
export const Loader2 = wrap(CircleNotchIcon, 'Loader2');
export const Lock = wrap(LockIcon, 'Lock');
export const LogIn = wrap(SignInIcon, 'LogIn');
export const LogOut = wrap(SignOutIcon, 'LogOut');
export const Mail = wrap(EnvelopeIcon, 'Mail');
export const Mails = wrap(EnvelopeOpenIcon, 'Mails');
export const Phone = wrap(PhoneIcon, 'Phone');
export const MapPin = wrap(MapPinIcon, 'MapPin');
export const Maximize2 = wrap(ArrowsOutIcon, 'Maximize2');
export const Menu = wrap(ListIcon, 'Menu');
export const MessageCircleWarning = wrap(ChatCircleTextIcon, 'MessageCircleWarning');
export const MessageSquare = wrap(ChatTextIcon, 'MessageSquare');
export const MessageSquareHeart = wrap(ChatCenteredTextIcon, 'MessageSquareHeart');
export const Minus = wrap(MinusIcon, 'Minus');
export const Moon = wrap(MoonIcon, 'Moon');
export const MoreHorizontal = wrap(DotsThreeIcon, 'MoreHorizontal');
export const MousePointerClick = wrap(CursorClickIcon, 'MousePointerClick');
export const MoveRight = wrap(ArrowRightIcon, 'MoveRight');
export const Package = wrap(PackageIcon, 'Package');
export const PackageCheck = wrap(SealCheckIcon, 'PackageCheck');
export const PackageOpen = wrap(ArchiveIcon, 'PackageOpen');
export const PackageSearch = wrap(BinocularsIcon, 'PackageSearch');
export const Palette = wrap(PaletteIcon, 'Palette');
export const Paperclip = wrap(PaperclipIcon, 'Paperclip');
export const PenTool = wrap(PenNibIcon, 'PenTool');
export const Pencil = wrap(PencilIcon, 'Pencil');
export const PlugZap = wrap(PlugIcon, 'PlugZap');
export const Plus = wrap(PlusIcon, 'Plus');
export const PlusCircle = wrap(PlusCircleIcon, 'PlusCircle');
export const ReceiptText = wrap(ReceiptIcon, 'ReceiptText');
export const RefreshCcw = wrap(ArrowsCounterClockwiseIcon, 'RefreshCcw');
export const RefreshCw = wrap(ArrowsClockwiseIcon, 'RefreshCw');
export const RotateCcw = wrap(ArrowCounterClockwiseIcon, 'RotateCcw');
export const RotateCw = wrap(ArrowClockwiseIcon, 'RotateCw');
export const Save = wrap(FloppyDiskIcon, 'Save');
export const ScanSearch = wrap(ScanIcon, 'ScanSearch');
export const Search = wrap(MagnifyingGlassIcon, 'Search');
export const Send = wrap(PaperPlaneTiltIcon, 'Send');
export const ServerCrash = wrap(WarningOctagonIcon, 'ServerCrash');
export const Settings = wrap(GearSixIcon, 'Settings');
export const Shield = wrap(ShieldIcon, 'Shield');
export const ShieldAlert = wrap(ShieldWarningIcon, 'ShieldAlert');
export const ShieldCheck = wrap(ShieldCheckIcon, 'ShieldCheck');
export const Shirt = wrap(TShirtIcon, 'Shirt');
export const ShoppingBag = wrap(ShoppingBagIcon, 'ShoppingBag');
export const ShoppingCart = wrap(ShoppingCartIcon, 'ShoppingCart');
export const SlidersHorizontal = wrap(SlidersHorizontalIcon, 'SlidersHorizontal');
export const Sparkles = wrap(SparkleIcon, 'Sparkles');
export const SquareMenu = wrap(ListDashesIcon, 'SquareMenu');
export const SquarePen = wrap(NotePencilIcon, 'SquarePen');
export const SquareX = wrap(XSquareIcon, 'SquareX');
export const Store = wrap(StorefrontIcon, 'Store');
export const Sun = wrap(SunIcon, 'Sun');
export const TableProperties = wrap(TableIcon, 'TableProperties');
export const Trash2 = wrap(TrashIcon, 'Trash2');
export const TrendingDown = wrap(TrendDownIcon, 'TrendingDown');
export const TrendingUp = wrap(TrendUpIcon, 'TrendingUp');
export const TriangleAlert = wrap(WarningIcon, 'TriangleAlert');
export const Truck = wrap(TruckIcon, 'Truck');
export const Upload = wrap(UploadSimpleIcon, 'Upload');
export const UploadCloud = wrap(CloudArrowUpIcon, 'UploadCloud');
export const User = wrap(UserIcon, 'User');
export const UserCog = wrap(UserGearIcon, 'UserCog');
export const UserPlus = wrap(UserPlusIcon, 'UserPlus');
export const UserRound = wrap(UserCircleIcon, 'UserRound');
export const UserRoundCog = wrap(UserGearIcon, 'UserRoundCog');
export const Users = wrap(UsersIcon, 'Users');
export const Wallet = wrap(WalletIcon, 'Wallet');
export const WalletCards = wrap(CardholderIcon, 'WalletCards');
export const WalletMinimal = wrap(WalletIcon, 'WalletMinimal');
export const Wand2 = wrap(MagicWandIcon, 'Wand2');
export const Wrench = wrap(WrenchIcon, 'Wrench');
export const X = wrap(XIcon, 'X');
export const XCircle = wrap(XCircleIcon, 'XCircle');
