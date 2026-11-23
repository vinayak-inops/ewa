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

/** Renders text with **bold** segments highlighted in green */
function RichText({ text }: { text: string }) {
  const parts = text.split(/\*\*(.+?)\*\*/g);
  return (
    <Text style={{ fontSize: 13, lineHeight: 21, color: '#6b7385' }}>
      {parts.map((part, i) =>
        i % 2 === 1
          ? <Text key={i} style={{ color: '#2f9e5b', fontWeight: '500' }}>{part}</Text>
          : part
      )}
    </Text>
  );
}

function FaqRow({ faq, open, onToggle, first }: {
  faq: Faq; open: boolean; onToggle: () => void; first?: boolean;
}) {
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: '#eceef2' }}>
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => ({
          flexDirection: 'row', alignItems: 'center', gap: 12,
          paddingVertical: 15, paddingHorizontal: 16,
          backgroundColor: pressed ? '#fafbfc' : '#fff',
        })}
      >
        <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: '#1d2433' }}>{faq.q}</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }], flexShrink: 0 }}>
          <Ionicons name="chevron-down" size={16} color="#8a91a0" />
        </View>
      </Pressable>

      {open && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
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
    <View style={{ flex: 1, backgroundColor: '#f1f3f6' }}>
      <StatusBar barStyle="light-content" backgroundColor="#0f1c2d" />

      {/* ── Header ── */}
      <View style={{ backgroundColor: '#0f1c2d', paddingTop: insets.top + 14, paddingBottom: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable hitSlop={10} onPress={() => router.navigate('/(tabs-lite)/settings' as any)} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </Pressable>
        <View>
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>Help &amp; support</Text>
          <Text style={{ fontSize: 12, color: '#f5c451', marginTop: 2 }}>We're here to help</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >

        {/* ── Action tiles ── */}
        <View style={{ flexDirection: 'row', gap: 12 }}>

          {/* Call HR — green primary tile */}
          <Pressable
            onPress={() => Linking.openURL(`tel:${HELPDESK_PHONE}`).catch(() => {})}
            style={({ pressed }) => ({
              flex: 1, borderRadius: 12, padding: 16,
              minHeight: 120, justifyContent: 'space-between',
              backgroundColor: '#1f6b3a',
              shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="call-outline" size={18} color="#fff" />
            </View>
            <View>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Call HR helpdesk</Text>
              <Text style={{ fontSize: 12, color: '#f5c451', marginTop: 3 }}>{HELPDESK_HOURS}</Text>
            </View>
          </Pressable>

          {/* Raise a ticket — white secondary tile */}
          <Pressable
            onPress={() => {}}
            style={({ pressed }) => ({
              flex: 1, borderRadius: 12, padding: 16,
              minHeight: 120, justifyContent: 'space-between',
              backgroundColor: '#fff',
              shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: '#e3f1e7', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="chatbubble-outline" size={18} color="#1f6b3a" />
            </View>
            <View>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1d2433' }}>Raise a ticket</Text>
              <Text style={{ fontSize: 12, color: '#6b7385', marginTop: 3 }}>Track your issue</Text>
            </View>
          </Pressable>

        </View>

        {/* ── FAQ section ── */}
        <Text style={{
          fontSize: 11, fontWeight: '600', color: '#5b6475',
          textTransform: 'uppercase', letterSpacing: 0.8,
          marginTop: 22, marginBottom: 10, marginHorizontal: 2,
        }}>
          Common questions
        </Text>

        <View style={{ backgroundColor: '#fff', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 }}>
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
