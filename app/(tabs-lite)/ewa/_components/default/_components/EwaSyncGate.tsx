import { Ionicons } from '@expo/vector-icons';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';

import { useGetRequest } from '@/hooks/api/useGetRequest';
import { usePostRequest } from '@/hooks/api/usePostRequest';
import { getBffUserProfile } from '@/hooks/auth/bff-session';
import { getApiBaseUrl } from '@/constants/api';

type SyncDetail = {
  _id: string;
  employeeID: string;
  user_id: string;
  kycDetails: Record<string, unknown>;
  tenantCode: string;
  organizationCode: string;
  synced: boolean;
  failed: boolean;
  failureMessage: string;
  createdOn: string;
};

type LoginLinkResponse = {
  loginLink: string | null;
  kycCompleted: boolean;
  message: string;
  error: string | null;
};

type Props = {
  children: ReactNode;
};

function getAppOrigin(): string {
  const envUrl = (process.env.EXPO_PUBLIC_NEXTAUTH_URL ?? '').trim();
  if (envUrl) return envUrl.replace(/\/+$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return getApiBaseUrl();
}

export function EwaSyncGate({ children }: Props) {
  const [unlocked, setUnlocked] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [tenantCode, setTenantCode] = useState('');
  const [loginLinkResult, setLoginLinkResult] = useState<LoginLinkResponse | null>(null);
  const sessionId = useRef(`${Date.now()}-${Math.random().toString(36).slice(2)}`).current;
  const loginLinkFired = useRef(false);

  useEffect(() => {
    getBffUserProfile().then((profile) => {
      if (!profile) return;
      setEmployeeId(profile.username);
      setTenantCode(profile.tenantCode);
    });
  }, []);

  const { data, loading, error } = useGetRequest<SyncDetail[]>({
    url: 'emeraldEmployeeSyncDetails/search',
    method: 'POST',
    data: [
      { field: 'employeeID', value: employeeId, operator: 'eq' },
      { field: 'tenantCode', value: tenantCode, operator: 'eq' },
    ],
    enabled: Boolean(employeeId && tenantCode),
    dependencies: [employeeId, tenantCode],
  });

  const syncDetail = Array.isArray(data) && data.length > 0 ? data[0] : null;

  const { post: postLoginLink } = usePostRequest({
    url: 'ewa/login-link',
    onSuccess: (res) => {
      const result = res as LoginLinkResponse;
      if (result.kycCompleted) {
        setUnlocked(true);
      } else {
        setLoginLinkResult(result);
      }
    },
    onError: (err) => {
      setLoginLinkResult({ loginLink: null, kycCompleted: false, message: '', error: err?.message ?? 'Something went wrong.' });
    },
  });

  useEffect(() => {
    if (!syncDetail || !employeeId || !tenantCode || loginLinkFired.current) return;
    loginLinkFired.current = true;
    void postLoginLink({
      tenantCode,
      userID: syncDetail.user_id,
      sessionID: sessionId,
      returnUrl: getAppOrigin(),
      employeeID: employeeId,
      organizationCode: tenantCode,
    });
  }, [syncDetail, employeeId, tenantCode]);

  if (unlocked) return <>{children}</>;

  if (!employeeId || !tenantCode) {
    return (
      <View className="flex-1 bg-[#0a1c63] items-center justify-center gap-3 px-8">
        <ActivityIndicator size="large" color="#2563eb" />
        <Text className="text-[14px] text-[#93c5fd] mt-1">Loading profile…</Text>
      </View>
    );
  }

  if (loading || (!loginLinkResult && !error)) {
    return (
      <View className="flex-1 bg-[#0a1c63] items-center justify-center gap-3 px-8">
        <ActivityIndicator size="large" color="#2563eb" />
        <Text className="text-[14px] text-[#93c5fd] mt-1">Verifying account…</Text>
      </View>
    );
  }

  if (error || !syncDetail) {
    return (
      <View className="flex-1 bg-[#0a1c63] items-center justify-center gap-3 px-8">
        <Ionicons name="alert-circle-outline" size={48} color="#ef4444" />
        <Text className="text-[18px] font-bold text-white text-center mt-2">Sync Details Unavailable</Text>
        <Text className="text-[13px] text-[#94a3b8] text-center leading-5">
          {error?.message ?? 'No sync record found for your account.'}
        </Text>
      </View>
    );
  }

  if (loginLinkResult && !loginLinkResult.kycCompleted) {
    if (loginLinkResult.error) {
      return (
        <View className="flex-1 bg-[#0a1c63] items-center justify-center gap-3 px-8">
          <Ionicons name="alert-circle-outline" size={48} color="#ef4444" />
          <Text className="text-[18px] font-bold text-white text-center mt-2">KYC Error</Text>
          <Text className="text-[13px] text-[#94a3b8] text-center leading-5">{loginLinkResult.error}</Text>
        </View>
      );
    }

    return (
      <View className="flex-1 bg-[#0a1c63] px-5 pt-[72px] pb-10">
        <View className="mb-7">
          <Text className="text-[24px] font-extrabold text-white mb-[6px]">KYC Required</Text>
          <Text className="text-[13px] text-[#93c5fd] leading-5">Complete your KYC to access EWA services</Text>
        </View>
        <View className="bg-white rounded-[20px] p-5 gap-[10px]">
          <View className="items-center mb-3">
            <Ionicons name="shield-checkmark-outline" size={48} color="#2563eb" />
          </View>
          <Text className="text-[18px] font-bold text-[#0f172a] text-center mb-2">Identity Verification Pending</Text>
          <Text className="text-[13px] text-[#64748b] text-center leading-5">
            {loginLinkResult.message || 'Your KYC is not yet completed. Please complete verification to proceed.'}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            if (loginLinkResult.loginLink) {
              void Linking.openURL(loginLinkResult.loginLink);
            }
          }}
          className="mt-7 bg-[#2563eb] rounded-[14px] py-4 flex-row items-center justify-center gap-2 active:opacity-85"
        >
          <Text className="text-[16px] font-bold text-white">Complete KYC</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#0a1c63] items-center justify-center gap-3 px-8">
      <ActivityIndicator size="large" color="#2563eb" />
      <Text className="text-[14px] text-[#93c5fd] mt-1">Redirecting…</Text>
    </View>
  );
}
