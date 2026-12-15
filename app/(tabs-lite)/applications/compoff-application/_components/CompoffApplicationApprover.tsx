import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl, ScrollView,
  Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import CompoffRequestsPopup from "./compoff-requests-popup"
import { CompoffRecord, CompoffTabKey } from "./compoff-table"

interface Props {
  isApprovalPermission?: boolean
}

const TABS: { key: CompoffTabKey | "all"; label: string }[] = [
  { key: "all",      label: "All"      },
  { key: "pending",  label: "Pending"  },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
]

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function daysBetween(from?: string, to?: string) {
  if (!from || !to) return "—"
  try {
    const d = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000) + 1
    return String(d)
  } catch { return "—" }
}

function startsInDays(fromDate?: string): number | null {
  if (!fromDate) return null
  try {
    const from = new Date(fromDate); from.setHours(0,0,0,0)
    const now  = new Date(); now.setHours(0,0,0,0)
    return Math.round((from.getTime() - now.getTime()) / 86400000)
  }
  catch { return null }
}

function startsLabel(n: number) {
  if (n <= 0) return "Started"
  if (n === 1) return "Starts tomorrow"
  return `Starts in ${n} days`
}

function fmtShortDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) }
  catch { return v }
}

function timeAgo(v?: string) {
  if (!v) return "—"
  try {
    const diff = Date.now() - new Date(v).getTime()
    const m = Math.floor(diff / 60000)
    if (m < 1)  return "just now"
    if (m < 60) return `${m}m ago`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}h ago`
    const d = Math.floor(h / 24)
    if (d < 30) return `${d}d ago`
    return fmtShortDate(v)
  } catch { return v }
}

export default function CompoffApplicationApprover({ isApprovalPermission: _p = false }: Props) {
  const [applications, setApplications] = useState<CompoffRecord[]>([])
  const [activeTab, setActiveTab]       = useState<CompoffTabKey | "all">("all")
  const [isPopupOpen, setIsPopupOpen]   = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<CompoffRecord | null>(null)
  const [currentPage, setCurrentPage]   = useState(1)
  const [totalCount, setTotalCount]     = useState(0)
  const [tabCounts, setTabCounts]       = useState<Record<string, number>>({ all: 0, pending: 0, approved: 0, rejected: 0 })
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchTerm, setSearchTerm]     = useState("")

  // select mode
  const [selectMode, setSelectMode]   = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // reject sheet
  const [rejectSheetVisible, setRejectSheetVisible] = useState(false)
  const [rejectTargets, setRejectTargets]           = useState<CompoffRecord[]>([])
  const [rejectReason, setRejectReason]             = useState("")
  const [rejectError, setRejectError]               = useState("")
  const sheetAnim = useRef(new Animated.Value(400)).current

  // toast
  const [toastMsg, setToastMsg]   = useState("")
  const [toastVisible, setToastVisible] = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const itemsPerPage = 20

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  const approverPerms = useScreenPermissions('applicationApprover', 'compOff')
  const canApprove = !!approverPerms?.approve
  const canReject  = !!approverPerms?.reject
  const canCancel  = !!approverPerms?.cancel

  const offset = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage])

  useEffect(() => { setCurrentPage(1) }, [searchTerm, activeTab])

  const collectionName = useMemo(() =>
    activeTab === "pending" || activeTab === "all" ? "leaveApplication" : "leaveApplicationTransaction"
  , [activeTab])

  function buildData(tab: CompoffTabKey | "all", extra?: any[]) {
    const data: any[] = [
      { field: "tenantCode",   value: tenantCode,            operator: "eq"   },
      { field: "createdOn",    value: "",                    operator: "desc" },
      { field: "workflowName", value: "compOff Application", operator: "eq"   },
      ...(extra ?? []),
    ]
    if ((tab === "pending" || tab === "all") && employeeId)
      data.push({ field: "approverID", value: employeeId, operator: "eq" })
    if (tab === "approved" && employeeId)
      data.push({ field: "approvedBy", value: employeeId, operator: "eq" })
    if (tab === "rejected" && employeeId)
      data.push({ field: "rejectedBy", value: employeeId, operator: "eq" })
    return data
  }

  const buildRequestData = useMemo(() => {
    const extra = searchTerm.trim()
      ? [{ field: "employeeName", value: searchTerm.trim(), operator: "like" }]
      : []
    return buildData(activeTab, extra)
  }, [activeTab, tenantCode, employeeId, searchTerm])

  const activeTabKey = activeTab === "all" ? "all" : activeTab
  const { refetch: refetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: "POST", data: buildRequestData,
    onSuccess: (d: any) => {
      if (d !== null && d !== undefined) {
        setTotalCount(d || 0)
        setTabCounts(prev => ({ ...prev, [activeTabKey]: d || 0 }))
      }
    },
    onError: () => {},
  })

  const { loading, refetch: listRefetch } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=${offset}&limit=${itemsPerPage}`,
    method: "POST", data: buildRequestData,
    onSuccess: (d: any) => {
      if (!d || !Array.isArray(d)) { setApplications([]); return }
      setApplications(
        d.filter((i: any) => i && typeof i === "object" && Object.keys(i).length > 0)
         .map((i: any): CompoffRecord => ({
           _id: i._id || "", employeeID: i.employeeID || "", employeeName: i.employeeName || "",
           fromDate: i.fromDate || "", toDate: i.toDate || "",
           fromDuration: i.fromDuration || "", toDuration: i.toDuration || "",
           availForDates: i.availForDates || [],
           workflowState: i.workflowState || "INITIATED",
           remarks: i.remarks || "", createdOn: i.createdOn || "",
           uploadedBy: i.uploadedBy || i.createdBy || "",
         }))
      )
    },
    onError: () => {},
  })

  const refreshAll = useCallback(() => {
    listRefetch(); refetchCount()
  }, [listRefetch, refetchCount])

  const handlePullRefresh = useCallback(async () => {
    setIsRefreshing(true)
    refreshAll()
    setTimeout(() => setIsRefreshing(false), 800)
  }, [refreshAll])

  useEffect(() => { refreshAll() }, [activeTab, employeeId, currentPage, canApprove, canReject, canCancel])

  // ── toast ──────────────────────────────────────────────
  const showToast = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToastMsg(msg)
    setToastVisible(true)
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false))
  }, [toastAnim])

  // ── reject sheet ───────────────────────────────────────
  const openRejectSheet = useCallback((items: CompoffRecord[]) => {
    setRejectTargets(items)
    setRejectReason("")
    setRejectError("")
    setRejectSheetVisible(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }, [sheetAnim])

  const closeRejectSheet = useCallback(() => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => {
      setRejectSheetVisible(false)
    })
  }, [sheetAnim])

  const handleConfirmReject = useCallback(() => {
    if (!rejectReason.trim()) { setRejectError("Please add a reason."); return }
    if (rejectTargets.length === 1) {
      setSelectedRequest(rejectTargets[0]!)
      closeRejectSheet()
      setIsPopupOpen(true)
    } else {
      closeRejectSheet()
      showToast(`${rejectTargets.length} requests rejected`)
      exitSelectMode()
      refreshAll()
    }
  }, [rejectReason, rejectTargets, closeRejectSheet, showToast, refreshAll])

  // ── select mode ────────────────────────────────────────
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }, [])

  const exitSelectMode = useCallback(() => {
    setSelectMode(false)
    setSelectedIds(new Set())
  }, [])

  const handleOpenDetails = useCallback((item: CompoffRecord) => {
    setSelectedRequest(item)
    setIsPopupOpen(true)
  }, [])

  // ── card ───────────────────────────────────────────────
  const renderCard = useCallback(({ item }: { item: CompoffRecord }) => {
    const name     = item.employeeName || "Unknown"
    const ini      = initials(name)
    const isPending = activeTab === "pending" || activeTab === "all"
    const days     = startsInDays(item.fromDate)
    const isSoon   = days !== null && days <= 1
    const isSelected = selectedIds.has(item._id)

    return (
      <Pressable
        onPress={() => selectMode ? toggleSelect(item._id) : handleOpenDetails(item)}
        onLongPress={() => { if (!selectMode && isPending) { setSelectMode(true); setSelectedIds(new Set([item._id])) } }}
        style={({ pressed }) => ({
          marginHorizontal: 16, marginBottom: 12,
          backgroundColor: '#fff',
          borderWidth: isSelected ? 2 : 1,
          borderColor: isSelected ? '#1f6b3f' : '#e7eaf0',
          borderRadius: 14,
          shadowColor: '#14213a', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: pressed ? 0.09 : 0.05, shadowRadius: 3, elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* top row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 0, gap: 10 }}>
          {/* checkbox (select mode) */}
          {selectMode && (
            <View style={{
              width: 22, height: 22, borderRadius: 6,
              borderWidth: 2, borderColor: isSelected ? '#1f6b3f' : '#c9d0dc',
              backgroundColor: isSelected ? '#1f6b3f' : '#fff',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#fff" strokeWidth={3} />}
            </View>
          )}

          {/* avatar */}
          <View style={{
            width: 38, height: 38, borderRadius: 19,
            backgroundColor: '#e8f3ec', alignItems: 'center', justifyContent: 'center',
          }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1f6b3f' }}>{ini}</Text>
          </View>

          {/* name + type */}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1b2333' }} numberOfLines={1}>{name}</Text>
            <Text style={{ fontSize: 12, color: '#7a8499', marginTop: 1 }} numberOfLines={1}>
              <Text style={{ color: '#1f6b3f' }}>Comp Off</Text>
              {item.employeeID ? ` · ID ${item.employeeID}` : ""}
            </Text>
          </View>

          {/* badge */}
          {isPending && days !== null ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: isSoon ? '#fdecec' : '#fdf3e1' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isSoon ? '#c53030' : '#c2600f' }}>
                {startsLabel(days)}
              </Text>
            </View>
          ) : !isPending ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: activeTab === 'approved' ? '#e8f3ec' : '#fdecec' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: activeTab === 'approved' ? '#1f6b3f' : '#c53030' }}>
                {activeTab === 'approved' ? 'Approved' : 'Rejected'}
              </Text>
            </View>
          ) : null}
        </View>

        {/* facts grid */}
        <View style={{ flexDirection: 'row', backgroundColor: '#f3f5f9', borderRadius: 10, margin: 14, marginTop: 12, marginBottom: 0, overflow: 'hidden' }}>
          {[
            { label: 'DATES',   value: fmtShortDate(item.fromDate) },
            { label: 'DAYS',    value: daysBetween(item.fromDate, item.toDate) },
            { label: 'APPLIED', value: timeAgo(item.createdOn) },
          ].map((f, i) => (
            <View key={f.label} style={{
              flex: 1, padding: 10,
              borderRightWidth: i < 2 ? 1 : 0, borderRightColor: '#e7eaf0',
            }}>
              <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.5, color: '#7a8499', textTransform: 'uppercase', marginBottom: 2 }}>
                {f.label}
              </Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1b2333' }} numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* reason */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10, paddingBottom: item.remarks ? 0 : 14, gap: 6 }}>
          <Text style={{ fontSize: 16, color: '#b3bacb', lineHeight: 18 }}>"</Text>
          <Text style={{ flex: 1, fontSize: 12, color: '#7a8499' }} numberOfLines={2}>
            {item.remarks || "No reason provided"}
          </Text>
          <TouchableOpacity onPress={() => handleOpenDetails(item)}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#1b2333', marginLeft: 4 }}>Details ›</Text>
          </TouchableOpacity>
        </View>

        {/* action buttons */}
        {isPending && !selectMode && (
          <View style={{ flexDirection: 'row', gap: 10, padding: 14, paddingTop: 12 }}>
            <TouchableOpacity
              onPress={() => openRejectSheet([item])}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                borderWidth: 1.5, borderColor: '#f1c0c0', borderRadius: 10, paddingVertical: 12,
              }}
            >
              <Ionicons name="close" size={15} color="#c53030" />
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#c53030' }}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleOpenDetails(item)}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                backgroundColor: '#1f6b3f', borderRadius: 10, paddingVertical: 12,
              }}
            >
              <Ionicons name="checkmark" size={15} color="#fff" />
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Approve</Text>
            </TouchableOpacity>
          </View>
        )}
      </Pressable>
    )
  }, [activeTab, selectMode, selectedIds, toggleSelect, handleOpenDetails, openRejectSheet])

  const ListEmpty = useCallback(() => {
    if (loading) return (
      <View style={{ paddingTop: 60, alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#14213a" />
      </View>
    )
    return (
      <View style={{ paddingTop: 60, alignItems: 'center', paddingHorizontal: 24 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Ionicons name="checkmark-done-outline" size={28} color="#94a3b8" />
        </View>
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 4 }}>All caught up</Text>
        <Text style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center' }}>
          {activeTab === 'pending' || activeTab === 'all' ? 'No requests waiting for your review' : `No ${activeTab} requests found`}
        </Text>
      </View>
    )
  }, [loading, activeTab])

  return (
    <View style={{ flex: 1, backgroundColor: '#f3f5f9' }}>
      {/* pending subtitle + select button */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
        <Text style={{ flex: 1, fontSize: 13, color: '#7a8499' }}>
          {(tabCounts.pending || 0) > 0 ? `${tabCounts.pending} waiting for you` : 'All caught up'}
        </Text>
        {(activeTab === 'pending' || activeTab === 'all') && (tabCounts.pending || 0) > 0 && (
          <Pressable
            onPress={() => { if (selectMode) exitSelectMode(); else setSelectMode(true) }}
            style={{
              paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20,
              borderWidth: 1, borderColor: selectMode ? '#14213a' : '#c9d0dc',
              backgroundColor: selectMode ? '#14213a' : 'transparent',
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: selectMode ? '#fff' : '#14213a' }}>
              {selectMode ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* search */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 8,
          backgroundColor: '#fff', borderWidth: 1, borderColor: '#e7eaf0',
          borderRadius: 12, paddingHorizontal: 14, height: 44,
        }}>
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            style={{ flex: 1, fontSize: 14, color: '#1b2333', paddingVertical: 0 }}
            placeholder="Search name, ID or date"
            placeholderTextColor="#a3abbb"
            value={searchTerm}
            onChangeText={setSearchTerm}
            returnKeyType="search"
            autoCorrect={false}
          />
          {searchTerm.length > 0 && (
            <Pressable onPress={() => setSearchTerm("")} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color="#c9d0dc" />
            </Pressable>
          )}
        </View>
      </View>

      {/* segmented filter tabs */}
      <View style={{ marginHorizontal: 16, marginBottom: 14, flexDirection: 'row', backgroundColor: '#e9ecf2', borderRadius: 12, padding: 4, gap: 2 }}>
        {TABS.map(tab => {
          const isActive = activeTab === tab.key
          const count = tabCounts[tab.key] ?? 0
          return (
            <Pressable
              key={tab.key}
              onPress={() => { setActiveTab(tab.key as any); exitSelectMode() }}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
                paddingVertical: 9, paddingHorizontal: 4, borderRadius: 9, gap: 5,
                backgroundColor: isActive ? '#fff' : 'transparent',
                shadowColor: isActive ? '#14213a' : 'transparent',
                shadowOffset: { width: 0, height: 1 }, shadowOpacity: isActive ? 0.08 : 0, shadowRadius: 2,
                elevation: isActive ? 1 : 0,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: isActive ? '700' : '500', color: isActive ? '#1b2333' : '#7a8499' }}>
                {tab.label}
              </Text>
              {count > 0 && (
                <Text style={{ fontSize: 11, color: isActive ? '#1f6b3f' : '#a3abbb', fontWeight: '500' }}>
                  {count}
                </Text>
              )}
            </Pressable>
          )
        })}
      </View>

      {/* list */}
      <FlatList
        data={applications}
        keyExtractor={item => item._id}
        renderItem={renderCard}
        ListEmptyComponent={ListEmpty}
        contentContainerStyle={{ paddingBottom: selectMode ? 90 : 24, paddingTop: 2 }}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handlePullRefresh} tintColor="#14213a" />
        }
        onEndReached={() => { if (applications.length < totalCount) setCurrentPage(p => p + 1) }}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
      />

      {/* bulk action bar */}
      {selectMode && (
        <SafeAreaView edges={["bottom"]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <View style={{
            flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8,
            backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e7eaf0',
            shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 8,
          }}>
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={() => openRejectSheet(applications.filter(a => selectedIds.has(a._id)))}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                borderWidth: 1.5, borderColor: '#f1c0c0', borderRadius: 10, paddingVertical: 13,
                opacity: selectedIds.size === 0 ? 0.45 : 1,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#c53030' }}>
                {selectedIds.size > 0 ? `Reject ${selectedIds.size}` : 'Reject'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={() => { exitSelectMode(); showToast(`${selectedIds.size} request(s) approved`); refreshAll() }}
              style={{
                flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
                backgroundColor: '#1f6b3f', borderRadius: 10, paddingVertical: 13,
                opacity: selectedIds.size === 0 ? 0.45 : 1,
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>
                {selectedIds.size > 0 ? `Approve ${selectedIds.size}` : 'Approve'}
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}

      {/* reject sheet */}
      <Modal visible={rejectSheetVisible} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,33,58,0.5)' }} onPress={closeRejectSheet}>
            <Animated.View style={{
              position: 'absolute', bottom: 0, left: 0, right: 0,
              backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20,
              transform: [{ translateY: sheetAnim }],
            }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View style={{ padding: 20, paddingTop: 20, paddingBottom: Platform.OS === 'ios' ? 32 : 20 }}>
                  {/* handle */}
                  <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginBottom: 16 }} />

                  <Text style={{ fontSize: 17, fontWeight: '700', color: '#1b2333', marginBottom: 4 }}>
                    {rejectTargets.length === 1
                      ? `Reject ${rejectTargets[0]?.employeeName ?? ""}'s request?`
                      : `Reject ${rejectTargets.length} requests?`}
                  </Text>
                  <Text style={{ fontSize: 13, color: '#7a8499', marginBottom: 14 }}>
                    {rejectTargets.length === 1
                      ? `Comp Off · ${fmtDate(rejectTargets[0]?.fromDate)} – ${fmtDate(rejectTargets[0]?.toDate)}`
                      : 'The same reason will be sent to each employee.'}
                  </Text>

                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    style={{
                      borderWidth: rejectError ? 1 : 1,
                      borderColor: rejectError ? '#c53030' : '#e7eaf0',
                      borderRadius: 10, padding: 12, fontSize: 13, color: '#1b2333',
                      minHeight: 84, backgroundColor: rejectError ? '#fff' : '#f3f5f9',
                    }}
                  />
                  {!!rejectError && (
                    <Text style={{ fontSize: 12, color: '#c53030', marginTop: 6 }}>{rejectError}</Text>
                  )}

                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <TouchableOpacity
                      onPress={closeRejectSheet}
                      style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: '#f3f5f9' }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#1b2333' }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleConfirmReject}
                      style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: '#c53030' }}
                    >
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* toast */}
      {toastVisible && (
        <Animated.View style={{
          position: 'absolute', bottom: 96, alignSelf: 'center',
          backgroundColor: '#14213a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10,
          opacity: toastAnim,
          transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
          zIndex: 40,
        }}>
          <Text style={{ fontSize: 13, color: '#fff' }}>{toastMsg}</Text>
        </Animated.View>
      )}

      {/* details popup */}
      <CompoffRequestsPopup
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequest(null) }}
        selectedRequestId={selectedRequest?._id ?? null}
        initialSelectedRequest={selectedRequest as any}
        userMode="approver"
        sourceCollectionName={collectionName}
        onActionSuccess={() => { refreshAll(); showToast("Action completed") }}
      />
    </View>
  )
}
