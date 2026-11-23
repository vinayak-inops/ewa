import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSuccessState } from '@/components/ui/animated-success-state';
import AutoStatusUpdate from '@/components/ui/auto-status-update';
import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { useGetRequest } from '@/hooks/api/useGetRequest';
import { usePostRequest } from '@/hooks/api/usePostRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';

const WITHDRAWAL_COMMAND_URL = process.env.EXPO_PUBLIC_EWA_WITHDRAWAL_COMMAND_URL ?? 'EWA_withdrawal_application';
const WITHDRAWAL_COLLECTION_NAME =
  process.env.EXPO_PUBLIC_EWA_WITHDRAWAL_COLLECTION_NAME ?? 'EWA_withdrawal_application';
const EWA_ALLOWED_WITHDRAWAL_COMMAND_URL =
  process.env.EXPO_PUBLIC_EWA_ALLOWED_WITHDRAWAL_COMMAND_URL ?? 'EWA_allowed_withdrawl';
const EWA_ALLOWED_WITHDRAWAL_COLLECTION_NAME =
  process.env.EXPO_PUBLIC_EWA_ALLOWED_WITHDRAWAL_COLLECTION_NAME ?? 'EWA_allowed_withdrawl';


function formatCurrency(value?: unknown) {
  const numericValue =
    typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;

  if (Number.isNaN(numericValue)) return 'Rs. 0.00';

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
    .format(numericValue)
    .replace(/₹|â‚¹/g, 'Rs. ');
}

function resolveRecordId(record: Record<string, any> | null) {
  if (!record) return null;
  return record.id ?? record._id ?? record.ID ?? record.Id ?? null;
}

