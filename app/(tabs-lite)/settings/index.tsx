import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { Toggle } from '@/components/ui/Toggle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { RootState } from '@/store';
import { DUMMY_PROFILE } from '../profile/_dummyProfile';

const APP_VERSION = '2.4.1';

// ─── Types ────────────────────────────────────────────────────────────────────

type IconColor = 'slate' | 'teal' | 'green' | 'orange' | 'forest' | 'red' | 'blue' | 'purple' | 'gray';

const ICON_COLORS: Record<IconColor, string> = {
  slate:  '#4a5568',
  teal:   '#2a9d8f',
  green:  '#2f855a',
  orange: '#dd6b20',
  forest: '#276749',
  red:    '#e53e3e',
  blue:   '#3b5bdb',
  purple: '#9b4dca',
  gray:   '#5a6372',
};

function IcoBox({ color, name }: { color: IconColor; name: React.ComponentProps<typeof Ionicons>['name'] }) {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 8, backgroundColor: ICON_COLORS[color], alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      <Ionicons name={name} size={16} color="#fff" />
    </View>
  );
}

function NavItem({ color, icon, label, value, onPress, first }: {
  color: IconColor;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value?: string;
  onPress: () => void;
  first?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 12,
        paddingVertical: 12, paddingHorizontal: 16,
        borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2',
        backgroundColor: pressed ? '#fafbfc' : '#fff',
      })}
    >
      <IcoBox color={color} name={icon} />
      <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: '#1d2433' }}>{label}</Text>
      {value ? <Text style={{ fontSize: 13, color: '#6b7385' }}>{value}</Text> : null}
      <Ionicons name="chevron-forward" size={16} color="#a7adb9" />
    </Pressable>
  );
}

function ToggleItem({ color, icon, label, value, onChange, first }: {
  color: IconColor;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  first?: boolean;
}) {
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 12, paddingHorizontal: 16,
      borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2',
      backgroundColor: '#fff',
    }}>
      <IcoBox color={color} name={icon} />
      <Text style={{ flex: 1, fontSize: 14, fontWeight: '500', color: '#1d2433' }}>{label}</Text>
      <Toggle value={value} onValueChange={onChange} />
    </View>
  );
}

// ─── Account Protection card ──────────────────────────────────────────────────

type ProtLevel = 'strong' | 'medium' | 'weak';

