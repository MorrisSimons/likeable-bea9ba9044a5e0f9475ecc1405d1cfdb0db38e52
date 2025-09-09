import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ClerkProvider } from '@clerk/clerk-react';
import { Toaster } from 'sonner';
import './App.css';
import LandingPage from './pages/LandingPage.tsx';
import StudioPage from './pages/StudioPage.tsx';
import PricingPage from './pages/PricingPage.tsx';
import CodeViewerPage from './pages/CodeViewerPage.tsx';

const clerkPubKey = process.env.REACT_APP_CLERK_PUBLISHABLE_KEY;

if (!clerkPubKey) {
  throw new Error("Missing Publishable Key")
}

function App() {
  return (
    <ClerkProvider publishableKey={clerkPubKey!}>
      <Router>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/studio/:sandboxId" element={<StudioPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/code-viewer" element={<CodeViewerPage />} />
        </Routes>
      </Router>
      <Toaster />
    </ClerkProvider>
  );
}

export default App;