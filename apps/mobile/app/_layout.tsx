import { Stack, SplashScreen } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuthStore } from '../src/store/auth';

// Prevent the splash screen from auto-hiding before we're ready
SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient();

export default function RootLayout() {
  const checkSession = useAuthStore((s) => s.checkSession);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    console.log('RootLayout mounted, checking session...');
    
    // Add a timeout to prevent SecureStore from hanging the app forever
    let timedOut = false;
    let timeoutId: ReturnType<typeof setTimeout>;
    const timeout = new Promise((resolve) => {
      timeoutId = setTimeout(() => {
        timedOut = true;
        console.warn('Session check timed out after 3 seconds!');
        resolve(null);
      }, 3000);
    });

    Promise.race([checkSession(), timeout])
      .finally(() => {
        clearTimeout(timeoutId); // cancel warning if checkSession won
        if (!timedOut) console.log('Session check finished. Setting ready to true.');
        setReady(true);
      });
  }, [checkSession]);

  useEffect(() => {
    if (ready) {
      // Hide the splash screen explicitly once we are ready to render
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [ready]);

  if (!ready) {
    console.log('App is not ready, returning null (Splash screen)');
    return null; // AppLoading / Splash screen could go here
  }
  
  console.log('App is ready! Rendering Stack...');

  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(main)" options={{ headerShown: false }} />
      </Stack>
    </QueryClientProvider>
  );
}
