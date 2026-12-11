import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const HELPDESK_PHONE = '+910000000000';
const HELPDESK_HOURS = 'Mon–Sat · 9 am–6 pm';

type Faq = { q: string; a: string };

const FAQS: Faq[] = [
  {
    q: 'How do I punch in?',
    a: 'Go to **Attendance**, tap **Face punch** and stand inside your allotted punch area.',
  },
  {
    q: 'Why was I stopped at the gate?',
    a: 'Usually because your **work order**, **medical** or a document has expired. Check your Gate ID card and Deployment page, then call the HR helpdesk.',
  },
  {
    q: 'What is EWA?',
    a: '**Earned Wage Access** lets you take part of the salary you have already earned before payday. It is cut from your next salary.',
  },
  {
    q: 'When is my salary credited?',
    a: 'Salary is credited to your **salary account** on the date set by your contractor. You\'ll get a notification when it reaches your bank.',
  },
  {
    q: 'How do I change my bank details?',
    a: 'Open **Bank & ID** and tap **Report a mistake to HR**. HR will update the account after checking your documents.',
  },
];

function RichText({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <Text className="text-[13px] leading-[21px] text-[#6b7385]">
      {parts.map((part, i) =>
        i % 2 === 1
          ? <Text key={i} className="text-[#1e7a4c] font-semibold">{part}</Text>
          : part
      )}
    </Text>
  );
}

function FaqRow({ faq, open, onToggle, first }: {
  faq: Faq; open: boolean; onToggle: () => void; first?: boolean;
}) {
  return (
    <View className={first ? '' : 'border-t border-[#eceef2]'}>
      <Pressable
        onPress={onToggle}
        className="flex-row items-center gap-3 py-[15px] px-4 bg-white active:bg-[#f8fafb]"
      >
        <Text className="flex-1 text-[14px] font-semibold text-[#1d2433]">{faq.q}</Text>
        <View className={`shrink-0 ${open ? 'rotate-180' : 'rotate-0'}`}>
          <Ionicons name="chevron-down" size={16} color="#9aa1ab" />
        </View>
      </Pressable>

      {open && (
        <View className="px-4 pb-4">
          <RichText text={faq.a} />
        </View>
      )}
    </View>
  );
}

export default function HelpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [openIdx, setOpenIdx] = useState<number | null>(0);

  const toggle = (i: number) => setOpenIdx(prev => prev === i ? null : i);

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
          <Text className="text-[16px] font-semibold text-white">Help &amp; support</Text>
          <Text className="text-[12px] text-[#4fd1a5] mt-[2px]">We're here to help</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Action tiles ── */}
        <View className="flex-row gap-3">

          {/* Call HR — green primary tile */}
          <Pressable
            onPress={() => Linking.openURL(`tel:${HELPDESK_PHONE}`).catch(() => {})}
            className="flex-1 rounded-[14px] p-4 min-h-[120px] justify-between bg-[#1e7a4c] active:opacity-90"
          >
            <View className="w-[34px] h-[34px] rounded-[9px] bg-white/[0.16] items-center justify-center">
              <Ionicons name="call-outline" size={18} color="#fff" />
            </View>
            <View>
              <Text className="text-[14px] font-bold text-white">Call HR helpdesk</Text>
              <Text className="text-[12px] text-[#4fd1a5] mt-[3px]">{HELPDESK_HOURS}</Text>
            </View>
          </Pressable>

          {/* Raise a ticket — white secondary tile */}
          <Pressable
            onPress={() => {}}
            className="flex-1 rounded-[14px] p-4 min-h-[120px] justify-between bg-white border border-[#e7e9ee] active:opacity-90"
          >
            <View className="w-[34px] h-[34px] rounded-[9px] bg-[#e7f4ec] items-center justify-center">
              <Ionicons name="chatbubble-outline" size={18} color="#1e7a4c" />
            </View>
            <View>
              <Text className="text-[14px] font-bold text-[#1d2433]">Raise a ticket</Text>
              <Text className="text-[12px] text-[#6b7385] mt-[3px]">Track your issue</Text>
            </View>
          </Pressable>

        </View>

        {/* ── FAQ section ── */}
        <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-[22px] mb-[10px] mx-[2px]">
          Common questions
        </Text>

        <View className="bg-white rounded-[14px] border border-[#e7e9ee] overflow-hidden">
          {FAQS.map((faq, i) => (
            <FaqRow
              key={i}
              faq={faq}
              open={openIdx === i}
              onToggle={() => toggle(i)}
              first={i === 0}
            />
          ))}
        </View>

      </ScrollView>
    </View>
  );
}
