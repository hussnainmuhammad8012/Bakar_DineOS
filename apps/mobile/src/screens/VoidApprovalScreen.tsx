/**
 * M-001 — Void approval flow (mobile)
 *
 * When a cashier requests a void on POS:
 * 1. POS sends void request to API
 * 2. API creates a pending void_request record
 * 3. API sends push notification to owner/manager mobile
 * 4. Owner approves/rejects in this screen
 * 5. API completes the void and notifies POS via WebSocket
 */
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, RefreshControl } from 'react-native';

interface VoidRequest {
  id: string;
  order_id: string;
  bill_number: string;
  outlet_name: string;
  requested_by_name: string;
  reason: string;
  total_pkr: number;
  items: Array<{ name: string; qty: number; line_total_pkr: number }>;
  requested_at: string;
  status: 'pending' | 'approved' | 'rejected';
}

export default function VoidApprovalScreen() {
  const [requests, setRequests] = useState<VoidRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    try {
      const response = await fetch('/api/v1/orders/void-requests?status=pending');
      const data = await response.json();
      setRequests(data.data ?? []);
    } catch (err) {
      console.error('Failed to fetch void requests:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
    // Poll every 10 seconds
    const interval = setInterval(fetchRequests, 10000);
    return () => clearInterval(interval);
  }, [fetchRequests]);

  const handleAction = useCallback(async (requestId: string, action: 'approve' | 'reject') => {
    setProcessing(requestId);
    try {
      const response = await fetch(`/api/v1/orders/void-requests/${requestId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: action === 'reject' ? 'Manager rejected' : undefined }),
      });

      if (response.ok) {
        Alert.alert('Success', `Void request ${action}d`);
        fetchRequests();
      } else {
        Alert.alert('Error', `Failed to ${action} void request`);
      }
    } catch (err) {
      Alert.alert('Error', 'Network error');
    } finally {
      setProcessing(null);
    }
  }, [fetchRequests]);

  const renderItem = ({ item }: { item: VoidRequest }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.billNumber}>Bill #{item.bill_number}</Text>
        <Text style={styles.amount}>Rs {item.total_pkr.toLocaleString()}</Text>
      </View>

      <Text style={styles.meta}>
        📍 {item.outlet_name} • 👤 {item.requested_by_name}
      </Text>
      <Text style={styles.meta}>
        🕐 {new Date(item.requested_at).toLocaleString()}
      </Text>

      <Text style={styles.reasonLabel}>Reason:</Text>
      <Text style={styles.reason}>{item.reason}</Text>

      {item.items?.length > 0 && (
        <View style={styles.itemsList}>
          {item.items.map((orderItem, idx) => (
            <Text key={idx} style={styles.itemText}>
              {orderItem.name} × {orderItem.qty} = Rs {orderItem.line_total_pkr}
            </Text>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.btn, styles.rejectBtn]}
          onPress={() => handleAction(item.id, 'reject')}
          disabled={processing === item.id}
        >
          <Text style={styles.btnText}>❌ Reject</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.approveBtn]}
          onPress={() => {
            Alert.alert(
              'Confirm Void',
              `Void Bill #${item.bill_number} for Rs ${item.total_pkr}?`,
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Approve', onPress: () => handleAction(item.id, 'approve') },
              ],
            );
          }}
          disabled={processing === item.id}
        >
          <Text style={styles.btnText}>✅ Approve</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Void Approvals</Text>
      <Text style={styles.subtitle}>{requests.length} pending request(s)</Text>
      <FlatList
        data={requests}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchRequests} />}
        ListEmptyComponent={
          <Text style={styles.empty}>No pending void requests 👍</Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f0f23', padding: 16 },
  title: { fontSize: 22, fontWeight: '700', color: '#fff', marginBottom: 4 },
  subtitle: { fontSize: 13, color: '#888', marginBottom: 16 },
  card: {
    backgroundColor: '#1a1a2e', borderRadius: 12, padding: 16,
    marginBottom: 12, borderLeftWidth: 4, borderLeftColor: '#f59e0b',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  billNumber: { fontSize: 16, fontWeight: '700', color: '#fff' },
  amount: { fontSize: 16, fontWeight: '700', color: '#ef4444' },
  meta: { fontSize: 12, color: '#888', marginBottom: 2 },
  reasonLabel: { fontSize: 12, color: '#888', marginTop: 8 },
  reason: { fontSize: 14, color: '#fff', marginTop: 2 },
  itemsList: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#333' },
  itemText: { fontSize: 12, color: '#ccc', marginBottom: 2 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  btn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  approveBtn: { backgroundColor: '#22c55e' },
  rejectBtn: { backgroundColor: '#333', borderWidth: 1, borderColor: '#555' },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  empty: { textAlign: 'center', color: '#888', marginTop: 40, fontSize: 16 },
});
