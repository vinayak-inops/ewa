import { Ionicons } from '@expo/vector-icons';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function EwaNotActive() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Earned Wage Access</Text>
        <Text style={styles.badgeText}>Not active</Text>
      </View>

      {/* Illustration */}
      <View style={styles.illustrationWrap}>
        <View style={styles.circle}>
          <View style={styles.cardBack} />
          <View style={styles.cardFront}>
            <View style={styles.cardChip} />
          </View>
          <View style={styles.lockBadge}>
            <Ionicons name="lock-closed" size={16} color="#fff" />
          </View>
        </View>
      </View>

      {/* Body */}
      <View style={styles.body}>
        <Text style={styles.heading}>
          Salary++ isn't switched on for{'\n'}your company yet
        </Text>

        <Text style={styles.subText}>
          Your employer decides whether to offer early salary access. Once they turn it on, you can take part of the salary you've already earned — before payday.
        </Text>

        <Pressable
          style={styles.primaryBtn}
          android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
          onPress={() => {}}
        >
          <Ionicons name="send-outline" size={16} color="#fff" />
          <Text style={styles.primaryBtnText}>Ask my HR to enable it</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryBtn}
          android_ripple={{ color: 'rgba(10,28,99,0.06)' }}
          onPress={() => {}}
        >
          <Ionicons name="notifications-outline" size={18} color="#0f172a" />
          <Text style={styles.secondaryBtnText}>Notify me when it's available</Text>
        </Pressable>

        <Text style={styles.supportText}>
          Questions? Write to{' '}
          <Text
            style={styles.supportLink}
            onPress={() => Linking.openURL('mailto:support@inops.tech')}
          >
            support@inops.tech
          </Text>
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#fff',
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#f97316',
  },

  // Illustration
  illustrationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    backgroundColor: '#fff',
  },
  circle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: '#e8edf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBack: {
    position: 'absolute',
    width: 108,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#7b9fd4',
    top: 54,
    left: 36,
  },
  cardFront: {
    position: 'absolute',
    width: 112,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#1e3a8a',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    padding: 10,
    top: 64,
    left: 34,
  },
  cardChip: {
    width: 32,
    height: 10,
    borderRadius: 3,
    backgroundColor: '#ffffff',
    opacity: 0.35,
    marginTop: 6,
  },
  lockBadge: {
    position: 'absolute',
    bottom: 36,
    right: 28,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#e8edf8',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },

  // Body
  body: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 8,
  },

  // Text
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    lineHeight: 32,
    marginBottom: 12,
  },
  subText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 32,
  },

  // Buttons
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0a1c63',
    borderRadius: 12,
    paddingVertical: 15,
    width: '100%',
    marginBottom: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 14,
    width: '100%',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 24,
  },
  secondaryBtnText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '500',
  },

  // Support
  supportText: {
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
  },
  supportLink: {
    color: '#f97316',
    fontWeight: '500',
  },
});
