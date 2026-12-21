import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import EditPunchSubmitSuccess from "../_components/edit-punch-submit-success"

// ── Types ──────────────────────────────────────────────────────────────────────

export interface EditPunchRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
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

// ── Component ──────────────────────────────────────────────────────────────────

export default function EditPunchRequestsPopupApprover({
  isOpen,
  onClose,
  selectedRequestId,
  sourceCollectionName,
  onActionSuccess,
}: EditPunchRequestsApproverProps) {
  const [rejectSheet, setRejectSheet]   = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [actionError, setActionError]   = useState("")
  const [submitResult, setSubmitResult] = useState<"success" | "reject" | null>(null)
  const sheetAnim        = useRef(new Animated.Value(400)).current
  const pendingActionRef = useRef<"success" | "reject" | null>(null)

  const employeeId = useAppSelector(s => s.role.employeeId) ?? ""
  const perms      = useScreenPermissions("applicationApprover", "editPunchApplication")
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject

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
    if (!Array.isArray(rawList) || rawList.length === 0) return null
    const item = rawList[0]
    return {
      _id:              item._id              || "",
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
  }, [rawList])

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
    postAction(buildPayload({ stateEvent: "NEXT", approvedBy: employeeId }))
  }

  function openRejectSheet() {
    setRejectReason("")
    setActionError("")
    sheetAnim.setValue(400)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
    setRejectSheet(true)
  }

  function closeRejectSheet() {
    Animated.timing(sheetAnim, { toValue: 400, duration: 250, useNativeDriver: true }).start(() => {
      setRejectSheet(false)
      setRejectReason("")
      setActionError("")
    })
  }

  function handleReject() {
    if (!rejectReason.trim()) { setActionError("Please enter a reason to reject."); return }
    if (!canReject || !record) return
    setActionLoading(true)
    setActionError("")
    pendingActionRef.current = "reject"
    postAction(buildPayload({ stateEvent: "REJECT", rejectedBy: employeeId, comment: rejectReason }))
  }

  useEffect(() => {
    if (!isOpen) { setSubmitResult(null); setRejectSheet(false) }
  }, [isOpen])

  const workflowState = (record?.workflowState || "").toUpperCase()
  const isProcessed   = ["APPROVED", "REJECTED", "CANCELLED", "CANCEL", "FAILED"].includes(workflowState)
  const name = record?.employeeName || record?.employeeID || "Employee"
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

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">

        {/* Header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-[14px] pb-[18px]">
            <Pressable
              hitSlop={10}
              onPress={onClose}
              className="w-[32px] h-[32px] rounded-full bg-white/10 items-center justify-center mr-3"
            >
              <Ionicons name="chevron-down" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-base font-bold text-white">Edit Punch — Review</Text>
              <Text className="text-xs text-white/70 mt-[2px]">Approve or reject this request</Text>
            </View>
          </View>
        </SafeAreaView>

        <ScrollView
          className="-mt-10"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 44, paddingBottom: 40 }}
          showsVerticalScrollIndicator={false}
        >
          {record ? (
            <>
              {/* Employee card */}
              <View
                className="bg-white border border-[#e7eaf0] rounded-[14px] p-4 mb-3"
                style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 }}
              >
                <View className="flex-row items-center gap-3 mb-3 pb-3 border-b border-[#f1f5f9]">
                  <View className="w-[42px] h-[42px] rounded-full bg-[#e8f3ec] items-center justify-center">
                    <Text className="text-[14px] font-bold text-[#1f6b3f]">{ini}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">{name}</Text>
                    <Text className="text-[12px] text-[#7a8499] mt-[1px]">{record.employeeID}</Text>
                  </View>
                  <View className={`px-[10px] py-[5px] rounded-[20px] ${isProcessed ? "bg-[#f1f5f9]" : "bg-[#fdf3e1]"}`}>
                    <Text className={`text-[11px] font-semibold ${isProcessed ? "text-[#7a8499]" : "text-[#c2600f]"}`}>
                      {record.workflowState || "Pending"}
                    </Text>
                  </View>
                </View>
                <View className="flex-row flex-wrap gap-y-3">
                  {[
                    { label: "Applied Date",  value: fmtDate(record.appliedDate || record.createdOn) },
                    { label: "Att. Date",     value: fmtDate(record.attendanceDate) },
                    { label: "New Att. Date", value: fmtDate(record.newAttendanceDate) },
                    { label: "Punched Time",  value: fmtTime(record.punchedTime) },
                  ].map(({ label, value }) => (
                    <View key={label} className="w-1/2 pr-2">
                      <Text className="text-[11px] text-[#94a3b8] mb-[2px]">{label}</Text>
                      <Text className="text-[13px] font-semibold text-[#1b2333]">{value}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Punch details */}
              {!!(record.inOut || record.typeOfMovement) && (
                <View
                  className="bg-white border border-[#e7eaf0] rounded-[14px] p-4 mb-3"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3, elevation: 1 }}
                >
                  <Text className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-[0.6px] mb-3">Punch Details</Text>
                  {[
                    { label: "In / Out",         value: record.inOut === "I" ? "Check In" : record.inOut === "O" ? "Check Out" : record.inOut || "—" },
                    { label: "Movement Type",    value: record.typeOfMovement || "—" },
                    { label: "Transaction Time", value: fmtTime(record.transactionTime) },
                  ].map(({ label, value }, i, arr) => (
                    <View
                      key={label}
                      className={`flex-row items-center justify-between py-2 ${i < arr.length - 1 ? "border-b border-[#f1f5f9]" : ""}`}
                    >
                      <Text className="text-[12px] text-[#7a8499]">{label}</Text>
                      <Text className="text-[13px] font-semibold text-[#1b2333]">{value}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Remarks */}
              {!!record.remarks && (
                <View className="bg-white border border-[#e7eaf0] rounded-[14px] p-4 mb-3">
                  <Text className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-[0.6px] mb-2">Remarks</Text>
                  <Text className="text-[13px] text-[#1b2333] leading-5">{record.remarks}</Text>
                </View>
              )}

              {/* AutoStatus */}
              <View className="bg-white border border-[#e7eaf0] rounded-[14px] overflow-hidden mb-3">
                {!isProcessed ? (
                  <View className="p-4">
                    <AutoStatusUpdate
                      fileId={record._id}
                      onContinue={() => { onActionSuccess?.(); onClose() }}
                      onClose={onClose}
                    />
                  </View>
                ) : (
                  <View className="items-center py-10 px-4">
                    <Text className="text-[13px] text-[#7a8499] text-center">
                      This application has already been processed.
                    </Text>
                  </View>
                )}
              </View>

              {/* Error */}
              {!!actionError && (
                <Text className="text-[12px] text-[#c53030] text-center mb-3">{actionError}</Text>
              )}

              {/* Action buttons */}
              {!isProcessed && (
                <View className="flex-row gap-3">
                  {canReject && (
                    <Pressable
                      onPress={openRejectSheet}
                      className="flex-1 flex-row items-center justify-center gap-2 py-[13px] rounded-[14px] border border-[#f1c0c0] bg-white"
                    >
                      <Ionicons name="close" size={14} color="#c53030" />
                      <Text className="text-[14px] font-semibold text-[#c53030]">Reject</Text>
                    </Pressable>
                  )}
                  {canApprove && (
                    <Pressable
                      onPress={handleApprove}
                      disabled={actionLoading}
                      className="flex-1 flex-row items-center justify-center gap-2 py-[13px] rounded-[14px] bg-[#1f6b3f] active:bg-[#185a34]"
                      style={{ opacity: actionLoading ? 0.6 : 1 }}
                    >
                      {actionLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : (
                          <>
                            <Ionicons name="checkmark" size={14} color="#fff" />
                            <Text className="text-[14px] font-bold text-white">Approve</Text>
                          </>
                        )
                      }
                    </Pressable>
                  )}
                </View>
              )}
            </>
          ) : (
            <View className="items-center justify-center py-24">
              {loading
                ? <ActivityIndicator size="large" color="#1f6b3f" />
                : <Text className="text-[13px] text-[#7a8499]">No request selected</Text>
              }
            </View>
          )}
        </ScrollView>
      </View>

      {/* Reject sheet */}
      <Modal visible={rejectSheet} transparent animationType="none" onRequestClose={closeRejectSheet}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <Pressable style={{ flex: 1, backgroundColor: "rgba(20,33,58,0.5)" }} onPress={closeRejectSheet}>
            <Animated.View
              style={{
                position: "absolute", bottom: 0, left: 0, right: 0,
                backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20,
                transform: [{ translateY: sheetAnim }],
              }}
            >
              <Pressable onPress={e => e.stopPropagation()}>
                <View className="p-5" style={{ paddingBottom: Platform.OS === "ios" ? 32 : 20 }}>
                  <View className="w-9 h-1 rounded bg-[#e2e8f0] self-center mb-4" />
                  <Text className="text-[17px] font-bold text-[#1b2333] mb-1">
                    Reject {record?.employeeName || record?.employeeID}'s request?
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mb-3">
                    Edit Punch · {fmtDate(record?.attendanceDate)}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={setRejectReason}
                    placeholder="Reason for rejecting (shared with the employee)"
                    placeholderTextColor="#a3abbb"
                    multiline numberOfLines={4} textAlignVertical="top"
                    style={{
                      borderWidth: 1, borderColor: "#e7eaf0", borderRadius: 10,
                      padding: 12, fontSize: 13, color: "#1b2333",
                      minHeight: 84, backgroundColor: "#f3f5f9",
                    }}
                  />
                  {!!actionError && (
                    <Text className="text-[11px] text-[#c53030] mt-2">{actionError}</Text>
                  )}
                  <View className="flex-row gap-[10px] mt-3">
                    <Pressable
                      onPress={closeRejectSheet}
                      className="flex-1 items-center py-[13px] rounded-[10px] bg-[#f3f5f9]"
                    >
                      <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleReject}
                      disabled={actionLoading}
                      className="flex-1 items-center py-[13px] rounded-[10px] bg-[#c53030]"
                      style={{ opacity: actionLoading ? 0.6 : 1 }}
                    >
                      {actionLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Text className="text-[14px] font-bold text-white">Reject</Text>
                      }
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            </Animated.View>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </Modal>
  )
}
