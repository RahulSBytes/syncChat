// settings/Settings.jsx
import { useState, Suspense } from 'react';
import { useNavigate, Outlet, useLocation } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import useMeta from '../../hooks/useMeta.js';
import usePreferencesStore from '../../store/usePreferencesStore.js';
import { useAuthStore } from '../../store/authStore.js';
import SettingsSidebar from './components/SettingsSidebar';
import MobileHeader from './components/MobileHeader';
import PasswordModal from './components/PasswordModal.jsx';
import toast from 'react-hot-toast';

const tabs = [
  { id: 'profile', label: 'Profile' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'privacy', label: 'Privacy & Security' },
  { id: 'general', label: 'General' },
];

export default function Settings() {
  useMeta({ title: "Settings", description: "Manage your account settings" });

  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const { isLoading } = usePreferencesStore();
  const logout = useAuthStore((state) => state.logout);

  // Extract active tab from current path
  const activeTab = location.pathname.split('/').filter(Boolean).pop() || 'profile';
  const normalizedTab = activeTab === 'settings' ? 'profile' : activeTab;

  const handleLogout = async () => {
    const success = await logout();
    if (!success) return toast.error("failed logging out");
    toast.success("logged out successfully");
    navigate('/auth/login');
  };

  if (isLoading) {
    return (
      <div className="h-screen bg-[#1a1a1a] text-white flex items-center justify-center">
        <div className="text-lg">Loading settings...</div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-surface dark:bg-surface-dark text-primary dark:text-primary-dark flex flex-col overflow-hidden">
      {/* Desktop Top Navbar */}
      <header className="hidden md:flex items-center justify-between px-8 h-16 bg-surface/90 dark:bg-[#1c1c1c]/95 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800 flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="text-secondary dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 p-2 rounded-full transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ChevronLeft size={18} />
          </button>
          <h1 className="text-base font-semibold tracking-tight text-primary dark:text-white">Settings</h1>
        </div>

        <nav className="flex items-center gap-1 p-1 rounded-full bg-zinc-100 dark:bg-[#262626] border border-zinc-200/80 dark:border-zinc-800">
          {tabs.map(({ id, label }) => {
            const isActive = normalizedTab === id;
            return (
              <button
                key={id}
                onClick={() => navigate(`/settings/${id}`, { replace: true })}
                className={`px-4 py-1.5 rounded-full text-xs font-medium tracking-wide transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-[#248F60] text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleLogout}
          className="px-4 py-1.5 rounded-full text-xs font-medium text-red-500 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all cursor-pointer"
        >
          Logout
        </button>
      </header>

      {/* Small Screen Header + Slide-in Sidebar */}
      <MobileHeader
        onBack={() => navigate(-1)}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
      />

      {mobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <SettingsSidebar
        activeTab={normalizedTab}
        mobileMenuOpen={mobileMenuOpen}
        setMobileMenuOpen={setMobileMenuOpen}
        onBack={() => navigate(-1)}
      />

      {/* Main content area */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="max-w-3xl mx-auto p-6 md:p-8">
          <Suspense fallback={
            <div className="flex items-center justify-center py-12">
              <div className="text-zinc-400">Loading...</div>
            </div>
          }>
            <Outlet context={{ onPasswordModal: () => setShowPasswordModal(true) }} />
          </Suspense>
        </div>
      </div>

      <PasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
      />
    </div>
  );
}
