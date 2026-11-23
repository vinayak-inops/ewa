import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ClaimRulesBody } from '../../claim-rules/_components/ClaimRulesBody';

const APP_FONT_FAMILY = 'Inter';

export default function EwaClaimRulesPage() {
  const router = useRouter();

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <View style={styles.leftGroup}>
            <Pressable onPress={() => router.push('/(tabs-lite)/ewa' as any)} hitSlop={8} style={styles.backButton}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </Pressable>
            <Text style={styles.title}>Earned Wage Access</Text>
          </View>
          <View style={styles.topIcons}>
            <Pressable hitSlop={8} onPress={() => router.push('/(tabs-lite)/notifications' as any)}><Ionicons name="notifications-outline" size={18} color="#fff" /></Pressable>
            <Ionicons name="settings-outline" size={18} color="#fff" />
          </View>
        </View>
      </View>

      <ClaimRulesBody />
    </View>
  );
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: '#0a1c63' },
  header:     { paddingTop: 58, paddingHorizontal: 16, paddingBottom: 14 },
  topRow:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leftGroup:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  topIcons:   { flexDirection: 'row', gap: 14 },
  title:      { fontFamily: APP_FONT_FAMILY, color: '#fff', fontSize: 19, fontWeight: '800' },
});
