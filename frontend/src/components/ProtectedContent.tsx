import React from 'react';
import { Protect } from '@clerk/clerk-react';

// Example component showing how to protect content by plan
export const ProPlanProtectedContent = ({ children }: { children: React.ReactNode }) => {
  return (
    <Protect
      plan="pro"
      fallback={
        <div style={{ 
          padding: '1rem', 
          backgroundColor: '#f8f9fa', 
          borderRadius: '8px',
          textAlign: 'center',
          border: '1px solid #e9ecef'
        }}>
          <h3>🔒 Pro Feature</h3>
          <p>This feature is only available to Pro subscribers.</p>
          <a 
            href="/pricing" 
            style={{ 
              color: 'white',
              backgroundColor: '#0066cc',
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              textDecoration: 'none',
              display: 'inline-block'
            }}
          >
            Upgrade to Pro
          </a>
        </div>
      }
    >
      {children}
    </Protect>
  );
};

// Example component showing how to protect content by feature
export const FeatureProtectedContent = ({ 
  feature, 
  children 
}: { 
  feature: string;
  children: React.ReactNode;
}) => {
  return (
    <Protect
      feature={feature}
      fallback={
        <div style={{ 
          padding: '1rem', 
          backgroundColor: '#fff3cd', 
          borderRadius: '8px',
          textAlign: 'center',
          border: '1px solid #ffeaa7'
        }}>
          <h3>🔒 Premium Feature</h3>
          <p>This feature requires a subscription to access.</p>
          <a 
            href="/pricing" 
            style={{ 
              color: 'white',
              backgroundColor: '#f39c12',
              padding: '0.5rem 1rem',
              borderRadius: '4px',
              textDecoration: 'none',
              display: 'inline-block'
            }}
          >
            View Plans
          </a>
        </div>
      }
    >
      {children}
    </Protect>
  );
};

// Example usage in your components:
export const ExampleUsage = () => {
  return (
    <div>
      <h2>Public Content</h2>
      <p>This content is visible to everyone.</p>
      
      <ProPlanProtectedContent>
        <h2>Pro Only Content</h2>
        <p>This content is only visible to Pro subscribers.</p>
      </ProPlanProtectedContent>
      
      <FeatureProtectedContent feature="advanced-analytics">
        <h2>Advanced Analytics</h2>
        <p>This feature is only available if user has the "advanced-analytics" feature.</p>
      </FeatureProtectedContent>
    </div>
  );
};