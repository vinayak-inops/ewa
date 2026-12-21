import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, KeyboardAvoidingView,
  Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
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

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

export default function EncashmentRequestsPopupApprover({
  isOpen, onClose, selectedRequestId, initialSelectedRequest,
  sourceCollectionName, onActionSuccess,
}: EncashmentRequestsApproverProps) {
  const [request, setRequest]           = useState<any | null>(initialSelectedRequest)
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | null>(null)
  const [rejectReason, setRejectReason]   = useState("")
  const [rejectError, setRejectError]     = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const sheetAnim = useRef(new Animated.Value(400)).current
  const [showSheet, setShowSheet]       = useState(false)

  const perms      = useScreenPermissions("applicationApprover", "encashment")
  const canApprove = !!perms?.approve
  const canReject  = !!perms?.reject

  const collectionForFetch = sourceCollectionName === "leaveEncashmentApplicationTransaction"
    ? "leaveEncashmentApplicationTransaction" : "leaveEncashmentApplication"

  const { loading: fetchLoading, refetch } = useGetRequest<any>({
    url: selectedRequestId ? `${collectionForFetch}/${selectedRequestId}` : "",
    method: "GET",
    onSuccess: (d: any) => { if (d && d._id) setRequest(d) },
    onError: () => {},
  })

  useEffect(() => {
    if (isOpen && selectedRequestId) { setRequest(null); refetch() }
    if (!isOpen) { setSubmitSuccess(null); setRejectReason(""); setRejectError(""); setRequest(null) }
  }, [isOpen, selectedRequestId])

  const { post } = usePostRequest<any>({
    url: "leaveEncashmentApplication",
    onSuccess: (_, ctx?: any) => {
      onActionSuccess()
      setSubmitSuccess(ctx?.action as "approve" | "reject")
      setActionLoading(false)
    },
    onError: () => { setRejectError("Action failed. Please try again."); setActionLoading(false) },
  })

  const handleAction = (act: "approve" | "reject") => {
    if (!request?._id) return
    setActionLoading(true)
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
        remarks: act === "reject" ? rejectReason.trim() : (request.remarks || ""),
        workflowName: "leaveEncashment Application", tenantCode: "",
        uploadedBy: request.uploadedBy, createdBy: request.uploadedBy,
        createdOn: request.createdOn || `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        organizationCode: "", stateEvent: act === "approve" ? "APPROVE" : "REJECT",
        workflowState: request.workflowState,
      },
    }, { action: act } as any)
    if (act === "approve") setSubmitSuccess("approve")
  }

  const openRejectSheet = () => {
    setRejectReason(""); setRejectError("")
    setShowSheet(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }

  const closeRejectSheet = () => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true })
      .start(() => { setShowSheet(false); setRejectReason(""); setRejectError("") })
  }

  const handleConfirmReject = () => {
    if (!rejectReason.trim()) { setRejectError("Please add a reason."); return }
    closeRejectSheet()
    handleAction("reject")
  }

  if (submitSuccess) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <EncashmentSubmitSuccess
          variant={submitSuccess === "approve" ? "success" : "reject"}
          rows={[
            { label: "Employee ID", value: request?.employeeID || "—" },
            { label: "Leave Code",  value: request?.leaveCode  || "—" },
            { label: "Balance",     value: request?.balance != null ? String(request.balance) : "—" },
            { label: "Status",      value: submitSuccess === "approve" ? "Approved" : "Rejected" },
          ]}
          onDone={onClose}
        />
      </Modal>
    )
  }

  const wfState     = (request?.workflowState || "").toUpperCase()
  const isProcessed = ["APPROVED", "REJECTED", "CANCELLED", "CANCEL"].includes(wfState)
  const name        = request?.employeeName || request?.uploadedBy || "Employee"
  const ini         = initials(name)

  return (
    <Modal visible={isOpen} onRequestClose={onClose} presentationStyle="pageSheet" animationType="slide">
      <View className="flex-1 bg-[#f3f5f9]">
        {/* header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center px-4 pt-2 pb-4 gap-3">
            <Pressable onPress={onClose} className="w-8 h-8 rounded-full bg-white/10 items-center justify-center active:bg-white/20" hitSlop={8}>
              <Ionicons name="chevron-down" size={18} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[18px] font-bold text-white">Encashment Request</Text>
              <Text className="text-[12px] text-white/60 mt-0.5">Review and take action</Text>
            </View>
            {request?.workflowState ? (
              <View className="bg-white/15 px-3 py-1 rounded-full">
                <Text className="text-[11px] font-semibold text-white/90">{request.workflowState}</Text>
              </View>
            ) : null}
          </View>
        </SafeAreaView>

        <ScrollView className="-mt-10" contentContainerStyle={{ paddingTop: 44, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          {request ? (
            <View className="px-4 pt-2">

              {/* employee card */}
              <View className="bg-white rounded-2xl border border-[#e7eaf0] p-4 mb-4 flex-row items-center gap-3">
                <View className="w-12 h-12 rounded-full bg-[#e8f3ec] items-center justify-center">
                  <Text className="text-[14px] font-bold text-[#1f6b3f]">{ini}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-[16px] font-bold text-[#1b2333]" numberOfLines={1}>{name}</Text>
                  <Text className="text-[12px] text-[#7a8499] mt-0.5">
                    {request.employeeID ? `ID ${request.employeeID}` : ""}
                    {request.leaveCode ? ` · ${request.leaveCode}` : ""}
                  </Text>
                </View>
              </View>

              {/* details card */}
              <View className="bg-white rounded-2xl border border-[#e7eaf0] overflow-hidden mb-4">
                <View className="px-4 py-3 border-b border-[#f0f2f5] flex-row items-center gap-3">
                  <View className="w-9 h-9 rounded-xl bg-[#e8f3ec] items-center justify-center">
                    <Ionicons name="cash-outline" size={18} color="#1f6b3f" />
                  </View>
                  <Text className="text-[14px] font-bold text-[#1b2333]">Leave Encashment</Text>
                </View>
                {[
                  { label: "Leave Code",    value: request.leaveCode  || "—" },
                  { label: "Balance (Days)", value: request.balance != null ? String(request.balance) : "—" },
                  { label: "Applied Date",  value: fmtDate(request.appliedDate) },
                  { label: "Applied By",    value: request.uploadedBy || "—" },
                  { label: "Created On",    value: fmtDate(request.createdOn) },
                  ...(request.remarks ? [{ label: "Remarks", value: request.remarks }] : []),
                ].map((row, i, arr) => (
                  <View key={row.label} className={`flex-row items-start px-4 py-[11px] ${i < arr.length - 1 ? "border-b border-[#f0f2f5]" : ""}`}>
                    <Text className="text-[12px] text-[#7a8499] w-32">{row.label}</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-[#1b2333] text-right" numberOfLines={2}>{row.value}</Text>
                  </View>
                ))}
              </View>

              {/* action buttons */}
              {!isProcessed && (canReject || canApprove) && (
                <View className="flex-row gap-3 mb-4">
                  {canReject && (
                    <Pressable
                      onPress={openRejectSheet}
                      className="flex-1 flex-row items-center justify-center gap-2 py-[14px] rounded-[14px] bg-white border-[1.5px] border-[#f1c0c0] active:bg-[#fdecec]"
                    >
                      <Ionicons name="close" size={16} color="#c53030" />
                      <Text className="text-[14px] font-semibold text-[#c53030]">Reject</Text>
                    </Pressable>
                  )}
                  {canApprove && (
                    <Pressable
                      onPress={() => handleAction("approve")}
                      disabled={actionLoading}
                      className="flex-1 flex-row items-center justify-center gap-2 py-[14px] rounded-[14px] bg-[#1f6b3f] active:bg-[#185a34]"
                      style={{ opacity: actionLoading ? 0.7 : 1 }}
                    >
                      {actionLoading
                        ? <ActivityIndicator size="small" color="#fff" />
                        : <>
                            <Ionicons name="checkmark" size={16} color="#fff" />
                            <Text className="text-[14px] font-bold text-white">Approve</Text>
                          </>
                      }
                    </Pressable>
                  )}
                </View>
              )}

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

        {/* reject sheet */}
        <Modal visible={showSheet} transparent animationType="none" onRequestClose={closeRejectSheet}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1">
            <Pressable className="flex-1 bg-[#14213a]/50" onPress={closeRejectSheet}>
              <Animated.View style={{ position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, transform: [{ translateY: sheetAnim }] }}>
                <Pressable onPress={e => e.stopPropagation()}>
                  <View className={`p-5 ${Platform.OS === "ios" ? "pb-8" : "pb-5"}`}>
                    <View className="w-9 h-1 rounded-sm bg-[#e7eaf0] self-center mb-4" />
                    <Text className="text-[17px] font-bold text-[#1b2333] mb-1">
                      Reject {name}'s request?
                    </Text>
                    <Text className="text-[13px] text-[#7a8499] mb-[14px]">
                      {request?.leaveCode || "Encashment"} · {fmtDate(request?.appliedDate)}
                    </Text>
                    <TextInput
                      value={rejectReason}
                      onChangeText={v => { setRejectReason(v); if (v.trim()) setRejectError("") }}
                      placeholder="Reason for rejecting (shared with the employee)"
                      placeholderTextColor="#a3abbb"
                      multiline numberOfLines={4} textAlignVertical="top"
                      style={{ borderWidth: 1, borderColor: rejectError ? "#c53030" : "#e7eaf0", borderRadius: 10, padding: 12, fontSize: 13, color: "#1b2333", minHeight: 84, backgroundColor: "#f3f5f9" }}
                    />
                    {!!rejectError && <Text className="text-[12px] text-[#c53030] mt-[6px]">{rejectError}</Text>}
                    <View className="flex-row gap-[10px] mt-[14px]">
                      <Pressable onPress={closeRejectSheet} className="flex-1 items-center py-[13px] rounded-[10px] bg-[#f3f5f9] active:bg-[#e7eaf0]">
                        <Text className="text-[14px] font-semibold text-[#1b2333]">Cancel</Text>
                      </Pressable>
                      <Pressable onPress={handleConfirmReject} className="flex-1 items-center py-[13px] rounded-[10px] bg-[#c53030] active:bg-[#a52828]">
                        <Text className="text-[14px] font-bold text-white">Reject</Text>
                      </Pressable>
                    </View>
                  </View>
                </Pressable>
              </Animated.View>
            </Pressable>
          </KeyboardAvoidingView>
        </Modal>

      </View>
    </Modal>
  )
}
