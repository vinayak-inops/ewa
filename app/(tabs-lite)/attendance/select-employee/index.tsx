import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StatusBar, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getApiBaseUrl } from '@/constants/api';
import { authedFetch } from '@/hooks/api/authed-fetch';
import { getBffUserProfile } from '@/hooks/auth/bff-session';

const getGraphQLUrl = () => process.env.EXPO_PUBLIC_GRAPHQL_URL ?? `${getApiBaseUrl()}/graphql`;
const RECENT_KEY = 'face-punch:recent-employees';
const PAGE_SIZE = 20;
const PREFETCH_AT = 0.8;
const ENROLLED_PHOTO_URL = () => `${getApiBaseUrl()}/api/query/employeeDetails/enrolledPhoto`;

type Emp = {
  _id: string;
  employeeID: string;
  firstName: string;
  middleName?: string;
  lastName?: string;
  organizationCode?: string;
  tenantCode?: string;
  deployment?: {
    subsidiary?: { subsidiaryName?: string };
    division?: { divisionName?: string };
    department?: { departmentName?: string };
  };
};

const buildQuery = (search: string, offset: number) => `
  query SearchEmployeesByRole {
    searchEmployeesByRole(
      search: ${JSON.stringify(search)}
      hierarchyFilters: null
      offset: ${offset}
      limit: ${PAGE_SIZE}
      criteriaRequests: null
    ) {
      total
      data {
        _id
        employeeID
        firstName
        middleName
        lastName
        organizationCode
        tenantCode
        deployment {
          subsidiary { subsidiaryName }
          division { divisionName }
          department { departmentName }
        }
      }
    }
  }
`;

const fullName = (e: Emp) => [e.firstName, e.middleName, e.lastName].filter(Boolean).join(' ');
const initials = (e: Emp) =>
  ((e.firstName?.[0] ?? '') + (e.lastName?.[0] ?? e.middleName?.[0] ?? '')).toUpperCase() || '?';
const metaOf = (e: Emp) =>
  `ID ${e.employeeID}${e.deployment?.department?.departmentName ? ` · ${e.deployment.department.departmentName}` : ''}`;

function Avatar({ emp, size = 40, active }: { emp: Emp; size?: number; active?: boolean }) {
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2 }}
      className={`items-center justify-center ${active ? 'bg-[#1e6b3e]' : 'bg-[#e9f4ec]'}`}
    >
      <Text className={`font-bold ${active ? 'text-white' : 'text-[#1e6b3e]'}`} style={{ fontSize: size * 0.35 }}>
        {initials(emp)}
      </Text>
    </View>
  );
}