function ProtectionCard({ on, total }: { on: number; total: number }) {
  const level: ProtLevel = on === total ? 'strong' : on >= total - 1 ? 'medium' : 'weak';

  const levelLabel = { strong: 'Strong', medium: 'Medium', weak: 'Weak' }[level];
  const sub = {
    strong: 'All protections are on',
    medium: 'Turn on the remaining protection',
    weak:   'Your account is at risk',
  }[level];

  const barColor   = { strong: '#1f8a4c', medium: '#b7791f', weak:   '#c53030' }[level];
  const badgeBg    = { strong: '#e3f1e7', medium: '#fff4dc', weak:   '#fde8e8' }[level];
  const badgeColor = { strong: '#1f8a4c', medium: '#b7791f', weak:   '#c53030' }[level];

  return (
    <View style={{ backgroundColor: '#fff', borderRadius: 12, padding: 14, paddingHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {/* Icon */}
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#e3f1e7', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#1f8a4c" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#1d2433' }}>Account protection</Text>
          <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 2 }}>{sub}</Text>
        </View>
        <View style={{ backgroundColor: badgeBg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: badgeColor }}>{levelLabel}</Text>
        </View>
      </View>

      {/* Progress bars */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14 }}>
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: i < on ? barColor : '#d5d9e0' }} />
        ))}
        <Text style={{ fontSize: 12, color: '#6b7385', marginLeft: 6, flexShrink: 0 }}>{on} of {total} on</Text>
      </View>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);

  const [appLock,       setAppLock]       = useState(true);
  const [fingerprint,   setFingerprint]   = useState(true);
  const [hideSalary,    setHideSalary]    = useState(true);
  const [notifications, setNotifications] = useState(true);

  const securityControls = [appLock, fingerprint, hideSalary];
  const securityOn = securityControls.filter(Boolean).length;

  const fullName = useMemo(() => {
    const parts = [DUMMY_PROFILE.firstName, DUMMY_PROFILE.middleName, DUMMY_PROFILE.lastName].filter(Boolean);
    return parts.join(' ') || 'Employee';
  }, []);

  const empId    = employeeId || DUMMY_PROFILE.employeeID;
  const location = DUMMY_PROFILE.deployment.location.locationName;
  const initial  = fullName.trim().slice(0, 1).toUpperCase();

  return (
    <View style={{ flex: 1, backgroundColor: '#f1f3f6' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Navy top ── */}
      <View style={{ backgroundColor: '#0f1c2d', paddingBottom: 56 }}>
        {/* Header: matches profile header spacing exactly */}
        <View style={{
          paddingTop: insets.top + 14, paddingBottom: 16, paddingHorizontal: 20,
          flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <View>
            <Text style={{ fontSize: 20, fontWeight: '700', color: '#fff', letterSpacing: -0.2 }}>Settings</Text>
            <Text style={{ fontSize: 13, color: '#c8d2e0', marginTop: 3 }}>{empId} · {location}</Text>
          </View>
          {/* Notification bell with badge */}
          <Pressable hitSlop={10} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
            <Ionicons name="notifications-outline" size={22} color="#fff" />
            <View style={{
              position: 'absolute', top: -3, right: -3,
              width: 16, height: 16, borderRadius: 8,
              backgroundColor: '#e53e3e', alignItems: 'center', justifyContent: 'center',
            }}>
              <Text style={{ fontSize: 9, fontWeight: '700', color: '#fff' }}>2</Text>
            </View>
          </Pressable>
        </View>

        {/* Profile row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 }}>
          <View style={{ width: 44, height: 44, borderRadius: 999, backgroundColor: '#e3f1e7', borderWidth: 2, borderColor: '#4fd1a5', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: '#1f6b3a' }}>{initial}</Text>
          </View>
          <Text style={{ flex: 1, fontSize: 16, fontWeight: '700', color: '#f5c451', minWidth: 0 }} numberOfLines={1}>{fullName}</Text>
          <Pressable
            onPress={() => router.navigate('/(tabs-lite)/profile' as any)}
            style={({ pressed }) => ({
              backgroundColor: '#fff', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7,
              flexDirection: 'row', alignItems: 'center', gap: 4,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f1c2d' }}>Profile</Text>
            <Ionicons name="chevron-forward" size={14} color="#0f1c2d" />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1, marginTop: -40 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 0, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Account Protection ── */}
        <ProtectionCard on={securityOn} total={3} />

        {/* ── Quick controls ── */}
        <Text style={{ fontSize: 13, fontWeight: '600', color: '#1d2433', marginTop: 20, marginBottom: 10, marginHorizontal: 2 }}>Quick controls</Text>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
          <ToggleItem color="slate"  icon="lock-closed-outline"  label="App lock (MPIN)"       value={appLock}       onChange={setAppLock}       first />
          <ToggleItem color="teal"   icon="finger-print-outline" label="Fingerprint unlock"    value={fingerprint}   onChange={setFingerprint} />
          <ToggleItem color="green"  icon="eye-off-outline"      label="Hide salary amounts"   value={hideSalary}    onChange={setHideSalary} />
          <ToggleItem color="orange" icon="notifications-outline" label="Notifications"        value={notifications} onChange={setNotifications} />
        </View>

        {/* ── More ── */}
        <Text style={{ fontSize: 13, fontWeight: '600', color: '#1d2433', marginTop: 20, marginBottom: 10, marginHorizontal: 2 }}>More</Text>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
          <NavItem color="forest" icon="shield-outline"         label="Security & privacy"      onPress={() => router.push('/(tabs-lite)/settings/security' as any)}            first />
          <NavItem color="red"    icon="notifications-outline"  label="Notification settings"   onPress={() => router.push('/(tabs-lite)/settings/notifications' as any)} />
          <NavItem color="blue"   icon="language-outline"       label="Language"                value="English"  onPress={() => router.push('/(tabs-lite)/settings/language' as any)} />
          <NavItem color="purple" icon="help-circle-outline"    label="Help & support"          onPress={() => router.push('/(tabs-lite)/settings/help' as any)} />
          <NavItem color="gray"   icon="document-text-outline"  label="Terms & privacy"         onPress={() => router.push('/(tabs-lite)/settings/terms' as any)} />
        </View>

        {/* ── Log out ── */}
        <Pressable
          onPress={() => router.push('/(tabs-lite)/profile/logout' as any)}
          style={({ pressed }) => ({
            marginTop: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
            backgroundColor: '#fff', borderRadius: 12, paddingVertical: 14,
            shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Ionicons name="log-out-outline" size={16} color="#b3261e" />
          <Text style={{ fontSize: 14, fontWeight: '600', color: '#b3261e' }}>Log out</Text>
        </Pressable>

        <Text style={{ fontSize: 12, color: '#5b6475', textAlign: 'center', marginTop: 12 }}>
          App version {APP_VERSION}
        </Text>
      </ScrollView>
    </View>
  );
}
