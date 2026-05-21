import { Tabs } from 'expo-router';
import { Colors, Fonts } from '@/constants/theme';

export default function DoctorLayout() {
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
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarLabelStyle: {
          fontSize: Fonts.sizes.xs,
          fontWeight: Fonts.weights.medium,
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{ title: 'Tableau de bord', tabBarIcon: ({ color }) => <TabIcon emoji="🏥" color={color} isDoctor /> }}
      />
      <Tabs.Screen
        name="patients"
        options={{ title: 'Patients', tabBarIcon: ({ color }) => <TabIcon emoji="👥" color={color} isDoctor /> }}
      />
      <Tabs.Screen
        name="alerts"
        options={{ title: 'Alertes', tabBarIcon: ({ color }) => <TabIcon emoji="🚨" color={color} isDoctor /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil', tabBarIcon: ({ color }) => <TabIcon emoji="👤" color={color} isDoctor /> }}
      />
    </Tabs>
  );
}

function TabIcon({ emoji, color, isDoctor }: { emoji: string; color: string; isDoctor?: boolean }) {
  const { Text } = require('react-native');
  const activeColor = isDoctor ? Colors.accent : Colors.primary;
  return <Text style={{ fontSize: 22, opacity: color === activeColor ? 1 : 0.5 }}>{emoji}</Text>;
}
