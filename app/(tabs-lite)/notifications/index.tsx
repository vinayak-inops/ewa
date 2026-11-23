import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Types & Data ─────────────────────────────────────────────────────────────

type Kind     = 'alert' | 'time' | 'money';
type Category = 'attendance' | 'salary' | 'docs';

interface Notification {
  id: string;
  group: 'Today' | 'This week' | 'Earlier';
  when: string;
  kind: Kind;
  category: Category;
  tag: string;
  title: string;
  body: string;
  unread: boolean;
}

const INITIAL: Notification[] = [
  {
    id: 'n1', group: 'Today', when: '9:10 AM', kind: 'alert', category: 'docs', tag: 'Docs',
    title: 'Medical checkup overdue',
    body: 'It was due on 01 Jan 2026. Book now to avoid being stopped at the gate.',
    unread: true,
  },
  {
    id: 'n2', group: 'Today', when: '1:20 PM', kind: 'time', category: 'attendance', tag: 'Attendance',
    title: 'Shift starts in 30 minutes',
    body: 'B Shift · 14:00–22:00. Face punch at your allotted gate.',
    unread: true,
  },
  {
    id: 'n3', group: 'This week', when: 'Mon', kind: 'money', category: 'salary', tag: 'Salary',
    title: 'Salary credited',
    body: '₹ [amount] for October has been credited to PNB ••1007.',
    unread: true,
  },
  {
    id: 'n4', group: 'This week', when: 'Tue', kind: 'time', category: 'docs', tag: 'Docs',
    title: 'Work order ending soon',
    body: 'AP26238048 ends on 31 Dec 2026. Ask your contractor about renewal.',
    unread: false,
  },
  {
    id: 'n5', group: 'Earlier', when: '28 Oct', kind: 'alert', category: 'docs', tag: 'Docs',
    title: 'Bank name mismatch',
    body: 'The name on your bank account does not match your profile. Report it to HR.',
    unread: false,
  },
  {
    id: 'n6', group: 'Earlier', when: '25 Oct', kind: 'money', category: 'salary', tag: 'Salary',
    title: 'EWA request approved',
    body: '₹ [amount] will reach your bank by [date].',
    unread: false,
  },
];

const GROUP_ORDER: Notification['group'][] = ['Today', 'This week', 'Earlier'];

const FILTERS: { key: 'all' | Category; label: string }[] = [
  { key: 'all',        label: 'All'        },
  { key: 'attendance', label: 'Attendance' },
  { key: 'salary',     label: 'Salary'     },
  { key: 'docs',       label: 'Docs'       },
];

// ─── Style helpers ────────────────────────────────────────────────────────────

const KIND_ICON: Record<Kind, React.ComponentProps<typeof Ionicons>['name']> = {
  alert: 'warning-outline',
  time:  'time-outline',
  money: 'card-outline',
};

const KIND_ICON_COLOR: Record<Kind, string> = {
  alert: '#d64545',
  time:  '#dd6b20',
  money: '#2f855a',
};

const KIND_ICON_BG_CLASS: Record<Kind, string> = {
  alert: 'bg-[#fde8e8]',
  time:  'bg-[#fff1e0]',
  money: 'bg-[#e3f1e7]',
};

const KIND_BORDER_CLASS: Record<Kind, string> = {
  alert: 'border-[#f4b8b8]',
  time:  'border-[#f6cfa3]',
  money: 'border-[#a9d6b8]',
};

// ─── Components ───────────────────────────────────────────────────────────────

