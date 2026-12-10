import { useEffect, useState } from 'react';
import { Lock, Unlock, SearchCheck, History } from 'lucide-react';
import type { PageId, StatsData } from '../types';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [stats, setStats] = useState<StatsData>({
    encrypted: 0,
    decrypted: 0,
    history: 0,
    algorithm: 'AES-256',
  });

  useEffect(() => {
    fetch('/api/stats')
      .then((res) => res.json())
      .then((data: StatsData) => {
        setStats({
          encrypted: data.encrypted,
          decrypted: data.decrypted,
          history: data.history,
          algorithm: data.algorithm === 'AES-256-GCM' ? 'AES-256' : data.algorithm,
        });
      })
      .catch(() => {
        // Keep initial defaults if unavailable
      });
  }, []);

  const cards = [
    { label: 'Encrypted', value: String(stats.encrypted) },
    { label: 'Decrypted', value: String(stats.decrypted) },
    { label: 'History', value: String(stats.history) },
    { label: 'Algorithm', value: stats.algorithm },
  ];

  const quickActions: Array<{
    page: PageId;
    title: string;
    subtitle: string;
    icon: typeof Lock;
  }> = [
    {
      page: 'Encrypt',
      title: 'Encrypt Image',
      subtitle: 'Protect images using AES-256-GCM with PBKDF2-SHA256 key derivation',
      icon: Lock,
    },
    {
      page: 'Decrypt',
      title: 'Decrypt Image',
      subtitle: 'Restore encrypted .enc files back to their original image format',
      icon: Unlock,
    },
    {
      page: 'Metadata Inspector',
      title: 'Metadata Inspector',
      subtitle: 'Inspect EXIF, entropy, hashes, privacy risk score, and sanitize metadata',
      icon: SearchCheck,
    },
    {
      page: 'History',
      title: 'Operation History',
      subtitle: 'Review logged encryption and decryption operations and SHA-256 checksums',
      icon: History,
    },
  ];

  return (
    <div className="space-y-8">
      <h2 className="text-[30px] font-bold text-[#00F5A0] text-center pt-2">Dashboard</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 px-2">
        {cards.map((card) => (
          <div
            key={card.label}
            className="bg-[#111827] border border-[#2D3748] rounded-[15px] h-[120px] flex flex-col items-center justify-center p-4"
          >
            <span className="text-base text-[#A1A1AA] mb-1.5">{card.label}</span>
            <span className="text-2xl font-bold text-[#00F5A0]">{card.value}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 px-2">
        {quickActions.map(({ page, title, subtitle, icon: Icon }) => (
          <button
            key={page}
            onClick={() => onNavigate(page)}
            className="bg-[#111827] hover:bg-[#1F2937] border border-[#2D3748] rounded-[15px] p-6 text-left transition-colors cursor-pointer flex items-start gap-4"
          >
            <div className="p-3 rounded-xl bg-[#0B1220] border border-[#2D3748] text-[#00F5A0] shrink-0">
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">{title}</h3>
              <p className="text-sm text-[#A1A1AA] mt-1">{subtitle}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
