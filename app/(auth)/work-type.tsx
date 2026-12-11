import { getPostLoginRoute } from '@/constants/app-variant';
import { hasGrantedPermissions } from '@/hooks/auth/install-guard';
import { setWorkType, WorkType } from '@/hooks/auth/work-type-store';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// ─── Types ────────────────────────────────────────────────────────────────────

type RoleCard = {
  key:         WorkType;
  label:       string;
  sub:         string;
  icon:        React.ComponentProps<typeof Ionicons>['name'];
  iconBgClass: string;
  iconColor:   string;
  wide?:       boolean;
};

// ─── Role definitions ─────────────────────────────────────────────────────────

const ROLES: RoleCard[] = [
  {
    key:         'factory-workers',
    label:       'Factory',
    sub:         'Plant, production, machine shifts',
    icon:        'business-outline',
    iconBgClass: 'bg-[#e0f2fe]',
    iconColor:   '#0369a1',
  },
  {
    key:         'construction-workers',
    label:       'Construction',
    sub:         'Site work, masonry, labour',
    icon:        'construct-outline',
    iconBgClass: 'bg-[#ffedd5]',
    iconColor:   '#c2410c',
  },
  {
    key:         'security-guard',
    label:       'Security',
    sub:         'Gate duty, patrol, guarding',
    icon:        'shield-checkmark-outline',
    iconBgClass: 'bg-[#e0e7ff]',
    iconColor:   '#4338ca',
  },
  {
    key:         'housekeeping',
    label:       'Housekeeping',
    sub:         'Cleaning, facility upkeep',
    icon:        'sparkles-outline',
    iconBgClass: 'bg-[#d1fae5]',
    iconColor:   '#047857',
  },
  {
    key:         'office-and-admin-staff',
    label:       'Office & Admin',
    sub:         'Desk work, accounts, HR',
    icon:        'briefcase-outline',
    iconBgClass: 'bg-[#ede9fe]',
    iconColor:   '#6d28d9',
  },
  {
    key:         'gig-worker',
    label:       'Gig work',
    sub:         'Delivery, rides, task-based',
    icon:        'bicycle-outline',
    iconBgClass: 'bg-[#fef3c7]',
    iconColor:   '#b45309',
  },
  {
    key:         'default',
    label:       'Something else',
    sub:         "My work isn't listed here",
    icon:        'ellipsis-horizontal-outline',
    iconBgClass: 'bg-[#f1f5f9]',
    iconColor:   '#475569',
    wide:        true,
  },
];

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function WorkTypeScreen() {
  const router = useRouter();

  const [selected, setSelected] = useState<WorkType | null>(null);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState(false);

  const gridRoles = ROLES.filter((r) => !r.wide);
  const wideRole  = ROLES.find((r) => r.wide)!;

  const onContinue = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setError(false);
    try {
      await setWorkType(selected);
      const alreadyGranted = await hasGrantedPermissions();
      router.replace(alreadyGranted ? (getPostLoginRoute() as any) : '/(auth)/permissions');
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* ── Header ── */}
      <View className="px-6 pt-4 pb-4 border-b border-slate-100 gap-3">
        <View className="flex-row items-center justify-between">
          <Image
            source={require('@/assets/images/logoiddion.png')}
            className="w-[110px] h-[34px]"
            resizeMode="contain"
          />
          <Text className="text-[12px] font-semibold text-slate-500">Step 1 of 2</Text>
        </View>
        {/* Progress bar */}
        <View className="flex-row gap-1.5">
          <View className="flex-1 h-1 rounded-full bg-[#0a1c63]" />
          <View className="flex-1 h-1 rounded-full bg-slate-200" />
        </View>
      </View>

      {/* ── Body ── */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 26, paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-[28px] font-extrabold text-[#0a1c63] tracking-[-0.6px] mb-2">
          What{' '}
          <Text className="font-bold italic">work</Text>
          {' '}do you do?
        </Text>
        <Text className="text-[14px] leading-[21px] text-slate-500 mb-[22px]">
          We'll set up the app around your job — shifts, attendance and the tools you need.
        </Text>

        {/* 2-column grid */}
        <View className="flex-row flex-wrap gap-3 mb-3">
          {gridRoles.map((role) => {
            const isOn = selected === role.key;
            return (
              <Pressable
                key={role.key}
                onPress={() => setSelected(role.key)}
                className={`w-[47.5%] min-h-[124px] p-4 rounded-2xl border-[1.5px] ${
                  isOn ? 'bg-[#eef1fb] border-[#0a1c63]' : 'bg-white border-slate-200'
                }`}
              >
                {/* Top row: icon + radio dot */}
                <View className="flex-row justify-between items-start mb-3.5">
                  <View
                    className={`w-11 h-11 rounded-xl items-center justify-center ${role.iconBgClass}`}
                  >
                    <Ionicons name={role.icon} size={22} color={role.iconColor} />
                  </View>
                  {/* Radio dot */}
                  <View
                    className={`w-5 h-5 rounded-full border-[1.5px] items-center justify-center ${
                      isOn ? 'bg-[#0a1c63] border-[#0a1c63]' : 'bg-white border-slate-300'
                    }`}
                  >
                    {isOn && <Ionicons name="checkmark" size={11} color="#ffffff" />}
                  </View>
                </View>
                <Text className="text-[15px] font-bold text-[#0f172a] mb-1">{role.label}</Text>
                <Text className="text-[12px] leading-4 text-slate-500">{role.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Wide "Something else" card */}
        {(() => {
          const isOn = selected === wideRole.key;
          return (
            <Pressable
              onPress={() => setSelected(wideRole.key)}
              className={`flex-row items-center gap-3 p-4 rounded-2xl border-[1.5px] mb-3.5 ${
                isOn ? 'bg-[#eef1fb] border-[#0a1c63]' : 'bg-white border-slate-200'
              }`}
            >
              <View
                className={`w-11 h-11 rounded-xl items-center justify-center shrink-0 ${wideRole.iconBgClass}`}
              >
                <Ionicons name={wideRole.icon} size={22} color={wideRole.iconColor} />
              </View>
              <View className="flex-1">
                <Text className="text-[15px] font-bold text-[#0f172a] mb-0.5">{wideRole.label}</Text>
                <Text className="text-[12px] text-slate-500">{wideRole.sub}</Text>
              </View>
              <View
                className={`w-5 h-5 rounded-full border-[1.5px] items-center justify-center shrink-0 ${
                  isOn ? 'bg-[#0a1c63] border-[#0a1c63]' : 'bg-white border-slate-300'
                }`}
              >
                {isOn && <Ionicons name="checkmark" size={11} color="#ffffff" />}
              </View>
            </Pressable>
          );
        })()}

        {/* Hint */}
        <View className="flex-row items-center gap-2">
          <Ionicons name="information-circle-outline" size={16} color="#94a3b8" />
          <Text className="text-[12px] text-slate-400">You can change this later from your profile.</Text>
        </View>
      </ScrollView>

      {/* ── Footer ── */}
      <View className="px-6 pb-5 pt-3 border-t border-slate-100 gap-2.5">
        {error && (
          <View className="flex-row items-center justify-center gap-1.5">
            <Ionicons name="alert-circle-outline" size={16} color="#b91c1c" />
            <Text className="text-[13px] font-medium text-red-700">
              Couldn't save your selection. Please try again.
            </Text>
          </View>
        )}

        <Pressable
          onPress={onContinue}
          disabled={!selected || saving}
          className={`h-[54px] rounded-[14px] bg-[#f5c518] items-center justify-center flex-row gap-2 ${
            !selected || saving ? 'opacity-55' : 'opacity-100'
          }`}
        >
          {saving ? (
            <ActivityIndicator color="#0a1c63" />
          ) : selected ? (
            <>
              <Text className="text-base font-extrabold text-[#0a1c63]">
                Continue as {ROLES.find((r) => r.key === selected)?.label}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#0a1c63" />
            </>
          ) : (
            <Text className="text-base font-extrabold text-[#0a1c63]">
              Select your work to continue
            </Text>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
