import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import EditPunchSubmitSuccess from "../_components/edit-punch-submit-success"

// ── Types ──────────────────────────────────────────────────────────────────────

export interface EditPunchRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest?: any | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function fmtDate(v?: string) {
  if (!v) return "—"
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      const [y, m, d] = v.split("-").map(Number)
      return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    }
    return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  } catch { return v || "—" }
}

function fmtTime(v?: string) {
  if (!v) return "—"
  const d = new Date(v)
  if (!isNaN(d.getTime())) return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
  return /^\d{1,2}:\d{2}/.test(v) ? v.slice(0, 5) : v
}

function initials(name: string) {
  if (!name) return "?"
  const p = name.trim().split(/\s+/)
  return p.length >= 2 ? (p[0]![0]! + p[p.length - 1]![0]!).toUpperCase() : name.slice(0, 2).toUpperCase()
}

function appliedLabel(v?: string): string {
  if (!v) return "Applied —"
  const t = String(v).trim()
  const dmy = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/)
  const d = dmy ? new Date(+dmy[3], +dmy[2] - 1, +dmy[1], +(dmy[4] ?? 0), +(dmy[5] ?? 0)) : new Date(t)
  if (isNaN(d.getTime())) return "Applied —"
  const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000))
  const when = days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`
  return `Applied ${d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} · ${when}`
}

function statusStyle(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s.includes("APPROVED")) return { label: "Approved",  bg: "bg-[#e8f3ec]", text: "text-[#1f6b3f]" }
  if (s.includes("REJECT"))   return { label: "Rejected",  bg: "bg-[#fdecec]", text: "text-[#c53030]" }
  if (s.includes("CANCEL"))   return { label: "Cancelled", bg: "bg-[#f1f5f9]", text: "text-[#616161]" }
  if (s.includes("FAIL"))     return { label: "Failed",    bg: "bg-[#fff3e0]", text: "text-[#e65100]" }
  return { label: "Pending", bg: "bg-[#fdf3e1]", text: "text-[#b7791f]" }
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function EditPunchRequestsPopupApprover({
  isOpen,
  onClose,
  selectedRequestId,
  initialSelectedRequest,
  sourceCollectionName,
  onActionSuccess,
}: EditPunchRequestsApproverProps) {
  const insets = useSafeAreaInsets()
  const [rejectSheet, setRejectSheet]   = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError]   = useState("")
  const [submitResult, setSubmitResult] = useState<"success" | "reject" | "cancel" | null>(null)
  const [sheetAction, setSheetAction] = useState<"approve" | "reject" | "cancel">("reject")
  const pendingActionRef = useRef<"success" | "reject" | "cancel" | null>(null)

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const perms      = useScreenPermissions("applicationApprover", "editPunchApplication")
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject
  const canCancel  = !!perms?.cancel

  const collectionName = useMemo(
    () => sourceCollectionName || "editPunchApplication",
    [sourceCollectionName],
  )

  const fetchData = useMemo(() => {
    if (!selectedRequestId) return null
    return [{ field: "_id", operator: "eq", value: selectedRequestId }]
  }, [selectedRequestId])

  const { data: rawList, loading, refetch } = useGetRequest<any[]>({
    url: `${collectionName}/search?offset=0&limit=1`,
    method: "POST",
    data: fetchData ?? [],
    enabled: Boolean(fetchData),
  })

  const record = useMemo(() => {
    const list: any[] | null = Array.isArray(rawList) ? rawList : Array.isArray((rawList as any)?.data) ? (rawList as any).data : null
    const fetched = list && list.length > 0
      ? (selectedRequestId ? list.find((r: any) => String(r?._id?.$oid ?? r?._id ?? "") === selectedRequestId) : list[0]) ?? list[0]
      : null
    const item = fetched ?? initialSelectedRequest
    if (!item) return null
    return {
      _id:              String(item._id?.$oid ?? item._id ?? selectedRequestId ?? ""),
      employeeID:       item.employeeID       || "",
      employeeName:     item.employeeName     || "",
      punchedTime:      item.punchedTime      || "",
      transactionTime:  item.transactionTime  || "",
      inOut:            item.inOut            || "",
      typeOfMovement:   item.typeOfMovement   || "",
      newAttendanceDate: item.newAttendanceDate || "",
      attendanceDate:   item.attendanceDate   || "",
      appliedDate:      item.appliedDate      || "",
      remarks:          item.remarks          || "",
      workflowState:    item.workflowState    || "",
      createdOn:        item.createdOn,
      workflowName:     item.workflowName     || "EditPunch Application",
      stateEvent:       item.stateEvent,
      isDeleted:        item.isDeleted,
      tenantCode:       item.tenantCode       || "",
      organizationCode: item.organizationCode || "",
      approverID:       item.approverID       || "",
    }
  }, [rawList, initialSelectedRequest, selectedRequestId])

  const { post: postAction } = usePostRequest<any>({
    url: "editPunchApplication",
    onSuccess: () => {
      setActionLoading(false)
      setRejectSheet(false)
      setRejectReason("")
      setActionError("")
      refetch()
      onActionSuccess?.()
      if (pendingActionRef.current) {
        setSubmitResult(pendingActionRef.current)
        pendingActionRef.current = null
      }
    },
    onError: () => {
      setActionLoading(false)
      setActionError("Action failed. Please try again.")
      pendingActionRef.current = null
    },
  })

  function buildPayload(extra: Record<string, any>) {
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOn = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.000+05:30`
    const { _id, ...rest } = record ?? {}
    return {
      tenant: record?.tenantCode || "",
      action: "insert", id: record?._id, event: "application",
      collectionName: "editPunchApplication",
      data: {
        ...rest,
        _id: record?._id,
        isDeleted: record?.isDeleted || false,
        createdOn: record?.createdOn || createdOn,
        ...extra,
      },
    }
  }

  function handleApprove() {
    if (!canApprove || !record) return
    setActionLoading(true)
    setActionError("")
    pendingActionRef.current = "success"
    postAction(buildPayload({
      stateEvent: "NEXT", approvedBy: employeeId,
      ...(rejectReason.trim() ? { comment: rejectReason.trim() } : {}),
    }))
  }

  function openRejectSheet(action: "approve" | "reject" | "cancel" = "reject") {
    setSheetAction(action)
    setRejectReason("")
    setActionError("")
    setRejectSheet(true)
  }

  function closeRejectSheet() {
    setRejectSheet(false)
    setRejectReason("")
    setActionError("")
  }

  function handleSheetConfirm() {
    if (sheetAction === "approve") { handleApprove(); return }
    const isCancel = sheetAction === "cancel"
    if (!rejectReason.trim()) { setActionError(`Please enter a reason to ${isCancel ? "cancel" : "reject"}.`); return }
    if (!(isCancel ? canCancel : canReject) || !record) return
    setActionLoading(true)
    setActionError("")
    pendingActionRef.current = isCancel ? "cancel" : "reject"
    postAction(buildPayload(
      isCancel
        ? { stateEvent: "CANCEL", cancelledBy: employeeId, comment: rejectReason }
        : { stateEvent: "REJECT", rejectedBy: employeeId, comment: rejectReason }
    ))
  }

  useEffect(() => {
    if (!isOpen) { setSubmitResult(null); setRejectSheet(false) }
  }, [isOpen])

  const { data: profile } = useGetRequest<any>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: useMemo(() => ({
      employeeID: record?.employeeID || "",
      tenantCode: record?.tenantCode || "",
      organizationCode: record?.organizationCode || record?.tenantCode || "",
    }), [record?.employeeID, record?.tenantCode, record?.organizationCode]),
    enabled: !!(record?.employeeID && record?.tenantCode),
    onSuccess: () => {},
    onError: () => {},
  })
  const profileName = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const empSubtitle = [
    record?.employeeID ? `ID ${record.employeeID}` : null,
    profile?.deployment?.designation?.designationName,
    profile?.deployment?.department?.departmentName,
  ].filter(Boolean).join(" · ")

  const workflowState = (record?.workflowState || "").toUpperCase()
  const isProcessed   = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => workflowState.includes(k))
  const name = profileName || record?.employeeName || record?.employeeID || "Employee"
  const ini  = initials(name)

  if (submitResult) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <EditPunchSubmitSuccess
          variant={submitResult}
          rows={[
            { label: "Employee ID",   value: record?.employeeID || "—" },
            { label: "Att. Date",     value: fmtDate(record?.attendanceDate) },
            { label: "New Att. Date", value: fmtDate(record?.newAttendanceDate) },
          ]}
          onDone={() => { setSubmitResult(null); onClose() }}
        />
      </Modal>
    )
  }

  const st = statusStyle(record?.workflowState)
  const inOutLabel = record?.inOut === "I" ? "Punch in" : record?.inOut === "O" ? "Punch out" : "Punch correction"
  const showActions = !!record && !isProcessed && (canApprove || canReject || canCancel)

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">

        {/* Header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="px-4 pt-3.5 pb-14">
            <View className="flex-row items-center gap-3 mb-[18px]">
              <Pressable hitSlop={12} onPress={onClose}>
                <Ionicons name="arrow-back" size={22} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-white">Review request</Text>
                <Text className="text-[11px] text-[#aab4c8] mt-0.5">Edit punch application · {appliedLabel(record?.createdOn ?? record?.appliedDate)}</Text>
              </View>
            </View>

            {record ? (
              <View className="flex-row items-center gap-3">
                <View className="w-11 h-11 rounded-full bg-[#2a7a52] items-center justify-center">
                  <Text className="text-[15px] font-bold text-white">{ini}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-base font-bold text-white">{name}</Text>
                  <Text className="text-xs text-[#aab4c8] mt-0.5" numberOfLines={1}>{empSubtitle}</Text>
                </View>
              </View>
            ) : null}
          </View>
        </SafeAreaView>

        {!record ? (
          <View className="flex-1 items-center justify-center -mt-10">
            {loading
              ? <>
                  <ActivityIndicator size="large" color="#1f6b3f" />
                  <Text className="text-[13px] text-[#7a8499] mt-2.5">Loading request details...</Text>
                </>
              : <>
                  <Ionicons name="document-outline" size={48} color="#d1d5db" />
                  <Text className="text-sm text-[#7a8499] mt-3">Request not found</Text>
                </>
            }
          </View>
        ) : (
          <>
            <ScrollView
              className="flex-1 -mt-10"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
            >
              {/* Summary card */}
              <View
                className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 }}
              >
                <View className="flex-row items-center gap-3">
                  <View className="w-9 h-9 rounded-[10px] bg-[#e8f3ec] items-center justify-center">
                    <Ionicons name="create-outline" size={18} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Edit punch</Text>
                    <Text className="text-xs text-[#7a8499] mt-px">{inOutLabel}</Text>
                  </View>
                  <View className={`px-2.5 py-1 rounded-2xl ${st.bg}`}>
                    <Text className={`text-xs font-semibold ${st.text}`}>{st.label}</Text>
                  </View>
                </View>

                <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Att. date</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(record.attendanceDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">New date</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(record.newAttendanceDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">In / Out</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">
                      {record.inOut === "I" ? "In" : record.inOut === "O" ? "Out" : record.inOut || "—"}
                    </Text>
                  </View>
                </View>

                {record.remarks ? (
                  <View className="mt-3.5 pt-3 border-t border-[#e7eaf0]">
                    <Text className="text-[11px] text-[#7a8499] mb-1.5">Reason</Text>
                    <Text className="text-sm font-semibold text-[#1b2333] leading-5">{record.remarks}</Text>
                  </View>
                ) : null}
              </View>

              {/* Before you decide */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-2.5">Before you decide</Text>
              <View className="bg-white rounded-2xl border border-[#e7eaf0] mb-5 overflow-hidden">
                {[
                  { label: "Punched time",     value: fmtTime(record.punchedTime) },
                  { label: "Movement type",    value: record.typeOfMovement || "—" },
                  { label: "Transaction time", value: fmtTime(record.transactionTime) },
                  { label: "Applied on",       value: fmtDate(record.appliedDate || record.createdOn) },
                ].map((row, i) => (
                  <View
                    key={row.label}
                    className={`flex-row justify-between items-center py-3.5 px-4 gap-4 ${i === 0 ? "" : "border-t border-slate-100"}`}
                  >
                    <Text className="text-sm text-slate-500 flex-1">{row.label}</Text>
                    <Text className="text-sm font-semibold text-[#1b2333] text-right">{row.value}</Text>
                  </View>
                ))}
              </View>

              {/* Status timeline */}
              <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5">
                <AutoStatusUpdate
                    fileId={record._id}
                    onContinue={() => { onActionSuccess?.(); onClose() }}
                    onClose={onClose}
                  />
              </View>

              {!!actionError && (
                <Text className="text-xs text-[#c53030] text-center mb-3">{actionError}</Text>
              )}
            </ScrollView>

            {/* Bottom action bar */}
            {showActions && (
              <View
                className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row px-4 pt-3.5 gap-3"
                style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 4 : 16 }}
              >
                {canCancel && (
                  <Pressable
                    onPress={() => openRejectSheet("cancel")}
                    disabled={actionLoading}
                    className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#d1d5db] bg-white items-center justify-center"
                    style={{ opacity: actionLoading ? 0.6 : 1 }}
                  >
                    <Text className="text-[15px] font-semibold text-[#1b2333]">Cancel</Text>
                  </Pressable>
                )}
                {canReject && (
                  <Pressable
                    onPress={() => openRejectSheet("reject")}
                    disabled={actionLoading}
                    className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#f1c0c0] bg-white items-center justify-center"
                    style={{ opacity: actionLoading ? 0.6 : 1 }}
                  >
                    <Text className="text-[15px] font-semibold text-[#c53030]">Reject</Text>
                  </Pressable>
                )}
                {canApprove && (
                  <Pressable
                    onPress={() => openRejectSheet("approve")}
                    disabled={actionLoading}
                    className="flex-1 py-[15px] rounded-[14px] bg-[#1f6b3f] items-center justify-center"
                    style={{ opacity: actionLoading ? 0.7 : 1 }}
                  >
                    <Text className="text-[15px] font-bold text-white">Approve</Text>
                  </Pressable>
                )}
              </View>
            )}
          </>
        )}
      </View>

      {/* Confirm sheet — approve / reject / cancel */}
      <Modal visible={rejectSheet} transparent animationType="fade" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeRejectSheet}>
            <Pressable onPress={() => {}}>
              <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                <Text className="text-[17px] font-bold text-[#1b2333]">
                  {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                </Text>
                <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                  {sheetAction === "approve"
                    ? `${name}'s edit punch request for ${fmtDate(record?.attendanceDate)} will be approved.`
                    : sheetAction === "cancel"
                      ? `${name}'s edit punch request for ${fmtDate(record?.attendanceDate)} will be withdrawn.`
                      : `${name}'s edit punch request for ${fmtDate(record?.attendanceDate)} will be rejected and the employee notified.`}
                </Text>
                <TextInput
                  value={rejectReason}
                  onChangeText={(v) => { setRejectReason(v); if (v.trim()) setActionError("") }}
                  placeholder={sheetAction === "approve" ? "Comment (optional)" : sheetAction === "cancel" ? "Reason for cancellation" : "Reason for rejection (shared with the employee)"}
                  placeholderTextColor="#7a8499"
                  multiline
                  className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                  style={{ minHeight: 60, textAlignVertical: "top", borderWidth: actionError ? 1 : 0, borderColor: "#c53030" }}
                />
                {!!actionError && <Text className="text-xs text-[#c53030] mb-3">{actionError}</Text>}
                <View className="flex-row gap-[10px] mt-1">
                  <Pressable onPress={closeRejectSheet} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                    <Text className="text-sm font-semibold text-[#1b2333]">
                      {sheetAction === "cancel" ? "Keep it" : sheetAction === "approve" ? "Not now" : "Go back"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSheetConfirm}
                    disabled={actionLoading}
                    className={`flex-1 py-[14px] rounded-xl items-center ${sheetAction === "approve" ? "bg-[#1f6b3f]" : "bg-[#c53030]"}`}
                    style={{ opacity: actionLoading ? 0.5 : 1 }}
                  >
                    {actionLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text className="text-sm font-semibold text-white">
                          {sheetAction === "approve" ? "Yes, approve" : sheetAction === "cancel" ? "Yes, cancel" : "Yes, reject"}
                        </Text>}
                  </Pressable>
                </View>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </Modal>
  )
}
