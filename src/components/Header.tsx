import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Menu, Moon, Play, Sun, X } from 'lucide-react';
import { ChartvexLogoMark } from './MotionPrimitives';

export type ActiveTab = 'home' | 'simulator' | 'firms' | 'compare' | 'builder' | 'history';

interface HeaderProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onRunSimulation: () => void;
  isRunning: boolean;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'firms', label: 'Firms' },
  { id: 'compare', label: 'Compare' },
  { id: 'builder', label: 'Rule Builder' },
  { id: 'history', label: 'History' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  onRunSimulation,
  isRunning,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileOpen(false);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#dde4f0] dark:border-[#232f46] bg-white/85 dark:bg-[#0e1422]/85 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 font-display text-[15px] sm:text-base font-bold tracking-tight text-[#0f172a] dark:text-[#f8fafc] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563eb]"
        >
          <ChartvexLogoMark className="w-6 h-6 shrink-0" />
          <span>CHARTVEX FUNDED LAB</span>
        </button>

        {/* Zone 2: Clean single-line text navigation with sliding active indicator */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#2563eb] dark:text-[#60a5fa] font-semibold'
                    : 'text-[#475569] dark:text-[#94a3b8] hover:text-[#0f172a] dark:hover:text-[#f8fafc]'
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[19px] h-[2.5px] rounded-full bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#10b981]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme toggle + vibrant primary CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#161f31] text-[#475569] dark:text-[#cbd5e1] hover:text-[#2563eb] dark:hover:text-[#60a5fa] hover:border-[#2563eb]/40 transition-colors cursor-pointer shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onSelectTab('simulator');
              onRunSimulation();
            }}
            disabled={isRunning}
            className="btn-shimmer hidden sm:inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-gradient-to-r from-[#2563eb] via-[#3b5bdb] to-[#059669] text-white text-[13px] font-semibold shadow-sm shadow-blue-600/20 hover:shadow-md hover:shadow-blue-600/30 disabled:opacity-65 transition-shadow whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isRunning ? 'Simulating...' : 'Run Simulation'}
          </motion.button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#dde4f0] dark:border-[#232f46] text-[#0f172a] dark:text-[#f8fafc] cursor-pointer"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile menu drawer */}
      {mobileOpen && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="md:hidden border-t border-[#dde4f0] dark:border-[#232f46] bg-white dark:bg-[#111827] px-4 py-3 space-y-1"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === item.id
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-[#2563eb] dark:text-[#60a5fa]'
                  : 'text-[#475569] dark:text-[#94a3b8]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onSelectTab('simulator');
              onRunSimulation();
            }}
            className="w-full mt-2 h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#2563eb] to-[#059669] text-white text-sm font-semibold"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {isRunning ? 'Simulating...' : 'Run Simulation'}
          </button>
        </motion.div>
      )}
    </header>
  );
};
