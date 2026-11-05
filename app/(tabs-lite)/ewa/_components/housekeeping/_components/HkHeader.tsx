import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  languageLabel?: string;
};

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function HkHeader({ employeeName, languageLabel = 'ಕನ್ನಡ · Kannada' }: Props) {
  const initials = getInitials(employeeName || 'U');

  return (
    <View style={styles.header}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>

      <View style={styles.who}>
        <Text style={styles.name}>{employeeName || '[Name]'}</Text>
        <Text style={styles.lang}>{languageLabel}</Text>
      </View>

      <Pressable style={styles.audioBtn} hitSlop={8}>
        <Ionicons name="volume-high-outline" size={20} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ebe5fb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#4a2a9a',
  },
  who: {
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1d1b2e',
  },
  lang: {
    fontSize: 12,
    color: '#6f6a7d',
    marginTop: 1,
  },
  audioBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#4a2a9a',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
