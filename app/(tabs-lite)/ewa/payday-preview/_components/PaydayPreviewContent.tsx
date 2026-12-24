import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StatusBar,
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
      hitSlop={8}
      className={`w-10 h-[22px] rounded-full justify-center px-[2px] ${value ? 'bg-[#93c5fd]' : 'bg-[#d1d5db]'}`}
    >
      <View className={`w-[18px] h-[18px] rounded-full bg-white elevation-2 ${value ? 'self-end' : 'self-start'}`} />
    </Pressable>
  );
}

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
    <View className="flex-1 bg-[#f1f5f9]" style={{ paddingTop: insets.top }}>
      <StatusBar barStyle="light-content" backgroundColor="#0a1c63" />

      <ScreenHeader
        title="Payday preview"
        backgroundColor="#0a1c63"
        onBack={() => router.push('/(tabs-lite)/ewa' as any)}
      />

      <View className="" style={{ height: HEADER_SPACER_HEIGHT(insets.top) }} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        className="px-4 pt-1"
      >
        {/* ── Hero card ── */}
        <View className="bg-[#1a237e] rounded-[14px] px-5 pt-[18px] pb-5 mb-3">
          <Text className="text-white text-[13px] font-medium mb-2">
            You'll get in hand on{' '}
            <Text className="font-bold text-white">[{payday}]</Text>
          </Text>
          <Text className="mb-2">
            <Text className="text-white text-[46px] font-black">₹</Text>
            <Text className="text-white text-[46px] font-black">[in-hand]</Text>
          </Text>
          <Text className="text-[#9fa8da] text-[12px]">
            Estimate. Updates daily with your attendance.
          </Text>
        </View>

        {/* ── Breakdown ── */}
        <View className="bg-white rounded-[14px] border border-[#e2e8f0] px-4 mb-3">
          {/* Row 1 */}
          <View className="flex-row items-center justify-between py-[14px]">
            <View className="flex-1 mr-3">
              <Text className="text-[13px] text-[#334155] font-medium">Salary earned so far</Text>
              <Text className="text-[11px] text-[#94a3b8] mt-[2px]">
                {daysWorked > 0 ? daysWorked : '—'} days worked, till {tillDate}
              </Text>
            </View>
            <Text className="text-[13px] font-medium text-[#0f172a]">{formatCurrency(earned)}</Text>
          </View>

          <View className="h-px bg-[#f1f5f9]" />

          {/* Row 2 */}
          <View className="flex-row items-center justify-between py-[14px]">
            <View className="flex-1 mr-3">
              <Text className="text-[13px] text-[#334155] font-medium">Taken early (Salary++)</Text>
              <Text className="text-[11px] text-[#94a3b8] mt-[2px]">
                {txCount > 0 ? `${txCount} withdrawal${txCount > 1 ? 's' : ''}` : 'No withdrawals'}
              </Text>
            </View>
            <Text className="text-[13px] font-medium text-[#0f172a]">{formatCurrency(withdrawn)}</Text>
          </View>

          <View className="h-px bg-[#f1f5f9]" />

          {/* Row 3 */}
          <View className="flex-row items-center justify-between py-[14px]">
            <Text className="text-[13px] text-[#334155] font-medium">Salary++ fee</Text>
            <Text className="text-[13px] font-medium text-[#0f172a]">{formatCurrency(fee)}</Text>
          </View>

          <View className="h-px bg-[#f1f5f9]" />

          {/* Row 4 */}
          <View className="flex-row items-center justify-between py-[14px]">
            <Text className="text-[13px] text-[#334155] font-medium">PF, ESI &amp; other cuts</Text>
            <Text className="text-[13px] font-medium text-[#0f172a]">{formatCurrency(statutory)}</Text>
          </View>

          <View className="h-px bg-[#e2e8f0] my-[2px]" />

          {/* In hand */}
          <View className="flex-row items-center justify-between py-[14px]">
            <Text className="text-[14px] font-extrabold text-[#0f172a]">In hand</Text>
            <Text className="text-[14px] font-extrabold text-[#0f172a]">{formatCurrency(inHand)}</Text>
          </View>
        </View>

        {/* ── My own limit toggle ── */}
        <View className="flex-row items-center justify-between bg-white rounded-[14px] px-4 py-[14px] mb-3">
          <View className="flex-1">
            <Text className="text-[14px] font-semibold text-[#0f172a]">My own limit</Text>
            <Text className="text-[11px] text-[#94a3b8] mt-[3px]">
              {ownLimit ? 'On' : 'Off'} · company limit {formatCurrency(limit)}
            </Text>
          </View>
          <CustomToggle value={ownLimit} onValueChange={setOwnLimit} />
        </View>

        {/* ── Attendance check ── */}
        <Pressable
          className="flex-row items-center justify-between bg-white rounded-[14px] border border-[#e2e8f0] px-4 py-4 elevation-1"
          onPress={() => router.push('/(tabs-lite)/ewa/attendance' as any)}
        >
          <Text className="text-[13px] font-medium text-[#1d4ed8]">Attendance looks wrong? Check days</Text>
          <Ionicons name="chevron-forward" size={16} color="#64748b" />
        </Pressable>
      </ScrollView>
    </View>
  );
}
