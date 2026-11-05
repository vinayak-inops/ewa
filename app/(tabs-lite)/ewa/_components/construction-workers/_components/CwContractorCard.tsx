import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  contractorName: string;
  contractorPhone?: string;
};

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function CwContractorCard({ contractorName, contractorPhone }: Props) {
  const initials = getInitials(contractorName || 'K');

  const handleCall = () => {
    if (contractorPhone) {
      void Linking.openURL(`tel:${contractorPhone}`);
    }
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        <View style={styles.meta}>
          <Text style={styles.label}>My contractor</Text>
          <Text style={styles.name}>{contractorName || '[Contractor name]'}</Text>
        </View>

        <Pressable style={styles.callBtn} onPress={handleCall} hitSlop={8}>
          <Ionicons name="call-outline" size={18} color="#fff" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ebe5dd',
    borderRadius: 14,
    padding: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f1e7da',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3b2a1e',
  },
  meta: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontSize: 11,
    color: '#8a8079',
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f1a16',
  },
  callBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3b2a1e',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
