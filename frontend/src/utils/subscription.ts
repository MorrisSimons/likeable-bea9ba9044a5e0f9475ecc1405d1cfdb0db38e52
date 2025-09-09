import { useAuth } from '@clerk/clerk-react';

// Hook to check if user has specific plans or features
export const useSubscription = () => {
  const { has, isLoaded } = useAuth();
  
  if (!isLoaded) {
    return {
      isLoaded: false,
      hasFree: false,
      hasPro: false,
      hasAnyPlan: false
    };
  }
  
  const hasFree = has({ plan: 'free' });
  const hasPro = has({ plan: 'pro' });
  const hasAnyPlan = hasFree || hasPro;
  
  return {
    isLoaded: true,
    hasFree,
    hasPro,
    hasAnyPlan,
    // Helper methods for common checks
    isPro: hasPro,
    isFree: hasFree
  };
};

// Hook to check specific features (add your feature keys here)
export const useFeatures = () => {
  const { has, isLoaded } = useAuth();
  
  if (!isLoaded) {
    return {
      isLoaded: false,
      hasFeature: () => false
    };
  }
  
  return {
    isLoaded: true,
    hasFeature: (featureKey: string) => has({ feature: featureKey })
  };
};