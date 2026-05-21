import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet,
  ActivityIndicator, RefreshControl, TouchableOpacity, Alert
} from 'react-native';
import { prescriptionsApi } from '@/services/api';
import { Colors, Fonts, Spacing, Radius } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';

export default function PrescriptionsScreen() {
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await prescriptionsApi.getMyPrescriptions();
      setPrescriptions(res.data);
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

  const handleDownloadPdf = async (item: any) => {
    try {
      const token = await SecureStore.getItemAsync('symptrack_token');
      const url = prescriptionsApi.getPdfUrl(item.id);
      const dateStr = new Date(item.created_at).toISOString().split('T')[0];
      const fileUri = FileSystem.documentDirectory + `ordonnance_${dateStr}.pdf`;
      
      const { uri } = await FileSystem.downloadAsync(url, fileUri, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('Succès', 'Fichier téléchargé : ' + uri);
      }
    } catch(e) {
      console.error(e);
      Alert.alert('Erreur', 'Impossible de télécharger l\'ordonnance.');
    }
  };

  if (loading) return (
    <View style={styles.loader}><ActivityIndicator color={Colors.primary} size="large" /></View>
  );

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.item}>
      <View style={styles.itemHeader}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>💊</Text>
        </View>
        <View style={styles.headerTextContainer}>
          <Text style={styles.medicationName}>{item.medication}</Text>
          <Text style={styles.date}>
            {new Date(item.created_at).toLocaleDateString('fr-FR', {
              weekday: 'short', day: 'numeric', month: 'long', year: 'numeric'
            })}
          </Text>
        </View>
      </View>
      
      <View style={styles.divider} />
      
      <View style={styles.detailsContainer}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Dosage :</Text>
          <Text style={styles.detailValue}>{item.dosage}</Text>
        </View>
        
        {item.instructions ? (
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Instructions :</Text>
            <Text style={styles.detailValue}>{item.instructions}</Text>
          </View>
        ) : null}
        
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Prescrit par :</Text>
          <Text style={styles.doctorName}>Dr. {item.doctor_name}</Text>
        </View>
      </View>
      
      <TouchableOpacity 
        style={styles.downloadButton} 
        onPress={() => handleDownloadPdf(item)}
      >
        <Text style={styles.downloadIcon}>📄</Text>
        <Text style={styles.downloadText}>Télécharger PDF</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.headerSection}>
        <Text style={styles.title}>Mes Ordonnances</Text>
        <Text style={styles.subtitle}>{prescriptions.length} ordonnance{prescriptions.length !== 1 ? 's' : ''}</Text>
      </View>
      
      <FlatList
        data={prescriptions}
        keyExtractor={item => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🩺</Text>
            <Text style={styles.emptyText}>Aucune ordonnance.</Text>
            <Text style={styles.emptySubtext}>Vos prescriptions médicales s'afficheront ici.</Text>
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
  list: { padding: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.md },
  
  item: {
    backgroundColor: Colors.bgCard, 
    borderRadius: Radius.lg,
    padding: Spacing.md, 
    borderWidth: 1, 
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(20,184,166,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 24,
  },
  headerTextContainer: {
    flex: 1,
  },
  medicationName: {
    fontSize: Fonts.sizes.lg,
    fontWeight: Fonts.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  date: {
    fontSize: Fonts.sizes.xs,
    color: Colors.textMuted,
    textTransform: 'capitalize',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.sm,
  },
  detailsContainer: {
    gap: Spacing.xs,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  detailLabel: {
    fontSize: Fonts.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Fonts.weights.medium,
    width: 90,
  },
  detailValue: {
    flex: 1,
    fontSize: Fonts.sizes.sm,
    color: Colors.textPrimary,
  },
  doctorName: {
    flex: 1,
    fontSize: Fonts.sizes.sm,
    fontWeight: Fonts.weights.semibold,
    color: Colors.primary,
  },
  
  empty: { alignItems: 'center', paddingTop: Spacing.xxl },
  emptyIcon: { fontSize: 48, marginBottom: Spacing.md },
  emptyText: { fontSize: Fonts.sizes.lg, fontWeight: Fonts.weights.semibold, color: Colors.textPrimary },
  emptySubtext: { fontSize: Fonts.sizes.sm, color: Colors.textSecondary, marginTop: 4, textAlign: 'center', paddingHorizontal: Spacing.xl },

  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 184, 166, 0.1)',
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    marginTop: Spacing.md,
  },
  downloadIcon: { fontSize: 16, marginRight: 6 },
  downloadText: { color: Colors.primary, fontWeight: Fonts.weights.bold, fontSize: Fonts.sizes.sm },
});
