import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { Toggle } from '@/components/ui/Toggle';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { RootState } from '@/store';
import { DUMMY_PROFILE } from '../profile/_dummyProfile';

const APP_VERSION = '2.4.1';

type ProtLevel = 'strong' | 'medium' | 'weak';

const PROT_BAR:   Record<ProtLevel, string> = { strong: '#1e7a4c', medium: '#b7791f', weak: '#d64545' };
const PROT_BG:    Record<ProtLevel, string> = { strong: '#e7f4ec', medium: '#fff4e5', weak: '#fdecec' };
const PROT_TEXT:  Record<ProtLevel, string> = { strong: '#1e7a4c', medium: '#b7791f', weak: '#d64545' };
const PROT_LABEL: Record<ProtLevel, string> = { strong: 'Strong',  medium: 'Medium',  weak: 'Weak'   };
const PROT_SUB:   Record<ProtLevel, string> = {
  strong: 'All protections are on',
  medium: 'Turn on the remaining protection',
  weak:   'Your account is at risk',
};

function IcoBox({ name }: { name: React.ComponentProps<typeof Ionicons>['name'] }) {
  return (
    <View className="w-[30px] h-[30px] rounded-[8px] bg-[#e7f4ec] items-center justify-center shrink-0">
      <Ionicons name={name} size={16} color="#1e7a4c" />
    </View>
  );
}

function NavItem({ icon, label, value, onPress, first }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value?: string;
  onPress: () => void;
  first?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 px-4 bg-white active:bg-[#f8fafb]${first ? '' : ' border-t border-[#eceef2]'}`}
    >
      <IcoBox name={icon} />
      <Text className="flex-1 text-[14px] font-medium text-[#1d2433]">{label}</Text>
      {value ? <Text className="text-[13px] text-[#6b7385]">{value}</Text> : null}
      <Ionicons name="chevron-forward" size={16} color="#9aa1ab" />
    </Pressable>
  );
}

function ToggleItem({ icon, label, value, onChange, first }: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  first?: boolean;
}) {
  return (
    <View className={`flex-row items-center gap-3 py-3 px-4 bg-white${first ? '' : ' border-t border-[#eceef2]'}`}>
      <IcoBox name={icon} />
      <Text className="flex-1 text-[14px] font-medium text-[#1d2433]">{label}</Text>
      <Toggle value={value} onValueChange={onChange} />
    </View>
  );
}

