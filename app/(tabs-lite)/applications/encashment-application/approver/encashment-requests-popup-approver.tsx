import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, KeyboardAvoidingView,
  Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import EncashmentSubmitSuccess from "../_components/encashment-submit-success"

export interface EncashmentRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest: any | null
  sourceCollectionName: string
  onActionSuccess: () => void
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

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

export default function EncashmentRequestsPopupApprover({
  isOpen, onClose, selectedRequestId, initialSelectedRequest,
  sourceCollectionName, onActionSuccess,
}: EncashmentRequestsApproverProps) {
  const insets = useSafeAreaInsets()
  const [request, setRequest]           = useState<any | null>(initialSelectedRequest)
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | "cancel" | null>(null)
  const [rejectReason, setRejectReason]   = useState("")
  const [rejectError, setRejectError]     = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const pendingActionRef = useRef<"approve" | "reject" | "cancel" | null>(null)
  const [sheetAction, setSheetAction] = useState<"approve" | "reject" | "cancel">("approve")
  const [showSheet, setShowSheet]       = useState(false)

  const perms      = useScreenPermissions("applicationApprover", "encashment")
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject
  const canCancel  = !!perms?.cancel

  const collectionForFetch = sourceCollectionName === "leaveEncashmentApplicationTransaction"
    ? "leaveEncashmentApplicationTransaction" : "leaveEncashmentApplication"

  const { loading: fetchLoading, refetch } = useGetRequest<any>({
    url: selectedRequestId ? `${collectionForFetch}/${selectedRequestId}` : "",
    method: "GET",
    onSuccess: (d: any) => { if (d && d._id) setRequest(d) },
    onError: () => {},
  })

  useEffect(() => {
    if (isOpen && selectedRequestId) { setRequest(initialSelectedRequest ?? null); refetch() }
    if (!isOpen) { setSubmitSuccess(null); setRejectReason(""); setRejectError(""); setRequest(null); setShowSheet(false) }
  }, [isOpen, selectedRequestId])

  const { post } = usePostRequest<any>({
    url: "leaveEncashmentApplication",
    onSuccess: () => {
      onActionSuccess()
      setSubmitSuccess(pendingActionRef.current)
      pendingActionRef.current = null
      setActionLoading(false)
    },
    onError: () => { pendingActionRef.current = null; setRejectError("Action failed. Please try again."); setActionLoading(false) },
  })

  const handleAction = (act: "approve" | "reject" | "cancel") => {
    if (!request?._id) return
    setActionLoading(true)
    pendingActionRef.current = act
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, "0")
    const yyyy = now.getFullYear(), mm = pad(now.getMonth() + 1), dd = pad(now.getDate())
    const hh = pad(now.getHours()), mi = pad(now.getMinutes()), ss = pad(now.getSeconds())
    const ms = String(now.getMilliseconds()).padStart(3, "0")
    post({
      tenant: "", action: "update", id: request._id, event: "application",
      collectionName: "leaveEncashmentApplication",
      data: {
        employeeID: request.employeeID, leaveCode: request.leaveCode, balance: request.balance,
        appliedDate: request.appliedDate,
        remarks: act === "approve" ? (request.remarks || "") : rejectReason.trim(),
        ...(rejectReason.trim() ? { comment: rejectReason.trim() } : {}),
        workflowName: "leaveEncashment Application", tenantCode: "",
        uploadedBy: request.uploadedBy, createdBy: request.uploadedBy,
        createdOn: request.createdOn || `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        organizationCode: "", stateEvent: act === "approve" ? "APPROVE" : act === "cancel" ? "CANCEL" : "REJECT",
        workflowState: request.workflowState,
      },
    })
  }

  const openSheet = (act: "approve" | "reject" | "cancel") => {
    setSheetAction(act); setRejectReason(""); setRejectError(""); setShowSheet(true)
  }

  const closeRejectSheet = () => { setShowSheet(false); setRejectReason(""); setRejectError("") }

  const handleConfirmSheet = () => {
    if (sheetAction !== "approve" && !rejectReason.trim()) {
      setRejectError(`Please enter a reason to ${sheetAction === "cancel" ? "cancel" : "reject"}.`); return
    }
    setRejectError("")
    handleAction(sheetAction)
  }

  const { data: profile } = useGetRequest<any>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: useMemo(() => ({
      employeeID: request?.employeeID || "",
      tenantCode: request?.tenantCode || "",
      organizationCode: request?.organizationCode || request?.tenantCode || "",
    }), [request?.employeeID, request?.tenantCode, request?.organizationCode]),
    enabled: !!(request?.employeeID && request?.tenantCode),
    onSuccess: () => {},
    onError: () => {},
  })
  const profileName = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const empSubtitle = [
    request?.employeeID ? `ID ${request.employeeID}` : null,
    profile?.deployment?.designation?.designationName,
    profile?.deployment?.department?.departmentName,
  ].filter(Boolean).join(" · ")

  if (submitSuccess) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <EncashmentSubmitSuccess
          variant={submitSuccess === "approve" ? "success" : submitSuccess}
          rows={[
            { label: "Employee ID", value: request?.employeeID || "—" },
            { label: "Leave Code",  value: request?.leaveCode  || "—" },
            { label: "Balance",     value: request?.balance != null ? String(request.balance) : "—" },
            { label: "Status",      value: submitSuccess === "approve" ? "Approved" : submitSuccess === "cancel" ? "Cancelled" : "Rejected" },
          ]}
          onDone={onClose}
        />
      </Modal>
    )
  }

  const wfState     = (request?.workflowState || "").toUpperCase()
  const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => wfState.includes(k))
  const name        = profileName || request?.employeeName || request?.uploadedBy || request?.employeeID || "Employee"
  const ini         = initials(name)

  return (
    <Modal visible={isOpen} onRequestClose={onClose} presentationStyle="pageSheet" animationType="slide">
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
                <Text className="text-[11px] text-[#aab4c8] mt-0.5">Encashment application · {appliedLabel(request?.createdOn || request?.appliedDate)}</Text>
              </View>
            </View>
            {request ? (
              <View className="flex-row items-center gap-3">
                <View className="w-11 h-11 rounded-full bg-[#2a7a52] items-center justify-center">
                  <Text className="text-[15px] font-bold text-white">{ini}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-base font-bold text-white" numberOfLines={1}>{name}</Text>
                  <Text className="text-xs text-[#aab4c8] mt-0.5" numberOfLines={1}>{empSubtitle}</Text>
                </View>
              </View>
            ) : null}
          </View>
        </SafeAreaView>

        <ScrollView
          className="flex-1 -mt-10"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 110 }}
          showsVerticalScrollIndicator={false}
        >
          {request ? (
            <View>
              {/* Summary card */}
              <View
                className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 }}
              >
                <View className="flex-row items-center gap-3">
                  <View className="w-9 h-9 rounded-[10px] bg-[#e8f3ec] items-center justify-center">
                    <Ionicons name="cash-outline" size={18} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Leave encashment</Text>
                    <Text className="text-xs text-[#7a8499] mt-px">{request.leaveCode || "Encashment request"}</Text>
                  </View>
                  <View className={`px-2.5 py-1 rounded-2xl ${statusStyle(request.workflowState).bg}`}>
                    <Text className={`text-xs font-semibold ${statusStyle(request.workflowState).text}`}>{statusStyle(request.workflowState).label}</Text>
                  </View>
                </View>

                <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Leave code</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{request.leaveCode || "—"}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Days</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{request.balance != null ? String(request.balance) : "—"}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Applied</Text>
                    <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(request.appliedDate)}</Text>
                  </View>
                </View>

                {request.remarks ? (
                  <View className="mt-3.5 pt-3 border-t border-[#e7eaf0]">
                    <Text className="text-[11px] text-[#7a8499] mb-1.5">Reason</Text>
                    <Text className="text-sm font-semibold text-[#1b2333] leading-5">{request.remarks}</Text>
                  </View>
                ) : null}
              </View>

              {/* Details */}
              <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-2.5">Details</Text>
              <View className="bg-white rounded-2xl border border-[#e7eaf0] mb-5 overflow-hidden">
                {[
                  { label: "Applied by",  value: request.uploadedBy || "—" },
                  { label: "Created on",  value: fmtDate(request.createdOn) },
                  { label: "Employee ID", value: request.employeeID || "—" },
                ].map((row, i) => (
                  <View key={row.label} className={`flex-row justify-between items-center py-3.5 px-4 gap-4 ${i === 0 ? "" : "border-t border-slate-100"}`}>
                    <Text className="text-sm text-slate-500 flex-1">{row.label}</Text>
                    <Text className="text-sm font-semibold text-[#1b2333] text-right">{row.value}</Text>
                  </View>
                ))}
              </View>

              {/* Status timeline */}
              <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5">
                <AutoStatusUpdate fileId={request._id || ""} onContinue={() => {}} onClose={onClose} />
              </View>
            </View>
          ) : (
            <View className="items-center justify-center py-24">
              {fetchLoading || selectedRequestId ? (
                <View className="items-center gap-3">
                  <ActivityIndicator size="large" color="#1f6b3f" />
                  <Text className="text-sm text-[#7a8499]">Loading request details...</Text>
                </View>
              ) : (
                <View className="items-center">
                  <Ionicons name="cash-outline" size={48} color="#c8cdd8" />
                  <Text className="text-base font-medium text-[#7a8499] mt-3">No Request Selected</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* Bottom action bar */}
        {request && !isProcessed && (canReject || canApprove || canCancel) && (
          <View
            className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row px-4 pt-3.5 gap-3"
            style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 4 : 16 }}
          >
            {canCancel && (
              <Pressable
                onPress={() => openSheet("cancel")}
                className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#d1d5db] bg-white items-center justify-center"
              >
                <Text className="text-[15px] font-semibold text-[#1b2333]">Cancel</Text>
              </Pressable>
            )}
            {canReject && (
              <Pressable
                onPress={() => openSheet("reject")}
                className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#f1c0c0] bg-white items-center justify-center"
              >
                <Text className="text-[15px] font-semibold text-[#c53030]">Reject</Text>
              </Pressable>
            )}
            {canApprove && (
              <Pressable
                onPress={() => openSheet("approve")}
                className="flex-1 py-[15px] rounded-[14px] bg-[#1f6b3f] items-center justify-center"
              >
                <Text className="text-[15px] font-bold text-white">Approve</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Confirm sheet — approve / reject / cancel */}
        <Modal visible={showSheet} transparent animationType="fade" onRequestClose={closeRejectSheet}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
            <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeRejectSheet}>
              <Pressable onPress={() => {}}>
                <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                  <Text className="text-[17px] font-bold text-[#1b2333]">
                    {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                  </Text>
                  <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                    {sheetAction === "approve"
                      ? `${name}'s ${request?.leaveCode || "leave"} encashment request will be approved.`
                      : sheetAction === "cancel"
                        ? `${name}'s ${request?.leaveCode || "leave"} encashment request will be withdrawn.`
                        : `${name}'s ${request?.leaveCode || "leave"} encashment request will be rejected and the employee notified.`}
                  </Text>
                  <TextInput
                    value={rejectReason}
                    onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                    placeholder={sheetAction === "approve" ? "Comment (optional)" : sheetAction === "cancel" ? "Reason for cancellation" : "Reason for rejection (shared with the employee)"}
                    placeholderTextColor="#7a8499"
                    multiline
                    className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                    style={{ minHeight: 60, textAlignVertical: "top", borderWidth: rejectError ? 1 : 0, borderColor: "#c53030" }}
                  />
                  {!!rejectError && <Text className="text-xs text-[#c53030] mb-3">{rejectError}</Text>}
                  <View className="flex-row gap-[10px] mt-1">
                    <Pressable onPress={closeRejectSheet} className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]">
                      <Text className="text-sm font-semibold text-[#1b2333]">
                        {sheetAction === "cancel" ? "Keep it" : sheetAction === "approve" ? "Not now" : "Go back"}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleConfirmSheet}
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

      </View>
    </Modal>
  )
}
