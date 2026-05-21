import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, TextInput,
  ScrollView, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { doctorApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

const RISK_COLORS: Record<string, string> = {
  LOW: Colors.riskLow, MEDIUM: Colors.riskMedium,
  HIGH: Colors.riskHigh, CRITICAL: Colors.riskCritical,
};
const RISK_LABELS: Record<string, string> = {
  LOW: 'Faible', MEDIUM: 'Modéré', HIGH: 'Élevé', CRITICAL: 'Critique',
};

function PrescriptionModal({ patient, visible, onClose }: { patient: any; visible: boolean; onClose: () => void }) {
  const [medication, setMedication] = useState('');
  const [dosage, setDosage] = useState('');
  const [instructions, setInstructions] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!medication || !dosage) {
      Alert.alert('Erreur', 'Veuillez remplir médicament et dosage.');
      return;
    }
    setLoading(true);
    try {
      await doctorApi.addPrescription(patient.id, { medication, dosage, instructions });
      Alert.alert('Succès', `Prescription ajoutée pour ${patient.name}.`);
      setMedication(''); setDosage(''); setInstructions('');
      onClose();
    } catch {
      Alert.alert('Erreur', 'Impossible d\'ajouter la prescription.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={modal.container}>
          <View style={modal.header}>
            <Text style={modal.title}>Ajouter une prescription</Text>
            <TouchableOpacity onPress={onClose}><Text style={modal.close}>✕</Text></TouchableOpacity>
          </View>
          <Text style={modal.patientLabel}>Patient: <Text style={modal.patientName}>{patient?.name}</Text></Text>

          <ScrollView contentContainerStyle={{ gap: Spacing.md }}>
            <View>
              <Text style={modal.label}>Médicament *</Text>
              <TextInput style={modal.input} placeholder="Ex: Paracétamol" placeholderTextColor={Colors.textMuted} value={medication} onChangeText={setMedication} />
            </View>
            <View>
              <Text style={modal.label}>Dosage *</Text>
              <TextInput style={modal.input} placeholder="Ex: 500mg, 3x par jour" placeholderTextColor={Colors.textMuted} value={dosage} onChangeText={setDosage} />
            </View>
            <View>
              <Text style={modal.label}>Instructions</Text>
              <TextInput style={[modal.input, { minHeight: 80 }]} placeholder="Ex: À prendre avec les repas..." placeholderTextColor={Colors.textMuted} value={instructions} onChangeText={setInstructions} multiline textAlignVertical="top" />
            </View>

            <TouchableOpacity style={modal.btn} onPress={handleSubmit} disabled={loading} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color={Colors.white} /> : <Text style={modal.btnText}>✓ Enregistrer la prescription</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const modal = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg, padding: Spacing.lg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  title: { fontSize: Fonts.sizes.xl, fontWeight: Fonts.weights.bold, color: Colors.textPrimary },
  close: { fontSize: 20, color: Colors.textMuted, padding: 4 },
  patientLabel: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  patientName: { color: Colors.accent, fontWeight: Fonts.weights.semibold },
  label: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.xs },
  input: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 14, color: Colors.textPrimary, fontSize: Fonts.sizes.md,
  },
  btn: {
    backgroundColor: Colors.accent, borderRadius: Radius.md, paddingVertical: 15, alignItems: 'center',
    shadowColor: Colors.accent, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5,
  },
  btnText: { color: Colors.white, fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold },
});

