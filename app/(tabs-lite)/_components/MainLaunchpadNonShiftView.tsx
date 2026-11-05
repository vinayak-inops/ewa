import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ── Types ────────────────────────────────────────────────────────────────────

type DayStatus = 'present' | 'wfh' | 'today' | 'weekend' | 'future';

interface WeekDay {
  label: string;
  date: number | string;
  status: DayStatus;
}

interface LeaveBalance {
  count: number;
  type: string;
}

interface Shortcut {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  badge?: { text: string; variant: 'dark' | 'orange' };
  route: string;
}

// ── Static data ───────────────────────────────────────────────────────────────

const WEEK_DAYS: WeekDay[] = [
  { label: 'Mon', date: 'P',  status: 'present'  },
  { label: 'Tue', date: 'P',  status: 'present'  },
  { label: 'Wed', date: 'WH', status: 'wfh'      },
  { label: 'Thu', date: 22,   status: 'today'    },
  { label: 'Fri', date: 23,   status: 'future'   },
  { label: 'Sat', date: 'WO', status: 'weekend'  },
  { label: 'Sun', date: 'WO', status: 'weekend'  },
];

const LEAVE_BALANCES: LeaveBalance[] = [
  { count: 6,  type: 'Casual' },
  { count: 4,  type: 'Sick'   },
  { count: 12, type: 'Earned' },
];

const SHORTCUTS: Shortcut[] = [
  { icon: 'cash-outline',            label: 'Salary++',       badge: { text: 'Earn Wage', variant: 'dark' },     route: '/(tabs-lite)/ewa'          },
  { icon: 'document-text-outline',   label: 'Payslips',                                                          route: '/(tabs-lite)/reports'      },
  { icon: 'shield-checkmark-outline',label: 'My documents',                                                      route: '/(tabs-lite)/reports'      },
  { icon: 'checkmark-circle-outline',label: 'Approvals',      badge: { text: '3 pending', variant: 'orange' },   route: '/(tabs-lite)/applications' },
  { icon: 'home-outline',            label: 'Work from home',                                                    route: '/(tabs-lite)/attendance'   },
  { icon: 'create-outline',          label: 'Application',                                                       route: '/(tabs-lite)/applications' },
];

// ── Sub-components ────────────────────────────────────────────────────────────

function DayChip({ day }: { day: WeekDay }) {
  const chipStyle: Record<DayStatus, string> = {
    present: 'bg-green-100',
    wfh:     'bg-blue-100',
    today:   'bg-white border-2 border-dashed border-blue-500',
    weekend: 'bg-slate-100',
    future:  'bg-slate-100',
  };
  const textStyle: Record<DayStatus, string> = {
    present: 'text-green-800',
    wfh:     'text-blue-800',
    today:   'text-blue-500',
    weekend: 'text-slate-400',
    future:  'text-slate-400',
  };

  return (
    <View className="items-center gap-1.5">
      <Text className={`text-[11px] font-bold ${day.status === 'today' ? 'text-[#1A1D29]' : 'text-slate-400'}`}>
        {day.label}
      </Text>
      <View className={`w-[34px] h-[34px] rounded-[10px] items-center justify-center ${chipStyle[day.status]}`}>
        <Text className={`text-[12px] font-bold ${textStyle[day.status]}`}>
          {day.date}
        </Text>
      </View>
    </View>
  );
}

