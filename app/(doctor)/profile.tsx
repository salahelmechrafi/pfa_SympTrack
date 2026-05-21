import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { doctorApi, API_BASE_URL } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

export default function DoctorProfileScreen() {
  const [stampUrl, setStampUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const res = await doctorApi.getProfile();
      if (res.data.has_stamp && res.data.stamp_path) {
        // Need token for images too if backend is protected, but usually static files are somewhat open or require token in headers. 
        // We will just use the API_BASE_URL + path. Assuming static files are served? Wait, I didn't add static file serving in main.py for `uploads/`. 
        // Actually, let's just show a success text for now, or serve static.
        // If static is not served, we won't show the image, just a checkmark.
        setStampUrl(res.data.stamp_path);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await SecureStore.deleteItemAsync('symptrack_token');
    router.replace('/login');
  };

  const pickImage = async (useCamera = false) => {
    try {
      const permissionResult = useCamera 
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
        
      if (!permissionResult.granted) {
        Alert.alert('Permission requise', 'Nous avons besoin de votre permission pour accéder à la caméra/galerie.');
        return;
      }

      const result = useCamera 
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [4, 3],
            quality: 0.8,
          });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        uploadImage(result.assets[0].uri);
      }
    } catch (err) {
      Alert.alert('Erreur', 'Impossible d\'ouvrir la caméra ou la galerie.');
    }
  };

  const uploadImage = async (uri: string) => {
    setUploading(true);
    try {
      const res = await doctorApi.uploadStamp(uri);
      Alert.alert('Succès', 'Votre cachet a été mis à jour avec succès.');
      setStampUrl(res.data.stamp_path);
    } catch (err) {
      console.error(err);
      Alert.alert('Erreur', 'Impossible de télécharger l\'image.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Mon Profil</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cachet Numérique</Text>
          <Text style={styles.cardDescription}>
            Ajoutez votre cachet ou signature pour qu'il soit automatiquement apposé sur vos ordonnances PDF.
          </Text>

          {loading ? (
            <ActivityIndicator color={Colors.accent} style={{ marginVertical: 20 }} />
          ) : (
            <View style={styles.stampStatus}>
              {stampUrl ? (
                <View style={styles.successBox}>
                  <Text style={styles.successIcon}>✅</Text>
                  <Text style={styles.successText}>Cachet configuré</Text>
                </View>
              ) : (
                <View style={styles.warningBox}>
                  <Text style={styles.warningIcon}>⚠️</Text>
                  <Text style={styles.warningText}>Aucun cachet configuré</Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.actions}>
            <TouchableOpacity 
              style={styles.buttonSecondary} 
              onPress={() => pickImage(false)}
              disabled={uploading}
            >
              <Text style={styles.buttonSecondaryText}>Galerie</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.buttonPrimary} 
              onPress={() => pickImage(true)}
              disabled={uploading}
            >
              <Text style={styles.buttonPrimaryText}>Prendre une photo</Text>
            </TouchableOpacity>
          </View>
          
          {uploading && <ActivityIndicator color={Colors.accent} style={{ marginTop: 15 }} />}
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { padding: Spacing.lg },
  title: { fontSize: Fonts.sizes.xl, fontWeight: Fonts.weights.bold, color: Colors.textPrimary },
  content: { flex: 1, padding: Spacing.lg },
  card: {
    backgroundColor: Colors.bgCard,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.bold, color: Colors.textPrimary, marginBottom: 8 },
  cardDescription: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginBottom: 20, lineHeight: 20 },
  stampStatus: { alignItems: 'center', marginBottom: 20 },
  successBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(16, 185, 129, 0.1)', padding: 12, borderRadius: Radius.md, width: '100%', justifyContent: 'center' },
  successIcon: { fontSize: 20, marginRight: 8 },
  successText: { color: '#10b981', fontWeight: Fonts.weights.semibold },
  warningBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(245, 158, 11, 0.1)', padding: 12, borderRadius: Radius.md, width: '100%', justifyContent: 'center' },
  warningIcon: { fontSize: 20, marginRight: 8 },
  warningText: { color: '#d97706', fontWeight: Fonts.weights.semibold },
  actions: { flexDirection: 'row', gap: Spacing.sm },
  buttonSecondary: { flex: 1, backgroundColor: Colors.bg, padding: Spacing.md, borderRadius: Radius.md, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  buttonSecondaryText: { color: Colors.textPrimary, fontWeight: Fonts.weights.semibold },
  buttonPrimary: { flex: 1, backgroundColor: Colors.accent, padding: Spacing.md, borderRadius: Radius.md, alignItems: 'center' },
  buttonPrimaryText: { color: Colors.white, fontWeight: Fonts.weights.semibold },
  footer: { padding: Spacing.lg },
  logoutButton: { padding: Spacing.md, alignItems: 'center', borderRadius: Radius.md, backgroundColor: 'rgba(239, 68, 68, 0.1)' },
  logoutText: { color: '#ef4444', fontWeight: Fonts.weights.bold },
});
