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
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 12,
      paddingVertical: 14, paddingHorizontal: 16,
      borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2',
      backgroundColor: '#fff',
    }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#1d2433' }}>{title}</Text>
        <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 3 }}>{sub}</Text>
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
    <View style={{ flex: 1, backgroundColor: '#f1f3f6' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <View style={{ backgroundColor: '#0f1c2d', paddingTop: insets.top + 14, paddingBottom: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/settings' as any)} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </Pressable>
        <View>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>Notifications</Text>
          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>Choose what you want to hear about</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {GROUPS.map(group => (
          <View key={group.name}>
            {/* Section label */}
            <Text style={{
              fontSize: 11, fontWeight: '600', color: '#5b6475',
              textTransform: 'uppercase', letterSpacing: 0.8,
              marginTop: 18, marginBottom: 10, marginHorizontal: 2,
            }}>
              {group.name}
            </Text>

            {/* Card */}
            <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
              {group.items.map((item, i) => (
                <ToggleRow
                  key={item.key}
                  title={item.title}
                  sub={item.sub}
                  value={prefs[item.key]}
                  onChange={val => toggle(item.key, val)}
                  first={i === 0}
                />
              ))}
            </View>
          </View>
        ))}

        {/* Note */}
        <Text style={{ fontSize: 12, color: '#5b6475', lineHeight: 18, marginTop: 14, paddingHorizontal: 2 }}>
          Gate status alerts can't be turned off. They tell you if you are allowed to enter the plant.
        </Text>
      </ScrollView>
    </View>
  );
}
