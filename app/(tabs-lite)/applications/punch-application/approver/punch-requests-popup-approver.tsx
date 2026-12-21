import PunchSubmitSuccess from "../_components/punch-submit-success"
import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { useAppSelector } from "@/hooks/useAppSelector"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"

interface PunchRequest {
  id: string
  employeeID: string
  uploadedBy: string
  attendanceDate?: string
  punchedTime?: string
  transactionTime?: string
  inOut?: string
  typeOfMovement?: string
  remarks: string
  workflowState?: string
  appliedDate?: string
  uploadTime?: string
  organizationCode: string
  tenantCode: string
  comment?: string
  createdOn?: string
  workflowName?: string
  stateEvent?: string
  isDeleted?: boolean
  approverID?: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  initialSelectedRequest?: PunchRequest | null
  selectedRequestId?: string | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

function mapBackend(item: any): PunchRequest {
  return {
    id: String(item._id?.$oid ?? item._id ?? item.id ?? item.applicationId ?? ""),
    uploadedBy: item.uploadedBy || "",
    employeeID: item.employeeID || "",
    attendanceDate: item.attendanceDate || "",
    punchedTime: item.punchedTime || "",
    transactionTime: item.transactionTime || "",
    inOut: item.inOut || "",
    typeOfMovement: item.typeOfMovement || "",
    remarks: item.remarks || "",
    workflowState: item.workflowState,
    appliedDate: item.appliedDate,
    uploadTime: item.uploadTime,
    organizationCode: item.organizationCode || "",
    tenantCode: item.tenantCode || "",
    comment: item.comment || "",
    createdOn: item.createdOn,
    workflowName: item.workflowName,
    stateEvent: item.stateEvent,
    isDeleted: item.isDeleted,
    approverID: item.approverID || item.approvedBy || item.rejectedBy || item.cancelledBy || "",
  }
}

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function fmtDateShort(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) }
  catch { return v }
}

function fmtTime(v?: string) {
  if (!v) return "—"
  if (v.includes("T")) {
    const timePart = v.split("T")[1]?.split("+")[0]?.split(".")[0] || ""
    const parts = timePart.split(":")
    if (parts.length >= 2) {
      const h = parseInt(parts[0]!, 10)
      const m = parts[1]!.padStart(2, "0")
      const ampm = h >= 12 ? "PM" : "AM"
      const h12 = h % 12 || 12
      return `${String(h12).padStart(2, "0")}:${m} ${ampm}`
    }
  }
  const d = new Date(v)
  if (!isNaN(d.getTime())) return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  return /^\d{1,2}:\d{2}/.test(v) ? v.slice(0, 5) : v
}

function parseAnyDate(v: any): Date | null {
  if (v == null || v === "") return null
  if (typeof v === "object") v = v.$date ?? v
  if (typeof v === "number") { const d = new Date(v); return isNaN(d.getTime()) ? null : d }
  const t = String(v).trim()
  const dmy = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/)
  const d = dmy ? new Date(+dmy[3], +dmy[2] - 1, +dmy[1], +(dmy[4] ?? 0), +(dmy[5] ?? 0)) : new Date(t)
  return isNaN(d.getTime()) ? null : d
}

