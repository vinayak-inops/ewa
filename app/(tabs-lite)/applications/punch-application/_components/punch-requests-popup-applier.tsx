import PunchSubmitSuccess from "./punch-submit-success"
import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import { AlertCircle } from "lucide-react-native"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator, Modal, Pressable,
  ScrollView, Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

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
    id: item._id,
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

function fmtDateTime(v?: string) {
  if (!v) return "—"
  try {
    const d = new Date(v)
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) + ", " +
      d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  } catch { return v }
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

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED")                    return { label: "Approved",  bg: "bg-green-50",  text: "text-green-800" }
  if (s === "REJECTED" || s === "FAILED")  return { label: s === "FAILED" ? "Failed" : "Rejected", bg: "bg-red-50", text: "text-red-800" }
  if (s === "CANCELLED" || s === "CANCEL") return { label: "Cancelled", bg: "bg-gray-100",  text: "text-gray-600" }
  return                                          { label: "Pending",   bg: "bg-amber-50",  text: "text-amber-700" }
}

export default function PunchRequestsPopupApplier({
  isOpen, onClose, initialSelectedRequest, selectedRequestId,
  sourceCollectionName, onActionSuccess,
}: Props) {
  const [selectedRequest, setSelectedRequest] = useState<PunchRequest | null>(initialSelectedRequest || null)
  const [statusAction, setStatusAction] = useState<"cancel" | null>(null)
  const [statusComment, setStatusComment] = useState("")
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError] = useState("")
  const [submitSuccess, setSubmitSuccess] = useState(false)

  const reset = () => {
    setSelectedRequest(initialSelectedRequest || null)
    setStatusAction(null); setStatusComment(""); setStatusLoading(false)
    setStatusError(""); setSubmitSuccess(false)
  }
  useEffect(() => { if (!isOpen) reset() }, [isOpen])
  useEffect(() => { setSelectedRequest(initialSelectedRequest || null) }, [initialSelectedRequest])

  const collectionName = useMemo(() => {
    if (sourceCollectionName) return sourceCollectionName
    return "forgotPunchApplication"
  }, [sourceCollectionName])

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
      setSubmitSuccess(true); setStatusLoading(false)
      setStatusAction(null); setStatusComment(""); setStatusError("")
    },
    onError: () => { setStatusLoading(false); setStatusError("Failed to update. Please try again.") },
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

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "punch")
  const canCancel = !permsLoading && !!applierPerms?.cancel

  const ws = selectedRequest?.workflowState?.toUpperCase() || ""
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const showCancelButton = !isProcessed && canCancel

  const handleCancel = () => {
    if (!statusComment.trim()) { setStatusError("Please enter a reason to cancel."); return }
    setStatusLoading(true); setStatusError("")
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth() + 1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3, "0")}+05:30`
    const approverId = selectedRequest?.approverID || ""
    const data: any = {
      _id: selectedRequest?.id, tenantCode: selectedRequest?.tenantCode || "",
      workflowName: selectedRequest?.workflowName || "forgotPunch Application",
      stateEvent: "CANCEL", organizationCode: selectedRequest?.organizationCode || "",
      isDeleted: selectedRequest?.isDeleted || false,
      employeeID: selectedRequest?.employeeID, attendanceDate: selectedRequest?.attendanceDate,
      appliedDate: selectedRequest?.appliedDate, punchedTime: selectedRequest?.punchedTime,
      transactionTime: selectedRequest?.transactionTime, uploadTime: selectedRequest?.uploadTime,
      inOut: selectedRequest?.inOut, typeOfMovement: selectedRequest?.typeOfMovement,
      uploadedBy: selectedRequest?.uploadedBy || "user",
      createdOn: selectedRequest?.createdOn || createdOnIST,
      workflowState: selectedRequest?.workflowState, remarks: selectedRequest?.remarks,
      action: "cancel", comment: statusComment, approverID: approverId || "",
      cancelledBy: approverId,
    }
    postAction({ tenant: selectedRequest?.tenantCode || "", action: "insert", id: selectedRequest?.id, event: "application", collectionName, data })
  }

  // ── Cancel success screen ──
  if (submitSuccess) {
    const inOutLabel = selectedRequest?.inOut === "I" ? "In" : selectedRequest?.inOut === "O" ? "Out" : "—"
    const cancelRows = [
      { label: "Type",       value: `Punch · ${inOutLabel}`,                kind: "text"   as const },
      { label: "Date",       value: fmtDate(selectedRequest?.attendanceDate), kind: "text" as const },
      { label: "Punch time", value: fmtTime(selectedRequest?.punchedTime),    kind: "text" as const },
      { label: "In / Out",   value: inOutLabel,                              kind: "text"   as const },
      { label: "Status",     value: "Cancelled",                             kind: "status" as const },
    ]
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <PunchSubmitSuccess variant="cancel" rows={cancelRows} showSecondary={false} onDone={onClose} />
      </Modal>
    )
  }

  const st = statusConfig(selectedRequest?.workflowState)

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">

        {/* Header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-3.5 pb-[18px]">
            <Pressable hitSlop={10} onPress={onClose} className="mr-3">
              <Ionicons name="arrow-back" size={22} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-base font-bold text-white">Request details</Text>
              <Text className="text-[11px] text-white/60 mt-0.5">
                {[
                  selectedRequest?.employeeID,
                  selectedRequest?.attendanceDate ? fmtDate(selectedRequest.attendanceDate) : null,
                  selectedRequest?.inOut === "I" ? "In punch" : selectedRequest?.inOut === "O" ? "Out punch" : null,
                ].filter(Boolean).join("  ·  ")}
              </Text>
            </View>
          </View>
        </SafeAreaView>

        {/* Loading / no data */}
        {!selectedRequest ? (
          <View className="flex-1 items-center justify-center">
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
              className="flex-1"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 12 }}
            >
              {/* Summary card */}
              <View
                className="bg-white rounded-2xl border border-[#e7eaf0] p-4"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
              >
                <View className="flex-row items-center justify-between mb-3.5">
                  <View className="flex-row items-center gap-2.5">
                    <View className="w-9 h-9 rounded-[10px] bg-[#e8f3ec] items-center justify-center">
                      <Ionicons name="finger-print-outline" size={18} color="#1f6b3f" />
                    </View>
                    <View>
                      <Text className="text-sm font-bold text-[#1b2333]">Punch application</Text>
                      <Text className="text-[11px] text-[#7a8499] mt-px">
                        {selectedRequest.inOut === "I" ? "In punch" : selectedRequest.inOut === "O" ? "Out punch" : "Punch request"}
                      </Text>
                    </View>
                  </View>
                  <View className={`px-2.5 py-1 rounded-2xl ${st.bg}`}>
                    <Text className={`text-[11px] font-bold ${st.text}`}>{st.label}</Text>
                  </View>
                </View>
                <View className="flex-row border-t border-slate-100 pt-3">
                  <View className="flex-1 items-center">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Date</Text>
                    <Text className="text-[13px] font-bold text-[#14213a]">{fmtDate(selectedRequest.attendanceDate)}</Text>
                  </View>
                  <View className="w-px bg-[#e7eaf0] my-0.5" />
                  <View className="flex-1 items-center">
                    <Text className="text-[11px] text-[#7a8499] mb-1">Punch time</Text>
                    <Text className="text-[13px] font-bold text-[#14213a]">{fmtTime(selectedRequest.punchedTime)}</Text>
                  </View>
                  <View className="w-px bg-[#e7eaf0] my-0.5" />
                  <View className="flex-1 items-center">
                    <Text className="text-[11px] text-[#7a8499] mb-1">In / Out</Text>
                    <Text className="text-[13px] font-bold text-[#14213a]">{selectedRequest.inOut || "—"}</Text>
                  </View>
                </View>
              </View>

              {/* Status timeline */}
              <View
                className="bg-white rounded-2xl border border-[#e7eaf0] p-4"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
              >
                <AutoStatusUpdate
                  fileId={selectedRequest?.id || ""}
                  onContinue={() => {}}
                  onClose={onClose}
                />
              </View>

              {/* Details */}
              <View
                className="bg-white rounded-2xl border border-[#e7eaf0] overflow-hidden"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
              >
                <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-[0.6px] px-4 pt-3.5 pb-2.5">Details</Text>
                {[
                  { label: "Employee ID",   value: selectedRequest.employeeID || "—" },
                  { label: "Movement type", value: selectedRequest.typeOfMovement || "—" },
                  { label: "Applied on",    value: fmtDateTime(selectedRequest.createdOn) },
                  ...(selectedRequest.remarks ? [{ label: "Remarks", value: selectedRequest.remarks }] : []),
                  ...(selectedRequest.comment ? [{ label: "Comment", value: selectedRequest.comment }] : []),
                ].map((row) => (
                  <View key={row.label} className="flex-row justify-between items-start px-4 py-3 border-t border-slate-100">
                    <Text className="text-xs text-[#7a8499] w-[110px]">{row.label}</Text>
                    <Text className="text-[13px] font-semibold text-[#1b2333] flex-1 text-right">{row.value}</Text>
                  </View>
                ))}
              </View>

              {/* Cancel comment input */}
              {showCancelButton && statusAction === "cancel" && (
                <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4">
                  <Text className="text-xs font-semibold text-[#1b2333] mb-2">
                    Reason for cancellation <Text className="text-[#c53030]">*</Text>
                  </Text>
                  <TextInput
                    value={statusComment}
                    onChangeText={setStatusComment}
                    placeholder="Please provide a reason..."
                    placeholderTextColor="#9ca3af"
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    className="border border-[#e7eaf0] rounded-[10px] p-3 min-h-[80px] text-[13px] text-[#1b2333] bg-[#f3f5f9]"
                  />
                  {!!statusError && (
                    <View className="flex-row items-center gap-1.5 mt-2 p-2.5 bg-red-50 rounded-lg border border-red-200">
                      <AlertCircle size={14} color="#c53030" />
                      <Text className="text-xs text-[#c53030] flex-1">{statusError}</Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            {/* Bottom action bar */}
            {showCancelButton && (
              <View className="bg-white border-t border-[#e7eaf0] px-5 pt-3.5 pb-4 flex-row gap-3">
                {statusAction === "cancel" ? (
                  <>
                    <TouchableOpacity
                      onPress={() => { setStatusAction(null); setStatusComment(""); setStatusError("") }}
                      className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-gray-300 bg-white items-center"
                    >
                      <Text className="text-sm font-semibold text-[#1b2333]">Back</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleCancel}
                      disabled={statusLoading || !statusComment.trim()}
                      className={`flex-1 py-[15px] rounded-[14px] bg-[#c62828] items-center justify-center flex-row gap-2 ${(!statusComment.trim() || statusLoading) ? "opacity-50" : "opacity-100"}`}
                    >
                      {statusLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <Ionicons name="close-circle-outline" size={17} color="#fff" />
                      }
                      <Text className="text-sm font-semibold text-white">Confirm cancel</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    onPress={() => setStatusAction("cancel")}
                    className="flex-1 py-[15px] rounded-[14px] border-[1.5px] border-[#c53030] bg-red-50 items-center"
                  >
                    <Text className="text-sm font-semibold text-[#c53030]">Cancel request</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}
      </View>
    </Modal>
  )
}