function ProtectionCard({ on, total }: { on: number; total: number }) {
  const level: ProtLevel = on === total ? 'strong' : on >= total - 1 ? 'medium' : 'weak';

  return (
    <View className="bg-white rounded-[14px] border border-[#e7e9ee] p-[14px] px-4">
      <View className="flex-row items-center gap-3">
        <View className="w-9 h-9 rounded-[10px] bg-[#e7f4ec] items-center justify-center shrink-0">
          <Ionicons name="shield-checkmark-outline" size={20} color="#1e7a4c" />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-bold text-[#1d2433]">Account protection</Text>
          <Text className="text-[12px] text-[#6b7385] mt-[2px]">{PROT_SUB[level]}</Text>
        </View>
        <View style={{ backgroundColor: PROT_BG[level] }} className="rounded-full px-[10px] py-1">
          <Text style={{ color: PROT_TEXT[level] }} className="text-[11px] font-bold">
            {PROT_LABEL[level]}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center gap-[6px] mt-[14px]">
        {Array.from({ length: total }).map((_, i) => (
          <View
            key={i}
            className="flex-1 h-[6px] rounded-[3px]"
            style={{ backgroundColor: i < on ? PROT_BAR[level] : '#e7e9ee' }}
          />
        ))}
        <Text className="text-[12px] text-[#6b7385] ml-[6px] shrink-0">{on} of {total} on</Text>
      </View>
    </View>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const employeeId = useSelector((s: RootState) => s.role.employeeId);

  const [appLock,       setAppLock]       = useState(true);
  const [fingerprint,   setFingerprint]   = useState(true);
  const [hideSalary,    setHideSalary]    = useState(true);
  const [notifications, setNotifications] = useState(true);

  const securityOn = [appLock, fingerprint, hideSalary].filter(Boolean).length;

  const fullName = useMemo(() => {
    const parts = [DUMMY_PROFILE.firstName, DUMMY_PROFILE.middleName, DUMMY_PROFILE.lastName].filter(Boolean);
    return parts.join(' ') || 'Employee';
  }, []);

  const empId    = employeeId || DUMMY_PROFILE.employeeID;
  const location = DUMMY_PROFILE.deployment.location.locationName;
  const initial  = fullName.trim().slice(0, 1).toUpperCase();

  return (
    <View className="flex-1 bg-[#f4f6f8]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Navy top ── */}
      <SafeAreaView edges={['top']} className="bg-[#0f1c2d] pb-14">
        <View className="pt-[14px] pb-4 px-5 flex-row justify-between items-center">
          <View>
            <Text className="text-[20px] font-bold text-white tracking-[-0.2px]">Settings</Text>
            <Text className="text-[13px] text-[#c8d2e0] mt-[3px]">{empId} · {location}</Text>
          </View>
          <Pressable hitSlop={10} onPress={() => router.push('/(tabs-lite)/notifications' as any)}>
            <Ionicons name="notifications-outline" size={22} color="#fff" />
            <View className="absolute -top-[3px] -right-[3px] w-4 h-4 rounded-full bg-[#d64545] items-center justify-center">
              <Text className="text-[9px] font-bold text-white">2</Text>
            </View>
          </Pressable>
        </View>

        {/* Profile row */}
        <View className="flex-row items-center gap-3 px-5">
          <View className="w-11 h-11 rounded-full bg-[#e7f4ec] border-2 border-[#4fd1a5] items-center justify-center shrink-0">
            <Text className="text-[17px] font-bold text-[#1f5f3a]">{initial}</Text>
          </View>
          <Text className="flex-1 text-[16px] font-bold text-white min-w-0" numberOfLines={1}>{fullName}</Text>
          <Pressable
            onPress={() => router.navigate('/(tabs-lite)/profile' as any)}
            className="bg-white/[0.12] border border-white/[0.2] rounded-[8px] px-3 py-[7px] flex-row items-center gap-1 active:opacity-80"
          >
            <Text className="text-[13px] font-semibold text-white">Profile</Text>
            <Ionicons name="chevron-forward" size={14} color="#fff" />
          </Pressable>
        </View>
      </SafeAreaView>

      <ScrollView
        className="flex-1 -mt-10"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 0, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <ProtectionCard on={securityOn} total={3} />

        <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-5 mb-[10px] mx-[2px]">
          Quick controls
        </Text>
        <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
          <ToggleItem icon="lock-closed-outline"   label="App lock (MPIN)"      value={appLock}       onChange={setAppLock}       first />
          <ToggleItem icon="finger-print-outline"  label="Fingerprint unlock"   value={fingerprint}   onChange={setFingerprint} />
          <ToggleItem icon="eye-off-outline"       label="Hide salary amounts"  value={hideSalary}    onChange={setHideSalary} />
          <ToggleItem icon="notifications-outline" label="Notifications"        value={notifications} onChange={setNotifications} />
        </View>

        <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-5 mb-[10px] mx-[2px]">
          More
        </Text>
        <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
          <NavItem icon="shield-outline"        label="Security & privacy"    onPress={() => router.push('/(tabs-lite)/settings/security' as any)}      first />
          <NavItem icon="notifications-outline" label="Notification settings" onPress={() => router.push('/(tabs-lite)/settings/notifications' as any)} />
          <NavItem icon="language-outline"      label="Language"              value="English" onPress={() => router.push('/(tabs-lite)/settings/language' as any)} />
          <NavItem icon="help-circle-outline"   label="Help & support"        onPress={() => router.push('/(tabs-lite)/settings/help' as any)} />
          <NavItem icon="document-text-outline" label="Terms & privacy"       onPress={() => router.push('/(tabs-lite)/settings/terms' as any)} />
        </View>

        <Pressable
          onPress={() => router.push('/(tabs-lite)/profile/logout' as any)}
          className="mt-[22px] flex-row items-center justify-center gap-2 bg-white rounded-[14px] border border-[#e7e9ee] py-[14px] active:opacity-80"
        >
          <View className="w-[26px] h-[26px] rounded-lg bg-[#fdecec] items-center justify-center">
            <Ionicons name="log-out-outline" size={14} color="#d64545" />
          </View>
          <Text className="text-[14px] font-semibold text-[#d64545]">Log out</Text>
        </Pressable>

        <Text className="text-[12px] text-[#9aa1ab] text-center mt-3">
          App version {APP_VERSION}
        </Text>
      </ScrollView>
    </View>
  );
}
