import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import ApplicationView from './pages/ApplicationView';
import PipelineDashboard from './components/PipelineDashboard';
import PipelineDemoDashboard from './components/PipelineDemoDashboard';

function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PipelineDashboard />} />
          <Route path="/demo" element={<PipelineDemoDashboard />} />
          <Route path="/dashboard/:jobId" element={<Dashboard />} />
          <Route path="/application/:applicationId" element={<ApplicationView />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
