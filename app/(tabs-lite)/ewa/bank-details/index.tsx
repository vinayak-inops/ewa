import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankDetailsBody } from '../../bank-details/_components/BankDetailsBody';

export default function EwaBankDetailsPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#0b1c4e" />

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Pressable onPress={() => router.push('/(tabs-lite)/ewa' as any)} hitSlop={8} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </Pressable>
            <View>
              <Text style={styles.headerTitle}>Bank details</Text>
              <Text style={styles.headerSub}>
                {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </View>
          </View>
          <View style={styles.headerIcons}>
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}><Ionicons name="notifications-outline" size={20} color="#fff" /></Pressable>
            <Pressable hitSlop={8}><Ionicons name="settings-outline" size={20} color="#fff" /></Pressable>
          </View>
        </View>
      </View>

      <BankDetailsBody />
    </View>
  );
}

const styles = StyleSheet.create({
  screen:      { flex: 1, backgroundColor: '#f1f5f9' },
  header:      { backgroundColor: '#0b1c4e', paddingHorizontal: 16, paddingBottom: 18 },
  headerRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerLeft:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn:     { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  headerSub:   { color: '#93b4d8', fontSize: 11, marginTop: 2 },
  headerIcons: { flexDirection: 'row', gap: 16 },
});
