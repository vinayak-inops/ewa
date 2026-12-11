import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { Toggle } from '@/components/ui/Toggle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NotifItem = {
  key: string;
  title: string;
  sub: string;
  defaultOn: boolean;
};

type NotifGroup = {
  name: string;
  items: NotifItem[];
};

const GROUPS: NotifGroup[] = [
  {
    name: 'Work',
    items: [
      { key: 'shift',  title: 'Shift & punch reminders', sub: 'Before your shift starts and ends',  defaultOn: true  },
      { key: 'expiry', title: 'Expiry reminders',         sub: 'Medical, work order and documents', defaultOn: true  },
    ],
  },
  {
    name: 'Money',
    items: [
      { key: 'salary', title: 'Salary credited',  sub: 'When your salary reaches your bank', defaultOn: true  },
      { key: 'ewa',    title: 'EWA updates',       sub: 'Wage advance approved or rejected',  defaultOn: true  },
    ],
  },
  {
    name: 'Other',
    items: [
      { key: 'offers', title: 'Offers for you', sub: 'Discounts and partner offers', defaultOn: false },
    ],
  },
];

function buildDefaults(): Record<string, boolean> {
  const defaults: Record<string, boolean> = {};
  GROUPS.forEach(g => g.items.forEach(i => { defaults[i.key] = i.defaultOn; }));
  return defaults;
}

function ToggleRow({ title, sub, value, onChange, first }: {
  title: string; sub: string;
  value: boolean; onChange: (v: boolean) => void;
  first?: boolean;
}) {
  return (
    <View className={`flex-row items-center gap-3 py-[14px] px-4 bg-white${first ? '' : ' border-t border-[#eceef2]'}`}>
      <View className="flex-1 min-w-0">
        <Text className="text-[14px] font-semibold text-[#1d2433]">{title}</Text>
        <Text className="text-[12px] text-[#6b7385] mt-[3px]">{sub}</Text>
      </View>
      <Toggle value={value} onValueChange={onChange} />
    </View>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [prefs, setPrefs] = useState<Record<string, boolean>>(buildDefaults);

  const toggle = (key: string, val: boolean) => {
    setPrefs(prev => ({ ...prev, [key]: val }));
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
          <Text className="text-[16px] font-semibold text-white">Notifications</Text>
          <Text className="text-[12px] text-[#a3b4cc] mt-[2px]">Choose what you want to hear about</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {GROUPS.map(group => (
          <View key={group.name}>
            <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-[18px] mb-[10px] mx-[2px]">
              {group.name}
            </Text>

            <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
              {group.items.map((item, i) => (
                <ToggleRow
                  key={item.key}
                  title={item.title}
                  sub={item.sub}
                  value={prefs[item.key] ?? item.defaultOn}
                  onChange={val => toggle(item.key, val)}
                  first={i === 0}
                />
              ))}
            </View>
          </View>
        ))}

        <Text className="text-[12px] text-[#9aa1ab] leading-[18px] mt-[14px] px-[2px]">
          Gate status alerts can't be turned off. They tell you if you are allowed to enter the plant.
        </Text>
      </ScrollView>
    </View>
  );
}
