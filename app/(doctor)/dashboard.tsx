import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet,
  TouchableOpacity, RefreshControl, Image, Animated
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { doctorApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';
import AnimatedCard from '@/components/AnimatedCard';
import PulseButton from '@/components/PulseButton';

export default function DoctorDashboard() {
  const { user, logout } = useAuth();
  const [patients, setPatients] = useState<any[]>([]);
  const [criticalAlerts, setCriticalAlerts] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const animValues = React.useRef([...Array(5)].map(() => new Animated.Value(0))).current;

  const load = async () => {
    try {
      const [pRes, aRes] = await Promise.all([
        doctorApi.getPatients(),
        doctorApi.getCriticalAlerts(),
      ]);
      setPatients(pRes.data);
      setCriticalAlerts(aRes.data.filter((a: any) => a.type === 'CRITICAL' && !a.is_read));
    } catch {}
  };

  useEffect(() => {
    load();
    Animated.stagger(100, animValues.map(anim =>
      Animated.spring(anim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 12,
        bounciness: 5,
      })
    )).start();
  }, []);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        {/* Header */}
        <Animated.View style={[styles.header, getAnimatedStyle(0)]}>
          <View style={styles.profileSection}>
            <Image 
              source={{ uri: `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'Dr')}&background=4CAF50&color=fff&size=120&rounded=true&bold=true` }} 
              style={styles.profilePhoto} 
            />
            <View>
              <Text style={styles.greeting}>Tableau de bord</Text>
              <Text style={styles.userName}>Dr. {user?.name}</Text>
              <Text style={styles.userEmail}>{user?.email}</Text>
            </View>
          </View>
          <AnimatedCard style={styles.logoutBtn} onPress={logout}>
            <Text style={styles.logoutText}>Déconnexion</Text>
          </AnimatedCard>
        </Animated.View>

        {/* Critical alert banner */}
        {criticalAlerts.length > 0 && (
          <Animated.View style={getAnimatedStyle(1)}>
            <AnimatedCard
              style={styles.criticalBanner}
              onPress={() => router.push('/(doctor)/alerts')}
            >
              <Text style={styles.bannerIcon}>🚨</Text>
              <Text style={styles.bannerText}>
                {criticalAlerts.length} alerte{criticalAlerts.length > 1 ? 's' : ''} critique{criticalAlerts.length > 1 ? 's' : ''} — Action requise
              </Text>
              <Text style={styles.bannerArrow}>→</Text>
            </AnimatedCard>
          </Animated.View>
        )}

        {/* Stats */}
        <Animated.View style={[styles.statsRow, getAnimatedStyle(2)]}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{patients.length}</Text>
            <Text style={styles.statLabel}>Patients</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, criticalAlerts.length > 0 && { color: Colors.critical }]}>
              {criticalAlerts.length}
            </Text>
            <Text style={styles.statLabel}>Alertes critiques</Text>
          </View>
        </Animated.View>

        {/* Quick actions */}
        <Animated.View style={getAnimatedStyle(3)}>
          <Text style={styles.sectionTitle}>Actions rapides</Text>
          <View style={styles.actionsRow}>
            <AnimatedCard
              style={styles.actionCard}
              onPress={() => router.push('/(doctor)/patients')}
            >
              <Text style={styles.actionEmoji}>👥</Text>
              <Text style={styles.actionText}>Voir mes patients</Text>
            </AnimatedCard>
            <PulseButton
              style={[styles.actionCard, styles.actionCardAlert]}
              onPress={() => router.push('/(doctor)/alerts')}
            >
              <Text style={styles.actionEmoji}>🚨</Text>
              <Text style={styles.actionText}>Alertes critiques</Text>
            </PulseButton>
          </View>
        </Animated.View>

        {/* Recent patients */}
        {patients.length > 0 && (
          <Animated.View style={[styles.section, getAnimatedStyle(4)]}>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Patients récents</Text>
              <TouchableOpacity onPress={() => router.push('/(doctor)/patients')}>
                <Text style={styles.seeAll}>Voir tout →</Text>
              </TouchableOpacity>
            </View>
            {patients.slice(0, 3).map((p: any) => (
              <AnimatedCard
                key={p.id}
                style={styles.patientRow}
                onPress={() => router.push({ pathname: '/(doctor)/patients', params: { pid: p.id } })}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{p.name?.[0]?.toUpperCase() ?? '?'}</Text>
                </View>
                <View style={styles.patientInfo}>
                  <Text style={styles.patientName}>{p.name}</Text>
                  <Text style={styles.patientEmail}>{p.email}</Text>
                </View>
                <Text style={styles.patientArrow}>›</Text>
              </AnimatedCard>
            ))}
          </Animated.View>
        )}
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
  criticalBanner: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.criticalBg, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.critical,
    padding: Spacing.md, marginBottom: Spacing.md,
  },
  bannerIcon: { fontSize: 20 },
  bannerText: { flex: 1, color: Colors.critical, fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.bold },
  bannerArrow: { color: Colors.critical, fontWeight: Fonts.weights.bold },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  statCard: {
    flex: 1, backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, alignItems: 'center',
  },
  statNumber: { fontSize: Fonts.sizes.xxxl, fontWeight: Fonts.weights.extrabold, color: Colors.accent },
  statLabel: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginTop: 2 },
  sectionTitle: { fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary, marginBottom: Spacing.sm },
  actionsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.lg },
  actionCard: {
    flex: 1, backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, alignItems: 'center', gap: Spacing.xs,
    borderWidth: 1, borderColor: Colors.border,
  },
  actionCardAlert: { borderColor: Colors.critical, backgroundColor: Colors.criticalBg },
  actionEmoji: { fontSize: 28 },
  actionText: { fontSize: Fonts.sizes.xs, color: Colors.textSecondary, fontWeight: Fonts.weights.medium, textAlign: 'center' },
  section: { marginBottom: Spacing.md },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  seeAll: { color: Colors.accent, fontSize: Fonts.sizes.sm },
  patientRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm,
    borderWidth: 1, borderColor: Colors.border,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: Colors.accentBg, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.accent,
  },
  avatarText: { color: Colors.accent, fontWeight: Fonts.weights.bold, fontSize: Fonts.sizes.lg },
  patientInfo: { flex: 1 },
  patientName: { fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  patientEmail: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginTop: 2 },
  patientArrow: { fontSize: 20, color: Colors.textMuted },
});
