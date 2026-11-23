import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StatusBar, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Language = {
  code: string;
  native: string;
  english: string;
  glyph: string;
};

const LANGUAGES: Language[] = [
  { code: 'en', native: 'English',   english: 'English', glyph: 'Aa' },
  { code: 'te', native: 'తెలుగు',    english: 'Telugu',  glyph: 'అ'  },
  { code: 'hi', native: 'हिन्दी',    english: 'Hindi',   glyph: 'अ'  },
];

function LanguageOption({ lang, selected, onSelect }: {
  lang: Language;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <Pressable
      onPress={onSelect}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'center', gap: 14,
        backgroundColor: selected ? '#eef7f0' : '#fff',
        borderRadius: 12, padding: 14, paddingHorizontal: 16,
        borderWidth: 1.5,
        borderColor: selected ? '#1f6b3a' : 'transparent',
        shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 1 },
        elevation: selected ? 0 : 2,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      {/* Glyph box */}
      <View style={{
        width: 38, height: 38, borderRadius: 8,
        backgroundColor: selected ? '#fff' : '#eef0f4',
        alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: '#1d2433' }}>{lang.glyph}</Text>
      </View>

      {/* Text */}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: '#1d2433' }}>{lang.native}</Text>
        <Text style={{ fontSize: 12, color: '#2f9e5b', marginTop: 2 }}>{lang.english}</Text>
      </View>

      {/* Radio */}
      <View style={{
        width: 20, height: 20, borderRadius: 10,
        borderWidth: 2, borderColor: selected ? '#1f6b3a' : '#c3c8d1',
        alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        {selected && (
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#1f6b3a' }} />
        )}
      </View>
    </Pressable>
  );
}

export default function LanguageScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [selected, setSelected] = useState('en');

  const handleApply = () => {
    router.navigate('/(tabs-lite)/settings' as any);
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
          <Text style={{ fontSize: 16, fontWeight: '600', color: '#fff' }}>Language</Text>
          <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>భాష · भाषा</Text>
        </View>
      </View>

      {/* ── Options ── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={{
          fontSize: 11, fontWeight: '600', color: '#5b6475',
          textTransform: 'uppercase', letterSpacing: 0.8,
          marginTop: 14, marginBottom: 10, marginHorizontal: 2,
        }}>
          Choose app language
        </Text>

        <View style={{ gap: 10 }}>
          {LANGUAGES.map(lang => (
            <LanguageOption
              key={lang.code}
              lang={lang}
              selected={selected === lang.code}
              onSelect={() => setSelected(lang.code)}
            />
          ))}
        </View>
      </ScrollView>

      {/* ── Sticky Apply button ── */}
      <View style={{
        backgroundColor: '#fff', paddingHorizontal: 16,
        paddingTop: 14, paddingBottom: Math.max(insets.bottom, 18),
        borderTopWidth: 1, borderTopColor: '#e3e6eb',
      }}>
        <Pressable
          onPress={handleApply}
          style={({ pressed }) => ({
            backgroundColor: pressed ? '#17532d' : '#1f6b3a',
            borderRadius: 10, paddingVertical: 15,
            alignItems: 'center',
          })}
        >
          <Text style={{ fontSize: 15, fontWeight: '600', color: '#fff' }}>Apply</Text>
        </Pressable>
      </View>
    </View>
  );
}
