/**
 * M-004 — Biometric re-entry for mobile app
 *
 * After the app goes to background for >5 minutes, require
 * biometric (fingerprint/face) or PIN re-authentication
 * before showing sensitive data.
 */
import { useEffect, useCallback, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';

const LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

interface BiometricAuthState {
  isLocked: boolean;
  isAvailable: boolean;
  biometricType: 'fingerprint' | 'face' | 'iris' | 'none';
}

export function useBiometricAuth() {
  const [state, setState] = useState<BiometricAuthState>({
    isLocked: false,
    isAvailable: false,
    biometricType: 'none',
  });
  const backgroundAt = useRef<number | null>(null);

  // Check biometric availability on mount
  useEffect(() => {
    (async () => {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();

      let biometricType: BiometricAuthState['biometricType'] = 'none';
      if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
        biometricType = 'face';
      } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
        biometricType = 'fingerprint';
      } else if (types.includes(LocalAuthentication.AuthenticationType.IRIS)) {
        biometricType = 'iris';
      }

      setState(prev => ({
        ...prev,
        isAvailable: compatible && enrolled,
        biometricType,
      }));
    })();
  }, []);

  // Track app state changes
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'background' || nextState === 'inactive') {
        backgroundAt.current = Date.now();
      } else if (nextState === 'active') {
        if (backgroundAt.current) {
          const elapsed = Date.now() - backgroundAt.current;
          if (elapsed > LOCK_TIMEOUT_MS) {
            setState(prev => ({ ...prev, isLocked: true }));
          }
          backgroundAt.current = null;
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, []);

  const authenticate = useCallback(async (): Promise<boolean> => {
    if (!state.isAvailable) {
      // Fall back to PIN if biometric not available
      return false;
    }

    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to continue',
        cancelLabel: 'Use PIN instead',
        disableDeviceFallback: false,
        fallbackLabel: 'Enter PIN',
      });

      if (result.success) {
        setState(prev => ({ ...prev, isLocked: false }));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [state.isAvailable]);

  const unlock = useCallback(() => {
    setState(prev => ({ ...prev, isLocked: false }));
  }, []);

  return { ...state, authenticate, unlock };
}
