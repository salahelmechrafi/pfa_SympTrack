import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { doctorApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function DoctorAlertsScreen() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await doctorApi.getCriticalAlerts();
      setAlerts(res.data);
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (loading) return <View style={styles.loader}><ActivityIndicator color={Colors.accent} size="large" /></View>;

  const critical = alerts.filter(a => a.type === 'CRITICAL');
  const others = alerts.filter(a => a.type !== 'CRITICAL');

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Alertes des patients</Text>
        <Text style={styles.subtitle}>
          {critical.length} alerte{critical.length !== 1 ? 's' : ''} critique{critical.length !== 1 ? 's' : ''}
        </Text>
      </View>

      <FlatList
        data={alerts}
        keyExtractor={item => String(item.id)}
        renderItem={({ item }) => {
          const isCritical = item.type === 'CRITICAL';
          return (
            <View style={[styles.item, isCritical ? styles.itemCritical : styles.itemWarning]}>
              <View style={styles.itemHeader}>
                <Text style={styles.icon}>{isCritical ? '🚨' : '🔔'}</Text>
                <View style={styles.itemMeta}>
                  <Text style={[styles.itemType, isCritical ? styles.criticalText : styles.warningText]}>
                    {isCritical ? 'CRITIQUE' : 'RAPPEL'}
                  </Text>
                  <Text style={styles.patientName}>Patient: {item.patient_name ?? 'Inconnu'}</Text>
                </View>
                <Text style={styles.itemDate}>
                  {new Date(item.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                </Text>
              </View>
              <Text style={styles.message}>{item.message}</Text>
              <Text style={styles.score}>
                Score de risque: <Text style={{ color: isCritical ? Colors.critical : Colors.warning, fontWeight: Fonts.weights.bold }}>
                  {item.risk_score != null ? `${Math.round(item.risk_score * 100)}%` : 'N/A'}
                </Text>
              </Text>
            </View>
          );
        }}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>✅</Text>
            <Text style={styles.emptyText}>Aucune alerte</Text>
            <Text style={styles.emptySub}>Tous vos patients sont en bonne santé.</Text>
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
  item: { borderRadius: Radius.lg, padding: Spacing.md, borderWidth: 1 },
  itemCritical: { backgroundColor: Colors.criticalBg, borderColor: Colors.critical },
  itemWarning: { backgroundColor: Colors.warningBg, borderColor: Colors.warning },
  itemHeader: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start', marginBottom: Spacing.sm },
  icon: { fontSize: 22 },
  itemMeta: { flex: 1 },
  itemType: { fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.extrabold, letterSpacing: 0.5 },
  criticalText: { color: Colors.critical },
  warningText: { color: Colors.warning },
  patientName: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 2 },
  itemDate: { fontSize: Fonts.sizes.xs, color: Colors.textMuted },
  message: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, lineHeight: 20 },
  score: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginTop: 6 },
  empty: { alignItems: 'center', paddingTop: Spacing.xxl },
  emptyIcon: { fontSize: 48, marginBottom: Spacing.md },
  emptyText: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  emptySub: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 4 },
});
