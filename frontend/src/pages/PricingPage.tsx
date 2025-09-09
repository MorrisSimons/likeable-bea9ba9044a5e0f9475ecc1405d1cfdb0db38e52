import React from 'react';
import { PricingTable } from '@clerk/clerk-react';
import Navbar from '../components/Navbar.tsx';

export default function PricingPage() {
  return (
    <div className="App">
      <Navbar />
      <div className="container">
        <div className="main-content" style={{ maxWidth: '800px', margin: '0 auto', padding: '0 1rem' }}>
          <h1 style={{ textAlign: 'center', marginBottom: '2rem' }}>Choose Your Plan</h1>
          <PricingTable />
        </div>
      </div>
    </div>
  );
}