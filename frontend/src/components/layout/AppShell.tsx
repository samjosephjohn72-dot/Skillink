import * as React from 'react';
import {
  BarChart3,
  GitMerge,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Network,
  Share2,
  Users,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { HealthResponse } from '@/types/api';

export type NavSectionId =
  | 'overview'
  | 'students'
  | 'matches'
  | 'study-groups'
  | 'network'
  | 'insights';

export interface NavItem {
  id: NavSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'matches', label: 'Matches', icon: GitMerge },
  { id: 'study-groups', label: 'Study groups', icon: Share2 },
  { id: 'network', label: 'Network', icon: Network },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

interface AppShellProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  health: HealthResponse | null;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onSelectSection,
  health,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const handleNavClick = (id: NavSectionId) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-950 text-white">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight text-slate-900">SkillLink</p>
            <p className="text-xs text-slate-500 truncate">Peer learning network</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Dashboard sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer text-left',
                  active
                    ? 'bg-indigo-50 text-indigo-900 border border-indigo-200/80'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                )}
              >
                <Icon
                  className={cn('h-4 w-4 shrink-0', active ? 'text-indigo-700' : 'text-slate-400')}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-4 py-3.5 text-xs text-slate-500">
          {health ? (
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                API Connected
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                {health.storage_backend.toUpperCase()}
              </span>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden="true" />
              Checking API...
            </span>
          )}
        </div>
      </aside>

      {/* Mobile Header + Compact Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-950 text-white">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 leading-tight">SkillLink</p>
              <p className="text-[11px] text-slate-500 leading-tight">Peer learning network</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Compact horizontal scroll strip for quick mobile switching */}
        <nav
          aria-label="Quick section tabs"
          className="flex gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-indigo-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                )}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {mobileMenuOpen ? (
          <div
            id="mobile-nav-drawer"
            className="border-t border-slate-200 bg-white px-3 py-3 space-y-1 shadow-md"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer',
                    active
                      ? 'bg-indigo-50 text-indigo-900'
                      : 'text-slate-700 hover:bg-slate-100'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
