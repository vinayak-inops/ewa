import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, SafeAreaView, Text, TextInput, View } from 'react-native';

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
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }}>
      <View style={{ flex: 1, backgroundColor: '#f8fafc', paddingTop: 58, paddingBottom: 24 }}>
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
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 24, gap: 10 }}>
              <Pressable
                onPress={() => router.push('/(tabs-lite)/ewa' as any)}
                hitSlop={8}
                style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e2e8f0' }}
              >
                <Ionicons name="arrow-back" size={18} color="#0f172a" />
              </Pressable>
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#0f172a' }}>Withdraw to bank</Text>
            </View>

            {/* Amount stepper */}
            <View style={{ alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>How much do you need?</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 28 }}>
                <Pressable
                  onPress={() => stepAmount(-100)}
                  style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ fontSize: 22, color: '#0f172a', lineHeight: 24 }}>−</Text>
                </Pressable>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: 160 }}>
                  <Text style={{ fontSize: 36, fontWeight: '700', color: '#0f172a' }}>₹</Text>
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
                    style={{ fontSize: 36, fontWeight: '700', color: '#0f172a', width: 120, textAlign: 'center' }}
                    maxLength={8}
                  />
                </View>
                <Pressable
                  onPress={() => stepAmount(100)}
                  style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ fontSize: 22, color: '#0f172a', lineHeight: 24 }}>+</Text>
                </Pressable>
              </View>
              <Text style={{ fontSize: 12, color: '#64748b', marginTop: 8 }}>
                Up to {availableBalance} available
              </Text>
            </View>

            {/* Quick amount chips */}
            <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, marginTop: 16, marginBottom: 20 }}>
              {QUICK_AMOUNTS.map((val) => {
                const isSelected = numericAmount === val;
                return (
                  <Pressable
                    key={val}
                    onPress={() => selectQuickAmount(val)}
                    style={{
                      flex: 1,
                      paddingVertical: 8,
                      borderRadius: 8,
                      borderWidth: 1.5,
                      borderColor: isSelected ? '#13206b' : '#e2e8f0',
                      backgroundColor: isSelected ? '#13206b' : '#fff',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: isSelected ? '#fff' : '#0f172a' }}>
                      ₹{val.toLocaleString('en-IN')}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => selectQuickAmount('max')}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  borderRadius: 8,
                  borderWidth: 1.5,
                  borderColor: numericAmount === availableAmount && availableAmount > 0 ? '#13206b' : '#e2e8f0',
                  backgroundColor: numericAmount === availableAmount && availableAmount > 0 ? '#13206b' : '#fff',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: numericAmount === availableAmount && availableAmount > 0 ? '#fff' : '#0f172a' }}>
                  Max
                </Text>
              </Pressable>
            </View>

            {/* Summary card */}
            <View style={{ marginHorizontal: 16, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 16, paddingVertical: 4, marginBottom: 20 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
                <Text style={{ fontSize: 13, color: '#64748b' }}>Amount</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>
                  {numericAmount > 0 ? `₹${numericAmount.toLocaleString('en-IN')}` : '–'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
                <Text style={{ fontSize: 13, color: '#64748b' }}>Processing fee</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>₹[slab fee]</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' }}>
                <Text style={{ fontSize: 13, color: '#64748b' }}>Credited to</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>
                  {bankDetails
                    ? `${bankDetails.bankName} ****${bankDetails.accountNumber.slice(-4)}`
                    : '–'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 }}>
                <Text style={{ fontSize: 13, color: '#64748b' }}>Deducted from salary</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#0f172a' }}>
                  {numericAmount > 0 ? `₹${numericAmount.toLocaleString('en-IN')}` : '–'}
                </Text>
              </View>
            </View>

            {!!amountError && <Text style={{ marginHorizontal: 16, marginBottom: 8, fontSize: 12, color: '#b91c1c' }}>{amountError}</Text>}
            {!amountError && !!error && <Text style={{ marginHorizontal: 16, marginBottom: 8, fontSize: 12, color: '#b91c1c' }}>{error}</Text>}

            {/* Checkbox + button */}
            <View style={{ paddingHorizontal: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 16 }}>
                <Pressable onPress={() => setConfirmed(!confirmed)} style={{ marginTop: 1 }}>
                  <Ionicons name={confirmed ? 'checkbox' : 'square-outline'} size={20} color="#0f172a" />
                </Pressable>
                <Text style={{ flex: 1, fontSize: 12, color: '#0f172a', lineHeight: 18 }}>
                  I've read the{' '}
                  <Text style={{ color: '#2563eb', textDecorationLine: 'underline' }}>Key Fact Statement</Text>
                  {'. This advance is provided by EWA and will be recovered from my next salary.'}
                </Text>
              </View>

              <Pressable
                style={{
                  height: 48,
                  borderRadius: 10,
                  backgroundColor: confirmed && numericAmount > 0 ? '#13206b' : '#cbd5e1',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: isSubmitting ? 0.7 : 1,
                }}
                onPress={handleSubmit}
                disabled={!confirmed || numericAmount <= 0 || isSubmitting || Boolean(amountError)}
              >
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#fff' }}>
                  {isSubmitting ? 'Submitting...' : numericAmount > 0 ? `Withdraw ₹${numericAmount.toLocaleString('en-IN')}` : 'Withdraw'}
                </Text>
              </Pressable>

              <Text style={{ marginTop: 12, fontSize: 11, color: '#64748b', textAlign: 'center' }}>
                Usually credited within minutes via IMPS
              </Text>
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