function NoteCard({ item, onPress }: { item: Notification; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className={`bg-white rounded-xl p-3 px-[14px] flex-row gap-3 active:bg-[#f8f9fb] elevation-1 shadow-black/[0.04] border-[1.5px] ${item.unread ? KIND_BORDER_CLASS[item.kind] : 'border-transparent'}`}
    >
      {/* Icon box */}
      <View
        className={`w-[34px] h-[34px] rounded-[9px] items-center justify-center shrink-0 ${KIND_ICON_BG_CLASS[item.kind]}`}
      >
        <Ionicons name={KIND_ICON[item.kind]} size={17} color={KIND_ICON_COLOR[item.kind]} />
      </View>

      {/* Content */}
      <View className="flex-1 min-w-0">
        {/* Title row */}
        <View className="flex-row items-start gap-2">
          <Text className={`flex-1 text-sm text-[#1d2433] ${item.unread ? 'font-bold' : 'font-semibold'}`}>
            {item.title}
          </Text>
          <View className="flex-row items-center gap-[6px] mt-[2px] shrink-0">
            <Text className="text-[11px] text-[#6b7385]">{item.when}</Text>
            {item.unread && (
              <View className="w-[7px] h-[7px] rounded-full bg-[#1f6b3a]" />
            )}
          </View>
        </View>

        {/* Body */}
        <Text className="text-[12.5px] text-[#6b7385] leading-[19px] mt-1">
          {item.body}
        </Text>

        {/* Tag */}
        <View className="self-start mt-2 bg-[#eef0f4] rounded-[5px] px-2 py-[3px]">
          <Text className="text-[11px] font-medium text-[#5b6475]">{item.tag}</Text>
        </View>
      </View>
    </Pressable>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [items, setItems]         = useState<Notification[]>(INITIAL);
  const [activeFilter, setFilter] = useState<'all' | Category>('all');

  const unreadCount = items.filter(n => n.unread).length;

  const markAllRead = () => setItems(prev => prev.map(n => ({ ...n, unread: false })));

  const markRead = (id: string) =>
    setItems(prev => prev.map(n => n.id === id ? { ...n, unread: false } : n));

  const filtered = activeFilter === 'all'
    ? items
    : items.filter(n => n.category === activeFilter);

  return (
    <View className="flex-1 bg-[#f1f3f6]">
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <SafeAreaView edges={['top']} className="bg-[#0f1c2d]">
        <View className="pt-[14px] pb-4 px-5 flex-row justify-between items-center">
          {/* Left: back + title */}
          <View className="flex-row items-center gap-3">
            <Pressable hitSlop={10} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View>
              <Text className="text-[20px] font-bold text-white tracking-[-0.2]">Notifications</Text>
              <Text className="text-[13px] text-[#c8d2e0] mt-[3px]">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </Text>
            </View>
          </View>

          {/* Right: mark all read */}
          <Pressable
            onPress={markAllRead}
            disabled={unreadCount === 0}
            className={`bg-[#1a2d42] border border-white/[0.18] rounded-full px-3 py-[7px] flex-row items-center gap-[5px] ${unreadCount === 0 ? 'opacity-[0.45]' : 'opacity-100'}`}
          >
            <Ionicons name="checkmark-done-outline" size={13} color="#fff" />
            <Text className="text-xs font-semibold text-white">Mark all read</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      {/* ── Filter tabs ── */}
      <View className="bg-white border-b border-[#e3e6eb]">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 4 }}
        >
          {FILTERS.map(f => (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              className={`px-2 pt-3 pb-[10px] border-b-2 ${activeFilter === f.key ? 'border-b-[#1d2433]' : 'border-b-transparent'}`}
            >
              <Text className={`text-[13px] ${activeFilter === f.key ? 'font-bold text-[#1d2433]' : 'font-medium text-[#6b7385]'}`}>
                {f.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* ── Content ── */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {filtered.length === 0 ? (
          <Text className="text-center text-[#6b7385] text-[13px] py-12">
            No notifications here yet.
          </Text>
        ) : (
          GROUP_ORDER.filter(g => filtered.some(n => n.group === g)).map(group => (
            <View key={group}>
              <Text className="text-[13px] font-bold text-[#1d2433] mt-4 mb-[10px] mx-[2px]">
                {group}
              </Text>
              <View className="gap-[10px]">
                {filtered.filter(n => n.group === group).map(item => (
                  <NoteCard key={item.id} item={item} onPress={() => markRead(item.id)} />
                ))}
              </View>
            </View>
          ))
        )}

        {/* Manage notifications */}
        <Pressable
          onPress={() => router.push('/(tabs-lite)/settings/notifications' as any)}
          className="mt-[18px] flex-row items-center justify-center gap-2 bg-white border border-[#e3e6eb] rounded-[10px] py-[13px] active:opacity-80"
        >
          <Ionicons name="options-outline" size={16} color="#1d2433" />
          <Text className="text-sm font-semibold text-[#1d2433]">Manage notifications</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