function resolveRequestReference(record: Record<string, any> | null) {
  if (!record) return null;
  return record._id ?? null;
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function getCurrentISOString() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');

  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = pad(Math.floor(absOffset / 60));
  const offsetMins = pad(absOffset % 60);

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}.00${sign}${offsetHours}:${offsetMins}`;
}

export default function LiteInformationScreen() {
  const router = useRouter();
  const isRedirectingRef = useRef(false);
  const pendingWithdrawalAmount = useRef(0);
  const pendingRequestReference = useRef<string | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [tenantCode, setTenantCode] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [ewaSummary, setEwaSummary] = useState<Record<string, any> | null>(null);
  const [bankDetails, setBankDetails] = useState<{ bankName: string; accountNumber: string; branchName: string; ifscCode: string } | null>(null);
  const [successState, setSuccessState] = useState<{
    amount: number;
    reason: string;
    reference: string;
    workflowState?: unknown;
    _id: string;
  } | null>(null);
  const [createdRequestId, setCreatedRequestId] = useState<string | null>(null);
  const [showAutoStatus, setShowAutoStatus] = useState(false);

  const currentMonthNumber = useMemo(() => new Date().getMonth() + 1, []);
  const currentYearNumber = useMemo(() => new Date().getFullYear(), []);

  useEffect(() => {
    const run = async () => {
      const profile = await getBffUserProfile();
      if (!profile) return;
      setEmployeeId(profile.username);
      setTenantCode(profile.tenantCode);
    };
    void run();
  }, []);

  const resetFormState = useCallback(() => {
    setSuccessState(null);
    setAmount('');
    setReason('');
    setError('');
    setConfirmed(false);
    setCreatedRequestId(null);
    setShowAutoStatus(false);
    pendingRequestReference.current = null;
    pendingWithdrawalAmount.current = 0;
  }, []);

  const redirectToLogin = useCallback(() => {
    if (isRedirectingRef.current) return;
    isRedirectingRef.current = true;
    resetFormState();
    router.replace('/login');
  }, [resetFormState, router]);

  useFocusEffect(
    useCallback(() => {
      resetFormState();
      if (employeeId && tenantCode) {
        void refetchAvailableBalance();
      }
      return () => { resetFormState(); };
    }, [resetFormState, employeeId, tenantCode])
  );

  const numericAmount = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const availableAmount =
    typeof ewaSummary?.available === 'number'
      ? ewaSummary.available
      : typeof ewaSummary?.available === 'string' && ewaSummary.available.trim() !== ''
        ? Number(ewaSummary.available)
        : 0;
  const availableBalance = useMemo(() => formatCurrency(ewaSummary?.available), [ewaSummary]);
  const recordId = useMemo(() => resolveRecordId(ewaSummary), [ewaSummary]);
  const amountError =
    numericAmount > 0 && numericAmount > availableAmount
      ? `Amount cannot be greater than available balance (${availableBalance}).`
      : '';

  const { post: updateAllowedWithdrawal, loading: updatingAllowedWithdrawal } = usePostRequest<any>({
    url: EWA_ALLOWED_WITHDRAWAL_COMMAND_URL,
    onSuccess: (response) => {
      setError('');
      setSuccessState({
        amount: pendingWithdrawalAmount.current,
        reason: reason.trim(),
        reference: pendingRequestReference.current ?? `WR-${Date.now()}`,
        workflowState:
          (response as Record<string, any>)?.workflowState ??
          (response as Record<string, any>)?.data?.workflowState,
        _id: (response as Record<string, any>)?._id ?? '',
      });
      setAmount('');
      setReason('');
      pendingRequestReference.current = null;
      pendingWithdrawalAmount.current = 0;
      setShowAutoStatus(false);
      void refetchAvailableBalance();
    },
    onError: (postError) => {
      const message = postError.message || 'Available amount update failed';
      setError(message);
      setSuccessState(null);
      setShowAutoStatus(false);
      pendingRequestReference.current = null;
      pendingWithdrawalAmount.current = 0;
      redirectToLogin();
    },
  });

  const { refetch: refetchAvailableBalance } = useGetRequest<any[]>({
    url: 'EWA_allowed_withdrawl/search',
    method: 'POST',
    data: [
      { field: 'employeeID', value: employeeId, operator: 'eq' },
      { field: 'tenantCode', value: tenantCode, operator: 'eq' },
      { field: 'month', value: currentMonthNumber, operator: 'eq' },
      { field: 'year', value: currentYearNumber, operator: 'eq' },
    ],
    enabled: Boolean(employeeId && tenantCode),
    dependencies: [employeeId, tenantCode],
    onSuccess: (data) => {
      if (Array.isArray(data) && data.length > 0) {
        setEwaSummary(data[0]);
      } else {
        setEwaSummary(null);
      }
    },
    onError: () => {
      setEwaSummary(null);
      redirectToLogin();
    },
  });

  useEffect(() => {
    if (!employeeId || !tenantCode) return;
    const fetchBankDetails = async () => {
      try {
        const res = await authedFetch(`${getApiBaseUrl()}/api/query/ewa/employeeDetails`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantCode, organizationCode: tenantCode, employeeID: employeeId }),
        });
        if (!res.ok) return;
        const json = await res.json();
        const details = json?.bankDetails ?? json?.data?.bankDetails ?? null;
        if (details) setBankDetails(details);
      } catch {
        // bank details are non-critical; silently ignore
      }
    };
    void fetchBankDetails();
  }, [employeeId, tenantCode]);

  const { post: createWithdrawalRequest, loading: creatingWithdrawalRequest, data } = usePostRequest<any>({
    url: WITHDRAWAL_COMMAND_URL,
    onSuccess: async (response) => {
      const requestReference = resolveRequestReference(response as Record<string, any>);
      pendingRequestReference.current = requestReference;
      setCreatedRequestId(requestReference);
      setShowAutoStatus(Boolean(requestReference));

      if (!recordId) {
        setError('Withdrawal request submitted, but available balance record was not found.');
        setSuccessState(null);
        pendingRequestReference.current = null;
        pendingWithdrawalAmount.current = 0;
        return;
      }

      const updatePayload = {
        tenant: '',
        action: 'update',
        id: recordId,
        collectionName: EWA_ALLOWED_WITHDRAWAL_COLLECTION_NAME,
        data: {
          ...ewaSummary,
          employeeID: '',
          available: Math.max(availableAmount - pendingWithdrawalAmount.current, 0),
          tenantCode: '',
        },
      };

      // await updateAllowedWithdrawal(updatePayload);
    },
    onError: (postError) => {
      const message = postError.message || 'Withdrawal request failed';
      setError(message);
      setSuccessState(null);
      pendingRequestReference.current = null;
      pendingWithdrawalAmount.current = 0;
      redirectToLogin();
    },
  });

  const isSubmitting = creatingWithdrawalRequest || updatingAllowedWithdrawal;

  const handleSubmit = async () => {
    const profile = await getBffUserProfile();
    if (!profile) { redirectToLogin(); return; }
    const employeeId = profile.username;
    const tenantCode = profile.tenantCode;
    if (!recordId) {
      setError('Available balance record was not found for this employee.');
      return;
    }
    if (numericAmount <= 0) {
      setError('Enter a valid withdrawal amount.');
      return;
    }
    if (amountError) {
      setError(amountError);
      return;
    }

    const payload = {
      tenant: tenantCode,
      action: 'insert',
      id: null,
      event: 'application',
      collectionName: WITHDRAWAL_COLLECTION_NAME,
      data: {
        employeeID: employeeId,
        reason: reason.trim(),
        amount: numericAmount,
        date: getTodayDate(),
        workflowName: 'ewa Application',
        stateEvent: 'NEXT',
        workflowState: 'INITIATED',
        createdOn: getCurrentISOString(),
        available: availableAmount,
        createdBy: employeeId,
        organizationCode: tenantCode,
        uploadedBy: employeeId,
        uploadTime: getCurrentISOString(),
        tenantCode,
        appliedDate: getTodayDate(),
      },
    };

    setError('');
    pendingWithdrawalAmount.current = numericAmount;
    await createWithdrawalRequest(payload);
  };

  useEffect(() => {
    setSuccessState(data);
  }, [data]);

  const QUICK_AMOUNTS = [500, 1000, 2000];

  const stepAmount = (delta: number) => {
    const next = Math.max(0, numericAmount + delta);
    setAmount(String(next));
    if (error) setError('');
  };

  const selectQuickAmount = (val: number | 'max') => {
    const next = val === 'max' ? availableAmount : val;
    setAmount(String(next));
    if (error) setError('');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8fafc]">
      <View className="flex-1 bg-[#f8fafc] pt-[58px] pb-6">
        {successState ? (
          <AnimatedSuccessState
            id={successState._id}
            title="Request submitted"
            message="Your withdrawal request has been created successfully. We will process it as soon as possible."
            amountLabel="Amount"
            amountValue={successState.amount}
            balanceLabel="Available Balance"
            balanceValue={availableBalance}
            employeeLabel="Employee ID"
            employeeValue={employeeId || '-'}
            reasonLabel="Reason"
            reasonValue={successState.reason || 'Not provided'}
            workflowState={successState.workflowState}
            buttonLabel="Back to EWA Platform"
            onPressAutoStatus={() => setShowAutoStatus(true)}
            onPressButton={() => {
              resetFormState();
              router.replace('/(tabs-lite)/ewa' as any);
            }}
          />
        ) : showAutoStatus && createdRequestId ? (
          <AutoStatusUpdate
            fileId={createdRequestId}
            onContinue={() => {
              resetFormState();
              router.replace('/(tabs-lite)/ewa' as any);
            }}
            onClose={() => {
              resetFormState();
              router.replace('/(tabs-lite)/ewa' as any);
            }}
          />
        ) : (
          <>
            {/* Header */}
            <View className="flex-row items-center px-4 mb-6 gap-[10px]">
              <Pressable
                onPress={() => router.push('/(tabs-lite)/ewa' as any)}
                hitSlop={8}
                className="w-8 h-8 rounded-full items-center justify-center bg-[#e2e8f0]"
              >
                <Ionicons name="arrow-back" size={18} color="#0f172a" />
              </Pressable>
              <Text className="text-[18px] font-bold text-[#0f172a]">Withdraw to bank</Text>
            </View>

            {/* Amount stepper */}
            <View className="items-center mb-2">
              <Text className="text-[13px] text-[#64748b] mb-4">How much do you need?</Text>
              <View className="flex-row items-center gap-7">
                <Pressable
                  onPress={() => stepAmount(-100)}
                  className="w-9 h-9 rounded-full border-[1.5px] border-[#cbd5e1] items-center justify-center"
                >
                  <Text className="text-[22px] text-[#0f172a] leading-6">−</Text>
                </Pressable>
                <View className="flex-row items-center justify-center w-[160px]">
                  <Text className="text-[36px] font-bold text-[#0f172a]">₹</Text>
                  <TextInput
                    value={amount}
                    onChangeText={(text) => {
                      const digits = text.replace(/[^0-9]/g, '');
                      setAmount(digits);
                      if (error) setError('');
                    }}
                    placeholder="0"
                    placeholderTextColor="#94a3b8"
                    keyboardType="numeric"
                    className="text-[36px] font-bold text-[#0f172a] w-[120px] text-center"
                    maxLength={8}
                  />
                </View>
                <Pressable
                  onPress={() => stepAmount(100)}
                  className="w-9 h-9 rounded-full border-[1.5px] border-[#cbd5e1] items-center justify-center"
                >
                  <Text className="text-[22px] text-[#0f172a] leading-6">+</Text>
                </Pressable>
              </View>
              <Text className="text-xs text-[#64748b] mt-2">
                Up to {availableBalance} available
              </Text>
            </View>

            {/* Quick amount chips */}
            <View className="flex-row gap-2 px-4 mt-4 mb-5">
              {QUICK_AMOUNTS.map((val) => {
                const isSelected = numericAmount === val;
                return (
                  <Pressable
                    key={val}
                    onPress={() => selectQuickAmount(val)}
                    className={`flex-1 py-2 rounded-lg border-[1.5px] items-center ${isSelected ? 'border-[#13206b] bg-[#13206b]' : 'border-[#e2e8f0] bg-white'}`}
                  >
                    <Text className={`text-[13px] font-semibold ${isSelected ? 'text-white' : 'text-[#0f172a]'}`}>
                      ₹{val.toLocaleString('en-IN')}
                    </Text>
                  </Pressable>
                );
              })}
              {(() => {
                const isMaxSelected = numericAmount === availableAmount && availableAmount > 0;
                return (
                  <Pressable
                    onPress={() => selectQuickAmount('max')}
                    className={`flex-1 py-2 rounded-lg border-[1.5px] items-center ${isMaxSelected ? 'border-[#13206b] bg-[#13206b]' : 'border-[#e2e8f0] bg-white'}`}
                  >
                    <Text className={`text-[13px] font-semibold ${isMaxSelected ? 'text-white' : 'text-[#0f172a]'}`}>
                      Max
                    </Text>
                  </Pressable>
                );
              })()}
            </View>

            {/* Summary card */}
            <View className="mx-4 rounded-2xl bg-white border border-[#e2e8f0] px-4 py-1 mb-5">
              <View className="flex-row justify-between items-center py-3 border-b border-[#f1f5f9]">
                <Text className="text-[13px] text-[#64748b]">Amount</Text>
                <Text className="text-[13px] font-semibold text-[#0f172a]">
                  {numericAmount > 0 ? `₹${numericAmount.toLocaleString('en-IN')}` : '–'}
                </Text>
              </View>
              <View className="flex-row justify-between items-center py-3 border-b border-[#f1f5f9]">
                <Text className="text-[13px] text-[#64748b]">Processing fee</Text>
                <Text className="text-[13px] font-semibold text-[#0f172a]">₹[slab fee]</Text>
              </View>
              <View className="flex-row justify-between items-center py-3 border-b border-[#f1f5f9]">
                <Text className="text-[13px] text-[#64748b]">Credited to</Text>
                <Text className="text-[13px] font-semibold text-[#0f172a]">
                  {bankDetails
                    ? `${bankDetails.bankName} ****${bankDetails.accountNumber.slice(-4)}`
                    : '–'}
                </Text>
              </View>
              <View className="flex-row justify-between items-center py-3">
                <Text className="text-[13px] text-[#64748b]">Deducted from salary</Text>
                <Text className="text-[13px] font-semibold text-[#0f172a]">
                  {numericAmount > 0 ? `₹${numericAmount.toLocaleString('en-IN')}` : '–'}
                </Text>
              </View>
            </View>

            {!!amountError && <Text className="mx-4 mb-2 text-xs text-[#b91c1c]">{amountError}</Text>}
            {!amountError && !!error && <Text className="mx-4 mb-2 text-xs text-[#b91c1c]">{error}</Text>}

            {/* Checkbox + button */}
            <View className="px-4">
              <View className="flex-row items-start gap-[10px] mb-4">
                <Pressable onPress={() => setConfirmed(!confirmed)} className="mt-[1px]">
                  <Ionicons name={confirmed ? 'checkbox' : 'square-outline'} size={20} color="#0f172a" />
                </Pressable>
                <Text className="flex-1 text-xs text-[#0f172a] leading-[18px]">
                  I've read the{' '}
                  <Text className="text-[#2563eb] underline">Key Fact Statement</Text>
                  {'. This advance is provided by EWA and will be recovered from my next salary.'}
                </Text>
              </View>

              <Pressable
                className={`h-12 rounded-[10px] items-center justify-center ${confirmed && numericAmount > 0 ? 'bg-[#13206b]' : 'bg-[#cbd5e1]'} ${isSubmitting ? 'opacity-70' : 'opacity-100'}`}
                onPress={handleSubmit}
                disabled={!confirmed || numericAmount <= 0 || isSubmitting || Boolean(amountError)}
              >
                <Text className="text-[15px] font-bold text-white">
                  {isSubmitting ? 'Submitting...' : numericAmount > 0 ? `Withdraw ₹${numericAmount.toLocaleString('en-IN')}` : 'Withdraw'}
                </Text>
              </Pressable>

              <Text className="mt-3 text-[11px] text-[#64748b] text-center">
                Usually credited within minutes via IMPS
              </Text>
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
