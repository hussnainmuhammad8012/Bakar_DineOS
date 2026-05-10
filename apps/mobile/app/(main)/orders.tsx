import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../src/lib/api-client';

export default function OrdersScreen() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: () => apiClient.get<{ orders: any[] }>('/orders?status=open,in_kitchen,ready&limit=50'),
  });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Live Orders</Text>
      {isLoading ? (
        <ActivityIndicator size="large" color="#10b981" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={data?.orders ?? []}
          keyExtractor={item => item.id}
          refreshing={isLoading}
          onRefresh={refetch}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>No active orders.</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.row}>
                <Text style={styles.billNumber}>#{item.bill_number ?? item.id.slice(-4)}</Text>
                <Text style={styles.status}>{item.status}</Text>
              </View>
              <Text style={styles.detail}>Table: {item.table_name || 'Takeaway'}</Text>
              <Text style={styles.detail}>Total: PKR {item.total_pkr?.toLocaleString()}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  title: { fontSize: 24, fontWeight: 'bold', color: '#f1f5f9', padding: 20 },
  list: { padding: 16, gap: 12 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40 },
  card: { backgroundColor: '#1e293b', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  billNumber: { color: '#f1f5f9', fontSize: 16, fontWeight: 'bold' },
  status: { color: '#38bdf8', fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  detail: { color: '#94a3b8', fontSize: 14, marginTop: 4 },
});
