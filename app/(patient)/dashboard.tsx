import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, RefreshControl, Image, Animated
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { alertsApi, symptomsApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';
import AnimatedCard from '@/components/AnimatedCard';
import PulseButton from '@/components/PulseButton';

function getRiskColor(level: string) {
  switch (level?.toUpperCase()) {
    case 'LOW': return Colors.riskLow;
    case 'MEDIUM': return Colors.riskMedium;
    case 'HIGH': return Colors.riskHigh;
    case 'CRITICAL': return Colors.riskCritical;
    default: return Colors.textMuted;
  }
}

function getRiskLabel(level: string) {
  switch (level?.toUpperCase()) {
    case 'LOW': return 'Faible';
    case 'MEDIUM': return 'Modéré';
    case 'HIGH': return 'Élevé';
    case 'CRITICAL': return 'Critique';
    default: return 'Inconnu';
  }
}

export default function PatientDashboard() {
  const { user, logout } = useAuth();
  const [recentEntry, setRecentEntry] = useState<any>(null);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // Staggered animation values
  const animValues = useRef([...Array(6)].map(() => new Animated.Value(0))).current;

  const fetchData = async () => {
    try {
      const [histRes, alertRes] = await Promise.all([
        symptomsApi.getHistory(),
        alertsApi.getMyAlerts(),
      ]);
      if (histRes.data.length > 0) setRecentEntry(histRes.data[0]);
      const unread = alertRes.data.filter((a: any) => !a.is_read).length;
      setUnreadAlerts(unread);
    } catch {}
  };

  useEffect(() => {
    fetchData();
    // Start entrance animations
    Animated.stagger(100, animValues.map(anim =>
      Animated.spring(anim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 12,
        bounciness: 5,
      })
    )).start();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir';

  const getAnimatedStyle = (index: number) => ({
    opacity: animValues[index],
    transform: [{
      translateY: animValues[index].interpolate({
        inputRange: [0, 1],
        outputRange: [30, 0]
      })
    }]
  });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
      >
        {/* Header */}
        <Animated.View style={[styles.header, getAnimatedStyle(0)]}>
          <View style={styles.profileSection}>
            <Image 
              source={{ uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'P')}&background=0A84FF&color=fff&size=120&rounded=true&bold=true` }} 
              style={styles.profilePhoto} 
            />
            <View>
              <Text style={styles.greeting}>{greeting},</Text>
              <Text style={styles.userName}>{user?.name}</Text>
              <Text style={styles.userEmail}>{user?.email}</Text>
            </View>
          </View>
          <AnimatedCard style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Déconnexion</Text>
          </AnimatedCard>
        </Animated.View>

        {/* Alert Banner */}
        {unreadAlerts > 0 && (
          <Animated.View style={getAnimatedStyle(1)}>
            <AnimatedCard
              style={styles.alertBanner}
              onPress={() => router.push('/(patient)/alerts')}
            >
              <Text style={styles.alertBannerIcon}>🔔</Text>
              <Text style={styles.alertBannerText}>
                {unreadAlerts} alerte{unreadAlerts > 1 ? 's' : ''} non lue{unreadAlerts > 1 ? 's' : ''}
              </Text>
              <Text style={styles.alertBannerArrow}>→</Text>
            </AnimatedCard>
          </Animated.View>
        )}

        {/* Quick Action */}
        <Animated.View style={getAnimatedStyle(2)}>
          <PulseButton
            style={styles.ctaCard}
            onPress={() => router.push('/(patient)/symptoms')}
          >
            <View style={styles.ctaContent}>
              <Text style={styles.ctaEmoji}>🩺</Text>
              <View style={styles.ctaText}>
                <Text style={styles.ctaTitle}>Décrire mes symptômes</Text>
                <Text style={styles.ctaSubtitle}>Analyse IA en temps réel</Text>
              </View>
            </View>
            <Text style={styles.ctaArrow}>→</Text>
          </PulseButton>
        </Animated.View>

        {/* Stats row */}
        <Animated.View style={[styles.statsRow, getAnimatedStyle(3)]}>
          <AnimatedCard
            style={styles.statCard}
            onPress={() => router.push('/(patient)/history')}
          >
            <Text style={styles.statEmoji}>📋</Text>
            <Text style={styles.statLabel}>Historique</Text>
            <Text style={styles.statSub}>Mes entrées</Text>
          </AnimatedCard>
          <AnimatedCard
            style={styles.statCard}
            onPress={() => router.push('/(patient)/alerts')}
          >
            <Text style={styles.statEmoji}>🔔</Text>
            <Text style={styles.statLabel}>Alertes</Text>
            {unreadAlerts > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{unreadAlerts}</Text>
              </View>
            )}
          </AnimatedCard>
        </Animated.View>

        {/* Recent entry */}
        {recentEntry && (
          <Animated.View style={[styles.section, getAnimatedStyle(4)]}>
            <Text style={styles.sectionTitle}>Dernière analyse</Text>
            <AnimatedCard style={styles.entryCard} onPress={() => router.push('/(patient)/history')}>
              <Text style={styles.entryDate}>
                {new Date(recentEntry.created_at).toLocaleDateString('fr-FR', {
                  day: 'numeric', month: 'long', year: 'numeric',
                })}
              </Text>
              <Text style={styles.entryDescription} numberOfLines={2}>
                {recentEntry.description}
              </Text>
              {recentEntry.nlp_analysis && (
                <View style={styles.riskRow}>
                  <View style={[styles.riskBadge, { backgroundColor: getRiskColor(recentEntry.nlp_analysis.risk_level) + '22' }]}>
                    <View style={[styles.riskDot, { backgroundColor: getRiskColor(recentEntry.nlp_analysis.risk_level) }]} />
                    <Text style={[styles.riskLabel, { color: getRiskColor(recentEntry.nlp_analysis.risk_level) }]}>
                      Risque {getRiskLabel(recentEntry.nlp_analysis.risk_level)}
                    </Text>
                  </View>
                  <Text style={styles.riskScore}>
                    {Math.round(recentEntry.nlp_analysis.risk_score * 100)}%
                  </Text>
                </View>
              )}
            </AnimatedCard>
          </Animated.View>
        )}

        {/* Info card */}
        <Animated.View style={[styles.infoCard, getAnimatedStyle(5)]}>
          <Text style={styles.infoIcon}>ℹ️</Text>
          <Text style={styles.infoText}>
            Décrivez vos symptômes en français pour une analyse médicale personnalisée par notre IA.
          </Text>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: Spacing.lg },
  profileSection: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  profilePhoto: { width: 50, height: 50, borderRadius: 25 },
  greeting: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary },
  userName: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.bold, color: Colors.textPrimary },
  userEmail: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginTop: 2 },
  logoutBtn: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: Colors.bgElevated, borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.border },
  logoutText: { color: Colors.textSecondary, fontSize: Fonts.sizes.xs },
  alertBanner: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.criticalBg, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.critical,
    padding: Spacing.md, marginBottom: Spacing.md,
  },
  alertBannerIcon: { fontSize: 18 },
  alertBannerText: { flex: 1, color: Colors.critical, fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.semibold },
  alertBannerArrow: { color: Colors.critical, fontWeight: Fonts.weights.bold },
  ctaCard: {
    backgroundColor: Colors.primary, borderRadius: Radius.xl,
    padding: Spacing.lg, marginBottom: Spacing.md,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    shadowColor: Colors.primary, shadowOpacity: 0.3, shadowRadius: 16, elevation: 8,
  },
  ctaContent: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  ctaEmoji: { fontSize: 32 },
  ctaText: {},
  ctaTitle: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.bold, color: Colors.white },
  ctaSubtitle: { fontSize: Fonts.sizes.sm, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  ctaArrow: { fontSize: 22, color: Colors.white, fontWeight: Fonts.weights.bold },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  statCard: {
    flex: 1, backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center', gap: 4,
  },
  statEmoji: { fontSize: 28 },
  statLabel: { fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  statSub: { fontSize: Fonts.sizes.xs, color: Colors.textMuted },
  badge: {
    backgroundColor: Colors.critical, borderRadius: Radius.full,
    paddingHorizontal: 8, paddingVertical: 2, marginTop: 2,
  },
  badgeText: { color: Colors.white, fontSize: 10, fontWeight: Fonts.weights.bold },
  section: { marginBottom: Spacing.md },
  sectionTitle: { fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary, marginBottom: Spacing.sm },
  entryCard: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border,
  },
  entryDate: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginBottom: 4 },
  entryDescription: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  riskRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  riskBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  riskDot: { width: 6, height: 6, borderRadius: 3 },
  riskLabel: { fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.semibold },
  riskScore: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.bold, color: Colors.textSecondary },
  infoCard: {
    flexDirection: 'row', gap: Spacing.sm,
    backgroundColor: Colors.bgElevated, borderRadius: Radius.md,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border,
  },
  infoIcon: { fontSize: 18 },
  infoText: { flex: 1, fontSize: Fonts.sizes.sm, color: Colors.textSecondary, lineHeight: 20 },
});
