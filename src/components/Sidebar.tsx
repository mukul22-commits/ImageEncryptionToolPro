import {
  Home,
  Lock,
  Unlock,
  SearchCheck,
  History,
  Package,
  BarChart3,
  FileText,
  Settings,
  Info,
} from 'lucide-react';
import type { PageId } from '../types';

interface SidebarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
}

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: typeof Home }> = [
  { id: 'Dashboard', label: 'Dashboard', icon: Home },
  { id: 'Encrypt', label: 'Encrypt', icon: Lock },
  { id: 'Decrypt', label: 'Decrypt', icon: Unlock },
  { id: 'Metadata Inspector', label: 'Metadata Inspector', icon: SearchCheck },
  { id: 'History', label: 'History', icon: History },
  { id: 'Batch', label: 'Batch', icon: Package },
  { id: 'Analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'Reports', label: 'Reports', icon: FileText },
  { id: 'Settings', label: 'Settings', icon: Settings },
  { id: 'About', label: 'About', icon: Info },
];

export function Sidebar({ activePage, onSelectPage }: SidebarProps) {
  return (
    <aside className="w-[260px] shrink-0 bg-[#111827] border-r border-[#2D3748] flex flex-col justify-between min-h-screen">
      <div>
        <div className="px-5 pt-7 pb-6 text-center">
          <div className="text-[21px] font-bold text-[#00F5A0] flex items-center justify-center gap-2">
            <Lock className="w-5 h-5" />
            <span>Image Encryption</span>
          </div>
          <p className="text-[13px] text-[#A1A1AA] mt-1">Tool Pro v3.0</p>
        </div>

        <nav className="px-3.5 space-y-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                onClick={() => onSelectPage(id)}
                className={`w-full flex items-center gap-3 px-4 h-[44px] rounded-xl text-[15px] text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00F5A0] text-black font-semibold'
                    : 'bg-transparent text-white hover:bg-[#1E293B]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="py-5 text-center border-t border-[#2D3748]/60">
        <p className="text-xs text-[#A1A1AA]">Version 3.0</p>
        <p className="text-[11px] text-[#A1A1AA] mt-1">© Mukul Sharma</p>
      </div>
    </aside>
  );
}
