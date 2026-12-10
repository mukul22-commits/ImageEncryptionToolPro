import { useState } from 'react';
import type { PageId } from './types';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardPage } from './pages/DashboardPage';
import { EncryptPage } from './pages/EncryptPage';
import { DecryptPage } from './pages/DecryptPage';
import { MetadataPage } from './pages/MetadataPage';
import { HistoryPage } from './pages/HistoryPage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('Dashboard');

  const renderPage = () => {
    switch (activePage) {
      case 'Dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'Encrypt':
        return <EncryptPage />;
      case 'Decrypt':
        return <DecryptPage />;
      case 'Metadata Inspector':
        return <MetadataPage />;
      case 'History':
        return <HistoryPage />;
      default:
        return <PlaceholderPage title={activePage} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1220] text-white flex">
      <Sidebar activePage={activePage} onSelectPage={setActivePage} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <main className="flex-1 p-5 overflow-y-auto">{renderPage()}</main>
      </div>
    </div>
  );
}

export default App;
