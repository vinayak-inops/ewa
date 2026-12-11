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
      className={`flex-row items-center gap-[14px] rounded-[14px] p-[14px] px-4 border active:opacity-90 ${
        selected
          ? 'bg-[#e7f4ec] border-[#1e7a4c]'
          : 'bg-white border-[#e7e9ee]'
      }`}
    >
      {/* Glyph box */}
      <View className={`w-[38px] h-[38px] rounded-[8px] items-center justify-center shrink-0 ${selected ? 'bg-white' : 'bg-[#f4f6f8]'}`}>
        <Text className="text-[16px] font-semibold text-[#1d2433]">{lang.glyph}</Text>
      </View>

      {/* Text */}
      <View className="flex-1">
        <Text className="text-[15px] font-semibold text-[#1d2433]">{lang.native}</Text>
        <Text className="text-[12px] text-[#1e7a4c] mt-[2px]">{lang.english}</Text>
      </View>

      {/* Radio */}
      <View className={`w-5 h-5 rounded-full border-2 items-center justify-center shrink-0 ${selected ? 'border-[#1e7a4c]' : 'border-[#c3c8d1]'}`}>
        {selected && (
          <View className="w-[10px] h-[10px] rounded-full bg-[#1e7a4c]" />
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
          <Text className="text-[16px] font-semibold text-white">Language</Text>
          <Text className="text-[12px] text-[#a3b4cc] mt-[2px]">భాష · भाषा</Text>
        </View>
      </View>

      {/* ── Options ── */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-[11px] font-semibold text-[#5b6475] uppercase tracking-[0.8px] mt-[14px] mb-[10px] mx-[2px]">
          Choose app language
        </Text>

        <View className="gap-[10px]">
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

      {/* ── Sticky apply button ── */}
      <View
        className="bg-white px-4 pt-[14px] border-t border-[#e7e9ee]"
        style={{ paddingBottom: Math.max(insets.bottom, 18) }}
      >
        <Pressable
          onPress={handleApply}
          className="bg-[#1e7a4c] rounded-[10px] py-[15px] items-center active:opacity-90"
        >
          <Text className="text-[15px] font-semibold text-white">Apply</Text>
        </Pressable>
      </View>
    </View>
  );
}
