import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useRef, useState } from "react"
import {
  ActivityIndicator, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import CompoffSubmitSuccess from "../_components/compoff-submit-success"

interface CompoffRequest {
  _id: string
  employeeID: string
  employeeName?: string
  fromDate: string
  toDate: string
  fromDuration: string
  toDuration: string
  availForDates?: string[]
  workflowState: string
  remarks?: string
  createdOn: string
  uploadedBy?: string
  uploadTime?: string
  appliedDate?: string
  tenantCode: string
  organizationCode?: string
  approverID?: string
  workflowName?: string
  createdBy?: string
  isDeleted?: boolean
}

export interface CompoffRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest?: CompoffRequest | null
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

const fmtDate = (v?: string) => {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function mapBackend(i: any): CompoffRequest {
  return {
    _id: String(i._id?.$oid ?? i._id ?? i.id ?? ""), employeeID: i.employeeID || "", employeeName: i.employeeName || "",
    fromDate: i.fromDate || "", toDate: i.toDate || "",
    fromDuration: i.fromDuration || "", toDuration: i.toDuration || "",
    availForDates: i.availForDates || [],
    workflowState: i.workflowState || "INITIATED",
    remarks: i.remarks || "", createdOn: i.createdOn || "",
    uploadedBy: i.uploadedBy || "", uploadTime: i.uploadTime,
    appliedDate: i.appliedDate || "", tenantCode: i.tenantCode || "",
    organizationCode: i.organizationCode || "", approverID: i.approverID || "",
    workflowName: i.workflowName || "compOff Application",
    createdBy: i.createdBy || "", isDeleted: i.isDeleted ?? false,
  }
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

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

export default function CompoffRequestsPopupApprover({
  isOpen, onClose, selectedRequestId, initialSelectedRequest, sourceCollectionName, onActionSuccess,
}: CompoffRequestsApproverProps) {
  const insets = useSafeAreaInsets()
  const collectionName = sourceCollectionName || "leaveApplication"
  const [record, setRecord]                   = useState<CompoffRequest | null>(initialSelectedRequest ?? null)
  const [showSuccess, setShowSuccess]         = useState(false)
  const [rejectSheetVisible, setRejectSheetVisible] = useState(false)
  const [rejectReason, setRejectReason]       = useState("")
  const [rejectError, setRejectError]         = useState("")
  const pendingActionRef = useRef<"success" | "reject" | "cancel" | null>(null)
  const [sheetAction, setSheetAction] = useState<"approve" | "reject" | "cancel">("approve")

  useEffect(() => {
    if (!isOpen) {
      setShowSuccess(false)
      setRejectSheetVisible(false)
      setRejectReason("")
      setRejectError("")
      pendingActionRef.current = null
    }
  }, [isOpen])

  const { loading } = useGetRequest<any>({
    url: selectedRequestId ? `${collectionName}/${selectedRequestId}` : "",
    method: "GET",
    onSuccess: (d: any) => { if (d && d._id) setRecord(mapBackend(d)) },
    onError: () => {},
  })

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "compOff")
  const canApprove = !permsLoading && !!approverPerms?.approve
  const canReject  = !permsLoading && !!approverPerms?.reject
  const canCancel  = !permsLoading && !!approverPerms?.cancel

  const buildPayload = (extra: Record<string, any> = {}) => {
    if (!record) return null
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const yyyy = ist.getFullYear(), mm = pad(ist.getMonth() + 1), dd = pad(ist.getDate())
    const hh = pad(ist.getHours()), mi = pad(ist.getMinutes()), ss = pad(ist.getSeconds())
    const msStr = String(ist.getMilliseconds()).padStart(3, "0")
    const createdOnIST = `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${msStr}+05:30`
    return {
      tenant: record.tenantCode || "", id: record._id, event: "application",
      collectionName: "leaveApplication",
      data: {
        _id: record._id,
        tenantCode: record.tenantCode || "",
        workflowName: record.workflowName || "compOff Application",
        organizationCode: record.organizationCode || "",
        isDeleted: record.isDeleted ?? false,
        employeeID: record.employeeID,
        fromDate: record.fromDate, toDate: record.toDate,
        fromDuration: record.fromDuration, toDuration: record.toDuration,
        availForDates: record.availForDates || [],
        remarks: record.remarks,
        uploadedBy: record.uploadedBy || "",
        createdOn: record.createdOn || createdOnIST,
        uploadTime: record.uploadTime,
        appliedDate: record.appliedDate,
        approverID: record.approverID || "",
        ...extra,
      },
    }
  }

  const { post: postAction, loading: posting } = usePostRequest({
    url: "leaveApplication",
    onSuccess: () => { setShowSuccess(true); setRejectSheetVisible(false); onActionSuccess?.() },
    onError: () => { setRejectError("Action failed. Please try again.") },
  })

  const openSheet = (act: "approve" | "reject" | "cancel") => {
    setSheetAction(act); setRejectReason(""); setRejectError(""); setRejectSheetVisible(true)
  }
  const closeRejectSheet = () => { setRejectSheetVisible(false); setRejectReason(""); setRejectError("") }

  const handleConfirm = () => {
    const act = sheetAction
    if (act !== "approve" && !rejectReason.trim()) {
      setRejectError(`Please enter a reason to ${act === "cancel" ? "cancel" : "reject"}.`); return
    }
    const comment = rejectReason.trim()
    const payload = act === "approve"
      ? buildPayload({ action: "approve", stateEvent: "APPROVED", workflowState: "APPROVED", ...(comment ? { comment } : {}) })
      : act === "cancel"
        ? buildPayload({ action: "cancel", stateEvent: "CANCELLED", workflowState: "CANCELLED", comment })
        : buildPayload({ action: "reject", stateEvent: "REJECTED", workflowState: "REJECTED", comment })
    if (!payload) return
    pendingActionRef.current = act === "approve" ? "success" : act
    postAction(payload)
  }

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

  if (!isOpen) return null

  const name = profileName || record?.employeeName || record?.employeeID || "Employee"
  const ini  = initials(name)
  const compPeriod = `${fmtDate(record?.fromDate)}${record?.toDate && record.toDate !== record.fromDate ? ` – ${fmtDate(record.toDate)}` : ""}`
  const isProcessed = ["APPROVED", "REJECT", "CANCEL", "FAIL"].some(k => (record?.workflowState || "").toUpperCase().includes(k))

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {showSuccess ? (
        <CompoffSubmitSuccess
          variant={pendingActionRef.current === "reject" ? "reject" : pendingActionRef.current === "cancel" ? "cancel" : "success"}
          rows={[
            { label: "Employee", value: name },
            { label: "From Date", value: fmtDate(record?.fromDate) },
            { label: "To Date",   value: fmtDate(record?.toDate)   },
          ]}
          onDone={() => { setShowSuccess(false); onClose() }}
        />
      ) : (
        <View className="flex-1 bg-[#f3f5f9]">
          <SafeAreaView edges={["top"]} className="bg-[#14213a]">
            <View className="px-4 pt-3.5 pb-14">
              <View className="flex-row items-center gap-3 mb-[18px]">
                <Pressable hitSlop={12} onPress={onClose}>
                  <Ionicons name="arrow-back" size={22} color="#fff" />
                </Pressable>
                <View className="flex-1">
                  <Text className="text-[17px] font-bold text-white">Review request</Text>
                  <Text className="text-[11px] text-[#aab4c8] mt-0.5">Comp off application · {appliedLabel(record?.createdOn || record?.appliedDate)}</Text>
                </View>
              </View>
              {record ? (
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
            {loading && !record ? (
              <View className="pt-24 items-center">
                <ActivityIndicator size="large" color="#1f6b3f" />
                <Text className="text-sm text-[#7a8499] mt-3">Loading request...</Text>
              </View>
            ) : record ? (
              <>
                {/* Summary card */}
                <View
                  className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5"
                  style={{ shadowColor: "#14213a", shadowOpacity: 0.07, shadowRadius: 8, elevation: 3 }}
                >
                  <View className="flex-row items-center gap-3">
                    <View className="w-9 h-9 rounded-[10px] bg-[#e8f3ec] items-center justify-center">
                      <Ionicons name="swap-horizontal-outline" size={18} color="#1f6b3f" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]">Comp off</Text>
                      <Text className="text-xs text-[#7a8499] mt-px">Compensatory leave</Text>
                    </View>
                    <View className={`px-2.5 py-1 rounded-2xl ${statusStyle(record.workflowState).bg}`}>
                      <Text className={`text-xs font-semibold ${statusStyle(record.workflowState).text}`}>{statusStyle(record.workflowState).label}</Text>
                    </View>
                  </View>

                  <View className="flex-row mt-4 pt-3.5 border-t border-[#e7eaf0]">
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">From</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(record.fromDate)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">To</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{fmtDate(record.toDate)}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[11px] text-[#7a8499] mb-1">Duration</Text>
                      <Text className="text-[15px] font-bold text-[#1b2333]">{record.fromDuration || "—"}</Text>
                    </View>
                  </View>

                  {record.remarks ? (
                    <View className="mt-3.5 pt-3 border-t border-[#e7eaf0]">
                      <Text className="text-[11px] text-[#7a8499] mb-1.5">Reason</Text>
                      <Text className="text-sm font-semibold text-[#1b2333] leading-5">{record.remarks}</Text>
                    </View>
                  ) : null}
                </View>

                {/* Details */}
                <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-2.5">Details</Text>
                <View className="bg-white rounded-2xl border border-[#e7eaf0] mb-5 overflow-hidden">
                  {[
                    { label: "To duration", value: record.toDuration || "—" },
                    { label: "Avail for",   value: record.availForDates?.map(fmtDate).join(", ") || "—" },
                    { label: "Applied on",  value: fmtDate(record.createdOn || record.appliedDate) },
                    { label: "Employee ID", value: record.employeeID || "—" },
                  ].map((row, i) => (
                    <View key={row.label} className={`flex-row justify-between items-center py-3.5 px-4 gap-4 ${i === 0 ? "" : "border-t border-slate-100"}`}>
                      <Text className="text-sm text-slate-500 flex-1">{row.label}</Text>
                      <Text className="text-sm font-semibold text-[#1b2333] text-right flex-1">{row.value}</Text>
                    </View>
                  ))}
                </View>

                {/* Status timeline */}
                <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-5">
                  <AutoStatusUpdate fileId={record._id || ""} onContinue={() => {}} onClose={onClose} />
                </View>
              </>
            ) : null}
          </ScrollView>

          {/* Bottom action bar */}
          {record && !isProcessed && (canApprove || canReject || canCancel) && (
            <View
              className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row px-4 pt-3.5 gap-3"
              style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 4 : 16 }}
            >
              {canCancel && (
                <TouchableOpacity
                  onPress={() => openSheet("cancel")}
                  className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#d1d5db] bg-white items-center justify-center"
                >
                  <Text className="text-[15px] font-semibold text-[#1b2333]">Cancel</Text>
                </TouchableOpacity>
              )}
              {canReject && (
                <TouchableOpacity
                  onPress={() => openSheet("reject")}
                  className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#f1c0c0] bg-white items-center justify-center"
                >
                  <Text className="text-[15px] font-semibold text-[#c53030]">Reject</Text>
                </TouchableOpacity>
              )}
              {canApprove && (
                <TouchableOpacity
                  onPress={() => openSheet("approve")}
                  className="flex-1 py-[15px] rounded-[14px] bg-[#1f6b3f] items-center justify-center"
                >
                  <Text className="text-[15px] font-bold text-white">Approve</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Confirm sheet — approve / reject / cancel */}
          <Modal visible={rejectSheetVisible} transparent animationType="fade" onRequestClose={closeRejectSheet}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
              <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }} onPress={closeRejectSheet}>
                <Pressable onPress={() => {}}>
                  <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]" style={{ paddingBottom: insets.bottom + 18 }}>
                    <Text className="text-[17px] font-bold text-[#1b2333]">
                      {sheetAction === "approve" ? "Approve this request?" : sheetAction === "cancel" ? "Cancel this request?" : "Reject this request?"}
                    </Text>
                    <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                      {sheetAction === "approve"
                        ? `${name}'s comp off request for ${compPeriod} will be approved.`
                        : sheetAction === "cancel"
                          ? `${name}'s comp off request for ${compPeriod} will be withdrawn.`
                          : `${name}'s comp off request for ${compPeriod} will be rejected and the employee notified.`}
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
                        onPress={handleConfirm}
                        disabled={posting}
                        className={`flex-1 py-[14px] rounded-xl items-center ${sheetAction === "approve" ? "bg-[#1f6b3f]" : "bg-[#c53030]"}`}
                        style={{ opacity: posting ? 0.5 : 1 }}
                      >
                        {posting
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
      )}
    </Modal>
  )
}