function ShortcutCard({ item }: { item: Shortcut }) {
  const router = useRouter();
  return (
    <TouchableOpacity
      onPress={() => router.push(item.route as any)}
      activeOpacity={0.8}
      className="bg-white rounded-[14px] p-4 justify-between"
      style={{ minHeight: 92 }}
    >
      <View className="flex-row items-center gap-2 mb-2">
        <Ionicons name={item.icon} size={22} color="#374151" />
        {item.badge && (
          <View className={`rounded-full px-2 py-0.5 ${item.badge.variant === 'dark' ? 'bg-[#1E2235]' : 'bg-orange-100'}`}>
            <Text className={`text-[10px] font-bold ${item.badge.variant === 'dark' ? 'text-white' : 'text-orange-800'}`}>
              {item.badge.text}
            </Text>
          </View>
        )}
      </View>
      <Text className="text-[#1A1D29] text-[14px] font-semibold">{item.label}</Text>
    </TouchableOpacity>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function MainLaunchpadNonShiftView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 bg-[#F3F4F8]">
      {/* ── HEADER ── */}
      <View
        className="bg-[#1E2235] flex-row items-center px-4 gap-3"
        style={{ paddingTop: insets.top + 12, paddingBottom: 18 }}
      >
        <View className="w-11 h-11 rounded-full bg-[#4F5BD5] border-2 border-[#8B95F0] items-center justify-center">
          <Text className="text-white font-bold text-[16px]">VS</Text>
        </View>
        <View className="flex-1">
          <Text className="text-white font-bold text-[16px]">Vinayak S</Text>
          <Text className="text-[#B8BDD0] text-[12px] mt-0.5">
            2501 · <Text className="text-[#FDBA74]">Admin</Text>
          </Text>
        </View>
        <TouchableOpacity className="w-11 h-11 items-center justify-center" activeOpacity={0.7}>
          <Ionicons name="notifications-outline" size={22} color="#fff" />
          <View className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-orange-500 border-2 border-[#1E2235]" />
        </TouchableOpacity>
        <TouchableOpacity className="w-11 h-11 items-center justify-center" activeOpacity={0.7}>
          <Ionicons name="settings-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ── TODAY HERO CARD ── */}
      <View className="bg-[#1E2235] px-4 pb-6">
        <View className="bg-white rounded-[16px] p-5 gap-4">
          {/* Date + status pill */}
          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] font-bold tracking-widest text-slate-500">TODAY · THU, 22 OCT</Text>
            <View className="bg-green-100 rounded-full px-3 py-1">
              <Text className="text-green-800 text-[11px] font-bold">Working day</Text>
            </View>
          </View>

          {/* Greeting */}
          <View>
            <Text className="text-[26px] font-extrabold text-[#1A1D29] leading-tight">Good morning, Vinayak</Text>
            <Text className="text-slate-500 text-[14px] mt-1">General shift · 09:30 – 18:30 · Flexi ±30 min</Text>
          </View>

          {/* Location */}
          <View className="bg-[#F3F4F8] rounded-[12px] p-3 flex-row items-center gap-2.5">
            <Ionicons name="location-outline" size={20} color="#16A34A" />
            <View className="flex-1">
              <Text className="text-[13px] font-semibold text-[#1A1D29]">Inside office zone</Text>
              <Text className="text-slate-500 text-[12px] mt-0.5">Admin Block · Plant 2 — Hosur</Text>
            </View>
            <TouchableOpacity activeOpacity={0.7}>
              <Text className="text-[#2F5BEA] text-[12px] font-semibold">Change</Text>
            </TouchableOpacity>
          </View>

          {/* Punch in button */}
          <TouchableOpacity
            onPress={() => router.push('/(tabs-lite)/attendance/face-punch' as any)}
            activeOpacity={0.85}
            className="bg-green-600 rounded-[14px] py-4 flex-row items-center justify-center gap-2.5"
          >
            <Ionicons name="scan-outline" size={22} color="#fff" />
            <Text className="text-white text-[17px] font-bold">Punch in</Text>
          </TouchableOpacity>

          {/* Hint row */}
          <View className="flex-row items-center justify-between">
            <Text className="text-slate-500 text-[12px]">Punch in by 10:00 to avoid a late mark</Text>
            <TouchableOpacity activeOpacity={0.7}>
              <Text className="text-[#2F5BEA] text-[12px] font-semibold">Work from home</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── MISSED PUNCH ALERT ── */}
        <View className="bg-orange-50 border border-orange-200 rounded-[14px] p-3.5 flex-row items-center gap-3">
          <View className="w-9 h-9 rounded-[10px] bg-orange-100 items-center justify-center flex-shrink-0">
            <Ionicons name="information-circle-outline" size={20} color="#C2410C" />
          </View>
          <View className="flex-1">
            <Text className="text-[14px] font-semibold text-[#1A1D29]">Missed punch-out on Mon, 19 Oct</Text>
            <Text className="text-[12px] text-orange-900 mt-0.5">Regularise by 25 Oct or it's marked half day</Text>
          </View>
          <TouchableOpacity activeOpacity={0.8} className="bg-white border border-orange-200 rounded-[10px] px-3 py-2.5">
            <Text className="text-[13px] font-bold text-orange-800">Fix</Text>
          </TouchableOpacity>
        </View>

        {/* ── THIS WEEK ── */}
        <View className="bg-white rounded-[16px] p-4 gap-3.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-[15px] font-bold text-[#1A1D29]">This week</Text>
            <Text className="text-slate-500 text-[13px]"><Text className="text-[#1A1D29] font-bold">26h 40m</Text> / 45h</Text>
          </View>
          <View className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <View className="h-full bg-[#2F5BEA] rounded-full" style={{ width: '59%' }} />
          </View>
          <View className="flex-row justify-between">
            {WEEK_DAYS.map((d, i) => <DayChip key={i} day={d} />)}
          </View>
          <View className="flex-row gap-3.5">
            {['P Present', 'WH Work from home', 'WO Week off'].map(l => (
              <Text key={l} className="text-[11px] text-slate-400">{l}</Text>
            ))}
          </View>
        </View>

        {/* ── LEAVE BALANCE ── */}
        <View className="bg-white rounded-[16px] p-4 gap-3.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-[15px] font-bold text-[#1A1D29]">Leave balance</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs-lite)/applications' as any)} activeOpacity={0.7}>
              <Text className="text-[#2F5BEA] text-[13px] font-semibold">Apply leave</Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row gap-2.5">
            {LEAVE_BALANCES.map(l => (
              <View key={l.type} className="flex-1 bg-[#F3F4F8] rounded-[12px] p-3">
                <Text className="text-[22px] font-extrabold text-[#1A1D29]">{l.count}</Text>
                <Text className="text-slate-500 text-[12px]">{l.type}</Text>
              </View>
            ))}
          </View>
          <View className="flex-row items-center gap-2.5 pt-2 border-t border-slate-100">
            <Ionicons name="calendar-outline" size={18} color="#2F5BEA" />
            <Text className="flex-1 text-[13px] text-[#1A1D29]">
              Next holiday · <Text className="font-bold">Kannada Rajyotsava</Text>
            </Text>
            <Text className="text-slate-500 text-[12px]">Sun, 1 Nov</Text>
          </View>
        </View>

        {/* ── SHORTCUTS ── */}
        <View className="flex-row items-center gap-3">
          <Text className="text-[11px] font-bold tracking-[1.6px] text-slate-400">SHORTCUTS</Text>
          <View className="flex-1 h-px bg-slate-200" />
        </View>
        <View className="flex-row flex-wrap gap-3">
          {SHORTCUTS.map((s, i) => (
            <View key={i} style={{ width: '47%' }}>
              <ShortcutCard item={s} />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
