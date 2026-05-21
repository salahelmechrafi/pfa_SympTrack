import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Image,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';

type Role = 'patient' | 'doctor';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('patient');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    if (!name || !email || !password) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Erreur', 'Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password, role);
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Erreur lors de la création du compte.';
      Alert.alert('Erreur', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Back button */}
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()} activeOpacity={0.7}>
          <Text style={styles.backText}>← Retour</Text>
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.header}>
          <Image 
            source={require('../../assets/SympTrack.png')} 
            style={styles.logoImage} 
            resizeMode="contain" 
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Créer un compte</Text>
          <Text style={styles.subtitle}>Rejoignez SympTrack dès aujourd'hui</Text>

          {/* Role selector */}
          <Text style={styles.label}>Je suis</Text>
          <View style={styles.roleRow}>
            <TouchableOpacity
              style={[styles.roleBtn, role === 'patient' && styles.roleBtnActive]}
              onPress={() => setRole('patient')}
              activeOpacity={0.8}
            >
              <Text style={styles.roleEmoji}>🧑‍⚕️</Text>
              <Text style={[styles.roleText, role === 'patient' && styles.roleTextActive]}>Patient</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleBtn, role === 'doctor' && styles.roleBtnActiveDoctor]}
              onPress={() => setRole('doctor')}
              activeOpacity={0.8}
            >
              <Text style={styles.roleEmoji}>👨‍⚕️</Text>
              <Text style={[styles.roleText, role === 'doctor' && styles.roleTextActiveDoctor]}>Médecin</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nom complet</Text>
            <TextInput
              style={styles.input}
              placeholder="Prénom Nom"
              placeholderTextColor={Colors.textMuted}
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Adresse e-mail</Text>
            <TextInput
              style={styles.input}
              placeholder="vous@exemple.com"
              placeholderTextColor={Colors.textMuted}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Mot de passe</Text>
            <TextInput
              style={styles.input}
              placeholder="Min. 6 caractères"
              placeholderTextColor={Colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[styles.btn, role === 'doctor' && styles.btnDoctor, loading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.btnText}>Créer mon compte</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.loginLink} onPress={() => router.back()} activeOpacity={0.75}>
            <Text style={styles.loginLinkText}>
              Déjà un compte ?{' '}
              <Text style={styles.loginLinkHighlight}>Se connecter</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { flexGrow: 1, padding: Spacing.lg, paddingTop: Spacing.xxl },
  backBtn: { marginBottom: Spacing.lg },
  backText: { color: Colors.primary, fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.medium },
  header: { alignItems: 'center', marginBottom: Spacing.lg },
  logoImage: {
    width: 250,
    height: 120,
    marginBottom: Spacing.sm,
  },
  appName: { fontSize: Fonts.sizes.xxl, fontWeight: Fonts.weights.extrabold, color: Colors.textPrimary },
  card: {
    backgroundColor: Colors.bgCard, borderRadius: Radius.xl,
    padding: Spacing.lg, borderWidth: 1, borderColor: Colors.border,
  },
  title: { fontSize: Fonts.sizes.xxl, fontWeight: Fonts.weights.bold, color: Colors.textPrimary, marginBottom: 4 },
  subtitle: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  label: { fontSize: Fonts.sizes.sm, fontWeight: Fonts.weights.medium, color: Colors.textSecondary, marginBottom: Spacing.xs },
  roleRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
  roleBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, borderRadius: Radius.md,
    backgroundColor: Colors.bgElevated, borderWidth: 1, borderColor: Colors.border,
  },
  roleBtnActive: { borderColor: Colors.primary, backgroundColor: 'rgba(20,184,166,0.1)' },
  roleBtnActiveDoctor: { borderColor: Colors.accent, backgroundColor: Colors.accentBg },
  roleEmoji: { fontSize: 20 },
  roleText: { color: Colors.textSecondary, fontWeight: Fonts.weights.medium, fontSize: Fonts.sizes.sm },
  roleTextActive: { color: Colors.primary },
  roleTextActiveDoctor: { color: Colors.accent },
  fieldGroup: { marginBottom: Spacing.md },
  input: {
    backgroundColor: Colors.bgElevated, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 14,
    color: Colors.textPrimary, fontSize: Fonts.sizes.md,
  },
  btn: {
    backgroundColor: Colors.primary, borderRadius: Radius.md,
    paddingVertical: 15, alignItems: 'center', marginTop: Spacing.sm,
    shadowColor: Colors.primary, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6,
  },
  btnDoctor: { backgroundColor: Colors.accent, shadowColor: Colors.accent },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: Colors.white, fontSize: Fonts.sizes.md, fontWeight: Fonts.weights.semibold },
  loginLink: { marginTop: Spacing.md, alignItems: 'center' },
  loginLinkText: { color: Colors.textSecondary, fontSize: Fonts.sizes.sm },
  loginLinkHighlight: { color: Colors.primary, fontWeight: Fonts.weights.semibold },
});
