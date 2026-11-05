import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

const APP_FONT_FAMILY = 'Inter';

const rules = [
  'Complete at least 7 working days in the current wage cycle.',
  'Minimum net earned amount should be Rs. 500 before raising a claim.',
  'Maximum claim per request is up to 50% of earned wages.',
  'One claim is allowed per day, up to 4 claims per month.',
  'No pending compliance issues or attendance mismatch should exist.',
  'Bank account details must be active and verified.',
  'Approved claims are usually settled within 24 working hours.',
];

export function ClaimRulesBody() {
  return (
    <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator={false}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Before You Claim</Text>
        <Text style={styles.summaryText}>
          Check these rules before submitting your earned wage claim request.
        </Text>
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Eligibility Rules</Text>
        <Text style={styles.sectionMeta}>{rules.length} checks</Text>
      </View>

      <View style={styles.card}>
        {rules.map((rule, index) => (
          <View key={rule} style={styles.ruleRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{index + 1}</Text>
            </View>
            <View style={styles.ruleBody}>
              <Text style={styles.ruleTitle}>Rule {index + 1}</Text>
              <Text style={styles.ruleText}>{rule}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.noteCard}>
        <Ionicons name="information-circle-outline" size={18} color="#1d4ed8" />
        <Text style={styles.noteText}>
          Claims are subject to company policy and approval checks based on attendance and payroll status.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sheet:        { flex: 1, backgroundColor: '#f8fafc', borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  sheetContent: { padding: 14, gap: 12, paddingBottom: 120 },

  summaryCard:  { backgroundColor: '#eef2ff', borderRadius: 12, borderWidth: 1, borderColor: '#c7d2fe', paddingHorizontal: 12, paddingVertical: 10 },
  summaryTitle: { fontFamily: APP_FONT_FAMILY, fontSize: 14, fontWeight: '800', color: '#1e3a8a' },
  summaryText:  { fontFamily: APP_FONT_FAMILY, marginTop: 2, fontSize: 12, color: '#334155', lineHeight: 17 },

  sectionHead:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 },
  sectionTitle: { fontFamily: APP_FONT_FAMILY, fontSize: 14, fontWeight: '700', color: '#0f172a' },
  sectionMeta:  { fontFamily: APP_FONT_FAMILY, fontSize: 11, color: '#64748b', fontWeight: '600' },

  card:         { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  ruleRow:      { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  badge:        { width: 26, height: 26, borderRadius: 13, backgroundColor: '#dbeafe', alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  badgeText:    { fontFamily: APP_FONT_FAMILY, color: '#1d4ed8', fontSize: 12, fontWeight: '800' },
  ruleBody:     { flex: 1 },
  ruleTitle:    { fontFamily: APP_FONT_FAMILY, fontSize: 12, color: '#334155', fontWeight: '700', marginBottom: 2 },
  ruleText:     { fontFamily: APP_FONT_FAMILY, fontSize: 13, lineHeight: 19, color: '#0f172a' },

  noteCard:     { backgroundColor: '#eff6ff', borderRadius: 14, borderWidth: 1, borderColor: '#bfdbfe', paddingHorizontal: 12, paddingVertical: 11, flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  noteText:     { fontFamily: APP_FONT_FAMILY, flex: 1, fontSize: 12, lineHeight: 17, color: '#1e3a8a' },
});
