import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
  Alert,
} from 'react-native';
import { symptomsApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

const QUICK_SYMPTOMS = [
  'Mal de tête', 'Fièvre', 'Toux', 'Fatigue', 'Douleurs musculaires',
  'Essoufflement', 'Nausées', 'Maux de gorge', 'Vertiges', 'Douleurs thoraciques',
];

function RiskGauge({ score, level }: { score: number; level: string }) {
  const pct = Math.round(score * 100);
  const color = level === 'LOW' ? Colors.riskLow
    : level === 'MEDIUM' ? Colors.riskMedium
    : level === 'HIGH' ? Colors.riskHigh : Colors.riskCritical;

  const labelMap: Record<string, string> = {
    LOW: 'Risque Faible', MEDIUM: 'Risque Modéré',
    HIGH: 'Risque Élevé', CRITICAL: 'Risque Critique',
  };

  return (
    <View style={gauge.container}>
      <View style={gauge.header}>
        <Text style={gauge.title}>Résultat de l'analyse</Text>
        <View style={[gauge.badge, { backgroundColor: color + '22' }]}>
          <Text style={[gauge.badgeText, { color }]}>{labelMap[level] || level}</Text>
        </View>
      </View>
      <View style={gauge.barBg}>
        <View style={[gauge.barFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={[gauge.pct, { color }]}>{pct}% de risque</Text>
    </View>
  );
}

const gauge = StyleSheet.create({
  container: { backgroundColor: Colors.bgElevated, borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  title: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full },
  badgeText: { fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.bold },
  barBg: { height: 10, backgroundColor: Colors.border, borderRadius: Radius.full, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: Radius.full },
  pct: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.bold, marginTop: 6, textAlign: 'right' },
});

export default function SymptomsScreen() {
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handleSubmit = async () => {
    if (!description.trim() || description.trim().length < 10) {
      Alert.alert('Description trop courte', 'Veuillez décrire vos symptômes en au moins 10 caractères.');
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await symptomsApi.submit(description.trim());
      setResult(res.data);
    } catch (err: any) {
      Alert.alert('Erreur', err?.response?.data?.detail || 'Impossible d\'analyser les symptômes. Vérifiez que le serveur est démarré.');
    } finally {
      setLoading(false);
    }
  };

  const addQuickSymptom = (s: string) => {
    setDescription(prev => prev ? `${prev}, ${s.toLowerCase()}` : s.toLowerCase());
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Décrire mes symptômes</Text>
            <Text style={styles.subtitle}>Notre IA analyse votre description en français</Text>
          </View>

          {/* Quick symptoms */}
          <Text style={styles.sectionLabel}>Symptômes courants</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={{ gap: 8 }}>
            {QUICK_SYMPTOMS.map(s => (
              <TouchableOpacity key={s} style={styles.chip} onPress={() => addQuickSymptom(s)} activeOpacity={0.75}>
                <Text style={styles.chipText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Text input */}
          <Text style={styles.sectionLabel}>Description détaillée *</Text>
          <TextInput
            style={styles.textArea}
            placeholder="Ex: J'ai mal à la tête depuis 3 jours, avec de la fièvre à 38.5°C et une grande fatigue..."
            placeholderTextColor={Colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{description.length} caractère{description.length !== 1 ? 's' : ''}</Text>

          {/* Submit button */}
          <TouchableOpacity
            style={[styles.submitBtn, loading && styles.submitDisabled]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={Colors.white} size="small" />
                <Text style={styles.submitText}>Analyse en cours...</Text>
              </View>
            ) : (
              <Text style={styles.submitText}>🔍 Analyser mes symptômes</Text>
            )}
          </TouchableOpacity>

          {/* Results */}
          {result && (
            <View style={styles.resultSection}>
              <Text style={styles.sectionLabel}>Résultats</Text>

              <RiskGauge
                score={result.nlp_analysis?.risk_score ?? 0}
                level={result.nlp_analysis?.risk_level ?? 'LOW'}
              />

              {/* Diagnoses */}
              {result.nlp_analysis?.diagnoses?.length > 0 && (
                <View style={styles.entitiesCard}>
                  <Text style={styles.entitiesTitle}>Diagnostics possibles</Text>
                  {result.nlp_analysis.diagnoses.map((d: any, i: number) => (
                    <View key={i} style={styles.entityRow}>
                      <View style={styles.entityType}>
                        <Text style={styles.entityTypeText}>{d.probability}%</Text>
                      </View>
                      <Text style={styles.entityValue}>{d.disease}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Extracted entities */}
              {result.nlp_analysis?.entities?.length > 0 && (
                <View style={styles.entitiesCard}>
                  <Text style={styles.entitiesTitle}>Entités détectées</Text>
                  {result.nlp_analysis.entities.map((e: any, i: number) => (
                    <View key={i} style={styles.entityRow}>
                      <View style={styles.entityType}>
                        <Text style={styles.entityTypeText}>{e.label}</Text>
                      </View>
                      <Text style={styles.entityValue}>{e.text}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Alert message */}
              {result.alert && (
                <View style={[styles.alertBox, result.alert.type === 'CRITICAL' ? styles.alertCritical : styles.alertWarning]}>
                  <Text style={styles.alertBoxIcon}>
                    {result.alert.type === 'CRITICAL' ? '🚨' : '⚠️'}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.alertBoxTitle, result.alert.type === 'CRITICAL' ? styles.criticalText : styles.warningText]}>
                      {result.alert.type === 'CRITICAL' ? 'Alerte Critique' : 'Rappel de santé'}
                    </Text>
                    <Text style={styles.alertBoxMsg}>{result.alert.message}</Text>
                  </View>
                </View>
              )}

              {/* New entry button */}
              <TouchableOpacity
                style={styles.newBtn}
                onPress={() => { setDescription(''); setResult(null); }}
                activeOpacity={0.75}
              >
                <Text style={styles.newBtnText}>+ Nouvelle entrée</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: Spacing.lg, paddingBottom: Spacing.xxl },
  header: { marginBottom: Spacing.lg },
  title: { fontSize: Fonts.sizes.xxl, fontWeight: Fonts.weights.bold, color: Colors.textPrimary },
  subtitle: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 4 },
  sectionLabel: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.semibold, color: Colors.textSecondary, marginBottom: Spacing.sm },
  chips: { marginBottom: Spacing.lg },
  chip: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.full,
    paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: Colors.border,
  },
  chipText: { color: Colors.primary, fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.medium },
  textArea: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.border,
    padding: Spacing.md, color: Colors.textPrimary,
    fontSize: Fonts.sizes.sm, lineHeight: 22, minHeight: 140,
    marginBottom: 4,
  },
  charCount: { fontSize: Fonts.sizes.xs, color: Colors.textMuted, textAlign: 'right', marginBottom: Spacing.md },
  submitBtn: {
    backgroundColor: Colors.primary, borderRadius: Radius.md,
    paddingVertical: 15, alignItems: 'center',
    shadowColor: Colors.primary, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6,
    marginBottom: Spacing.lg,
  },
  submitDisabled: { opacity: 0.6 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  submitText: { color: Colors.white, fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold },
  resultSection: { marginTop: Spacing.sm },
  entitiesCard: {
    backgroundColor: Colors.bgElevated, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
  },
  entitiesTitle: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary, marginBottom: Spacing.sm },
  entityRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: 6 },
  entityType: { backgroundColor: 'rgba(20,184,166,0.15)', borderRadius: Radius.sm, paddingHorizontal: 8, paddingVertical: 3 },
  entityTypeText: { color: Colors.primary, fontSize: Fonts.sizes.xs, fontWeight: Fonts.weights.bold },
  entityValue: { color: Colors.textSecondary, fontSize: Fonts.sizes.sm },
  alertBox: {
    flexDirection: 'row', gap: Spacing.sm,
    borderRadius: Radius.md, padding: Spacing.md,
    borderWidth: 1, marginBottom: Spacing.md,
  },
  alertCritical: { backgroundColor: Colors.criticalBg, borderColor: Colors.critical },
  alertWarning: { backgroundColor: Colors.warningBg, borderColor: Colors.warning },
  alertBoxIcon: { fontSize: 22 },
  alertBoxTitle: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.bold, marginBottom: 4 },
  criticalText: { color: Colors.critical },
  warningText: { color: Colors.warning },
  alertBoxMsg: { color: Colors.textSecondary, fontSize: Fonts.sizes.sm, lineHeight: 18 },
  newBtn: {
    borderRadius: Radius.md, paddingVertical: 13, alignItems: 'center',
    borderWidth: 1, borderColor: Colors.border,
  },
  newBtnText: { color: Colors.primary, fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.medium },
});