function PatientCard({ patient, onPressPrescription }: { patient: any; onPressPrescription: (p: any) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [dossier, setDossier] = useState<any>(null);
  const [loadingDossier, setLoadingDossier] = useState(false);

  const loadDossier = async () => {
    if (dossier) return;
    setLoadingDossier(true);
    try {
      const res = await doctorApi.getPatientDossier(patient.id);
      setDossier(res.data);
    } catch {} finally {
      setLoadingDossier(false);
    }
  };

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    if (next) loadDossier();
  };

  return (
    <View style={card.container}>
      <TouchableOpacity onPress={toggle} activeOpacity={0.85}>
        <View style={card.header}>
          <View style={card.avatar}>
            <Text style={card.avatarText}>{patient.name?.[0]?.toUpperCase() ?? '?'}</Text>
          </View>
          <View style={card.info}>
            <Text style={card.name}>{patient.name}</Text>
            <Text style={card.email}>{patient.email}</Text>
          </View>
          <Text style={card.chevron}>{expanded ? '▲' : '▼'}</Text>
        </View>
      </TouchableOpacity>

      {expanded && (
        <View style={card.body}>
          {loadingDossier ? (
            <ActivityIndicator color={Colors.accent} size="small" />
          ) : dossier ? (
            <>
              {/* Symptoms history */}
              <Text style={card.sectionTitle}>Historique ({dossier.symptoms?.length ?? 0} entrées)</Text>
              {(dossier.symptoms ?? []).slice(0, 3).map((s: any) => (
                <View key={s.id} style={card.symptomRow}>
                  <Text style={card.symptomDate}>
                    {new Date(s.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                  </Text>
                  <Text style={card.symptomDesc} numberOfLines={1}>{s.description}</Text>
                  {s.nlp_analysis && (
                    <View style={[card.riskBadge, { backgroundColor: (RISK_COLORS[s.nlp_analysis.risk_level] ?? Colors.textMuted) + '22' }]}>
                      <Text style={[card.riskLabel, { color: RISK_COLORS[s.nlp_analysis.risk_level] ?? Colors.textMuted }]}>
                        {RISK_LABELS[s.nlp_analysis.risk_level] ?? s.nlp_analysis.risk_level}
                      </Text>
                    </View>
                  )}
                </View>
              ))}

              {/* Prescriptions */}
              {dossier.prescriptions?.length > 0 && (
                <>
                  <Text style={[card.sectionTitle, { marginTop: Spacing.sm }]}>Prescriptions</Text>
                  {dossier.prescriptions.map((p: any) => (
                    <View key={p.id} style={card.prescRow}>
                      <Text style={card.prescMed}>💊 {p.medication}</Text>
                      <Text style={card.prescDosage}>{p.dosage}</Text>
                    </View>
                  ))}
                </>
              )}

              <TouchableOpacity
                style={card.prescBtn}
                onPress={() => onPressPrescription(patient)}
                activeOpacity={0.85}
              >
                <Text style={card.prescBtnText}>+ Ajouter une prescription</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      )}
    </View>
  );
}

const card = StyleSheet.create({
  container: { backgroundColor: Colors.bgCard, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden', marginBottom: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.accentBg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.accent },
  avatarText: { color: Colors.accent, fontWeight: Fonts.weights.bold, fontSize: Fonts.sizes.lg },
  info: { flex: 1 },
  name: { fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  email: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, marginTop: 2 },
  chevron: { color: Colors.textMuted, fontSize: 12 },
  body: { borderTopWidth: 1, borderTopColor: Colors.border, padding: Spacing.md },
  sectionTitle: { fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.bold, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.sm },
  symptomRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: 6, flexWrap: 'wrap' },
  symptomDate: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, minWidth: 60 },
  symptomDesc: { flex: 1, fontSize: Fonts.sizes.xs, color: Colors.textSecondary },
  riskBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: Radius.full },
  riskLabel: { fontSize: 10, fontWeight: Fonts.weights.bold },
  prescRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  prescMed: { fontSize: Fonts.sizes.sm, color: Colors.textPrimary },
  prescDosage: { fontSize: Fonts.sizes.xs, color: Colors.textMuted },
  prescBtn: {
    marginTop: Spacing.md, borderRadius: Radius.md, paddingVertical: 10, alignItems: 'center',
    backgroundColor: Colors.accentBg, borderWidth: 1, borderColor: Colors.accent,
  },
  prescBtnText: { color: Colors.accent, fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.semibold },
});

export default function PatientsScreen() {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [prescTarget, setPrescTarget] = useState<any>(null);

  const load = useCallback(async () => {
    try {
      const res = await doctorApi.getPatients();
      setPatients(res.data);
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  if (loading) return <View style={styles.loader}><ActivityIndicator color={Colors.accent} size="large" /></View>;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Mes patients</Text>
        <Text style={styles.subtitle}>{patients.length} patient{patients.length !== 1 ? 's' : ''} enregistré{patients.length !== 1 ? 's' : ''}</Text>
      </View>

      <FlatList
        data={patients}
        keyExtractor={item => String(item.id)}
        renderItem={({ item }) => <PatientCard patient={item} onPressPrescription={setPrescTarget} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>👥</Text>
            <Text style={styles.emptyText}>Aucun patient</Text>
            <Text style={styles.emptySub}>Vos patients apparaîtront ici une fois inscrits.</Text>
          </View>
        }
      />

      {prescTarget && (
        <PrescriptionModal
          patient={prescTarget}
          visible={!!prescTarget}
          onClose={() => setPrescTarget(null)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  loader: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center' },
  headerSection: { padding: Spacing.lg, paddingBottom: Spacing.sm },
  title: { fontSize: Fonts.sizes.xxl, fontWeight: Fonts.weights.bold, color: Colors.textPrimary },
  subtitle: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 2 },
  list: { padding: Spacing.lg, paddingTop: Spacing.sm },
  empty: { alignItems: 'center', paddingTop: Spacing.xxl },
  emptyIcon: { fontSize: 48, marginBottom: Spacing.md },
  emptyText: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  emptySub: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 4 },
});
