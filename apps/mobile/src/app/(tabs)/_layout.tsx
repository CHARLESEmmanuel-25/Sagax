import { Tabs } from 'expo-router';
import { Icon, colors, sizes, type, type IconName } from '../../modules/ui/index.ts';

const tabIcon =
  (name: IconName) =>
  ({ focused }: { focused: boolean }) => <Icon name={name} color={focused ? 'bleu' : 'inkMuted'} />;

/** Bottom tabs, outside sessions only (maquette « Accueil »). */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.bleu,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarLabelStyle: { fontFamily: type.petit.fontFamily, fontSize: type.petit.fontSize },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.ink,
          borderTopWidth: sizes.hairline,
        },
        sceneStyle: { backgroundColor: colors.fond },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Accueil', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progression', tabBarIcon: tabIcon('progress') }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: tabIcon('user') }} />
    </Tabs>
  );
}
