import AutoStatusUpdate from "@/components/ui/auto-status-update"
import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useRolePermissions } from "@/hooks/api/useRolePermissions"
import { useScreenPermissions } from "@/hooks/auth/useScreenPermissions"
import { formatDateTimeIST } from "@/utils/time/time-control"
import { Ionicons } from "@expo/vector-icons"
import React, { useEffect, useMemo, useState } from "react"
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import EncashmentSubmitSuccess from "../_components/encashment-submit-success"

/* ── Types ── */

export interface EncashmentRequest {
  _id: string
  employeeID: string
  leaveCode: string
  balance?: number
  appliedDate?: string
  remarks?: string
  comment?: string
  createdOn?: string
  uploadedBy?: string
  workflowState: string
  workflowName?: string
  tenantCode?: string
  organizationCode?: string
  approverID?: string
  approverName?: string
  approverPhone?: string
}

export interface EncashmentRequestsApplierProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest: EncashmentRequest | null
  sourceCollectionName: string
  onActionSuccess: () => void
  isSelfPermission?: boolean
  isAllPermission?: boolean
}

/* ── Helpers ── */

export function mapBackendToEncashmentRequest(i: any): EncashmentRequest {
  const bal = i.balance
  return {
    _id: String(i._id?.$oid ?? i._id ?? i.id ?? i.applicationId ?? ""),
    employeeID: i.employeeID || "",
    leaveCode: i.leaveCode || "",
    balance: bal == null || bal === "" ? undefined : Number(bal),
    appliedDate: i.appliedDate || "",
    remarks: i.remarks || "",
    comment: i.comment || "",
    createdOn: i.createdOn || "",
    uploadedBy: i.uploadedBy || "",
    workflowState: i.workflowState || "PENDING",
    workflowName: i.workflowName,
    tenantCode: i.tenantCode || "",
    organizationCode: i.organizationCode || "",
    approverID: i.approverID || i.approvedBy || i.rejectedBy || i.cancelledBy || "",
    approverName: i.approverName || i.managerName || "",
    approverPhone: i.approverMobile || i.approverPhone || i.approverContact || "",
  }
}

function parseDate(v?: string): Date | null {
  if (!v) return null
  if (/^\d{2}-\d{2}-\d{4}$/.test(v)) {
    const [dd, mm, yyyy] = v.split("-").map(Number)
    return new Date(yyyy!, mm! - 1, dd)
  }
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

function fmtDate(v?: string) {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : (v || "—")
}

function fmtShort(v?: string) {
  const d = parseDate(v)
  return d ? d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : (v || "—")
}

function statusConfig(ws?: string) {
  const s = (ws || "").toUpperCase()
  if (s === "APPROVED") return { bgClass: "bg-[#e8f3ec]", textClass: "text-[#1f6b3f]", label: "Approved" }
  if (s === "REJECTED") return { bgClass: "bg-[#fdecec]", textClass: "text-[#c53030]", label: "Rejected" }
  if (s === "CANCELLED" || s === "CANCEL") return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s === "FAILED") return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
  return { bgClass: "bg-[#fdf3e1]", textClass: "text-[#d97706]", label: "Pending" }
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between gap-4 py-[13px] border-b border-[#e7eaf0]">
      <Text className="text-[13px] text-[#7a8499]">{label}</Text>
      <Text className="text-[13px] font-semibold text-[#1b2333] text-right flex-1">{value}</Text>
    </View>
  )
}

/* ── Main component ── */

