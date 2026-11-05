import { StyleSheet, Text, View } from 'react-native';

type Props = {
  employeeName: string;
  paddingTop: number;
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function OaHeader({ employeeName, paddingTop }: Props) {
  return (
    <View style={[styles.header, { marginTop: paddingTop }]}>
      <View>
        <Text style={styles.greeting}>{getGreeting()}</Text>
        <Text style={styles.name}>{employeeName || '[Name]'}</Text>
      </View>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(employeeName || 'U')}</Text>
      </View>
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
  greeting: {
    fontSize: 12,
    color: '#6b7280',
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: '#12172b',
    marginTop: 2,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#eef0f8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1b2559',
  },
});
