import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  TouchableOpacity, ActivityIndicator, RefreshControl,
} from 'react-native';
import { alertsApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

function AlertItem({ item, onRead }: { item: any; onRead: (id: number) => void }) {
  const isCritical = item.type === 'CRITICAL';

  return (
    <View style={[styles.item, isCritical ? styles.itemCritical : styles.itemRegular, item.is_read && styles.itemRead]}>
      <View style={styles.itemHeader}>
        <View style={styles.itemLeft}>
          <Text style={styles.icon}>{isCritical ? '🚨' : '🔔'}</Text>
          <View>
            <Text style={[styles.itemType, isCritical ? styles.typeCritical : styles.typeRegular]}>
              {isCritical ? 'Alerte Critique' : 'Rappel de santé'}
            </Text>
            <Text style={styles.itemDate}>
              {new Date(item.created_at).toLocaleDateString('fr-FR', {
                day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
              })}
            </Text>
          </View>
        </View>
        {!item.is_read && (
          <View style={styles.unreadDot} />
        )}
      </View>

      <Text style={styles.message}>{item.message}</Text>

      {!item.is_read && (
        <TouchableOpacity style={styles.readBtn} onPress={() => onRead(item.id)} activeOpacity={0.75}>
          <Text style={styles.readBtnText}>Marquer comme lu</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await alertsApi.getMyAlerts();
      setAlerts(res.data);
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleRead = async (id: number) => {
    try {
      await alertsApi.markRead(id);
      setAlerts(prev => prev.map(a => a.id === id ? { ...a, is_read: true } : a));
    } catch {}
  };

  const unread = alerts.filter(a => !a.is_read).length;

  if (loading) return (
    <View style={styles.loader}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Alertes & Rappels</Text>
        <Text style={styles.subtitle}>
          {unread > 0 ? `${unread} non lue${unread > 1 ? 's' : ''}` : 'Tout est à jour'}
        </Text>
      </View>

      <FlatList
        data={alerts}
        keyExtractor={item => String(item.id)}
        renderItem={({ item }) => <AlertItem item={item} onRead={handleRead} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>✅</Text>
            <Text style={styles.emptyText}>Aucune alerte</Text>
            <Text style={styles.emptySub}>Vous n'avez aucune alerte pour le moment.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  loader: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },
  headerSection: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontSize: Fonts.sizes.xxl, fontWeight: Fonts.weights.bold, color: Colors.textPrimary },
  subtitle: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 2 },
  list: { padding: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.sm },
  item: {
    borderRadius: Radius.lg, padding: Spacing.md, borderWidth: 1,
  },
  itemCritical: { backgroundColor: Colors.criticalBg, borderColor: Colors.critical },
  itemRegular: { backgroundColor: Colors.warningBg, borderColor: Colors.warning },
  itemRead: { opacity: 0.55 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.sm },
  itemLeft: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start' },
  icon: { fontSize: 22, marginTop: 2 },
  itemType: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.bold },
  typeCritical: { color: Colors.critical },
  typeRegular: { color: Colors.warning },
  itemDate: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginTop: 2 },
  unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.critical, marginTop: 4 },
  message: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, lineHeight: 20 },
  readBtn: {
    marginTop: Spacing.sm, paddingVertical: 8, paddingHorizontal: 14,
    borderRadius: Radius.full, backgroundColor: 'rgba(255,255,255,0.07)',
    alignSelf: 'flex-start', borderWidth: 1, borderColor: Colors.borderLight,
  },
  readBtnText: { color: Colors.textSecondary, fontSize: Fonts.sizes.xs },
  empty: { alignItems: 'center', paddingTop: Spacing.xxl },
  emptyIcon: { fontSize: 48, marginBottom: Spacing.md },
  emptyText: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  emptySub: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 4 },
});
