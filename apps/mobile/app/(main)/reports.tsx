import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../src/lib/api-client';
import { BarChart3, TrendingUp, Package, Users, RefreshCcw, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';

const { width: SCREEN_W } = Dimensions.get('window');
const BAR_W = SCREEN_W - 48;
const TAB_KEYS = ['sales', 'items', 'cashier'] as const;
type Tab = typeof TAB_KEYS[number];

const TAB_LABELS: Record<Tab, string> = {
  sales: 'Sales Trend',
  items: 'Top Items',
  cashier: 'By Cashier',
};

const TAB_ICONS: Record<Tab, React.ComponentType<any>> = {
  sales: TrendingUp,
  items: Package,
  cashier: Users,
};

export default function ReportsScreen() {
  const [activeTab, setActiveTab] = useState<Tab>('sales');

  const { data: salesData, isLoading: salesLoading, refetch: refetchSales } = useQuery({
    queryKey: ['reports', 'sales-trend'],
    queryFn: () => apiClient.get<{ days: Array<{ date: string; revenue: number; orders: number }> }>('/reports/sales-trend?days=7'),
  });

  const { data: itemsData, isLoading: itemsLoading, refetch: refetchItems } = useQuery({
    queryKey: ['reports', 'top-items'],
    queryFn: () => apiClient.get<{ items: Array<{ name: string; qty_sold: number; revenue: number }> }>('/reports/top-items?limit=10'),
  });

  const { data: cashierData, isLoading: cashierLoading, refetch: refetchCashier } = useQuery({
    queryKey: ['reports', 'cashier'],
    queryFn: () => apiClient.get<{ cashiers: Array<{ name: string; orders: number; revenue: number }> }>('/reports/cashier-sales'),
  });

  const isLoading = salesLoading || itemsLoading || cashierLoading;
  const refetchAll = () => { refetchSales(); refetchItems(); refetchCashier(); };

  const days = salesData?.days ?? [];
  const maxRevenue = Math.max(...days.map(d => d.revenue), 1);

  const items = itemsData?.items ?? [];
  const cashiers = cashierData?.cashiers ?? [];

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports</Text>
        <TouchableOpacity onPress={refetchAll} style={styles.refreshBtn}>
          <RefreshCcw size={18} color={isLoading ? '#64748b' : '#10b981'} />
        </TouchableOpacity>
      </View>

      {/* Summary Row */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>7-Day Revenue</Text>
          <Text style={styles.summaryValue}>
            PKR {days.reduce((s, d) => s + d.revenue, 0).toLocaleString()}
          </Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>7-Day Orders</Text>
          <Text style={styles.summaryValue}>
            {days.reduce((s, d) => s + d.orders, 0)}
          </Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {TAB_KEYS.map(key => {
          const Icon = TAB_ICONS[key];
          return (
            <TouchableOpacity
              key={key}
              style={[styles.tab, activeTab === key && styles.tabActive]}
              onPress={() => setActiveTab(key)}
            >
              <Icon size={16} color={activeTab === key ? '#10b981' : '#64748b'} />
              <Text style={[styles.tabText, activeTab === key && styles.tabTextActive]}>
                {TAB_LABELS[key]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
        {/* Sales Trend Tab */}
        {activeTab === 'sales' && (
          <View style={styles.section}>
            {salesLoading ? (
              <ActivityIndicator color="#10b981" style={{ marginTop: 40 }} />
            ) : days.length === 0 ? (
              <Text style={styles.empty}>No sales data yet.</Text>
            ) : (
              <>
                {/* Bar Chart — pixel heights, not percentages */}
                {(() => {
                  const CHART_H = 130; // fixed pixel height for the bar area
                  return (
                    <View style={styles.chart}>
                      {days.map((d) => {
                        const barH = maxRevenue > 0
                          ? Math.max((d.revenue / maxRevenue) * CHART_H, d.revenue > 0 ? 8 : 3)
                          : 3;
                        const label = new Date(d.date).toLocaleDateString('en-PK', { weekday: 'short' });
                        const valLabel = d.revenue >= 1000
                          ? `${(d.revenue / 1000).toFixed(0)}k`
                          : d.revenue > 0 ? String(d.revenue) : '';
                        return (
                          <View key={d.date} style={styles.barGroup}>
                            <Text style={styles.barValue}>{valLabel}</Text>
                            <View style={styles.barSpacer} />
                            <View style={[styles.bar, { height: barH }]} />
                            <Text style={styles.barLabel}>{label}</Text>
                          </View>
                        );
                      })}
                    </View>
                  );
                })()}

                {/* Day-by-day list */}
                {days.map((d) => (
                  <View key={d.date} style={styles.dayRow}>
                    <Text style={styles.dayDate}>
                      {new Date(d.date).toLocaleDateString('en-PK', { weekday: 'long', month: 'short', day: 'numeric' })}
                    </Text>
                    <View style={styles.dayRight}>
                      <Text style={styles.dayOrders}>{d.orders} orders</Text>
                      <Text style={styles.dayRevenue}>PKR {d.revenue.toLocaleString()}</Text>
                    </View>
                  </View>
                ))}
              </>
            )}
          </View>
        )}

        {/* Top Items Tab */}
        {activeTab === 'items' && (
          <View style={styles.section}>
            {itemsLoading ? (
              <ActivityIndicator color="#10b981" style={{ marginTop: 40 }} />
            ) : items.length === 0 ? (
              <Text style={styles.empty}>No item data yet.</Text>
            ) : (
              items.map((item, i) => (
                <View key={item.name} style={styles.rankRow}>
                  <View style={[styles.rankBadge, i < 3 && styles.rankBadgeTop]}>
                    <Text style={styles.rankNum}>#{i + 1}</Text>
                  </View>
                  <View style={styles.rankInfo}>
                    <Text style={styles.rankName}>{item.name}</Text>
                    <Text style={styles.rankSub}>{item.qty_sold} sold</Text>
                  </View>
                  <Text style={styles.rankRevenue}>PKR {item.revenue.toLocaleString()}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {/* Cashier Tab */}
        {activeTab === 'cashier' && (
          <View style={styles.section}>
            {cashierLoading ? (
              <ActivityIndicator color="#10b981" style={{ marginTop: 40 }} />
            ) : cashiers.length === 0 ? (
              <Text style={styles.empty}>No cashier data yet.</Text>
            ) : (
              cashiers.map((c) => (
                <View key={c.name} style={styles.cashierRow}>
                  <View style={styles.cashierAvatar}>
                    <Text style={styles.cashierInitial}>{c.name[0]?.toUpperCase()}</Text>
                  </View>
                  <View style={styles.cashierInfo}>
                    <Text style={styles.cashierName}>{c.name}</Text>
                    <Text style={styles.cashierSub}>{c.orders} orders</Text>
                  </View>
                  <Text style={styles.cashierRevenue}>PKR {c.revenue.toLocaleString()}</Text>
                </View>
              ))
            )}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f172a' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#f1f5f9' },
  refreshBtn: { padding: 8, backgroundColor: '#1e293b', borderRadius: 8 },

  summaryRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, marginBottom: 16 },
  summaryCard: { flex: 1, backgroundColor: '#1e293b', padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  summaryLabel: { color: '#64748b', fontSize: 12, marginBottom: 4 },
  summaryValue: { color: '#10b981', fontSize: 20, fontWeight: 'bold' },

  tabs: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 12, backgroundColor: '#1e293b', borderRadius: 10, padding: 4 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 8 },
  tabActive: { backgroundColor: '#0f172a' },
  tabText: { color: '#64748b', fontSize: 12, fontWeight: '500' },
  tabTextActive: { color: '#10b981', fontWeight: '700' },

  body: { flex: 1 },
  section: { paddingHorizontal: 20 },
  empty: { color: '#64748b', textAlign: 'center', marginTop: 40, fontSize: 15 },

  // chart: fixed-pixel bar heights — barSpacer pushes bar down, barGroup stacks vertically
  chart:     { flexDirection: 'row', alignItems: 'stretch', height: 170, marginBottom: 16, gap: 4 },
  barGroup:  { flex: 1, flexDirection: 'column', alignItems: 'center' },
  barSpacer: { flex: 1 },
  barValue:  { color: '#94a3b8', fontSize: 9, textAlign: 'center', marginBottom: 2 },
  bar:       { width: '75%', backgroundColor: '#10b981', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barLabel:  { color: '#64748b', fontSize: 9, marginTop: 4, textAlign: 'center' },

  dayRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  dayDate: { color: '#cbd5e1', fontSize: 14 },
  dayRight: { alignItems: 'flex-end' },
  dayOrders: { color: '#64748b', fontSize: 12 },
  dayRevenue: { color: '#f1f5f9', fontSize: 15, fontWeight: '600' },

  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  rankBadge: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' },
  rankBadgeTop: { backgroundColor: '#92400e' },
  rankNum: { color: '#f1f5f9', fontSize: 12, fontWeight: 'bold' },
  rankInfo: { flex: 1 },
  rankName: { color: '#f1f5f9', fontSize: 15, fontWeight: '500' },
  rankSub: { color: '#64748b', fontSize: 12, marginTop: 2 },
  rankRevenue: { color: '#10b981', fontSize: 14, fontWeight: '600' },

  cashierRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  cashierAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' },
  cashierInitial: { color: '#38bdf8', fontSize: 16, fontWeight: 'bold' },
  cashierInfo: { flex: 1 },
  cashierName: { color: '#f1f5f9', fontSize: 15, fontWeight: '500' },
  cashierSub: { color: '#64748b', fontSize: 12, marginTop: 2 },
  cashierRevenue: { color: '#10b981', fontSize: 14, fontWeight: '600' },
});

