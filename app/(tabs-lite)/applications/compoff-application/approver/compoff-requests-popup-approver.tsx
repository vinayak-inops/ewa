import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal,
  Platform, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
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
    _id: i._id || "", employeeID: i.employeeID || "", employeeName: i.employeeName || "",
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

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

export default function CompoffRequestsPopupApprover({
  isOpen, onClose, selectedRequestId, initialSelectedRequest, sourceCollectionName, onActionSuccess,
}: CompoffRequestsApproverProps) {
  const collectionName = sourceCollectionName || "leaveApplication"
  const [record, setRecord]                   = useState<CompoffRequest | null>(initialSelectedRequest ?? null)
  const [showSuccess, setShowSuccess]         = useState(false)
  const [rejectSheetVisible, setRejectSheetVisible] = useState(false)
  const [rejectReason, setRejectReason]       = useState("")
  const [rejectError, setRejectError]         = useState("")
  const pendingActionRef = useRef<"success" | "reject" | null>(null)
  const sheetAnim = useRef(new Animated.Value(400)).current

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

  const handleApprove = () => {
    const payload = buildPayload({ action: "approve", stateEvent: "APPROVED", workflowState: "APPROVED" })
    if (!payload) return
    pendingActionRef.current = "success"
    postAction(payload)
  }

  const openRejectSheet = () => {
    setRejectReason(""); setRejectError(""); setRejectSheetVisible(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }
  const closeRejectSheet = () => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => setRejectSheetVisible(false))
  }

  const handleReject = () => {
    if (!rejectReason.trim()) { setRejectError("Please add a reason."); return }
    const payload = buildPayload({ action: "reject", stateEvent: "REJECTED", workflowState: "REJECTED", comment: rejectReason })
    if (!payload) return
    pendingActionRef.current = "reject"
    postAction(payload)
  }

  if (!isOpen) return null

  const name = record?.employeeName || record?.employeeID || "Employee"
  const ini  = initials(name)
  const isProcessed = ["APPROVED", "REJECTED", "CANCELLED", "CANCEL", "FAILED"].includes((record?.workflowState || "").toUpperCase())

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {showSuccess ? (
        <CompoffSubmitSuccess
          variant={pendingActionRef.current === "reject" ? "reject" : "success"}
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
            <View className="flex-row items-center justify-between px-4 pt-2 pb-4">
              <TouchableOpacity onPress={onClose} hitSlop={8} className="w-9 h-9 rounded-full bg-white/10 items-center justify-center">
                <Ionicons name="chevron-down" size={22} color="#fff" />
              </TouchableOpacity>
              <Text className="text-white text-[17px] font-bold">Review Request</Text>
              <View className="w-9" />
            </View>
          </SafeAreaView>

          <ScrollView
            className="-mt-10"
            contentContainerStyle={{ paddingTop: 44, paddingHorizontal: 16, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
          >
            {loading && !record ? (
              <View className="pt-16 items-center">
                <ActivityIndicator size="large" color="#e65100" />
                <Text className="text-sm text-[#7a8499] mt-3">Loading request...</Text>
              </View>
            ) : record ? (
              <>
                <View
                  className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-3"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 2 }}
                >
                  <View className="flex-row items-center gap-3 mb-4 pb-4 border-b border-[#f0f2f5]">
                    <View className="w-11 h-11 rounded-full bg-[#e8f3ec] items-center justify-center">
                      <Text className="text-[14px] font-bold text-[#1f6b3f]">{ini}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]">{name}</Text>
                      <Text className="text-[12px] text-[#7a8499] mt-[2px]">{record.employeeID}</Text>
                    </View>
                    <View className="rounded-[20px] px-[10px] py-[3px] bg-[#e3f2fd]">
                      <Text className="text-[11px] font-semibold text-[#1565c0]">{record.workflowState || "INITIATED"}</Text>
                    </View>
                  </View>

                  {[
                    { label: "From Date",  value: `${fmtDate(record.fromDate)} (${record.fromDuration || "—"})` },
                    { label: "To Date",    value: `${fmtDate(record.toDate)} (${record.toDuration || "—"})` },
                    { label: "Avail For",  value: record.availForDates?.map(fmtDate).join(", ") || "—" },
                    { label: "Applied On", value: record.createdOn ? new Date(record.createdOn).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—" },
                    ...(record.remarks ? [{ label: "Remarks", value: record.remarks }] : []),
                  ].map((row, i, arr) => (
                    <View key={row.label} className={`flex-row justify-between items-start py-[10px] ${i < arr.length - 1 ? "border-b border-[#f0f2f5]" : ""}`}>
                      <Text className="text-[12px] text-[#7a8499] w-28">{row.label}</Text>
                      <Text className="text-[13px] font-semibold text-[#1b2333] flex-1 text-right">{row.value}</Text>
                    </View>
                  ))}
                </View>

                {!isProcessed && (canApprove || canReject) && (
                  <View className="flex-row gap-3">
                    {canReject && (
                      <TouchableOpacity
                        onPress={openRejectSheet}
                        className="flex-1 flex-row items-center justify-center gap-2 border border-[#f1c0c0] rounded-[14px] py-[14px] bg-white"
                      >
                        <Ionicons name="close" size={16} color="#c53030" />
                        <Text className="text-[14px] font-semibold text-[#c53030]">Reject</Text>
                      </TouchableOpacity>
                    )}
                    {canApprove && (
                      <TouchableOpacity
                        onPress={handleApprove} disabled={posting}
                        className="flex-1 flex-row items-center justify-center gap-2 rounded-[14px] py-[14px] bg-[#1f6b3f]"
                        style={{ opacity: posting ? 0.7 : 1 }}
                      >
                        {posting && pendingActionRef.current === "success" ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <Ionicons name="checkmark" size={16} color="#fff" />
                            <Text className="text-[14px] font-semibold text-white">Approve</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </>
            ) : null}
          </ScrollView>

          <Modal visible={rejectSheetVisible} transparent animationType="none" onRequestClose={closeRejectSheet}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
              <Pressable style={{ flex: 1, backgroundColor: "rgba(20,33,58,0.5)" }} onPress={closeRejectSheet}>
                <Animated.View style={{
                  position: "absolute", bottom: 0, left: 0, right: 0,
                  backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20,
                  transform: [{ translateY: sheetAnim }],
                }}>
                  <Pressable onPress={e => e.stopPropagation()}>
                    <View style={{ padding: 20, paddingBottom: Platform.OS === "ios" ? 32 : 20 }}>
                      <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: "#e2e8f0", alignSelf: "center", marginBottom: 16 }} />
                      <Text style={{ fontSize: 17, fontWeight: "700", color: "#1b2333", marginBottom: 4 }}>Reject Request?</Text>
                      <Text style={{ fontSize: 13, color: "#7a8499", marginBottom: 14 }}>
                        {`${name} · Comp Off · ${fmtDate(record?.fromDate)} – ${fmtDate(record?.toDate)}`}
                      </Text>
                      <TextInput
                        value={rejectReason}
                        onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                        placeholder="Reason for rejection (shared with employee)"
                        placeholderTextColor="#a3abbb"
                        multiline numberOfLines={4} textAlignVertical="top"
                        style={{
                          borderWidth: 1, borderColor: rejectError ? "#c53030" : "#e7eaf0",
                          borderRadius: 10, padding: 12, fontSize: 13, color: "#1b2333",
                          minHeight: 84, backgroundColor: rejectError ? "#fff" : "#f3f5f9",
                        }}
                      />
                      {!!rejectError && <Text style={{ fontSize: 12, color: "#c53030", marginTop: 6 }}>{rejectError}</Text>}
                      <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
                        <TouchableOpacity onPress={closeRejectSheet} style={{ flex: 1, alignItems: "center", paddingVertical: 13, borderRadius: 10, backgroundColor: "#f3f5f9" }}>
                          <Text style={{ fontSize: 14, fontWeight: "600", color: "#1b2333" }}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={handleReject} disabled={posting}
                          style={{ flex: 1, alignItems: "center", paddingVertical: 13, borderRadius: 10, backgroundColor: "#c53030", opacity: posting ? 0.6 : 1 }}
                        >
                          {posting
                            ? <ActivityIndicator size="small" color="#fff" />
                            : <Text style={{ fontSize: 14, fontWeight: "700", color: "#fff" }}>Reject</Text>
                          }
                        </TouchableOpacity>
                      </View>
                    </View>
                  </Pressable>
                </Animated.View>
              </Pressable>
            </KeyboardAvoidingView>
          </Modal>
        </View>
      )}
    </Modal>
  )
}
