// components/Global/Icon.tsx
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  ArrowUpRightSquare,
  AtSign,
  BarChart,
  BarChart3,
  BellDot,
  Bolt,
  Bot,
  ChartNoAxesColumn,
  Check,
  CheckCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CirclePlus,
  ClockFading,
  Code,
  Code2,
  CodeXml,
  Copy,
  Download,
  ExternalLink,
  FileClock,
  FileText,
  Filter,
  FlipHorizontal,
  Folder,
  FolderOpen,
  FolderPlus,
  GitCommit,
  GitCompare,
  GitPullRequest,
  Globe,
  HelpCircle,
  Inbox,
  Key,
  Layers,
  Layout,
  LayoutDashboard,
  LayoutGrid,
  Link,
  List,
  Loader,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Menu,
  Monitor,
  Moon,
  MoreHorizontal,
  Palette,
  PanelRightOpen,
  PlugZap,
  Plus,
  Radio,
  ReceiptText,
  RefreshCcw,
  Rocket,
  Search,
  Send,
  Server,
  Settings,
  ShieldCheck,
  Slash,
  SlidersHorizontal,
  Smile,
  Sparkles,
  SquareArrowUpRight,
  SquareCode,
  Sun,
  Terminal,
  Text,
  User,
  UserCircle,
  UserRound,
  UsersRound,
  Users,
  Webhook,
  X,
  Zap,
  Trash,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

import { Smartphone, Image as ImageIcon } from "lucide-react";

function createBrandIcon(paths: React.ReactNode): LucideIcon {
  const BrandIcon = ({
    size = 24,
    strokeWidth = 1.5,
    className,
    ...props
  }: LucideProps) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {paths}
    </svg>
  );
  return BrandIcon as unknown as LucideIcon;
}

const ICON_MAP = {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  ArrowUpRightSquare,
  AtSign,
  BarChart,
  BarChart3,
  BellDot,
  Bolt,
  Bot,
  ChartNoAxesColumn,
  Check,
  CheckCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CirclePlus,
  ClockFading,
  Code,
  Code2,
  CodeXml,
  Copy,
  Download,
  ExternalLink,
  Facebook: createBrandIcon(
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  ),
  FileClock,
  FileText,
  Filter,
  FlipHorizontal,
  Folder,
  FolderOpen,
  FolderPlus,
  GitCommit,
  GitCompare,
  GitPullRequest,
  Globe,
  HelpCircle,
  Inbox,
  Instagram: createBrandIcon(
    <>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </>
  ),
  Key,
  Layers,
  Layout,
  LayoutDashboard,
  LayoutGrid,
  Link,
  List,
  Linkedin: createBrandIcon(
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
  Loader,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Menu,
  Monitor,
  Moon,
  MoreHorizontal,
  Palette,
  PanelRightOpen,
  PlugZap,
  Plus,
  Radio,
  ReceiptText,
  RefreshCcw,
  Rocket,
  Search,
  Send,
  Server,
  Settings,
  ShieldCheck,
  Slash,
  SlidersHorizontal,
  Smile,
  Sparkles,
  SquareArrowUpRight,
  SquareCode,
  Sun,
  Terminal,
  Text,
  Twitter: createBrandIcon(
    <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
  ),
  User,
  UserCircle,
  UserRound,
  Users,
  UsersRound,
  Webhook,
  X,
  Zap,
  Smartphone,
  Trash,
  
  Image: ImageIcon,
} as const satisfies Record<string, LucideIcon>;

export type LucideIconName = keyof typeof ICON_MAP;

interface IconProps extends LucideProps {
  /** Must match a supported Lucide or brand icon name. */
  name: LucideIconName;
  strokeWidth?: number;
}

export function Icon({ name, strokeWidth = 1.5, ...props }: IconProps) {
  const Component = ICON_MAP[name];
  if (!Component) return null;
  return <Component {...props} strokeWidth={strokeWidth} />;
}
