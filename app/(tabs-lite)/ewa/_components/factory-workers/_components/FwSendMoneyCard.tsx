import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export function FwSendMoneyCard() {
  return (
    <Pressable style={styles.card} android_ripple={{ color: '#fff4e0' }}>
      <View style={styles.iconWrap}>
        <Ionicons name="home-outline" size={18} color="#b26a00" />
      </View>
      <View style={styles.meta}>
        <Text style={styles.title}>Send money home</Text>
        <Text style={styles.sub}>To family's bank or UPI</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#6b7280" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e8ee',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#fff4e0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  meta: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#141a2b',
  },
  sub: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 1,
  },
});
