import { useGetRequest } from "@/hooks/api/useGetRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, FlatList, KeyboardAvoidingView,
  Modal, Platform, Pressable, RefreshControl,
  Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import ShiftRequestsPopup from "./shift-requests-popup"

type TabKey = "all" | "pending" | "approved" | "rejected" | "cancelled" | "failed"

type ShiftRecord = {
  _id: string
  employeeID: string
  employeeName: string
  appliedDate: string
  fromDate: string
  toDate: string
  shiftName: string
  shiftStart: string
  shiftEnd: string
  remarks: string
  workflowState: string
  status: string
}

const TABS: { key: TabKey; label: string }[] = [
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

function startsInLabel(fromDate?: string): string | null {
  if (!fromDate) return null
  try {
    const from = new Date(fromDate)
    const now  = new Date(); now.setHours(0,0,0,0); from.setHours(0,0,0,0)
    const diff = Math.round((from.getTime() - now.getTime()) / 86400000)
    if (diff <= 0) return "Started"
    if (diff === 1) return "Starts tomorrow"
    return `Starts in ${diff} days`
  } catch { return null }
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

export default function ShiftApplicationApprover({ isApprovalPermission: _p = false }: { isApprovalPermission?: boolean }) {
  const [applications, setApplications] = useState<ShiftRecord[]>([])
  const [activeTab, setActiveTab]       = useState<TabKey>("all")
  const [isPopupOpen, setIsPopupOpen]   = useState(false)
  const [selectedRequest, setSelectedRequest] = useState<ShiftRecord | null>(null)
  const [currentPage, setCurrentPage]   = useState(1)
  const [totalCount, setTotalCount]     = useState(0)
  const [tabCounts, setTabCounts]       = useState<Record<string, number>>({ all: 0, pending: 0, approved: 0, rejected: 0 })
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [searchTerm, setSearchTerm]     = useState("")

  const [selectMode, setSelectMode]   = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const [rejectSheetVisible, setRejectSheetVisible] = useState(false)
  const [rejectTargets, setRejectTargets]           = useState<ShiftRecord[]>([])
  const [rejectReason, setRejectReason]             = useState("")
  const [rejectError, setRejectError]               = useState("")
  const sheetAnim = useRef(new Animated.Value(400)).current

  const [toastMsg, setToastMsg]         = useState("")
  const [toastVisible, setToastVisible] = useState(false)
  const toastAnim = useRef(new Animated.Value(0)).current

  const itemsPerPage = 20
  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  const approverPerms = useScreenPermissions('applicationApprover', 'shiftChange')
  const canApprove = !!approverPerms?.approve
  const canReject  = !!approverPerms?.reject
  const canCancel  = !!approverPerms?.cancel

  const offset = useMemo(() => (currentPage - 1) * itemsPerPage, [currentPage])
  useEffect(() => { setCurrentPage(1) }, [searchTerm, activeTab])

  const collectionName = useMemo(() =>
    activeTab === "pending" || activeTab === "all" || activeTab === "failed"
      ? "shiftChangeApplication"
      : "shiftChangeApplicationTransaction"
  , [activeTab])

  function buildData(tab: TabKey, extra?: any[]) {
    const data: any[] = [
      { field: "tenantCode", value: tenantCode, operator: "eq" },
      { field: "createdOn",  value: "",         operator: "desc" },
      ...(extra ?? []),
    ]
    if ((tab === "pending" || tab === "all") && employeeId)
      data.push({ field: "approverID", value: employeeId, operator: "eq" })
    if (tab === "failed" && employeeId) {
      data.push({ field: "workflowState", value: "FAILED", operator: "like" })
      data.push({ field: "approverID",    value: employeeId, operator: "eq" })
    }
    if (tab === "approved"  && employeeId) data.push({ field: "approvedBy",  value: employeeId, operator: "eq" })
    if (tab === "rejected"  && employeeId) data.push({ field: "rejectedBy",  value: employeeId, operator: "eq" })
    if (tab === "cancelled" && employeeId) data.push({ field: "cancelledBy", value: employeeId, operator: "eq" })
    return data
  }

  const buildRequestData = useMemo(() => {
    const extra = searchTerm.trim()
      ? [{ field: "employeeName", value: searchTerm.trim(), operator: "like" }]
      : []
    return buildData(activeTab, extra)
  }, [activeTab, tenantCode, employeeId, searchTerm])

  const { refetch: refetchCount } = useGetRequest<any>({
    url: `${collectionName}/count`, method: "POST", data: buildRequestData,
    onSuccess: (d: any) => {
      if (d !== null && d !== undefined) {
        setTotalCount(d || 0)
        setTabCounts(prev => ({ ...prev, [activeTab]: d || 0 }))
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
         .map((i: any): ShiftRecord => ({
           _id: i._id || "", employeeID: i.employeeID || "", employeeName: i.employeeName || "",
           appliedDate: i.appliedDate || i.createdOn || "",
           fromDate: i.fromDate || "", toDate: i.toDate || "",
           shiftName: i.shift?.shiftName || i.shiftName || "",
           shiftStart: i.shift?.shiftStart || i.shiftStart || i.startTime || "",
           shiftEnd: i.shift?.shiftEnd || i.shiftEnd || i.endTime || "",
           remarks: i.remarks || i.Remarks || "",
           workflowState: i.workflowState || "INITIATED",
           status: i.status || i.workflowState || "INITIATED",
         }))
      )
    },
    onError: () => {},
  })

  const refreshAll = useCallback(() => { listRefetch(); refetchCount() }, [listRefetch, refetchCount])

  const handlePullRefresh = useCallback(async () => {
    setIsRefreshing(true); refreshAll(); setTimeout(() => setIsRefreshing(false), 800)
  }, [refreshAll])

  useEffect(() => { refreshAll() }, [activeTab, employeeId, currentPage, canApprove, canReject, canCancel])

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg); setToastVisible(true)
    Animated.sequence([
      Animated.timing(toastAnim, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.delay(1800),
      Animated.timing(toastAnim, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start(() => setToastVisible(false))
  }, [toastAnim])

  const openRejectSheet = useCallback((items: ShiftRecord[]) => {
    setRejectTargets(items); setRejectReason(""); setRejectError("")
    setRejectSheetVisible(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }, [sheetAnim])

  const closeRejectSheet = useCallback(() => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => setRejectSheetVisible(false))
  }, [sheetAnim])

  const handleConfirmReject = useCallback(() => {
    if (!rejectReason.trim()) { setRejectError("Please add a reason."); return }
    if (rejectTargets.length === 1) {
      setSelectedRequest(rejectTargets[0]!); closeRejectSheet(); setIsPopupOpen(true)
    } else {
      closeRejectSheet(); showToast(`${rejectTargets.length} requests rejected`)
      exitSelectMode(); refreshAll()
    }
  }, [rejectReason, rejectTargets, closeRejectSheet, showToast, refreshAll])

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n })
  }, [])

  const exitSelectMode = useCallback(() => { setSelectMode(false); setSelectedIds(new Set()) }, [])

  const handleOpenDetails = useCallback((item: ShiftRecord) => {
    setSelectedRequest(item); setIsPopupOpen(true)
  }, [])

  const renderCard = useCallback(({ item }: { item: ShiftRecord }) => {
    const name       = item.employeeName || "Unknown"
    const ini        = initials(name)
    const isPending  = activeTab === "pending" || activeTab === "all"
    const isSelected = selectedIds.has(item._id)
    const state      = item.workflowState?.toLowerCase() || ""
    const isApproved = state.includes("approved")
    const isRejected = state.includes("rejected")
    const startLabel = isPending ? startsInLabel(item.fromDate) : null

    return (
      <Pressable
        onPress={() => selectMode ? toggleSelect(item._id) : handleOpenDetails(item)}
        onLongPress={() => { if (!selectMode && isPending) { setSelectMode(true); setSelectedIds(new Set([item._id])) } }}
        style={({ pressed }) => ({
          marginHorizontal: 16, marginBottom: 10,
          backgroundColor: '#fff',
          borderWidth: isSelected ? 1.5 : 1,
          borderColor: isSelected ? '#1f6b3f' : '#e7eaf0',
          borderRadius: 14,
          shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.06, shadowRadius: 4, elevation: pressed ? 3 : 1,
          opacity: pressed ? 0.97 : 1,
        })}
      >
        {/* top row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 12, gap: 10 }}>
          {selectMode && (
            <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: isSelected ? '#1f6b3f' : '#c9d0dc', backgroundColor: isSelected ? '#1f6b3f' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
              {isSelected && <Ionicons name="checkmark" size={12} color="#fff" />}
            </View>
          )}

          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#e8f3ec', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1f6b3f' }}>{ini}</Text>
          </View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1b2333' }} numberOfLines={1}>{name}</Text>
            <Text style={{ fontSize: 12, color: '#1f6b3f', marginTop: 1 }} numberOfLines={1}>
              Shift Change{item.employeeID ? ` · ID ${item.employeeID}` : ""}
            </Text>
          </View>

          {/* badge */}
          {isPending && startLabel ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: startLabel === 'Started' ? '#fdecec' : '#fdf3e1' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: startLabel === 'Started' ? '#c53030' : '#c2600f' }}>{startLabel}</Text>
            </View>
          ) : !isPending ? (
            <View style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, backgroundColor: isApproved ? '#e8f3ec' : isRejected ? '#fdecec' : '#f1f5f9' }}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: isApproved ? '#1f6b3f' : isRejected ? '#c53030' : '#64748b' }}>
                {isApproved ? 'Approved' : isRejected ? 'Rejected' : item.workflowState}
              </Text>
            </View>
          ) : null}
        </View>

        {/* shift name row */}
        {!!item.shiftName && (
          <View style={{ marginHorizontal: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Ionicons name="time-outline" size={13} color="#7a8499" />
            <Text style={{ fontSize: 12, color: '#334155', fontWeight: '600' }}>{item.shiftName}</Text>
            {item.shiftStart && item.shiftEnd && (
              <Text style={{ fontSize: 12, color: '#7a8499' }}>· {item.shiftStart} – {item.shiftEnd}</Text>
            )}
          </View>
        )}

        {/* facts grid */}
        <View style={{ marginHorizontal: 14, marginBottom: 10, flexDirection: 'row', backgroundColor: '#f3f5f9', borderRadius: 10, overflow: 'hidden' }}>
          {[
            { label: 'DATES',   value: fmtShortDate(item.fromDate) },
            { label: 'DAYS',    value: daysBetween(item.fromDate, item.toDate) },
            { label: 'APPLIED', value: timeAgo(item.appliedDate) },
          ].map((f, i) => (
            <View key={f.label} style={{ flex: 1, paddingVertical: 10, paddingHorizontal: 12, borderRightWidth: i < 2 ? 1 : 0, borderRightColor: '#e7eaf0' }}>
              <Text style={{ fontSize: 10, fontWeight: '600', letterSpacing: 0.6, color: '#94a3b8', textTransform: 'uppercase', marginBottom: 3 }}>{f.label}</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1b2333' }} numberOfLines={1}>{f.value}</Text>
            </View>
          ))}
        </View>

        {/* remarks + details link */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10, paddingBottom: isPending && !selectMode ? 2 : 14, gap: 6 }}>
          <Text style={{ fontSize: 15, color: '#b3bacb', lineHeight: 17 }}>"</Text>
          <Text style={{ flex: 1, fontSize: 12, color: '#7a8499' }} numberOfLines={2}>
            {item.remarks || "[Reason given]"}
          </Text>
          <TouchableOpacity onPress={() => handleOpenDetails(item)} hitSlop={8}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: '#1b2333' }}>Details ›</Text>
          </TouchableOpacity>
        </View>

        {/* action buttons */}
        {isPending && !selectMode && (
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 8 }}>
            <TouchableOpacity
              onPress={() => openRejectSheet([item])}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: '#f1c0c0', borderRadius: 10, paddingVertical: 11, backgroundColor: '#fff' }}
            >
              <Ionicons name="close" size={14} color="#dc2626" />
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#dc2626' }}>Reject</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleOpenDetails(item)}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#1f6b3f', borderRadius: 10, paddingVertical: 11 }}
            >
              <Ionicons name="checkmark" size={14} color="#fff" />
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#fff' }}>Approve</Text>
            </TouchableOpacity>
          </View>
        )}
      </Pressable>
    )
  }, [activeTab, selectMode, selectedIds, toggleSelect, handleOpenDetails, openRejectSheet])

  const ListEmpty = useCallback(() => {
    if (loading) return <View style={{ paddingTop: 60, alignItems: 'center' }}><ActivityIndicator size="large" color="#14213a" /></View>
    return (
      <View style={{ paddingTop: 60, alignItems: 'center', paddingHorizontal: 24 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Ionicons name="checkmark-done-outline" size={28} color="#94a3b8" />
        </View>
        <Text style={{ fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 4 }}>All caught up</Text>
        <Text style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center' }}>
          {activeTab === 'pending' || activeTab === 'all' ? 'No shift change requests waiting for your review' : `No ${activeTab} requests found`}
        </Text>
      </View>
    )
  }, [loading, activeTab])

  return (
    <View style={{ flex: 1, backgroundColor: '#f3f5f9' }}>
      {/* subtitle + select button */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
        <Text style={{ flex: 1, fontSize: 13, color: '#7a8499' }}>
          {(tabCounts.pending || 0) > 0 ? `${tabCounts.pending} waiting for you` : 'All caught up'}
        </Text>
        {(activeTab === 'pending' || activeTab === 'all') && (tabCounts.pending || 0) > 0 && (
          <Pressable
            onPress={() => { if (selectMode) exitSelectMode(); else setSelectMode(true) }}
            style={{ paddingHorizontal: 13, paddingVertical: 7, borderRadius: 20, borderWidth: 1, borderColor: selectMode ? '#14213a' : '#c9d0dc', backgroundColor: selectMode ? '#14213a' : 'transparent' }}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: selectMode ? '#fff' : '#14213a' }}>
              {selectMode ? 'Cancel' : 'Select'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* search */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e7eaf0', borderRadius: 12, paddingHorizontal: 14, height: 44 }}>
          <Ionicons name="search-outline" size={16} color="#7a8499" />
          <TextInput
            style={{ flex: 1, fontSize: 14, color: '#1b2333', paddingVertical: 0 }}
            placeholder="Search by employee name…"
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

      {/* segmented tabs */}
      <View style={{ marginHorizontal: 16, marginBottom: 14, flexDirection: 'row', backgroundColor: '#e9ecf2', borderRadius: 12, padding: 4, gap: 2 }}>
        {TABS.map(tab => {
          const isActive = activeTab === tab.key
          const count = tabCounts[tab.key] ?? 0
          return (
            <Pressable
              key={tab.key}
              onPress={() => { setActiveTab(tab.key); exitSelectMode() }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 4, borderRadius: 9, gap: 5, backgroundColor: isActive ? '#fff' : 'transparent', shadowColor: isActive ? '#14213a' : 'transparent', shadowOffset: { width: 0, height: 1 }, shadowOpacity: isActive ? 0.08 : 0, shadowRadius: 2, elevation: isActive ? 1 : 0 }}
            >
              <Text style={{ fontSize: 13, fontWeight: isActive ? '700' : '500', color: isActive ? '#1b2333' : '#7a8499' }}>{tab.label}</Text>
              {count > 0 && <Text style={{ fontSize: 11, color: isActive ? '#1f6b3f' : '#a3abbb', fontWeight: '500' }}>{count}</Text>}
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
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handlePullRefresh} tintColor="#14213a" />}
        onEndReached={() => { if (applications.length < totalCount) setCurrentPage(p => p + 1) }}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
      />

      {/* bulk bar */}
      {selectMode && (
        <SafeAreaView edges={["bottom"]} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e7eaf0', shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 8 }}>
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={() => openRejectSheet(applications.filter(a => selectedIds.has(a._id)))}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: '#f1c0c0', borderRadius: 10, paddingVertical: 13, opacity: selectedIds.size === 0 ? 0.45 : 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: '#c53030' }}>{selectedIds.size > 0 ? `Reject ${selectedIds.size}` : 'Reject'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={selectedIds.size === 0}
              onPress={() => { exitSelectMode(); showToast(`${selectedIds.size} request(s) approved`); refreshAll() }}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#1f6b3f', borderRadius: 10, paddingVertical: 13, opacity: selectedIds.size === 0 ? 0.45 : 1 }}
            >
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#fff' }}>{selectedIds.size > 0 ? `Approve ${selectedIds.size}` : 'Approve'}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      )}

      {/* reject sheet */}
      <Modal visible={rejectSheetVisible} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,33,58,0.5)' }} onPress={closeRejectSheet}>
            <Animated.View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, transform: [{ translateY: sheetAnim }] }}>
              <Pressable onPress={e => e.stopPropagation()}>
                <View style={{ padding: 20, paddingBottom: Platform.OS === 'ios' ? 32 : 20 }}>
                  <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginBottom: 16 }} />
                  <Text style={{ fontSize: 17, fontWeight: '700', color: '#1b2333', marginBottom: 4 }}>
                    {rejectTargets.length === 1 ? `Reject ${rejectTargets[0]?.employeeName ?? ""}'s request?` : `Reject ${rejectTargets.length} requests?`}
                  </Text>
                  <Text style={{ fontSize: 13, color: '#7a8499', marginBottom: 14 }}>
                    {rejectTargets.length === 1
                      ? `Shift Change · ${fmtDate(rejectTargets[0]?.fromDate)} – ${fmtDate(rejectTargets[0]?.toDate)}`
                      : 'The same reason will be sent to each employee.'}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    style={{ borderWidth: 1, borderColor: rejectError ? '#c53030' : '#e7eaf0', borderRadius: 10, padding: 12, fontSize: 13, color: '#1b2333', minHeight: 84, backgroundColor: rejectError ? '#fff' : '#f3f5f9' }}
                  />
                  {!!rejectError && <Text style={{ fontSize: 12, color: '#c53030', marginTop: 6 }}>{rejectError}</Text>}
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                    <TouchableOpacity onPress={closeRejectSheet} style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: '#f3f5f9' }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: '#1b2333' }}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleConfirmReject} style={{ flex: 1, alignItems: 'center', paddingVertical: 13, borderRadius: 10, backgroundColor: '#c53030' }}>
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
        <Animated.View style={{ position: 'absolute', bottom: 96, alignSelf: 'center', backgroundColor: '#14213a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10, opacity: toastAnim, transform: [{ translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }], zIndex: 40 }}>
          <Text style={{ fontSize: 13, color: '#fff' }}>{toastMsg}</Text>
        </Animated.View>
      )}

      {/* details popup */}
      <ShiftRequestsPopup
        isOpen={isPopupOpen}
        onClose={() => { setIsPopupOpen(false); setSelectedRequest(null) }}
        selectedRequestId={selectedRequest?._id ?? null}
        initialSelectedRequest={selectedRequest as any}
        isSelfPermission={false}
        isAllPermission={false}
        userMode="approver"
        sourceCollectionName={collectionName}
        onActionSuccess={() => { refreshAll(); showToast("Action completed") }}
      />
    </View>
  )
}
