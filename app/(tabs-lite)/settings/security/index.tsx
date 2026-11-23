import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { Toggle } from '@/components/ui/Toggle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ProtLevel = 'strong' | 'medium' | 'weak';

function banner(on: number, total: number): { level: ProtLevel; title: string; sub: string } {
  const level: ProtLevel = on === total ? 'strong' : on >= total - 1 ? 'medium' : 'weak';
  const title = {
    strong: 'Your account is well protected',
    medium: 'Your account could be safer',
    weak:   'Your account is at risk',
  }[level];
  const sub = `${on} of ${total} protection${total === 1 ? '' : 's'} ${on === 1 ? 'is' : 'are'} on`;
  return { level, title, sub };
}

function ToggleRow({ title, sub, value, onChange, disabled, first }: {
  title: string; sub: string;
  value: boolean; onChange: (v: boolean) => void;
  disabled?: boolean; first?: boolean;
}) {
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 14, paddingHorizontal: 16,
      borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2',
      backgroundColor: '#fff',
      opacity: disabled ? 0.45 : 1,
    }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#1d2433' }}>{title}</Text>
        <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 3 }}>{sub}</Text>
      </View>
      <Toggle value={value} onValueChange={onChange} disabled={disabled} />
    </View>
  );
}

function NavRow({ title, sub, onPress, danger, first }: {
  title: string; sub?: string;
  onPress: () => void;
  danger?: boolean; first?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 12,
        paddingVertical: 14, paddingHorizontal: 16,
        borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2',
        backgroundColor: pressed ? '#fafbfc' : '#fff',
      })}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: danger ? '#b3261e' : '#1d2433' }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 3 }}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={danger ? '#b3261e' : '#a7adb9'} />
    </Pressable>
  );
}

export default function SecurityPrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [appLock,    setAppLock]    = useState(true);
  const [fingerprint, setFingerprint] = useState(true);
  const [hideSalary, setHideSalary] = useState(true);

  const on    = [appLock, fingerprint, hideSalary].filter(Boolean).length;
  const total = 3;
  const { level, title: bannerTitle, sub: bannerSub } = banner(on, total);

  const bannerBg = { strong: '#1f6b3a', medium: '#b7791f', weak: '#c53030' }[level];

  const handleAppLock = (v: boolean) => {
    setAppLock(v);
    if (!v) setFingerprint(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#f1f3f6' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <View style={{ backgroundColor: '#0f1c2d', paddingTop: insets.top + 14, paddingBottom: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/settings' as any)} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </Pressable>
        <View>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>Security &amp; privacy</Text>
          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>Protect your salary and bank details</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Status banner ── */}
        <View style={{ backgroundColor: bannerBg, borderRadius: 12, padding: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 36, height: 36, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Ionicons name="shield-checkmark-outline" size={18} color="#fff" />
          </View>
          <View>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>{bannerTitle}</Text>
            <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>{bannerSub}</Text>
          </View>
        </View>

        {/* ── App lock ── */}
        <Text style={{ fontSize: 11, fontWeight: '600', color: '#5b6475', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 20, marginBottom: 10, marginHorizontal: 2 }}>
          App lock
        </Text>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
          <ToggleRow
            title="App lock"
            sub="Ask for MPIN every time the app opens"
            value={appLock}
            onChange={handleAppLock}
            first
          />
          <ToggleRow
            title="Fingerprint unlock"
            sub="Use fingerprint instead of MPIN"
            value={fingerprint}
            onChange={setFingerprint}
            disabled={!appLock}
          />
          <ToggleRow
            title="Hide salary amounts"
            sub="Show ₹ •••• until you tap to view"
            value={hideSalary}
            onChange={setHideSalary}
          />
          <NavRow
            title="Change MPIN"
            sub="4-digit PIN to open the app"
            onPress={() => {}}
          />
        </View>

        {/* ── Logged-in devices ── */}
        <Text style={{ fontSize: 11, fontWeight: '600', color: '#5b6475', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 20, marginBottom: 10, marginHorizontal: 2 }}>
          Logged-in devices
        </Text>
        <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
          {/* This phone row */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 }}>
            <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: '#eef0f4', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Ionicons name="phone-portrait-outline" size={18} color="#5b6475" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#1d2433' }}>This phone</Text>
              <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 3 }}>Active now</Text>
            </View>
            {/* Live green dot */}
            <View style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: '#1f8a4c', shadowColor: '#1f8a4c', shadowOpacity: 0.4, shadowRadius: 4, shadowOffset: { width: 0, height: 0 } }} />
          </View>

          {/* Log out of all devices */}
          <NavRow
            title="Log out of all devices"
            onPress={() => router.push('/(tabs-lite)/profile/logout' as any)}
            danger
          />
        </View>

      </ScrollView>
    </View>
  );
}
