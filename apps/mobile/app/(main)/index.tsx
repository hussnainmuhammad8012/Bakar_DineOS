import { ScrollView, View, Text, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../src/lib/api-client';
import { Wifi, WifiOff, TrendingUp, TrendingDown } from 'lucide-react-native';

export default function HomeScreen() {
  const { data: kpis, refetch: refetchKpis, isFetching: isKpiFetching, isLoading: kpisLoading } = useQuery({
    queryKey: ['kpis'],
    queryFn: () => apiClient.get<any>('/dashboard/kpis'),
  });

  const { data: branches, refetch: refetchBranches, isFetching: isBranchFetching, isLoading: branchLoading } = useQuery({
    queryKey: ['branches'],
    queryFn: () => apiClient.get<any>('/outlets/status'),
  });

  const onRefresh = () => { refetchKpis(); refetchBranches(); };
  const isRefreshing = isKpiFetching || isBranchFetching;

  const revenueToday  = kpis?.revenue_today   != null ? Math.round(kpis.revenue_today)     : null;
  const revenueYest   = kpis?.revenue_yesterday != null ? Math.round(kpis.revenue_yesterday) : null;
  const ordersToday   = kpis?.orders_today      ?? null;
  const aov           = kpis?.aov               != null ? Math.round(kpis.aov)               : null;

  const trendDiff = revenueToday != null && revenueYest != null ? revenueToday - revenueYest : null;
  const trendPct  = revenueYest && revenueYest > 0 && trendDiff != null
    ? ((trendDiff / revenueYest) * 100).toFixed(1)
    : null;
  const trendUp = trendDiff != null && trendDiff >= 0;

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#10b981" />}
    >
      {/* Date */}
      <View style={styles.header}>
        <Text style={styles.dateText}>
          {new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </Text>
      </View>

      {/* Main Revenue Card — standalone with explicit horizontal margin */}
      <View style={styles.mainCard}>
        {kpisLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <View style={styles.mainCardHeader}>
              <Text style={styles.mainCardLabel}>Today's Revenue</Text>
              {trendDiff != null && (
                trendUp
                  ? <TrendingUp size={20} color="rgba(255,255,255,0.85)" />
                  : <TrendingDown size={20} color="rgba(255,255,255,0.85)" />
              )}
            </View>
            <Text style={styles.revenueText}>
              PKR {revenueToday != null ? revenueToday.toLocaleString() : '—'}
            </Text>
            {trendPct != null && (
              <Text style={styles.trendText}>
                {trendUp ? '▲' : '▼'} {Math.abs(Number(trendPct))}% vs yesterday
                {revenueYest != null ? ` (PKR ${revenueYest.toLocaleString()})` : ''}
              </Text>
            )}
          </>
        )}
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Orders Today</Text>
          <Text style={styles.statValue}>
            {kpisLoading ? '…' : ordersToday ?? '—'}
          </Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Avg Order Value</Text>
          <Text style={styles.statValue}>
            {kpisLoading ? '…' : aov != null ? `PKR ${aov.toLocaleString()}` : '—'}
          </Text>
        </View>
      </View>

      {/* Branch Status */}
      <Text style={styles.sectionTitle}>Branch Status</Text>
      <View style={styles.branchList}>
        {branchLoading ? (
          <ActivityIndicator color="#10b981" style={{ marginTop: 20 }} />
        ) : (branches?.outlets ?? []).length === 0 ? (
          <Text style={styles.emptyText}>No branches found</Text>
        ) : (
          (branches?.outlets ?? []).map((o: any) => (
            <View key={o.id} style={styles.branchCard}>
              <View style={styles.branchInfo}>
                <View style={[styles.indicator, { backgroundColor: o.is_online ? '#10b981' : '#ef4444' }]} />
                <View>
                  <Text style={styles.branchName}>{o.name}</Text>
                  <Text style={styles.branchDetail}>
                    {o.is_online ? `${o.active_orders} active orders` : 'Offline'}
                  </Text>
                </View>
              </View>
              {o.is_online
                ? <Wifi size={20} color="#10b981" />
                : <WifiOff size={20} color="#ef4444" />}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#0f172a' },
  header:       { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  dateText:     { color: '#94a3b8', fontSize: 13, fontWeight: '500' },

  /* Main revenue card — has its own margin so it never bleeds to edges */
  mainCard:       { margin: 16, backgroundColor: '#10b981', padding: 20, borderRadius: 16 },
  mainCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  mainCardLabel:  { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '500' },
  revenueText:    { color: '#ffffff', fontSize: 34, fontWeight: 'bold', letterSpacing: -0.5 },
  trendText:      { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 6 },

  /* Stats row */
  statsRow: { flexDirection: 'row', gap: 12, marginHorizontal: 16, marginBottom: 4 },
  statCard: { flex: 1, backgroundColor: '#1e293b', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  statLabel: { color: '#64748b', fontSize: 12, marginBottom: 6 },
  statValue: { color: '#f1f5f9', fontSize: 22, fontWeight: 'bold' },

  sectionTitle: { color: '#f1f5f9', fontSize: 18, fontWeight: '600', marginHorizontal: 16, marginTop: 24, marginBottom: 12 },
  branchList:   { paddingHorizontal: 16, gap: 10, paddingBottom: 40 },
  branchCard:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1e293b', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  branchInfo:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  indicator:    { width: 10, height: 10, borderRadius: 5 },
  branchName:   { color: '#f1f5f9', fontSize: 15, fontWeight: '500' },
  branchDetail: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  emptyText:    { color: '#475569', textAlign: 'center', marginTop: 20, fontSize: 14 },
});
