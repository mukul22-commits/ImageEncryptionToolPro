import { useEffect, useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../types';

export function HistoryPage() {
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    await fetch('/api/history', { method: 'DELETE' });
    setItems([]);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[28px] font-bold text-[#00F5A0]">Encryption History</h2>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadHistory}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-[#0099FF] hover:bg-[#0088E6] text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearHistory}
              className="px-3.5 py-2 rounded-lg bg-[#1F2937] hover:bg-[#2D3748] text-[#FF5252] text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-[#111827] border border-[#2D3748] rounded-[15px] p-5 min-h-[420px]">
        {items.length === 0 ? (
          <div className="h-[360px] flex items-center justify-center text-[#A1A1AA] text-sm">
            No history found.
          </div>
        ) : (
          <div className="space-y-4">
            {items.map((row) => (
              <div
                key={row.id}
                className="bg-[#0B1220] border border-[#2D3748] rounded-xl p-4 font-mono text-xs space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#2D3748]">
                  <span className="text-[#00F5A0] font-bold">
                    #{row.id} — {row.filename}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-sans font-semibold ${
                      row.operation === 'Encryption'
                        ? 'bg-[#00F5A0]/15 text-[#00F5A0]'
                        : 'bg-[#0099FF]/15 text-[#0099FF]'
                    }`}
                  >
                    {row.operation}
                  </span>
                </div>
                <p className="text-[#A1A1AA]">
                  Algorithm: <span className="text-white">{row.algorithm}</span> | Size:{' '}
                  <span className="text-white">{row.filesize} bytes</span> | Status:{' '}
                  <span className="text-[#00C853]">{row.status}</span>
                </p>
                <p className="text-[#A1A1AA] break-all">
                  SHA256: <span className="text-white">{row.sha256}</span>
                </p>
                <p className="text-[#A1A1AA]">
                  Date: <span className="text-white">{row.created_at}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
