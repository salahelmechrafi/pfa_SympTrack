import { Tabs } from 'expo-router';
import { Colors, Fonts } from '@/constants/theme';

export default function PatientLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.bgCard,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: 70,
          paddingBottom: 12,
          paddingTop: 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: {
          fontSize: Fonts.sizes.xs,
          fontWeight: Fonts.weights.medium,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{ title: 'Accueil', tabBarIcon: ({ color }) => <TabIcon emoji="🏠" color={color} /> }}
      />
      <Tabs.Screen
        name="symptoms"
        options={{ title: 'Symptômes', tabBarIcon: ({ color }) => <TabIcon emoji="🩺" color={color} /> }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'Historique', tabBarIcon: ({ color }) => <TabIcon emoji="📋" color={color} /> }}
      />
      <Tabs.Screen
        name="alerts"
        options={{ title: 'Alertes', tabBarIcon: ({ color }) => <TabIcon emoji="🔔" color={color} /> }}
      />
      <Tabs.Screen
        name="prescriptions"
        options={{ title: 'Ordonnances', tabBarIcon: ({ color }) => <TabIcon emoji="💊" color={color} /> }}
      />
    </Tabs>
  );
}

function TabIcon({ emoji, color }: { emoji: string; color: string }) {
  const { Text } = require('react-native');
  return <Text style={{ fontSize: 22, opacity: color === Colors.primary ? 1 : 0.5 }}>{emoji}</Text>;
}
