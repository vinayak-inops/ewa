import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useRef, useState } from "react"
import {
  ActivityIndicator, Animated, KeyboardAvoidingView,
  Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import OtSubmitSuccess from "../_components/ot-submit-success"

interface OtRequest {
  _id: string
  employeeID: string
  employeeName?: string
  date: string
  calculatedOT: number
  approvedOT: number
  workflowState: string
  uploadedBy: string
  createdOn: string
  uploadTime?: string
  appliedDate?: string
  remarks?: string
  tenantCode: string
  organizationCode?: string
  approverID?: string
  workflowName?: string
  createdBy?: string
  isDeleted?: boolean
  stateEvent?: string
}

export interface OtRequestsApproverProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest: OtRequest | null
  userMode?: "user" | "approver"
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

function fmtDate(v?: string) {
  if (!v) return "—"
  try { return new Date(v).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) }
  catch { return v }
}

function fmtHours(mins: number) {
  if (!mins) return "—"
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`
}

function statusConfig(state: string) {
  const s = (state || "").toUpperCase()
  if (s.includes("APPROVED")) return { bgClass: "bg-[#e8f5e9]", textClass: "text-[#2e7d32]", label: "Approved" }
  if (s.includes("REJECTED")) return { bgClass: "bg-[#fdecea]", textClass: "text-[#c62828]", label: "Rejected" }
  if (s.includes("CANCEL"))   return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s.includes("FAILED"))   return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#e3f2fd]", textClass: "text-[#1565c0]", label: "Pending" }
}

function initials(name: string) {
  const p = name.trim().split(/\s+/)
  if (p.length === 1) return p[0]!.slice(0, 2).toUpperCase()
  return (p[0]![0]! + p[p.length - 1]![0]!).toUpperCase()
}

function mapBackend(i: any): OtRequest {
  return {
    _id: i._id || "",
    employeeID: i.employeeID || "",
    employeeName: i.employeeName || "",
    date: i.date || "",
    calculatedOT: i.calculatedOT ?? 0,
    approvedOT: i.approvedOT ?? 0,
    workflowState: i.workflowState || "INITIATED",
    uploadedBy: i.uploadedBy || "",
    createdOn: i.createdOn || "",
    uploadTime: i.uploadTime,
    appliedDate: i.appliedDate || "",
    remarks: i.remarks || "",
    tenantCode: i.tenantCode || "",
    organizationCode: i.organizationCode || "",
    approverID: i.approverID || "",
    workflowName: i.workflowName || "ot Application",
    createdBy: i.createdBy || "",
    isDeleted: i.isDeleted ?? false,
    stateEvent: i.stateEvent || "NEXT",
  }
}

export default function OtRequestsPopupApprover({
  isOpen, onClose, selectedRequestId, initialSelectedRequest, sourceCollectionName, onActionSuccess,
}: OtRequestsApproverProps) {
  const collectionName = sourceCollectionName || "otApplication"

  const [req, setReq]                 = useState<OtRequest | null>(initialSelectedRequest)
  const [action, setAction]           = useState<"approve" | "reject" | null>(null)
  const [comment, setComment]         = useState("")
  const [commentError, setCommentError] = useState("")
  const [submitSuccess, setSubmitSuccess] = useState<"approve" | "reject" | null>(null)
  const [rejectSheet, setRejectSheet] = useState(false)
  const sheetAnim = useRef(new Animated.Value(400)).current

  const { loading: permsLoading } = useRolePermissions()
  const approverPerms = useScreenPermissions("applicationApprover", "overtime")
  const canApprove = !permsLoading && !!approverPerms?.approve
  const canReject  = !permsLoading && !!approverPerms?.reject

  const ws          = req?.workflowState?.toUpperCase() || ""
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const showActions = !isProcessed && (canApprove || canReject) && collectionName !== "otApplicationTransaction"

  const { loading } = useGetRequest<any>({
    url: selectedRequestId ? `${collectionName}/${selectedRequestId}` : "",
    method: "GET",
    onSuccess: (d: any) => { if (d && typeof d === "object" && d._id) setReq(mapBackend(d)) },
    onError: () => {},
  })

  useEffect(() => {
    if (!isOpen) { setAction(null); setComment(""); setCommentError(""); setSubmitSuccess(null); setRejectSheet(false) }
  }, [isOpen])

  const openRejectSheet = () => {
    setComment(""); setCommentError(""); setRejectSheet(true)
    Animated.timing(sheetAnim, { toValue: 0, duration: 300, useNativeDriver: true }).start()
  }
  const closeRejectSheet = () => {
    Animated.timing(sheetAnim, { toValue: 400, duration: 260, useNativeDriver: true }).start(() => setRejectSheet(false))
  }

  const { post: postAction, loading: posting } = usePostRequest({
    url: "otApplication",
    onSuccess: () => {
      closeRejectSheet()
      setSubmitSuccess(action)
      setAction(null)
      setComment("")
      onActionSuccess?.()
    },
    onError: () => setCommentError("Action failed. Please try again."),
  })

  const handleAction = (act: "approve" | "reject") => {
    if (!req) return
    if (act === "reject" && !comment.trim()) { setCommentError("Please add a reason."); return }
    setAction(act)
    const stateEvent = act === "approve" ? "NEXT" : "REJECT"
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3,"0")}+05:30`
    postAction({
      tenant: req.tenantCode || "",
      action: act,
      id: req._id,
      event: "application",
      collectionName: "otApplication",
      data: {
        _id: req._id,
        tenantCode: req.tenantCode || "",
        workflowName: req.workflowName || "ot Application",
        stateEvent,
        organizationCode: req.organizationCode || "",
        isDeleted: req.isDeleted ?? false,
        employeeID: req.employeeID,
        date: req.date,
        calculatedOT: req.calculatedOT,
        approvedOT: req.approvedOT,
        remarks: req.remarks,
        uploadedBy: req.uploadedBy || "user",
        createdBy: req.createdBy || "user",
        createdOn: req.createdOn || createdOnIST,
        uploadTime: req.uploadTime,
        appliedDate: req.appliedDate,
        workflowState: req.workflowState,
        comment,
        approverID: req.approverID || "",
      },
    })
  }

  const empName = req?.employeeName || req?.uploadedBy || req?.employeeID || "Employee"
  const ini     = initials(empName)

  const successRows = req ? [
    { label: "Employee",      value: empName },
    { label: "Date",          value: fmtDate(req.date) },
    { label: "Calculated OT", value: fmtHours(req.calculatedOT) },
    { label: "Status",        value: submitSuccess === "approve" ? "Approved" : "Rejected" },
  ] : undefined

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {submitSuccess ? (
        <OtSubmitSuccess
          variant={submitSuccess === "approve" ? "success" : "reject"}
          rows={successRows}
          onDone={onClose}
        />
      ) : (
        <View className="flex-1 bg-[#f3f5f9]">

          {/* Header */}
          <SafeAreaView edges={["top"]} className="bg-[#14213a]">
            <View className="flex-row items-center px-4 pt-2 pb-4 gap-3">
              <Pressable onPress={onClose} className="w-8 h-8 rounded-full bg-white/10 items-center justify-center active:bg-white/20" hitSlop={8}>
                <Ionicons name="chevron-down" size={18} color="#fff" />
              </Pressable>
              <View className="flex-1">
                <Text className="text-[18px] font-bold text-white">OT Review</Text>
                <Text className="text-[12px] text-white/60 mt-0.5">Approve or reject this request</Text>
              </View>
              {req && (
                <View className={`rounded-2xl px-3 py-1 ${statusConfig(req.workflowState).bgClass}`}>
                  <Text className={`text-[11px] font-semibold ${statusConfig(req.workflowState).textClass}`}>
                    {statusConfig(req.workflowState).label}
                  </Text>
                </View>
              )}
            </View>
          </SafeAreaView>

          <ScrollView className="-mt-10" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
            <View className="bg-[#14213a] h-10" />

            {req ? (
              <View className="px-4">

                {/* employee card */}
                <View
                  className="bg-white rounded-2xl p-4 mb-3 -mt-4"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3 }}
                >
                  <View className="flex-row items-center gap-3">
                    <View className="w-12 h-12 rounded-full bg-[#e8f3ec] items-center justify-center">
                      <Text className="text-[15px] font-bold text-[#1f6b3f]">{ini}</Text>
                    </View>
                    <View className="flex-1">
                      <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{empName}</Text>
                      <Text className="text-[12px] text-[#7a8499] mt-0.5">{req.employeeID}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="text-[11px] text-[#7a8499]">OT Request</Text>
                    </View>
                  </View>
                </View>

                {/* details */}
                <View
                  className="bg-white rounded-2xl p-4 mb-3"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                >
                  <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest mb-3">OT Details</Text>
                  {[
                    { label: "Date",          value: fmtDate(req.date) },
                    { label: "Calculated OT", value: fmtHours(req.calculatedOT) },
                    { label: "Approved OT",   value: fmtHours(req.approvedOT) },
                    ...(req.appliedDate ? [{ label: "Applied Date", value: fmtDate(req.appliedDate) }] : []),
                    ...(req.createdOn   ? [{ label: "Submitted",    value: req.createdOn.slice(0,10) }] : []),
                  ].map((row, i, arr) => (
                    <View key={row.label} className={`flex-row items-center justify-between py-[11px] ${i < arr.length - 1 ? "border-b border-[#f0f2f5]" : ""}`}>
                      <Text className="text-[13px] text-[#7a8499]">{row.label}</Text>
                      <Text className="text-[13px] font-semibold text-[#1b2333]">{row.value}</Text>
                    </View>
                  ))}
                </View>

                {/* remarks */}
                {!!req.remarks && (
                  <View
                    className="bg-white rounded-2xl p-4 mb-3"
                    style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                  >
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest mb-2">Remarks</Text>
                    <Text className="text-[13px] text-[#1b2333] leading-5">{req.remarks}</Text>
                  </View>
                )}

                {/* auto status */}
                <View
                  className="bg-white rounded-2xl overflow-hidden mb-3"
                  style={{ shadowColor: "#14213a", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }}
                >
                  <View className="p-4 border-b border-[#f0f2f5]">
                    <Text className="text-[11px] font-bold text-[#7a8499] uppercase tracking-widest">Before you decide</Text>
                  </View>
                  <View className="p-4">
                    <AutoStatusUpdate fileId={req._id || ""} onContinue={() => {}} onClose={onClose} />
                  </View>
                </View>

                {/* actions */}
                {showActions && (
                  <View className="flex-row gap-3 mb-4">
                    {canReject && (
                      <Pressable
                        onPress={openRejectSheet}
                        className="flex-1 items-center justify-center py-4 rounded-2xl border border-[#f1c0c0] bg-white active:opacity-80"
                      >
                        <Ionicons name="close" size={16} color="#c53030" />
                        <Text className="text-[14px] font-semibold text-[#c53030] mt-1">Reject</Text>
                      </Pressable>
                    )}
                    {canApprove && (
                      <Pressable
                        onPress={() => handleAction("approve")}
                        disabled={posting}
                        className="flex-1 items-center justify-center py-4 rounded-2xl bg-[#1f6b3f] active:bg-[#185a34]"
                        style={{ shadowColor: "#1f6b3f", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 }}
                      >
                        {posting && action === "approve"
                          ? <ActivityIndicator size="small" color="#fff" />
                          : <>
                              <Ionicons name="checkmark" size={16} color="#fff" />
                              <Text className="text-[14px] font-bold text-white mt-1">Approve</Text>
                            </>
                        }
                      </Pressable>
                    )}
                  </View>
                )}

              </View>
            ) : (
              <View className="items-center justify-center py-24">
                {loading || selectedRequestId
                  ? <ActivityIndicator size="large" color="#14213a" />
                  : <>
                      <Ionicons name="time-outline" size={48} color="#c8cdd8" />
                      <Text className="text-[14px] text-[#7a8499] mt-3">No request selected</Text>
                    </>
                }
              </View>
            )}
          </ScrollView>

          {/* reject sheet */}
          {rejectSheet && (
            <Modal visible={rejectSheet} transparent animationType="none" onRequestClose={closeRejectSheet}>
              <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
                <Pressable className="flex-1 bg-[#14213a]/50" onPress={closeRejectSheet}>
                  <Animated.View
                    style={{
                      position: "absolute", bottom: 0, left: 0, right: 0,
                      backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20,
                      transform: [{ translateY: sheetAnim }],
                    }}
                  >
                    <Pressable onPress={e => e.stopPropagation()}>
                      <View className="p-5" style={{ paddingBottom: Platform.OS === "ios" ? 32 : 20 }}>
                        <View className="w-9 h-1 rounded-sm bg-[#e2e8f0] self-center mb-4" />
                        <Text className="text-[17px] font-bold text-[#1b2333] mb-1">
                          Reject {empName}'s request?
                        </Text>
                        <Text className="text-[13px] text-[#7a8499] mb-4">
                          OT Apply · {fmtDate(req?.date)} · {fmtHours(req?.calculatedOT ?? 0)}
                        </Text>
                        <TextInput
                          value={comment}
                          onChangeText={v => { setComment(v); if (v.trim()) setCommentError("") }}
                          placeholder="Reason for rejecting (shared with the employee)…"
                          placeholderTextColor="#a3abbb"
                          multiline numberOfLines={4} textAlignVertical="top"
                          className={`border rounded-xl p-3 text-[13px] text-[#1b2333] min-h-[84px] ${commentError ? "border-[#c53030] bg-white" : "border-[#e7eaf0] bg-[#f3f5f9]"}`}
                        />
                        {!!commentError && <Text className="text-[12px] text-[#c53030] mt-1.5">{commentError}</Text>}
                        <View className="flex-row gap-2.5 mt-4">
                          <Pressable onPress={closeRejectSheet} className="flex-1 items-center py-[13px] rounded-xl bg-[#f3f5f9] active:opacity-80">
                            <Text className="text-[14px] font-semibold text-[#1b2333]">Go back</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleAction("reject")}
                            disabled={posting}
                            className="flex-1 items-center py-[13px] rounded-xl bg-[#c53030] active:opacity-80"
                          >
                            {posting && action === "reject"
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
          )}
        </View>
      )}
    </Modal>
  )
}