export default function EncashmentRequestsPopupApplier({
  isOpen, onClose, selectedRequestId, initialSelectedRequest,
  sourceCollectionName, onActionSuccess,
}: EncashmentRequestsApplierProps) {
  const insets = useSafeAreaInsets()

  const collectionForFetch = sourceCollectionName === "leaveEncashmentApplicationTransaction"
    ? "leaveEncashmentApplicationTransaction" : "leaveEncashmentApplication"

  const [fetchedRequest, setFetchedRequest] = useState<EncashmentRequest | null>(initialSelectedRequest)
  // Always have something to show: the record fetched by _id if it matches, else the card's own data.
  const request: EncashmentRequest | null =
    fetchedRequest && (!selectedRequestId || fetchedRequest._id === selectedRequestId)
      ? fetchedRequest
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest._id === selectedRequestId)
        ? initialSelectedRequest
        : null

  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelError, setCancelError]   = useState("")
  const [actionLoading, setActionLoading] = useState(false)

  const { loading: permsLoading } = useRolePermissions()
  const perms     = useScreenPermissions("applicationApplier", "encashment")
  const canCancel = !permsLoading && !!perms?.cancel

  useEffect(() => {
    if (!isOpen) {
      setFetchedRequest(initialSelectedRequest)
      setSubmitSuccess(false)
      setCancelSheetVisible(false)
      setCancelReason("")
      setCancelError("")
      setActionLoading(false)
    }
  }, [isOpen])

  // Seed from the card only when a different request is opened; depending on the object itself
  // would overwrite the record fetched by _id on every parent re-render.
  useEffect(() => {
    setFetchedRequest((prev) => (prev && prev._id === initialSelectedRequest?._id ? prev : initialSelectedRequest))
  }, [initialSelectedRequest?._id])

  const buildRequestData = useMemo(() => {
    const d: any[] = []
    if (selectedRequestId) d.push({ field: "_id", operator: "eq", value: selectedRequestId })
    return d
  }, [selectedRequestId])

  const { data: res, loading: fetchLoading, refetch } = useGetRequest<any>({
    url: `${collectionForFetch}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onError: () => {},
  })

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])

  useEffect(() => {
    const list = Array.isArray(res) ? res : res?.data
    if (Array.isArray(list) && selectedRequestId) {
      const found = list.map(mapBackendToEncashmentRequest).find((r) => r._id === selectedRequestId)
      if (found) setFetchedRequest(found)
    }
  }, [res, selectedRequestId])

  const { post } = usePostRequest<any>({
    url: "leaveEncashmentApplication",
    onSuccess: () => { onActionSuccess(); setSubmitSuccess(true); setCancelSheetVisible(false); setActionLoading(false) },
    onError: () => { setCancelError("Action failed. Please try again."); setActionLoading(false) },
  })

  const ws = (request?.workflowState || "").toUpperCase()
  const isProcessed = ["APPROVED", "REJECTED", "CANCELLED", "CANCEL", "FAILED"].includes(ws)
  const isPending = !isProcessed

  const handleCancel = () => {
    if (!request?._id) return
    if (!cancelReason.trim()) { setCancelError("Please add a reason."); return }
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
        appliedDate: request.appliedDate, remarks: cancelReason.trim(),
        workflowName: "leaveEncashment Application", tenantCode: "",
        uploadedBy: request.uploadedBy, createdBy: request.uploadedBy,
        createdOn: request.createdOn || `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}`,
        organizationCode: "", stateEvent: "CANCEL", workflowState: request.workflowState,
      },
    })
  }

  if (submitSuccess) {
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <EncashmentSubmitSuccess
          variant="cancel"
          rows={[
            { label: "Employee ID", value: request?.employeeID || "—" },
            { label: "Leave Code",  value: request?.leaveCode  || "—" },
            { label: "Balance",     value: request?.balance != null ? String(request.balance) : "—" },
          ]}
          onDone={onClose}
        />
      </Modal>
    )
  }

  /* ── Main render ── */

  const sc = request ? statusConfig(request.workflowState) : null
  const headerDate = request?.createdOn || request?.appliedDate
  const balanceText = request?.balance != null && !isNaN(request.balance) ? `${request.balance} day${request.balance !== 1 ? "s" : ""}` : "—"

  const detailRows: [string, string | undefined][] = request ? [
    ["Reason", request.remarks],
    ["Applied on", request.createdOn
      ? formatDateTimeIST(request.createdOn)
      : request.appliedDate ? fmtDate(request.appliedDate) : ""],
    ["Leave code", request.leaveCode],
    ["Balance", balanceText !== "—" ? balanceText : ""],
    ["Employee ID", request.employeeID],
    ["Applied by", request.uploadedBy],
    ["Approver", request.approverName || request.approverID],
    ["Comment", request.comment],
  ] : []
  const shownRows = detailRows.filter(([, v]) => !!v) as [string, string][]

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-[#f3f5f9]">

        {/* Navy header */}
        <SafeAreaView edges={["top"]} className="bg-[#14213a]">
          <View className="flex-row items-center gap-3 px-4 pt-3 pb-2">
            <Pressable onPress={onClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </Pressable>
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-white">Request details</Text>
              {!!(request?._id || selectedRequestId) && (
                <Text className="text-[11px] text-[#7fa6ff] mt-0.5" numberOfLines={1}>
                  {request?._id || selectedRequestId}
                </Text>
              )}
              {!!request && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5" numberOfLines={1}>
                  {["Leave encashment", request.employeeID, headerDate ? `Applied ${fmtShort(headerDate)}` : ""].filter(Boolean).join(" · ")}
                </Text>
              )}
            </View>
          </View>
          <View className="pb-14" />
        </SafeAreaView>

        <ScrollView
          className="flex-1 -mt-10"
          contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}
          showsVerticalScrollIndicator={false}
        >
          {request ? (
            <View className="px-4">

              {/* Summary card (overlaps the navy header) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
                <View className="flex-row items-start gap-3 p-4">
                  <View className="w-10 h-10 rounded-[10px] bg-[#e8f3ec] items-center justify-center flex-shrink-0">
                    <Ionicons name="cash-outline" size={19} color="#1f6b3f" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Leave encashment</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5" numberOfLines={1}>{request.leaveCode || "—"}</Text>
                  </View>
                  {sc && (
                    <View className={`rounded-[20px] px-[10px] py-1 flex-shrink-0 ${sc.bgClass}`}>
                      <Text className={`text-[11px] font-semibold ${sc.textClass}`}>{sc.label}</Text>
                    </View>
                  )}
                </View>
                <View className="flex-row border-t border-[#e7eaf0] px-4 py-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Leave code</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{request.leaveCode || "—"}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Balance</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{balanceText}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Applied</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtShort(request.appliedDate || request.createdOn)}</Text>
                  </View>
                </View>
              </View>

              {/* Status timeline (live, from AutoStatusUpdate) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 py-2 mb-5">
                <AutoStatusUpdate
                  fileId={request._id}
                  onContinue={() => { onActionSuccess(); onClose() }}
                  onClose={onClose}
                />
              </View>

              {/* Details */}
              {shownRows.length > 0 && (
                <>
                  <Text className="text-[11px] font-bold tracking-widest text-[#7a8499] uppercase mb-[10px]">Details</Text>
                  <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 mb-5">
                    {shownRows.map(([l, v]) => <DetailRow key={l} label={l} value={v} />)}
                  </View>
                </>
              )}

            </View>
          ) : (
            <View className="items-center justify-center pt-24 px-8">
              {fetchLoading ? (
                <ActivityIndicator size="large" color="#1f6b3f" />
              ) : (
                <>
                  <Ionicons name="document-outline" size={48} color="#c8cdd8" />
                  <Text className="text-sm text-[#7a8499] mt-3">No request selected</Text>
                </>
              )}
            </View>
          )}
        </ScrollView>

        {/* Footer actions */}
        {request && isPending && (
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row gap-3"
            style={{ paddingBottom: insets.bottom + 12, paddingTop: 12, paddingHorizontal: 16 }}>
            {canCancel && (
              <Pressable
                onPress={() => { setCancelReason(""); setCancelError(""); setCancelSheetVisible(true) }}
                className="flex-1 py-[14px] rounded-xl items-center border"
                style={{ borderColor: "#f1c0c0" }}
              >
                <Text className="text-sm font-semibold text-[#c53030]">Cancel request</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => { if (request.approverPhone) Linking.openURL(`tel:${request.approverPhone}`) }}
              disabled={!request.approverPhone}
              className="flex-1 py-[14px] rounded-xl items-center bg-[#1f6b3f]"
              style={{ opacity: request.approverPhone ? 1 : 0.5 }}
            >
              <Text className="text-sm font-semibold text-white">Call approver</Text>
            </Pressable>
          </View>
        )}

        {/* Cancel confirm bottom sheet */}
        {cancelSheetVisible && (
          <Pressable className="absolute inset-0 bg-black/40" onPress={() => setCancelSheetVisible(false)}>
            <View className="flex-1" />
            <Pressable onPress={() => {}}>
              <View className="bg-white rounded-tl-[18px] rounded-tr-[18px] px-4 pt-[22px]"
                style={{ paddingBottom: insets.bottom + 18 }}>
                <Text className="text-[17px] font-bold text-[#1b2333]">Cancel this request?</Text>
                <Text className="text-[13px] text-[#7a8499] mt-1.5 mb-5 leading-5">
                  Your {request?.leaveCode || "encashment"} request from {fmtDate(request?.appliedDate || request?.createdOn)} will be withdrawn. You can apply again later.
                </Text>
                <TextInput
                  value={cancelReason}
                  onChangeText={(v) => { setCancelReason(v); if (v.trim()) setCancelError("") }}
                  placeholder="Reason for cancellation"
                  placeholderTextColor="#7a8499"
                  multiline
                  className="bg-[#f3f5f9] rounded-xl px-[14px] py-3 text-[13px] text-[#1b2333] mb-2"
                  style={{ minHeight: 60, textAlignVertical: "top", borderWidth: cancelError ? 1 : 0, borderColor: "#c53030" }}
                />
                {!!cancelError && <Text className="text-xs text-[#c53030] mb-3">{cancelError}</Text>}
                <View className="flex-row gap-[10px] mt-1">
                  <Pressable
                    onPress={() => { setCancelSheetVisible(false); setCancelReason(""); setCancelError("") }}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#f3f5f9]"
                  >
                    <Text className="text-sm font-semibold text-[#1b2333]">Keep it</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleCancel}
                    disabled={actionLoading}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#c53030]"
                    style={{ opacity: actionLoading ? 0.5 : 1 }}
                  >
                    {actionLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text className="text-sm font-semibold text-white">Yes, cancel</Text>
                    }
                  </Pressable>
                </View>
              </View>
            </Pressable>
          </Pressable>
        )}

      </View>
    </Modal>
  )
}
