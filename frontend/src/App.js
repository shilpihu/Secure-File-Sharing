import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import UploadPage from '@/pages/UploadPage';
import DownloadPage from '@/pages/DownloadPage';
import DecryptPage from '@/pages/DecryptPage';
import DashboardPage from '@/pages/DashboardPage';
import '@/App.css';

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<UploadPage />} />
          <Route path="/download/:fileId" element={<DownloadPage />} />
          <Route path="/decrypt" element={<DecryptPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
        <Toaster position="top-right" />
      </BrowserRouter>
    </div>
  );
}

export default App;