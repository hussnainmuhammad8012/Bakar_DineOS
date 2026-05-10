import { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { router } from 'expo-router';
import * as LocalAuthentication from 'expo-local-authentication';
import { useAuthStore } from '../../src/store/auth';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  const login = useAuthStore(s => s.login);
  const biometricEnabled = useAuthStore(s => s.biometricEnabled);

  useEffect(() => {
    if (biometricEnabled) {
      handleBiometricLogin();
    }
  }, [biometricEnabled]);

  const handleBiometricLogin = async () => {
    try {
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (!isEnrolled) return;
      
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Login to Dine-OS',
        fallbackLabel: 'Use PIN/Password',
      });
      
      if (result.success) {
        // In a real app we'd exchange a secure token stored in keychain.
        // For MVP we just mock successful login if biometrics pass and token exists.
        // The checkSession already verified token validity.
        router.replace('/(main)');
      }
    } catch (e) {
      console.warn('Biometric error', e);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) return Alert.alert('Error', 'Please enter email and password');
    setLoading(true);
    try {
      await login(email, password);
      // Ask for biometrics
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      
      if (hasHardware && isEnrolled && !biometricEnabled) {
        Alert.alert(
          'Enable Biometrics',
          'Would you like to use Face ID / Touch ID for future logins?',
          [
            { text: 'No Thanks', style: 'cancel', onPress: () => router.replace('/(main)') },
            { 
              text: 'Enable', 
              onPress: async () => {
                await useAuthStore.getState().enableBiometrics();
                router.replace('/(main)');
              } 
            }
          ]
        );
      } else {
        router.replace('/(main)');
      }
    } catch (e: any) {
      Alert.alert('Login Failed', e.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container} 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>D</Text>
          </View>
          <Text style={styles.title}>Dine-OS</Text>
          <Text style={styles.subtitle}>Owner & Manager Portal</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Email / Phone</Text>
          <TextInput
            style={styles.input}
            placeholder="owner@restaurant.pk"
            placeholderTextColor="#64748b"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor="#64748b"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <TouchableOpacity 
            style={[styles.button, loading && styles.buttonDisabled]} 
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.buttonText}>{loading ? 'Signing in...' : 'Sign In'}</Text>
          </TouchableOpacity>
          
          {biometricEnabled && (
            <TouchableOpacity style={styles.bioButton} onPress={handleBiometricLogin}>
              <Text style={styles.bioButtonText}>Login with Face ID / Touch ID</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content: { flex: 1, justifyContent: 'center', padding: 24 },
  logoContainer: { alignItems: 'center', marginBottom: 48 },
  logo: { width: 64, height: 64, borderRadius: 16, backgroundColor: '#10b981', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  logoText: { fontSize: 32, fontWeight: 'bold', color: '#000' },
  title: { fontSize: 28, fontWeight: 'bold', color: '#f1f5f9' },
  subtitle: { fontSize: 14, color: '#94a3b8', marginTop: 4 },
  form: { gap: 8 },
  label: { fontSize: 14, fontWeight: '500', color: '#cbd5e1', marginBottom: 4 },
  input: { backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 8, padding: 16, color: '#f1f5f9', fontSize: 16, marginBottom: 16 },
  button: { backgroundColor: '#10b981', padding: 16, borderRadius: 8, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' },
  bioButton: { padding: 16, alignItems: 'center', marginTop: 8 },
  bioButtonText: { color: '#10b981', fontSize: 14, fontWeight: '500' },
});
