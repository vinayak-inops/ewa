import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { Toggle } from '@/components/ui/Toggle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ProtLevel = 'strong' | 'medium' | 'weak';

const BANNER_BG:    Record<ProtLevel, string> = { strong: '#1e7a4c', medium: '#b7791f', weak: '#d64545' };
const BANNER_TITLE: Record<ProtLevel, string> = {
  strong: 'Your account is well protected',
  medium: 'Your account could be safer',
  weak:   'Your account is at risk',
};

function banner(on: number, total: number): { level: ProtLevel; title: string; sub: string } {
  const level: ProtLevel = on === total ? 'strong' : on >= total - 1 ? 'medium' : 'weak';
  const sub = `${on} of ${total} protection${total === 1 ? '' : 's'} ${on === 1 ? 'is' : 'are'} on`;
  return { level, title: BANNER_TITLE[level], sub };
}

function ToggleRow({ title, sub, value, onChange, disabled, first }: {
  title: string; sub: string;
  value: boolean; onChange: (v: boolean) => void;
  disabled?: boolean; first?: boolean;
}) {
  return (
    <View className={`flex-row items-center gap-3 py-[14px] px-4 bg-white${first ? '' : ' border-t border-[#eceef2]'}${disabled ? ' opacity-45' : ''}`}>
      <View className="flex-1 min-w-0">
        <Text className="text-[14px] font-semibold text-[#1d2433]">{title}</Text>
        <Text className="text-[12px] text-[#6b7385] mt-[3px]">{sub}</Text>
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
      className={`flex-row items-center gap-3 py-[14px] px-4 bg-white active:bg-[#f8fafb]${first ? '' : ' border-t border-[#eceef2]'}`}
    >
      <View className="flex-1 min-w-0">
        <Text className={`text-[14px] font-semibold ${danger ? 'text-[#d64545]' : 'text-[#1d2433]'}`}>{title}</Text>
        {sub ? <Text className="text-[12px] text-[#6b7385] mt-[3px]">{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={danger ? '#d64545' : '#9aa1ab'} />
    </Pressable>
  );
}

export default function SecurityPrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [appLock,     setAppLock]     = useState(true);
  const [fingerprint, setFingerprint] = useState(true);
  const [hideSalary,  setHideSalary]  = useState(true);

  const on    = [appLock, fingerprint, hideSalary].filter(Boolean).length;
  const total = 3;
  const { level, title: bannerTitle, sub: bannerSub } = banner(on, total);

  const handleAppLock = (v: boolean) => {
    setAppLock(v);
    if (!v) setFingerprint(false);
  };

  return (
    <View className="flex-1 bg-[#f4f6f8]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <View
        className="bg-[#0f1c2d] pb-4 px-4 flex-row items-center gap-3"
        style={{ paddingTop: insets.top + 14 }}
      >
        <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/settings' as any)} className="p-1">
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </Pressable>
        <View>
          <Text className="text-[16px] font-semibold text-white">Security &amp; privacy</Text>
          <Text className="text-[12px] text-[#a3b4cc] mt-[2px]">Protect your salary and bank details</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Status banner ── */}
        <View
          className="rounded-[14px] p-[14px] px-4 flex-row items-center gap-3"
          style={{ backgroundColor: BANNER_BG[level] }}
        >
          <View className="w-9 h-9 rounded-full bg-white/[0.18] items-center justify-center shrink-0">
            <Ionicons name="shield-checkmark-outline" size={18} color="#fff" />
          </View>
          <View>
            <Text className="text-[14px] font-bold text-white">{bannerTitle}</Text>
            <Text className="text-[12px] text-white/85 mt-[2px]">{bannerSub}</Text>
          </View>
        </View>

        {/* ── App lock ── */}
        <View>
          <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mb-[10px] mx-[2px]">
            App lock
          </Text>
          <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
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
        </View>

        {/* ── Logged-in devices ── */}
        <View>
          <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mb-[10px] mx-[2px]">
            Logged-in devices
          </Text>
          <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
            <View className="flex-row items-center gap-3 py-[14px] px-4">
              <View className="w-[34px] h-[34px] rounded-[8px] bg-[#e7f4ec] items-center justify-center shrink-0">
                <Ionicons name="phone-portrait-outline" size={18} color="#1e7a4c" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-[14px] font-semibold text-[#1d2433]">This phone</Text>
                <Text className="text-[12px] text-[#6b7385] mt-[3px]">Active now</Text>
              </View>
              <View className="w-2 h-2 rounded-full bg-[#1e7a4c]" />
            </View>
            <NavRow
              title="Log out of all devices"
              onPress={() => router.push('/(tabs-lite)/profile/logout' as any)}
              danger
            />
          </View>
        </View>

      </ScrollView>
    </View>
  );
}
