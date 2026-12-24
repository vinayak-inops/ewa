import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Redirect, Tabs, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/haptic-tab';
import { isBiometricSessionUnlocked } from '@/hooks/auth/biometric-session';
import { useScreenVisibility } from '@/hooks/auth/useScreenVisibility';

type TabItemProps = {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconActive: React.ComponentProps<typeof Ionicons>['name'];
  focused: boolean;
  disabled?: boolean;
  onPress: () => void;
};

function TabItem({ label, icon, iconActive, focused, disabled, onPress }: TabItemProps) {
  const color = disabled ? '#d1d5db' : focused ? '#111827' : '#9ca3af';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      className="flex-1 items-center justify-start pt-2 pb-1 gap-[2px]"
    >
      {/* Orange top indicator */}
      <View className={`h-[3px] w-7 rounded-[2px] mb-1 ${focused ? 'bg-[#f59e0b]' : 'bg-transparent'}`} />

      <Ionicons name={focused ? iconActive : icon} size={22} color={color} />

      <Text className={`text-[10px] font-semibold tracking-[0.1px] ${
        disabled ? 'text-[#d1d5db]' : focused ? 'text-[#111827]' : 'text-[#9ca3af]'
      }`}>
        {label}
      </Text>
    </Pressable>
  );
}

function LiteCustomTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const visible = useScreenVisibility();
  const pathname = usePathname();

  // Hide tab bar on all application sub-pages (edit-punch, leave, etc.)
  if (pathname !== '/applications' && pathname.startsWith('/applications/')) {
    return null;
  }

  // Hide tab bar on the select-employee page (it has its own Continue footer)
  if (
    pathname === '/attendance' ||
    pathname.startsWith('/attendance/day-details') ||
    pathname.startsWith('/attendance/select-employee') ||
    pathname.startsWith('/attendance/register-face')
  ) {
    return null;
  }

  const mainLaunchpadIndex  = state.routes.findIndex((r) => r.name === 'index');
  const attendanceIndex     = state.routes.findIndex((r) => r.name === 'attendance');
  const applicationsIndex   = state.routes.findIndex((r) => r.name === 'applications');
  const ewaIndex            = state.routes.findIndex((r) => r.name === 'ewa/index');
  const profileIndex        = state.routes.findIndex((r) => r.name === 'profile/index');

  const nav = (name: string) => navigation.navigate(name);

  return (
    <View
      className="bg-white border-t border-[#e5e7eb] flex-row items-stretch justify-around elevation-[12]"
      // Dynamic padding must be a style: NativeWind can't build `pb-[${n}px]` class names at runtime.
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      <TabItem
        label="Home"
        icon="home-outline"
        iconActive="home"
        focused={state.index === mainLaunchpadIndex}
        onPress={() => nav(state.routes[mainLaunchpadIndex].name)}
      />

      <TabItem
        label="Attendance"
        icon="time-outline"
        iconActive="time"
        focused={state.index === attendanceIndex}
        disabled={!visible.attendance}
        onPress={() =>
          // Always land on the employee picker, never on a month summary left open from before.
          (navigation as any).navigate(state.routes[attendanceIndex].name, { screen: 'index' })
        }
      />

      <TabItem
        label="EWA"
        icon="cash-outline"
        iconActive="cash"
        focused={state.index === ewaIndex}
        disabled={!visible.ewa}
        onPress={() => nav(state.routes[ewaIndex].name)}
      />

      <TabItem
        label="Apply"
        icon="document-text-outline"
        iconActive="document-text"
        focused={state.index === applicationsIndex}
        disabled={!visible.applications}
        onPress={() =>
          // Always land on the applications home, never on a page left open inside it.
          (navigation as any).navigate(state.routes[applicationsIndex].name, { screen: 'index' })
        }
      />

      <TabItem
        label="Profile"
        icon="person-outline"
        iconActive="person"
        focused={state.index === profileIndex}
        onPress={() => nav(state.routes[profileIndex].name)}
      />
    </View>
  );
}

export default function LiteTabLayout() {
  if (!isBiometricSessionUnlocked()) {
    return <Redirect href="/(auth)/biometric" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarButton: HapticTab,
      }}
      tabBar={(props) => <LiteCustomTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Launchpad', tabBarShowLabel: false }} />
      <Tabs.Screen name="all-transactions/index" options={{ title: 'Transactions', tabBarShowLabel: false }} />
      <Tabs.Screen name="information/index" options={{ href: null }} />
      <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarShowLabel: false }} />
      <Tabs.Screen name="reports/index" options={{ href: null }} />
      <Tabs.Screen name="claim-rules/index" options={{ href: null }} />
      <Tabs.Screen name="bank-details/index" options={{ href: null }} />
      <Tabs.Screen name="ewa/index" options={{ title: 'EWA', tabBarShowLabel: false }} />
      <Tabs.Screen name="profile/index" options={{ title: 'Profile', tabBarShowLabel: false }} />
      <Tabs.Screen name="profile/logout/index" options={{ href: null }} />
      <Tabs.Screen name="profile/gate-id/index" options={{ href: null }} />
      <Tabs.Screen name="profile/personal-details/index" options={{ href: null }} />
      <Tabs.Screen name="profile/contact-emergency/index" options={{ href: null }} />
      <Tabs.Screen name="profile/deployment/index" options={{ href: null }} />
      <Tabs.Screen name="profile/bank-id/index" options={{ href: null }} />
      <Tabs.Screen name="settings/security/index" options={{ href: null }} />
      <Tabs.Screen name="settings/notifications/index" options={{ href: null }} />
      <Tabs.Screen name="settings/language/index" options={{ href: null }} />
      <Tabs.Screen name="settings/help/index" options={{ href: null }} />
      <Tabs.Screen name="settings/terms/index" options={{ href: null }} />
      <Tabs.Screen name="notifications/index" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
      <Tabs.Screen name="applications" options={{ title: 'Applications', tabBarShowLabel: false }} />
    </Tabs>
  );
}
