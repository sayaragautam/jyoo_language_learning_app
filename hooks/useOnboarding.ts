
import { useOnboardingContext } from '../contexts/OnboardingContext';

// This hook simply exposes the context for onboarding state
export function useOnboarding() {
  const { completed, setCompleted, loading } = useOnboardingContext();

  // For compatibility with old API
  return {
    isOnboardingCompleted: completed,
    isLoading: loading,
    completeOnboarding: async () => setCompleted(true),
    resetOnboarding: async () => setCompleted(false),
  };
}