function timeAgo(v?: string) {
  const when = parseAnyDate(v)
  if (!when) return ""
  const diff = Date.now() - when.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED")                    return { label: "Approved",  bg: "bg-green-50",  text: "text-green-800" }
  if (s === "REJECTED" || s === "FAILED")  return { label: s === "FAILED" ? "Failed" : "Rejected", bg: "bg-red-50", text: "text-red-800" }
  if (s === "CANCELLED" || s === "CANCEL") return { label: "Cancelled", bg: "bg-gray-100",  text: "text-gray-600" }
  return                                          { label: "Pending",   bg: "bg-amber-50",  text: "text-amber-700" }
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

export default function PunchRequestsPopupApprover({
  isOpen, onClose, initialSelectedRequest, selectedRequestId,
  sourceCollectionName, onActionSuccess,
}: Props) {
  const insets = useSafeAreaInsets()
  const [selectedRequest, setSelectedRequest] = useState<PunchRequest | null>(initialSelectedRequest || null)
  const [comment, setComment] = useState("")
  const [commentError, setCommentError] = useState("")
  const [statusLoading, setStatusLoading] = useState(false)
  const [actionPending, setActionPending] = useState<"approve" | "reject" | "cancel" | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | "cancel" | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [sheetAction, setSheetAction] = useState<"approve" | "reject" | "cancel">("approve")

  const tenantCode = useAppSelector(s => s.role.org) ?? ""

  const reset = () => {
    setSelectedRequest(initialSelectedRequest || null)
    setComment(""); setCommentError(""); setStatusLoading(false)
    setActionPending(null); setSubmitSuccess(null); setSheetOpen(false)
  }
  useEffect(() => { if (!isOpen) reset() }, [isOpen])
  useEffect(() => { setSelectedRequest(initialSelectedRequest || null) }, [initialSelectedRequest])

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    const wf = selectedRequest?.workflowState?.toUpperCase()
    if (wf?.includes("APPROVED") || wf?.includes("REJECTED") || wf?.includes("CANCELLED"))
      return "forgotPunchApplicationTransaction"
    return "forgotPunchApplication"
  }, [selectedRequest?.workflowState, sourceCollectionName])

  const { data: res, loading: isLoading, refetch } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: useMemo(() => {
      const d: any[] = []
      if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
      return d
    }, [selectedRequestId]),
    enabled: Boolean(selectedRequestId),
    onSuccess: () => {},
    onError: () => {},
  })

  const { post: postAction } = usePostRequest<any>({
    url: collectionName,
    onSuccess: () => {
      refetch(); onActionSuccess?.()
      setSubmitSuccess(actionPending); setStatusLoading(false)
      setComment(""); setCommentError(""); setActionPending(null); setSheetOpen(false)
    },
    onError: () => { setStatusLoading(false); setCommentError("Failed to update. Please try again.") },
  })

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])
  useEffect(() => {
    if (res && Array.isArray(res)) {
      const mapped = res.map(mapBackend)
      if (selectedRequestId) {
        const found = mapped.find(r => r.id === selectedRequestId)
        if (found) setSelectedRequest(found)
      }
    }
  }, [res, selectedRequestId])

  const { data: profile } = useGetRequest<any>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: useMemo(() => ({
      employeeID: selectedRequest?.employeeID || "",
      tenantCode: selectedRequest?.tenantCode || tenantCode,
      organizationCode: selectedRequest?.organizationCode || selectedRequest?.tenantCode || tenantCode,
    }), [selectedRequest?.employeeID, selectedRequest?.tenantCode, selectedRequest?.organizationCode, tenantCode]),
    enabled: !!(selectedRequest?.employeeID),
    onSuccess: () => {},
    onError: () => {},
  })

  const fullName = useMemo(() => {
    if (!profile) return selectedRequest?.employeeID || ""
    return [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(" ") || selectedRequest?.employeeID || ""
  }, [profile, selectedRequest?.employeeID])

  const designation = profile?.deployment?.designation?.designationName || ""
  const department  = profile?.deployment?.department?.departmentName || ""
  const empSubtitle = [
    selectedRequest?.employeeID ? `ID ${selectedRequest.employeeID}` : null,
    designation,
    department,
  ].filter(Boolean).join(" · ")

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "punch")
  const canApprove = !permsLoading && !!approverPerms?.approve
  const canReject  = !permsLoading && !!approverPerms?.reject
  const canCancel  = !permsLoading && !!approverPerms?.cancel

  const ws = selectedRequest?.workflowState?.toUpperCase() || ""
  const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => ws.includes(k))
  const showActionControls = collectionName !== "forgotPunchApplicationTransaction" && !isProcessed && (canApprove || canReject || canCancel)

  const openSheet = (action: "approve" | "reject" | "cancel") => {
    setSheetAction(action); setComment(""); setCommentError(""); setSheetOpen(true)
  }
  const closeSheet = () => { setSheetOpen(false); setComment(""); setCommentError("") }

  const handleDecide = (action: "approve" | "reject" | "cancel") => {
    if ((action === "reject" || action === "cancel") && !comment.trim()) {
      setCommentError(`Please enter a reason to ${action === "cancel" ? "cancel" : "reject"}.`); return
    }
    setActionPending(action); setStatusLoading(true); setCommentError("")
    const stateEvent = action === "approve" ? "NEXT" : action === "cancel" ? "CANCEL" : "REJECT"
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3, "0")}+05:30`
    const approverId = selectedRequest?.approverID || ""
    const data: any = {
      _id: selectedRequest?.id, tenantCode: selectedRequest?.tenantCode || "",
      workflowName: selectedRequest?.workflowName || "forgotPunch Application",
      stateEvent, organizationCode: selectedRequest?.organizationCode || "",
      isDeleted: selectedRequest?.isDeleted || false,
      employeeID: selectedRequest?.employeeID, attendanceDate: selectedRequest?.attendanceDate,
      appliedDate: selectedRequest?.appliedDate, punchedTime: selectedRequest?.punchedTime,
      transactionTime: selectedRequest?.transactionTime, uploadTime: selectedRequest?.uploadTime,
      inOut: selectedRequest?.inOut, typeOfMovement: selectedRequest?.typeOfMovement,
      uploadedBy: selectedRequest?.uploadedBy || "user",
      createdOn: selectedRequest?.createdOn || createdOnIST,
      workflowState: selectedRequest?.workflowState, remarks: selectedRequest?.remarks,
      action, comment, approverID: approverId || "",
    }
    if (action === "approve" && approverId) data.approvedBy = approverId
    else if (action === "reject" && approverId) data.rejectedBy = approverId
    else if (action === "cancel" && approverId) data.cancelledBy = approverId
    postAction({ tenant: selectedRequest?.tenantCode || "", action: "insert", id: selectedRequest?.id, event: "application", collectionName, data })
  }

  const st = statusConfig(selectedRequest?.workflowState)
  const headerId = selectedRequest?.id || selectedRequestId || ""
  const reqId = headerId ? `[${headerId.slice(-8).toUpperCase()}]` : "[—]"
  const appliedDate = parseAnyDate(selectedRequest?.createdOn ?? selectedRequest?.appliedDate)
  const daysAgo = appliedDate ? Math.max(0, Math.floor((Date.now() - appliedDate.getTime()) / 86400000)) : null
  const appliedAgo = appliedDate
    ? `Applied ${appliedDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} · ${daysAgo === 0 ? "today" : daysAgo === 1 ? "1 day ago" : `${daysAgo} days ago`}`
    : "Applied —"
  const initials = fullName ? getInitials(fullName) : "?"
  const inOutLabel = selectedRequest?.inOut === "I" ? "In punch" : selectedRequest?.inOut === "O" ? "Out punch" : "Punch request"

  // ── Success screen (inside the same Modal) ──
  const successScreen = (() => {
    if (!submitSuccess) return null
    const isApprove = submitSuccess === "approve"
    const inOutLbl = selectedRequest?.inOut === "I" ? "In" : selectedRequest?.inOut === "O" ? "Out" : "—"
    const successRows = [
      { label: "Type",       value: `Punch · ${inOutLbl}`,                    kind: "text"   as const },
      { label: "Date",       value: fmtDate(selectedRequest?.attendanceDate),  kind: "text"   as const },
      { label: "Punch time", value: fmtTime(selectedRequest?.punchedTime),     kind: "text"   as const },
      { label: "Employee",   value: fullName || selectedRequest?.employeeID || "—", kind: "text" as const },
      { label: "Status",     value: isApprove ? "Approved" : submitSuccess === "cancel" ? "Cancelled" : "Rejected",      kind: "status" as const },
    ]
    return (
      <PunchSubmitSuccess
        variant={isApprove ? "success" : "cancel"}
        title={isApprove ? "Request Approved" : submitSuccess === "cancel" ? "Request Cancelled" : "Request Rejected"}
        subtitle={isApprove
          ? `You approved ${fullName || "this employee"}'s punch request.`
          : submitSuccess === "cancel"
            ? `You cancelled ${fullName || "this employee"}'s punch request.`
            : `You rejected ${fullName || "this employee"}'s punch request.`}
        rows={successRows}
        primaryLabel="Done"
        showSecondary={false}
        onDone={onClose}
      />
    )
  })()

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {successScreen ?? <View className="flex-1 bg-[#f3f5f9]">

        {/* Header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="px-4 pt-3.5 pb-14">
            <View className="flex-row items-center gap-3 mb-[18px]">
              <Pressable hitSlop={12} onPress={onClose}>
                <Ionicons name="arrow-back" size={22} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[17px] font-bold text-white">Review request</Text>
                <Text className="text-[11px] text-[#aab4c8] mt-0.5">Punch application · {appliedAgo}</Text>
              </View>
            </View>

            {selectedRequest ? (
              <View className="flex-row items-center gap-3">
                <View className="w-11 h-11 rounded-full bg-[#2a7a52] items-center justify-center">
                  <Text className="text-[15px] font-bold text-white">{initials}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-base font-bold text-white">{fullName}</Text>
                  <Text className="text-xs text-[#aab4c8] mt-0.5" numberOfLines={1}>{empSubtitle}</Text>
                </View>
              </View>
            ) : null}
          </View>
        </SafeAreaView>

        {/* Loading / no data */}
        {!selectedRequest ? (
          <View className="flex-1 items-center justify-center -mt-10">
            {isLoading || selectedRequestId ? (
              <>
                <ActivityIndicator size="large" color="#1f6b3f" />
                <Text className="text-[13px] text-[#7a8499] mt-2.5">Loading request details...</Text>
              </>
            ) : (
              <>
                <Ionicons name="document-outline" size={48} color="#d1d5db" />
                <Text className="text-sm text-[#7a8499] mt-3">No request selected</Text>
              </>
            )}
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
                    <Ionicons name="finger-print-outline" size={18} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Punch application</Text>
                    <Text className="text-xs text-[#7a8499] mt-px">{inOutLabel}</Text>
                  </View>
                  <View className={`px-2.5 py-1 rounded-2xl ${st.bg}`}>
                    <Text className={`text-xs font-semibold ${st.text}`}>{st.label}</Text>
                  </View>
                </View>

                <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Date</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDateShort(selectedRequest.attendanceDate)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Punch time</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{fmtTime(selectedRequest.punchedTime)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">In / Out</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">
                      {selectedRequest.inOut === "I" ? "In" : selectedRequest.inOut === "O" ? "Out" : selectedRequest.inOut || "—"}
                    </Text>
                  </View>
                </View>

                {selectedRequest.remarks ? (
                  <View className="mt-3.5 pt-3 border-t border-[#e7eaf0]">
                    <Text className="text-[11px] text-[#7a8499] mb-1.5">Reason</Text>
                    <Text className="text-sm font-semibold text-[#1b2333] leading-5">{selectedRequest.remarks}</Text>
                  </View>
                ) : null}
              </View>

              {/* Before you decide */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-2.5">
                Before you decide
              </Text>
              <View className="bg-white rounded-2xl border border-[#e7eaf0] mb-5 overflow-hidden">
                {[
                  { label: "Movement type", value: selectedRequest.typeOfMovement || "—" },
                  { label: "Applied on",    value: fmtDate(selectedRequest.createdOn) },
                  { label: "Employee ID",   value: selectedRequest.employeeID || "—" },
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
                  fileId={selectedRequest?.id || ""}
                  onContinue={() => {}}
                  onClose={onClose}
                />
              </View>
            </ScrollView>

            {/* Bottom action bar */}
            {showActionControls && (
              <View
                className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row px-4 pt-3.5 gap-3"
                style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 4 : 16 }}
              >
                {canCancel && (
                  <TouchableOpacity
                    onPress={() => openSheet("cancel")}
                    disabled={statusLoading}
                    className={`flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#d1d5db] bg-white items-center justify-center ${statusLoading ? "opacity-60" : "opacity-100"}`}
                  >
                    <Text className="text-[15px] font-semibold text-[#1b2333]">Cancel</Text>
                  </TouchableOpacity>
                )}
                {canReject && (
                  <TouchableOpacity
                    onPress={() => openSheet("reject")}
                    disabled={statusLoading}
                    className={`flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#f1c0c0] bg-white items-center justify-center ${statusLoading ? "opacity-60" : "opacity-100"}`}
                  >
                    <Text className="text-[15px] font-semibold text-[#c53030]">Reject</Text>
                  </TouchableOpacity>
                )}
                {canApprove && (
                  <TouchableOpacity
                    onPress={() => openSheet("approve")}
                    disabled={statusLoading}
                    className={`flex-1 py-[15px] rounded-[14px] bg-[#1f6b3f] items-center justify-center ${statusLoading ? "opacity-70" : "opacity-100"}`}
                  >
                    <Text className="text-[15px] font-bold text-white">Approve</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}
        {/* Confirm sheet — approve / reject / cancel */}
        <Modal visible={sheetOpen} transparent animationType="fade" onRequestClose={closeSheet}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
            <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeSheet}>
              <Pressable onPress={() => {}}>
                <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                  <Text className="text-[17px] font-bold text-[#1b2333]">
                    {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                    {sheetAction === "approve"
                      ? `${fullName || "The employee"}'s punch request for ${fmtDate(selectedRequest?.attendanceDate)} will be approved.`
                      : sheetAction === "cancel"
                        ? `${fullName || "The employee"}'s punch request for ${fmtDate(selectedRequest?.attendanceDate)} will be withdrawn.`
                        : `${fullName || "The employee"}'s punch request for ${fmtDate(selectedRequest?.attendanceDate)} will be rejected and the employee notified.`}
                  </Text>
                  <TextInput
                    value={comment}
                    onChangeText={(v) => { setComment(v); if (v.trim()) setCommentError("") }}
                    placeholder={sheetAction === "approve" ? "Comment (optional)" : sheetAction === "cancel" ? "Reason for cancellation" : "Reason for rejection (shared with the employee)"}
                    placeholderTextColor="#7a8499"
                    multiline
                    className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                    style={{ minHeight: 60, textAlignVertical: "top", borderWidth: commentError ? 1 : 0, borderColor: "#c53030" }}
                  />
                  {!!commentError && <Text className="text-xs text-[#c53030] mb-3">{commentError}</Text>}
                  <View className="flex-row gap-[10px] mt-1">
                    <Pressable onPress={closeSheet} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                      <Text className="text-sm font-semibold text-[#1b2333]">
                        {sheetAction === "cancel" ? "Keep it" : sheetAction === "approve" ? "Not now" : "Go back"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDecide(sheetAction)}
                      disabled={statusLoading}
                      className={`flex-1 py-[14px] rounded-xl items-center ${sheetAction === "approve" ? "bg-[#1f6b3f]" : "bg-[#c53030]"}`}
                      style={{ opacity: statusLoading ? 0.5 : 1 }}
                    >
                      {statusLoading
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
      </View>}
    </Modal>
  )
}
