import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  welfareRegistered: boolean;
  accidentPremium: string;
  onWelfarePress?: () => void;
  onCoverPress?: () => void;
};

export function CwLinkCards({
  welfareRegistered,
  accidentPremium,
  onWelfarePress,
  onCoverPress,
}: Props) {
  return (
    <View style={styles.wrap}>
      {/* Construction welfare card */}
      <Pressable
        style={[styles.card, styles.welfare]}
        onPress={onWelfarePress}
        android_ripple={{ color: '#f6e1a8' }}
      >
        <View style={[styles.iconBox, styles.welfareIcon]}>
          <Ionicons name="id-card-outline" size={20} color="#b7791f" />
        </View>
        <View style={styles.meta}>
          <Text style={styles.title}>Construction welfare card</Text>
          <Text style={styles.sub}>
            {welfareRegistered
              ? "Registered · view your card"
              : "Not registered · we’ll help you apply"}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#8a8079" />
      </Pressable>

      {/* Accident cover */}
      <Pressable
        style={styles.card}
        onPress={onCoverPress}
        android_ripple={{ color: '#efecfb' }}
      >
        <View style={[styles.iconBox, styles.coverIcon]}>
          <Ionicons name="shield-checkmark-outline" size={20} color="#6d5bd0" />
        </View>
        <View style={styles.meta}>
          <Text style={styles.title}>Accident cover at site</Text>
          <Text style={styles.sub}>
            <Text style={styles.accent}>{accidentPremium}</Text>/week, cut from payout
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#8a8079" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 10,
  },
  card: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ebe5dd',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  welfare: {
    backgroundColor: '#fff6e0',
    borderColor: '#f6e1a8',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  welfareIcon: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#f6e1a8',
  },
  coverIcon: {
    backgroundColor: '#efecfb',
  },
  meta: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1f1a16',
  },
  sub: {
    fontSize: 12,
    color: '#8a8079',
    marginTop: 2,
  },
  accent: {
    color: '#6d5bd0',
    fontWeight: '600',
  },
});
