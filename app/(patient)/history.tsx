import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  ActivityIndicator, RefreshControl, TouchableOpacity,
} from 'react-native';
import { symptomsApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

function getRiskColor(level: string) {
  switch (level?.toUpperCase()) {
    case 'LOW': return Colors.riskLow;
    case 'MEDIUM': return Colors.riskMedium;
    case 'HIGH': return Colors.riskHigh;
    case 'CRITICAL': return Colors.riskCritical;
    default: return Colors.textMuted;
  }
}

const RISK_LABELS: Record<string, string> = {
  LOW: 'Faible', MEDIUM: 'Modéré', HIGH: 'Élevé', CRITICAL: 'Critique',
};

function HistoryItem({ item }: { item: any }) {
  const [expanded, setExpanded] = useState(false);
  const risk = item.nlp_analysis;
  const riskColor = risk ? getRiskColor(risk.risk_level) : Colors.textMuted;

  return (
    <TouchableOpacity
      style={styles.item}
      onPress={() => setExpanded(e => !e)}
      activeOpacity={0.85}
    >
      <View style={styles.itemHeader}>
        <View style={styles.itemDateRow}>
          <Text style={styles.itemDate}>
            {new Date(item.created_at).toLocaleDateString('fr-FR', {
              weekday: 'short', day: 'numeric', month: 'long',
            })}
          </Text>
          <Text style={styles.itemTime}>
            {new Date(item.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
        {risk && (
          <View style={[styles.riskPill, { backgroundColor: riskColor + '22' }]}>
            <View style={[styles.riskDot, { backgroundColor: riskColor }]} />
            <Text style={[styles.riskText, { color: riskColor }]}>
              {RISK_LABELS[risk.risk_level?.toUpperCase()] || risk.risk_level}
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.desc} numberOfLines={expanded ? undefined : 2}>
        {item.description}
      </Text>

      {expanded && risk && (
        <View style={styles.detail}>
          <View style={styles.barBg}>
            <View style={[styles.barFill, { width: `${Math.round(risk.risk_score * 100)}%`, backgroundColor: riskColor }]} />
          </View>
          <Text style={[styles.pct, { color: riskColor }]}>{Math.round(risk.risk_score * 100)}%</Text>

          {risk.entities?.length > 0 && (
            <View style={styles.entities}>
              {risk.entities.map((e: any, i: number) => (
                <View key={i} style={styles.entityBadge}>
                  <Text style={styles.entityBadgeText}>{e.text} ({e.label})</Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <Text style={styles.expandHint}>{expanded ? '▲ Réduire' : '▼ Voir détails'}</Text>
    </TouchableOpacity>
  );
}

export default function HistoryScreen() {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await symptomsApi.getHistory();
      setEntries(res.data);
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

  if (loading) return (
    <View style={styles.loader}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Historique médical</Text>
        <Text style={styles.subtitle}>{entries.length} entrée{entries.length !== 1 ? 's' : ''}</Text>
      </View>
      <FlatList
        data={entries}
        keyExtractor={item => String(item.id)}
        renderItem={({ item }) => <HistoryItem item={item} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyText}>Aucune entrée pour l'instant.</Text>
            <Text style={styles.emptySubtext}>Décrivez vos symptômes pour commencer.</Text>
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
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border,
  },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  itemDateRow: {},
  itemDate: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary, textTransform: 'capitalize' },
  itemTime: { fontSize: Fonts.sizes.xs, color: Colors.textMuted },
  riskPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  riskDot: { width: 6, height: 6, borderRadius: 3 },
  riskText: { fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.bold },
  desc: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, lineHeight: 20 },
  detail: { marginTop: Spacing.sm },
  barBg: { height: 6, backgroundColor: Colors.bgElevated, borderRadius: 3, overflow: 'hidden', marginBottom: 4 },
  barFill: { height: 6, borderRadius: 3 },
  pct: { fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.bold, textAlign: 'right', marginBottom: Spacing.sm },
  entities: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  entityBadge: { backgroundColor: 'rgba(20,184,166,0.1)', borderRadius: Radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  entityBadgeText: { color: Colors.primary, fontSize: Fonts.sizes.xs },
  expandHint: { fontSize: Fonts.sizes.xs, color: Colors.primary, marginTop: Spacing.sm, textAlign: 'center' },
  empty: { alignItems: 'center', paddingTop: Spacing.xxl },
  emptyIcon: { fontSize: 48, marginBottom: Spacing.md },
  emptyText: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  emptySubtext: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 4 },
});
