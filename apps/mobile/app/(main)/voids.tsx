import { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, TextInput, Modal } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../src/lib/api-client';
import { CheckCircle, XCircle } from 'lucide-react-native';

export default function VoidsScreen() {
  const qc = useQueryClient();
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [selectedVoidId, setSelectedVoidId] = useState<string | null>(null);
  const [pin, setPin] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['voids'],
    queryFn: () => apiClient.get<{ items: any[] }>('/orders/voids/pending-approval'),
  });

  const approve = useMutation({
    mutationFn: ({ id, pin }: { id: string; pin: string }) =>
      apiClient.post(`/orders/voids/${id}/approve`, { manager_pin: pin }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['voids'] });
      Alert.alert('Success', 'Void approved.');
    },
    onError: () => Alert.alert('Error', 'Failed to approve void.'),
  });

  const handleApprove = (id: string) => {
    setSelectedVoidId(id);
    setPin('');
    setPinModalVisible(true);
  };

  const submitPin = () => {
    if (!selectedVoidId || !pin) return;
    approve.mutate({ id: selectedVoidId, pin });
    setPinModalVisible(false);
    setPin('');
    setSelectedVoidId(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Approval Queue</Text>
      <FlatList
        data={data?.items ?? []}
        keyExtractor={item => item.id}
        refreshing={isLoading}
        onRefresh={refetch}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>No pending approvals.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.content}>
              <Text style={styles.billNumber}>Bill #{item.bill_number}</Text>
              <Text style={styles.amount}>PKR {item.amount?.toLocaleString()}</Text>
              <Text style={styles.reason}>{item.cashier_name} • {item.reason}</Text>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => handleApprove(item.id)} style={[styles.btn, styles.btnApprove]}>
                <CheckCircle size={20} color="#10b981" />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btn, styles.btnReject]}>
                <XCircle size={20} color="#ef4444" />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />

      {/* Cross-platform PIN modal (Alert.prompt is iOS-only) */}
      <Modal
        visible={pinModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPinModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Manager PIN</Text>
            <Text style={styles.modalSubtitle}>Enter PIN to approve void</Text>
            <TextInput
              style={styles.pinInput}
              placeholder="••••"
              placeholderTextColor="#64748b"
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
              value={pin}
              onChangeText={setPin}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => {
                  setPinModalVisible(false);
                  setPin('');
                  setSelectedVoidId(null);
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalApproveBtn, !pin && { opacity: 0.5 }]}
                onPress={submitPin}
                disabled={!pin}
              >
                <Text style={styles.modalApproveText}>Approve</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#f1f5f9', padding: 20 },
  list: { padding: 16, gap: 12 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40 },
  card: { flexDirection: 'row', backgroundColor: '#1e293b', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  content: { flex: 1 },
  billNumber: { color: '#f1f5f9', fontSize: 16, fontWeight: 'bold' },
  amount: { color: '#10b981', fontSize: 14, fontWeight: '600', marginTop: 4 },
  reason: { color: '#94a3b8', fontSize: 13, marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  btn: { padding: 10, borderRadius: 8, backgroundColor: '#0f172a' },
  btnApprove: { borderColor: '#064e3b', borderWidth: 1 },
  btnReject: { borderColor: '#7f1d1d', borderWidth: 1 },

  // PIN Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: '#1e293b', borderRadius: 16, padding: 24, width: '80%', maxWidth: 320, borderWidth: 1, borderColor: '#334155' },
  modalTitle: { color: '#f1f5f9', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  modalSubtitle: { color: '#94a3b8', fontSize: 14, textAlign: 'center', marginTop: 4, marginBottom: 20 },
  pinInput: { backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#334155', borderRadius: 8, padding: 14, color: '#f1f5f9', fontSize: 24, textAlign: 'center', letterSpacing: 8 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  modalCancelBtn: { flex: 1, padding: 14, borderRadius: 8, backgroundColor: '#334155', alignItems: 'center' },
  modalCancelText: { color: '#94a3b8', fontSize: 15, fontWeight: '600' },
  modalApproveBtn: { flex: 1, padding: 14, borderRadius: 8, backgroundColor: '#10b981', alignItems: 'center' },
  modalApproveText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
});
