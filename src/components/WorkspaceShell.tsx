import { useState, type ReactNode } from 'react';
import {
  Bell,
  Camera,
  CheckCheck,
  ClipboardCheck,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Presentation,
  Shield,
  Wrench,
  X,
} from 'lucide-react';
import type { AppNotification, AppView, CampusUser, UserRole } from '../types/campus';

interface WorkspaceShellProps {
  activeView: AppView;
  activeRole: UserRole;
  onNavigate: (view: AppView) => void;
  onRoleChange: (role: UserRole) => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  firebaseConnected: boolean;
  currentUser: CampusUser | null;
  authError?: string;
  onSignIn: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const VIEW_TITLES: Record<AppView, string> = {
  landing: 'Overview',
  student: 'Student Dashboard',
  report: 'Report an Issue',
  map: 'Interactive Campus Map',
  staff: 'Maintenance Staff Workbench',
  admin: 'Administrative Command',
  verification: 'Before & After Verification',
  gallery: 'OpenVerse Presentation Gallery',
};

export function WorkspaceShell({
  activeView,
  activeRole,
  onNavigate,
  onRoleChange,
  notifications,
  onMarkAllRead,
  firebaseConnected,
  currentUser,
  authError,
  onSignIn,
  onSignOut,
  children,
}: WorkspaceShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleNotifs = notifications.filter(
    (n) => n.audience === 'all' || n.audience === activeRole || (currentUser && n.userId === currentUser.uid),
  );
  const unreadCount = visibleNotifs.filter((n) => !n.read).length;

  const navItems: Array<{ id: AppView; label: string; icon: typeof Home }> = [
    { id: 'student', label: 'Student View', icon: LayoutDashboard },
    { id: 'report', label: 'Report Issue', icon: Camera },
    { id: 'map', label: 'Campus Map', icon: MapPin },
    { id: 'staff', label: 'Staff Tasks', icon: Wrench },
    { id: 'verification', label: 'Verification', icon: ClipboardCheck },
    { id: 'admin', label: 'Admin Console', icon: Shield },
    { id: 'gallery', label: 'PPT Gallery', icon: Presentation },
  ];

  const handleNav = (id: AppView) => {
    onNavigate(id);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F5F3F8] text-[#101735] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#101735]/60 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Midnight Blue Sidebar Rail */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 bg-[#101735] text-[#F7F3EA] flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          <div className="h-16 px-5 flex items-center justify-between border-b border-[#D4AF67]/20">
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="font-display text-lg font-semibold text-[#F7F3EA] whitespace-nowrap shrink-0 text-left"
            >
              Campus Sentinel AI
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-[#EAE2F5]/75 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#EAE2F5]/75 hover:bg-white/5 hover:text-[#F7F3EA] transition-colors"
            >
              <Home className="w-4 h-4 shrink-0" strokeWidth={1.7} />
              <span className="whitespace-nowrap">Landing Page</span>
            </button>

            <div className="my-2 border-t border-white/10" />

            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#30145E] text-[#D4AF67] border border-[#D4AF67]/35'
                      : 'text-[#EAE2F5]/80 hover:bg-white/5 hover:text-[#F7F3EA] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Auth & Role Controls */}
        <div className="p-4 border-t border-white/10 space-y-3">
          {currentUser ? (
            <div className="space-y-2.5">
              <div className="text-xs">
                <p className="font-semibold text-[#F7F3EA] truncate">{currentUser.name}</p>
                <p className="text-[#EAE2F5]/65 truncate">{currentUser.email}</p>
                <p className="text-[#D4AF67] font-mono text-[11px] capitalize mt-0.5">
                  Role: {currentUser.role} · Cloud Synced
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-white/15 text-xs font-medium text-[#EAE2F5] hover:bg-white/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <p className="text-xs text-[#EAE2F5]/60 mb-1.5">Preview Role Switch</p>
                <div className="grid grid-cols-3 gap-1 bg-[#18224A] p-1 rounded-lg">
                  {(['student', 'staff', 'admin'] as UserRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => onRoleChange(role)}
                      className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                        activeRole === role
                          ? 'bg-[#D4AF67] text-[#101735]'
                          : 'text-[#EAE2F5]/75 hover:text-white'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#D4AF67] hover:bg-[#e1be7c] text-[#101735] text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Google
              </button>
              <p className="text-[11px] text-[#EAE2F5]/55 leading-snug">
                {firebaseConnected
                  ? 'Sign in to save & sync reports with Cloud Firestore.'
                  : 'Sample preview active.'}
              </p>
            </div>
          )}
          {authError && (
            <p className="text-[11px] text-[#fca5a5] leading-snug">{authError}</p>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-[#F7F3EA]/95 backdrop-blur border-b border-[#101735]/10 px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#101735] hover:bg-[#EAE2F5]/60 rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#101735]/50 whitespace-nowrap">
                Workspace
              </span>
              <span className="hidden sm:inline text-[#101735]/35">/</span>
              <h1 className="font-display text-lg font-semibold text-[#101735] truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 rounded-lg text-[#101735]/80 hover:bg-[#EAE2F5]/70 transition-colors"
                aria-label="View notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#51258F] text-[#F7F3EA] text-[10px] font-mono flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-[#101735]/12 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#101735]/10 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#101735]">
                      Notifications ({activeRole})
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="inline-flex items-center gap-1 text-xs text-[#51258F] hover:underline"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#101735]/8">
                    {visibleNotifs.length === 0 ? (
                      <p className="p-4 text-xs text-[#101735]/60">
                        No notifications for this role yet.
                      </p>
                    ) : (
                      visibleNotifs.map((n) => (
                        <div
                          key={n.notificationId}
                          className={`p-3.5 text-xs ${n.read ? 'bg-white' : 'bg-[#EAE2F5]/35'}`}
                        >
                          <p className="font-semibold text-[#101735] mb-1">{n.title}</p>
                          <p className="text-[#101735]/75 leading-relaxed">{n.message}</p>
                          <p className="text-[11px] font-mono text-[#101735]/50 mt-1.5 tabular-nums">
                            {new Date(n.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {activeView !== 'report' && (
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="px-3.5 py-2 rounded-lg bg-[#51258F] hover:bg-[#30145E] text-[#F7F3EA] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Report Issue
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