export default function SelectEmployeeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Emp[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recent, setRecent] = useState<Emp[]>([]);
  const [selected, setSelected] = useState<Emp | null>(null);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const reqId = useRef(0);
  const isFetching = useRef(false);
  const itemsLen = useRef(0);
  const totalRef = useRef(0);
  const queryRef = useRef('');
  itemsLen.current = results.length;
  totalRef.current = total;

  useEffect(() => {
    AsyncStorage.getItem(RECENT_KEY)
      .then((v) => { if (v) setRecent(JSON.parse(v)); })
      .catch(() => {});
  }, []);

  const search = useCallback(async (text: string, offset = 0) => {
    const id = ++reqId.current;
    const append = offset > 0;
    isFetching.current = true;
    if (append) setLoadingMore(true); else setLoading(true);
    setError(null);
    try {
      const res = await authedFetch(getGraphQLUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: buildQuery(text, offset) }),
      });
      const json = await res.json();
      if (json.errors?.length) throw new Error(json.errors[0]?.message ?? 'GraphQL error');
      if (id === reqId.current) {
        const page: Emp[] = json?.data?.searchEmployeesByRole?.data ?? [];
        setTotal(json?.data?.searchEmployeesByRole?.total ?? 0);
        setResults((prev) => {
          if (!append) return page;
          const seen = new Set(prev.map((p) => p._id));
          return [...prev, ...page.filter((p) => !seen.has(p._id))];
        });
      }
    } catch (e) {
      if (id === reqId.current) {
        if (!append) setResults([]);
        setError(e instanceof Error ? e.message : 'Failed to load employees');
      }
    } finally {
      if (id === reqId.current) {
        setLoading(false);
        setLoadingMore(false);
        isFetching.current = false;
      }
    }
  }, []);

  // Debounced search (empty query loads the default team list) — resets to page 1
  useEffect(() => {
    const t = setTimeout(() => {
      queryRef.current = query.trim();
      void search(queryRef.current, 0);
    }, 350);
    return () => clearTimeout(t);
  }, [query, search]);

  const loadMore = useCallback(() => {
    if (isFetching.current || itemsLen.current >= totalRef.current || itemsLen.current === 0) return;
    void search(queryRef.current, itemsLen.current);
  }, [search]);

  const handleScroll = useCallback((ev: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = ev.nativeEvent;
    if (contentSize.height <= 0) return;
    if ((contentOffset.y + layoutMeasurement.height) / contentSize.height >= PREFETCH_AT) loadMore();
  }, [loadMore]);

  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);

  const handleContinue = async () => {
    if (!selected || checking) return;
    setChecking(true);
    setCheckError(null);
    try {
      const profile = await getBffUserProfile();
      const tenantCode = selected.tenantCode || profile?.tenantCode || '';
      const organizationCode = selected.organizationCode || tenantCode;

      const res = await authedFetch(ENROLLED_PHOTO_URL(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ tenantCode, organizationCode, employeeID: selected.employeeID }),
      });
      if (!res.ok) throw new Error(`Server ${res.status}`);
      const json = (await res.json()) as { hasEnrolledPhoto?: boolean };

      const next = [selected, ...recent.filter((r) => r.employeeID !== selected.employeeID)].slice(0, 3);
      setRecent(next);
      AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});

      const params = {
        employeeId: selected.employeeID,
        employeeDbId: selected._id,
        employeeName: fullName(selected),
        tenantCode,
        organizationCode,
      };
      router.push({
        pathname: (json.hasEnrolledPhoto
          ? '/(tabs-lite)/attendance/face-punch'
          : '/(tabs-lite)/attendance/register-face') as any,
        params,
      });
    } catch (e) {
      setCheckError(e instanceof Error ? e.message : 'Could not check face registration');
    } finally {
      setChecking(false);
    }
  };

  const isSel = (e: Emp) => selected?.employeeID === e.employeeID;

  return (
    <View className="flex-1 bg-[#f4f6f5]">
      <StatusBar barStyle="light-content" backgroundColor="#14231c" />

      {/* Header */}
      <View className="bg-[#14231c] px-4 pb-4" style={{ paddingTop: insets.top + 14 }}>
        <View className="flex-row items-center gap-3 mb-3.5">
          <Pressable onPress={() => router.back()} hitSlop={8} className="w-7 h-7 items-center justify-center">
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </Pressable>
          <View>
            <Text className="text-white text-[18px] font-bold">Select employee</Text>
            <Text className="text-[#b8c7bf] text-xs mt-0.5">Punch for a team member</Text>
          </View>
        </View>
        <View className="flex-row items-center gap-2 bg-white rounded-xl px-3 h-[46px]">
          <Ionicons name="search" size={18} color="#5f6b65" />
          <TextInput
            className="flex-1 text-[15px] text-[#16201b]"
            value={query}
            onChangeText={setQuery}
            placeholder="Search name or employee ID"
            placeholderTextColor="#94a3b8"
            autoCorrect={false}
            autoCapitalize="none"
          />
          {loading && <ActivityIndicator size="small" color="#1e6b3e" />}
        </View>
      </View>

      {/* Content */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={100}
      >
        {!query.trim() && recent.length > 0 && (
          <View className="mb-5">
            <Text className="text-[11px] font-bold tracking-[0.8px] text-[#5f6b65]">RECENT</Text>
            <View className="flex-row gap-2.5 mt-2.5">
              {recent.map((e) => (
                <Pressable
                  key={e.employeeID}
                  onPress={() => setSelected(e)}
                  className={`w-[84px] py-2.5 rounded-xl items-center gap-1.5 border ${
                    isSel(e) ? 'bg-[#e9f4ec] border-[#1e6b3e]' : 'bg-white border-[#e3e7e5]'
                  }`}
                >
                  <Avatar emp={e} size={44} active={isSel(e)} />
                  <Text className="text-[13px] font-semibold text-[#16201b]" numberOfLines={1}>
                    {e.firstName}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <View className="flex-row justify-between items-center mb-2">
          <Text className="text-[11px] font-bold tracking-[0.8px] text-[#5f6b65]">
            {query.trim() ? 'RESULTS' : 'YOUR TEAM'} · {results.length}{total > results.length ? ` of ${total}` : ''}
          </Text>
        </View>

        <View className="bg-white border border-[#e3e7e5] rounded-[14px] overflow-hidden">
          {error ? (
            <Text className="p-6 text-center text-sm text-[#b42318]">{error}</Text>
          ) : results.length === 0 && !loading ? (
            <Text className="p-6 text-center text-sm text-[#5f6b65]">No employees found</Text>
          ) : (
            results.map((e, i) => (
              <Pressable
                key={e._id}
                onPress={() => setSelected(e)}
                className={`flex-row items-center gap-3 p-3 ${i > 0 ? 'border-t border-[#e3e7e5]' : ''} ${
                  isSel(e) ? 'bg-[#e9f4ec]' : ''
                }`}
              >
                <Avatar emp={e} active={isSel(e)} />
                <View className="flex-1">
                  <Text className="text-[15px] font-semibold text-[#16201b]">{fullName(e)}</Text>
                  <Text className="text-xs text-[#5f6b65] mt-0.5">{metaOf(e)}</Text>
                </View>
                <View
                  className={`w-[22px] h-[22px] rounded-full items-center justify-center border ${
                    isSel(e) ? 'bg-[#1e6b3e] border-[#1e6b3e]' : 'border-[#b5bfba]'
                  }`}
                >
                  {isSel(e) && <Ionicons name="checkmark" size={14} color="#fff" />}
                </View>
              </Pressable>
            ))
          )}
        </View>
        {loadingMore && (
          <View className="py-4 items-center"><ActivityIndicator size="small" color="#1e6b3e" /></View>
        )}
      </ScrollView>

      {/* Footer */}
      <View className="bg-white border-t border-[#e3e7e5] px-4 pt-3" style={{ paddingBottom: insets.bottom + 12 }}>
        {selected && (
          <View className="flex-row items-center gap-2.5 mb-3">
            <Avatar emp={selected} size={32} active />
            <View className="flex-1">
              <Text className="text-[15px] font-semibold text-[#16201b]">{fullName(selected)}</Text>
              <Text className="text-xs text-[#5f6b65] mt-0.5">{metaOf(selected)}</Text>
            </View>
            <Text className="text-xs font-bold text-[#1e6b3e]">Selected</Text>
          </View>
        )}
        {checkError && <Text className="text-xs text-[#b42318] mb-2">{checkError}</Text>}
        <Pressable
          onPress={handleContinue}
          disabled={!selected || checking}
          className={`h-[52px] rounded-xl items-center justify-center ${selected ? 'bg-[#1e6b3e]' : 'bg-[#a7b5ad]'}`}
        >
          {checking
            ? <ActivityIndicator color="#fff" />
            : <Text className="text-white text-base font-bold">Continue to face punch</Text>}
        </Pressable>
      </View>
    </View>
  );
}
