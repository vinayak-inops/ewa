import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  paddingTop: number;
};

export function SgHeader({ employeeName, paddingTop }: Props) {
  return (
    <View style={[styles.header, { paddingTop }]}>
      <View>
        <Text style={styles.brand}>Salary++</Text>
        <Text style={styles.name}>{employeeName || '[Name]'}</Text>
      </View>
      <Pressable style={styles.helpBtn} hitSlop={6}>
        <Ionicons name="call-outline" size={15} color="#fff" />
        <Text style={styles.helpText}>Help</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  brand: {
    fontSize: 12,
    color: '#8C93B8',
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginTop: 2,
  },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#232B55',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  helpText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
