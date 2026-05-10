import { View, Text, StyleSheet, Switch, TouchableOpacity } from 'react-native';
import { useAuthStore } from '../../src/store/auth';
import { LogOut, Fingerprint, Bell, Shield } from 'lucide-react-native';

export default function SettingsScreen() {
  const logout = useAuthStore(s => s.logout);
  const biometricEnabled = useAuthStore(s => s.biometricEnabled);
  const enableBiometrics = useAuthStore(s => s.enableBiometrics);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Settings</Text>
      
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Security</Text>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Fingerprint size={20} color="#94a3b8" />
            <Text style={styles.rowText}>Face ID / Touch ID</Text>
          </View>
          <Switch 
            value={biometricEnabled} 
            onValueChange={(val) => { if (val) enableBiometrics(); }} 
            trackColor={{ false: '#334155', true: '#10b981' }}
          />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Notifications</Text>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Bell size={20} color="#94a3b8" />
            <Text style={styles.rowText}>Push Notifications</Text>
          </View>
          <Switch value={true} trackColor={{ false: '#334155', true: '#10b981' }} />
        </View>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <Shield size={20} color="#94a3b8" />
            <Text style={styles.rowText}>Critical Alerts Only</Text>
          </View>
          <Switch value={false} trackColor={{ false: '#334155', true: '#10b981' }} />
        </View>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={() => logout()}>
        <LogOut size={20} color="#ef4444" />
        <Text style={styles.logoutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#f1f5f9', padding: 20 },
  section: { marginBottom: 24 },
  sectionTitle: { color: '#64748b', fontSize: 13, fontWeight: '600', textTransform: 'uppercase', paddingHorizontal: 20, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1e293b', padding: 16, borderBottomWidth: 1, borderBottomColor: '#0f172a' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { color: '#f1f5f9', fontSize: 16 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, marginTop: 20 },
  logoutText: { color: '#ef4444', fontSize: 16, fontWeight: '600' }
});
