import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { RootState } from '@/store';

function formatValue(value?: unknown): string {
  if (value === undefined || value === null || value === '') return 'Not provided';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    const list = value.map((v) => formatValue(v)).filter((v) => v !== 'Not provided');
    return list.length ? list.join(', ') : 'Not provided';
  }
  return 'Not provided';
}

function maskAccount(raw: string): string {
  if (raw.length <= 4) return raw;
  return '•'.repeat(raw.length - 4) + raw.slice(-4);
}

function maskId(raw: string): string {
  if (raw.length <= 4) return raw;
  return 'XXXX ' + raw.slice(-4);
}

export function getBankInitials(name: string): string {
  return name.split(' ').map((w) => w[0]).join('').slice(0, 3).toUpperCase();
}

export function BankDetailsBody() {
  const insets = useSafeAreaInsets();
  const employeeId = useSelector((s: RootState) => s.role.employeeId);
  const tenantCode = useSelector((s: RootState) => s.role.org);

  const [employeeProfile, setEmployeeProfile] = useState<Record<string, any> | null>(null);
  const [accountVisible, setAccountVisible]   = useState(false);
  const [copied, setCopied]                   = useState(false);

  const { loading } = useGetRequest<any[]>({
    url: 'contract_employee/search',
    method: 'POST',
    data: [
      ...(tenantCode ? [{ field: 'tenantCode', operator: 'eq', value: tenantCode }] : []),
      ...(employeeId ? [{ field: 'employeeID', operator: 'eq', value: employeeId }] : []),
    ],
    enabled: !!(tenantCode && employeeId),
    onSuccess: (data) => {
      if (Array.isArray(data) && data.length > 0) setEmployeeProfile(data[0]);
      else setEmployeeProfile(null);
    },
    onError: () => setEmployeeProfile(null),
  });

  const bankName   = useMemo(() => formatValue(employeeProfile?.bank?.bankName   ?? employeeProfile?.bankDetails?.bankName   ?? employeeProfile?.bankName),   [employeeProfile]);
  const ifscCode   = useMemo(() => formatValue(employeeProfile?.bank?.ifscCode   ?? employeeProfile?.bankDetails?.ifscCode   ?? employeeProfile?.ifscCode),   [employeeProfile]);
  const branchName = useMemo(() => formatValue(employeeProfile?.bank?.branchName ?? employeeProfile?.bankDetails?.branchName ?? employeeProfile?.branchName), [employeeProfile]);
  const rawAccount = useMemo(() => formatValue(employeeProfile?.bank?.accountNumber ?? employeeProfile?.bankDetails?.accountNumber ?? employeeProfile?.accountNumber), [employeeProfile]);

  const aadhaar = useMemo(() => formatValue(employeeProfile?.aadharNumber ?? employeeProfile?.aadharNo  ?? employeeProfile?.aadhaarNumber), [employeeProfile]);
  const uan     = useMemo(() => formatValue(employeeProfile?.uanNo        ?? employeeProfile?.uanNumber),  [employeeProfile]);
  const esi     = useMemo(() => formatValue(employeeProfile?.esiNo        ?? employeeProfile?.esiNumber),  [employeeProfile]);
  const pf      = useMemo(() => formatValue(employeeProfile?.pfNo         ?? employeeProfile?.pfNumber),   [employeeProfile]);

  const accountDisplay = rawAccount === 'Not provided'
    ? 'Not provided'
    : accountVisible ? rawAccount : maskAccount(rawAccount);

  const handleCopy = async () => {
    if (ifscCode === 'Not provided') return;
    await Share.share({ message: ifscCode });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const idFields = [
    { label: 'Aadhaar', value: aadhaar === 'Not provided' ? 'Not provided' : maskId(aadhaar) },
    { label: 'UAN',     value: uan },
    { label: 'ESI',     value: esi },
    { label: 'PF',      value: pf },
  ];

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
      showsVerticalScrollIndicator={false}
    >
      {loading && <Text style={styles.loadingText}>Loading details…</Text>}

      {/* ── Bank card ── */}
      <View style={styles.bankCard}>
        <View style={styles.bankRow}>
          <View style={styles.bankLogo}>
            <Text style={styles.bankLogoText}>{bankName !== 'Not provided' ? getBankInitials(bankName) : 'BNK'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.bankName}>{bankName}</Text>
            {branchName !== 'Not provided' && <Text style={styles.bankBranch}>{branchName}</Text>}
          </View>
        </View>

        <View style={styles.divider} />
        <Text style={styles.fieldMini}>Account number</Text>
        <View style={styles.accountRow}>
          <Text style={styles.accountNumber} numberOfLines={1}>{accountDisplay}</Text>
          <Pressable hitSlop={8} onPress={() => setAccountVisible((v) => !v)}>
            <Ionicons name={accountVisible ? 'eye-off-outline' : 'eye-outline'} size={18} color="rgba(255,255,255,0.6)" />
          </Pressable>
        </View>

        <View style={styles.divider} />
        <Text style={styles.fieldMini}>IFSC</Text>
        <View style={styles.ifscRow}>
          <Text style={styles.ifscCode}>{ifscCode}</Text>
          <Pressable style={styles.copyBtn} onPress={handleCopy}>
            <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={copied ? '#16a34a' : '#1d4ed8'} />
            <Text style={[styles.copyText, copied && { color: '#16a34a' }]}>{copied ? 'Copied' : 'Copy'}</Text>
          </Pressable>
        </View>
      </View>

      {/* ── Your IDs ── */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Your IDs</Text>
        <View style={styles.idGrid}>
          {idFields.map((f) => {
            const missing = f.value === 'Not provided';
            return (
              <View key={f.label} style={styles.idCell}>
                <Text style={styles.idLabel}>{f.label}</Text>
                <Text style={[styles.idValue, missing && styles.idMissing]}>{f.value}</Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* ── Ask HR row ── */}
      <Pressable style={styles.hrRow}>
        <Ionicons name="information-circle-outline" size={18} color="#64748b" />
        <Text style={styles.hrText}>Details wrong? Ask HR to update</Text>
        <Ionicons name="chevron-forward" size={16} color="#94a3b8" style={{ marginLeft: 'auto' }} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll:       { flex: 1 },
  content:      { padding: 16, gap: 12 },
  loadingText:  { color: '#64748b', fontSize: 13, textAlign: 'center', paddingVertical: 8 },

  card:         { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  bankCard:     { backgroundColor: '#0b1c4e', borderRadius: 16, padding: 16 },

  bankRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  bankLogo:     { width: 44, height: 44, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  bankLogoText: { color: '#0b1c4e', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  bankName:     { fontSize: 15, fontWeight: '700', color: '#fff' },
  bankBranch:   { fontSize: 12, color: '#93b4d8', marginTop: 2 },

  divider:      { height: 1, backgroundColor: 'rgba(255,255,255,0.12)', marginVertical: 12 },

  fieldMini:    { fontSize: 11, color: '#93b4d8', fontWeight: '600', marginBottom: 6 },
  accountRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  accountNumber:{ fontSize: 16, fontWeight: '700', color: '#fff', letterSpacing: 2, flex: 1, marginRight: 8 },

  ifscRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ifscCode:     { fontSize: 16, fontWeight: '700', color: '#fff', letterSpacing: 1 },
  copyBtn:      { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  copyText:     { fontSize: 12, fontWeight: '600', color: '#fff' },

  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 14 },
  idGrid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  idCell:       { width: '47%', backgroundColor: '#f8fafc', borderRadius: 10, padding: 12 },
  idLabel:      { fontSize: 11, color: '#94a3b8', fontWeight: '600', marginBottom: 6 },
  idValue:      { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  idMissing:    { color: '#f59e0b', fontWeight: '600', fontSize: 12 },

  hrRow:        { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 12, padding: 14 },
  hrText:       { fontSize: 13, color: '#475569', fontWeight: '500' },
});
