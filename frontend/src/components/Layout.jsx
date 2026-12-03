import { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Droplets,
  Power,
  ShieldAlert,
  CloudSun,
  Bell,
  BarChart3,
  Sprout,
  Cpu,
  Settings,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  LogOut,
  User as UserIcon,
  Globe,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGE_OPTIONS, LocalizedContent, useLanguage } from '../context/LanguageContext';
import api from '../api/client';

const NAV_ITEMS = [
  { path: '/', labelKey: 'dashboard', icon: LayoutDashboard },
  { path: '/moisture', labelKey: 'soilMoisture', icon: Droplets },
  { path: '/irrigation', labelKey: 'irrigation', icon: Power },
  { path: '/animal-detection', labelKey: 'animalDetection', icon: ShieldAlert },
  { path: '/weather', labelKey: 'weather', icon: CloudSun },
  { path: '/notifications', labelKey: 'notifications', icon: Bell },
  { path: '/analytics', labelKey: 'analytics', icon: BarChart3 },
  { path: '/farms', labelKey: 'farms', icon: Sprout },
  { path: '/devices', labelKey: 'devices', icon: Cpu },
  { path: '/settings', labelKey: 'settings', icon: Settings },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const currentNav =
    NAV_ITEMS.find((n) =>
      n.path === '/' ? location.pathname === '/' : location.pathname.startsWith(n.path)
    ) || NAV_ITEMS[0];

  useEffect(() => {
    setMobileOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      try {
        const res = await api.get('/notifications?limit=1');
        if (active) setUnreadCount(res.data.unreadCount || 0);
      } catch {
        // Ignore transient badge error
      }
    };
    fetchUnread();
    const id = setInterval(fetchUnread, 15000);
    const onStateUpdated = () => fetchUnread();
    window.addEventListener('smartfarm:state-updated', onStateUpdated);
    return () => {
      active = false;
      clearInterval(id);
      window.removeEventListener('smartfarm:state-updated', onStateUpdated);
    };
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <LocalizedContent><div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-white border-r border-slate-200 transition-all duration-200 ${collapsed ? 'lg:w-20' : 'lg:w-64'
          } ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
              <Sprout className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <div className="text-sm font-bold text-slate-900 leading-tight truncate">
                  Farm Automate System
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Irrigation &amp; Security
                </div>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent'
                  }`
                }
                title={collapsed ? t(item.labelKey) : undefined}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                {!collapsed && item.path === '/notifications' && unreadCount > 0 && (
                  <span className="ml-auto px-2 py-0.5 text-[11px] font-semibold bg-emerald-600 text-white rounded-full">
                    {unreadCount}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-slate-200">
            <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
              <div className="font-medium text-slate-800">
                {user?.demoModeEnabled ? 'Demo Simulation Active' : 'Demo Simulation Paused'}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {user?.demoModeEnabled
                  ? 'All sensor readings, pump controls, and alerts are simulated locally.'
                  : 'Automatic background ticks paused. Manual demo triggers remain active.'}
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${collapsed ? 'lg:pl-20' : 'lg:pl-64'
          }`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg font-semibold text-slate-900 truncate">
              {t(currentNav.labelKey)}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-slate-600" title={t('selectLanguage')}>
              <Globe className="w-4 h-4" />
              <span className="sr-only">{t('language')}</span>
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                aria-label={t('language')}
                className="border border-slate-200 rounded-lg bg-white px-2 py-1.5 text-xs font-medium text-slate-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
              >
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.code} value={option.code}>{option.short}</option>
                ))}
              </select>
            </label>

            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${user?.demoModeEnabled
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${user?.demoModeEnabled ? 'bg-amber-500' : 'bg-emerald-600'
                  }`}
              />
              {user?.demoModeEnabled ? 'DEMO MODE (Simulated Data)' : 'DEMO MODE (Sim Paused)'}
            </span>

            <Link
              to="/notifications"
              className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-600 text-white text-[10px] font-semibold">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-semibold">
                  {user?.name?.charAt(0)?.toUpperCase() || 'F'}
                </div>
                <div className="hidden md:block text-left">
                  <div className="text-xs font-semibold text-slate-800 leading-tight">
                    {user?.name || 'Farmer'}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight">
                    {user?.location?.city || 'Farm Account'}
                  </div>
                </div>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-xl shadow-md py-1 z-30">
                  <Link
                    to="/settings"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <UserIcon className="w-4 h-4 text-slate-400" />
                    {t('profileSettings')}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    {t('signOut')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div></LocalizedContent>
  );
}
