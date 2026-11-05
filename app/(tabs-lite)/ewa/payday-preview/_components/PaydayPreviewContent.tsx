import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HEADER_SPACER_HEIGHT, ScreenHeader } from '@/components/ui/ScreenHeader';
import { useGetRequest } from '@/hooks/api/useGetRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';

import {
  formatCurrency,
  hasDataObject,
  parseNumericValue,
} from '../../_utils/ewa-formatters';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'ta', label: 'தமிழ்' },
];

function CustomToggle({ value, onValueChange }: { value: boolean; onValueChange: (v: boolean) => void }) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      style={[toggleStyles.track, value && toggleStyles.trackOn]}
      hitSlop={8}
    >
      <View style={[toggleStyles.thumb, value && toggleStyles.thumbOn]} />
    </Pressable>
  );
}

const toggleStyles = StyleSheet.create({
  track: {
    width: 40,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#d1d5db',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  trackOn: { backgroundColor: '#93c5fd' },
  thumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  thumbOn: { alignSelf: 'flex-end' },
});

function getPayday(): string {
  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return lastDay.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function PaydayPreviewContent() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();

  const [lang, setLang]             = useState('en');
  const [ownLimit, setOwnLimit]     = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [tenantCode, setTenantCode] = useState('');
  const [ewaSummary, setEwaSummary] = useState<Record<string, any> | null>(null);
  const [transactions, setTransactions] = useState<any[]>([]);

  useEffect(() => {
    const run = async () => {
      const profile = await getBffUserProfile();
      if (!profile) return;
      setEmployeeId(profile.username);
      setTenantCode(profile.tenantCode);
    };
    void run();
  }, []);

  const currentMonthNumber = useMemo(() => new Date().getMonth() + 1, []);
  const currentYearNumber  = useMemo(() => new Date().getFullYear(), []);

  useGetRequest<any[]>({
    url: 'EWA_allowed_withdrawl/search',
    method: 'POST',
    data: [
      { field: 'employeeID', value: employeeId,         operator: 'eq' },
      { field: 'tenantCode', value: tenantCode,         operator: 'eq' },
      { field: 'month',      value: currentMonthNumber, operator: 'eq' },
      { field: 'year',       value: currentYearNumber,  operator: 'eq' },
    ],
    enabled: Boolean(employeeId && tenantCode),
    dependencies: [employeeId, tenantCode],
    onSuccess: (data) => {
      if (Array.isArray(data) && data.length > 0 && hasDataObject(data[0]))
        setEwaSummary(data[0] as Record<string, any>);
      else setEwaSummary(null);
    },
    onError: () => setEwaSummary(null),
  });

  useGetRequest<any[]>({
    url: 'EWA_withdrawal_application/search',
    method: 'POST',
    data: [
      { field: 'employeeID', value: employeeId, operator: 'eq' },
      { field: 'tenantCode', value: tenantCode, operator: 'eq' },
    ],
    enabled: Boolean(employeeId && tenantCode),
    dependencies: [employeeId, tenantCode],
    onSuccess: (data) => setTransactions(Array.isArray(data) ? data.filter(hasDataObject) : []),
    onError: () => setTransactions([]),
  });

  const earned    = parseNumericValue(ewaSummary?.earned    ?? ewaSummary?.totalEarned  ?? ewaSummary?.salary);
  const withdrawn = parseNumericValue(ewaSummary?.withdrawn ?? ewaSummary?.withdrawal   ?? ewaSummary?.spent);
  const fee       = parseNumericValue(ewaSummary?.fee       ?? ewaSummary?.charges      ?? ewaSummary?.processingFee);
  const statutory = parseNumericValue(ewaSummary?.statutory ?? ewaSummary?.deductions   ?? ewaSummary?.pf);
  const limit     = parseNumericValue(ewaSummary?.limit);
  const inHand    = Math.max(0, earned - withdrawn - fee - statutory);

  const daysWorked = parseNumericValue(ewaSummary?.daysWorked ?? ewaSummary?.workingDays);
  const tillDate   = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const payday     = getPayday();
  const txCount    = transactions.length;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor="#0a1c63" />

      <ScreenHeader
        title="Payday preview"
        backgroundColor="#0a1c63"
        onBack={() => router.push('/(tabs-lite)/ewa' as any)}
      />

      <View style={{ height: HEADER_SPACER_HEIGHT(insets.top) }} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 32 }]}
      >
        {/* ── Hero card ── */}
        <View style={styles.heroCard}>
          <Text style={styles.heroSub}>
            You'll get in hand on{' '}
            <Text style={styles.heroSubBold}>[{payday}]</Text>
          </Text>
          <Text style={styles.heroAmount}>
            <Text style={styles.heroRupee}>₹</Text>
            <Text style={styles.heroAmountBracket}>[in-hand]</Text>
          </Text>
          <Text style={styles.heroEstimate}>
            Estimate. Updates daily with your attendance.
          </Text>
        </View>

        {/* ── Breakdown ── */}
        <View style={styles.breakdownCard}>
          {/* Row 1 */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Text style={styles.rowLabel}>Salary earned so far</Text>
              <Text style={styles.rowSub}>
                {daysWorked > 0 ? daysWorked : '—'} days worked, till {tillDate}
              </Text>
            </View>
            <Text style={styles.rowValue}>{formatCurrency(earned)}</Text>
          </View>

          <View style={styles.divider} />

          {/* Row 2 */}
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Text style={styles.rowLabel}>Taken early (Salary++)</Text>
              <Text style={styles.rowSub}>
                {txCount > 0 ? `${txCount} withdrawal${txCount > 1 ? 's' : ''}` : 'No withdrawals'}
              </Text>
            </View>
            <Text style={styles.rowValue}>{formatCurrency(withdrawn)}</Text>
          </View>

          <View style={styles.divider} />

          {/* Row 3 */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Salary++ fee</Text>
            <Text style={styles.rowValue}>{formatCurrency(fee)}</Text>
          </View>

          <View style={styles.divider} />

          {/* Row 4 */}
          <View style={styles.row}>
            <Text style={styles.rowLabel}>PF, ESI &amp; other cuts</Text>
            <Text style={styles.rowValue}>{formatCurrency(statutory)}</Text>
          </View>

          <View style={styles.dividerThick} />

          {/* In hand */}
          <View style={styles.row}>
            <Text style={styles.rowLabelBold}>In hand</Text>
            <Text style={styles.rowValueBold}>{formatCurrency(inHand)}</Text>
          </View>
        </View>

        {/* ── My own limit toggle ── */}
        <View style={styles.toggleCard}>
          <View style={styles.toggleLeft}>
            <Text style={styles.toggleLabel}>My own limit</Text>
            <Text style={styles.toggleSub}>
              {ownLimit ? 'On' : 'Off'} · company limit {formatCurrency(limit)}
            </Text>
          </View>
          <CustomToggle value={ownLimit} onValueChange={setOwnLimit} />
        </View>

        {/* ── Attendance check ── */}
        <Pressable
          style={styles.attendanceRow}
          onPress={() => router.push('/(tabs-lite)/ewa/attendance' as any)}
        >
          <Text style={styles.attendanceText}>Attendance looks wrong? Check days</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748b" />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f1f5f9' },

  scrollContent: { paddingHorizontal: 16, paddingTop: 4, gap: 12 },

  /* Hero */
  heroCard: {
    backgroundColor: '#1a237e',
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
  },
  heroSub:          { color: '#fff', fontSize: 13, fontWeight: '500', marginBottom: 8 },
  heroSubBold:      { fontWeight: '700', color: '#fff' },
  heroAmount:       { marginBottom: 8 },
  heroRupee:        { color: '#fff', fontSize: 46, fontWeight: '900' },
  heroAmountBracket:{ color: '#fff', fontSize: 46, fontWeight: '900' },
  heroEstimate:     { color: '#9fa8da', fontSize: 12 },

  /* Breakdown */
  breakdownCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  rowLeft:      { flex: 1, marginRight: 12 },
  rowLabel:     { fontSize: 13, color: '#334155', fontWeight: '500' },
  rowSub:       { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  rowValue:     { fontSize: 13, fontWeight: '500', color: '#0f172a' },
  rowLabelBold: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  rowValueBold: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  divider:      { height: 1, backgroundColor: '#f1f5f9' },
  dividerThick: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 2 },

  /* Toggle */
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  toggleLeft:  { flex: 1 },
  toggleLabel: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  toggleSub:   { fontSize: 11, color: '#94a3b8', marginTop: 3 },

  /* Attendance */
  attendanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingVertical: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
  },
  attendanceText: { fontSize: 13, fontWeight: '500', color: '#1d4ed8' },
});
