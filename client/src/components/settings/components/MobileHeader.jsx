import { ChevronLeft, Menu, X } from 'lucide-react';

export default function MobileHeader({ onBack, mobileMenuOpen, setMobileMenuOpen }) {
  return (
    <div className="md:hidden flex items-center justify-between p-4 border-b border-zinc-200 dark:border-[#323232] bg-searchbar dark:bg-[#242424]">
      <div className="flex items-center gap-3">
        <button
          onClick={onBack}
          className="text-primary dark:text-white hover:bg-zinc-200 dark:hover:bg-[#323232] p-2 rounded-full transition-colors cursor-pointer"
          aria-label="Go back"
        >
          <ChevronLeft size={20} />
        </button>
        <h1 className="text-lg font-semibold text-primary dark:text-white">Settings</h1>
      </div>
      
      <button
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        className="text-primary dark:text-white hover:bg-zinc-200 dark:hover:bg-[#323232] p-2 rounded-full transition-colors cursor-pointer"
        aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
      >
        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
    </div>
  );
}
