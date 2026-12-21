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
import OtSubmitSuccess from "../_components/ot-submit-success"

/* ── Types ── */

export interface OtRequest {
  _id: string
  employeeID: string
  date: string
  calculatedOT: number
  approvedOT: number
  workflowState: string
  uploadedBy: string
  createdOn: string
  uploadTime?: string
  appliedDate?: string
  remarks?: string
  comment?: string
  tenantCode: string
  organizationCode?: string
  approverID?: string
  approverName?: string
  approverPhone?: string
  workflowName?: string
  createdBy?: string
  isDeleted?: boolean
  stateEvent?: string
}

export interface OtRequestsApplierProps {
  isOpen: boolean
  onClose: () => void
  selectedRequestId: string | null
  initialSelectedRequest: OtRequest | null
  userMode?: "user" | "approver"
  sourceCollectionName?: string
  onActionSuccess?: () => void
}

/* ── Helpers ── */

export function mapBackendToOtRequest(i: any): OtRequest {
  return {
    _id: String(i._id?.$oid ?? i._id ?? i.id ?? i.applicationId ?? ""),
    employeeID: i.employeeID || "",
    date: i.date || "",
    calculatedOT: Number(i.calculatedOT ?? 0),
    approvedOT: Number(i.approvedOT ?? 0),
    workflowState: i.workflowState || "PENDING",
    uploadedBy: i.uploadedBy || "",
    createdOn: i.createdOn || "",
    uploadTime: i.uploadTime,
    appliedDate: i.appliedDate || "",
    remarks: i.remarks || "",
    comment: i.comment || "",
    tenantCode: i.tenantCode || "",
    organizationCode: i.organizationCode || "",
    approverID: i.approverID || i.approvedBy || i.rejectedBy || i.cancelledBy || "",
    approverName: i.approverName || i.managerName || "",
    approverPhone: i.approverMobile || i.approverPhone || i.approverContact || "",
    workflowName: i.workflowName || "ot Application",
    createdBy: i.createdBy || "",
    isDeleted: i.isDeleted ?? false,
    stateEvent: i.stateEvent || "NEXT",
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

/** OT values are stored in minutes. */
function fmtHours(mins?: number) {
  if (!mins) return "—"
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h > 0 ? (m > 0 ? `${h}h ${m}m` : `${h}h`) : `${m}m`
}

function statusConfig(state?: string) {
  const s = (state || "").toUpperCase()
  if (s.includes("APPROVED")) return { bgClass: "bg-[#e8f3ec]", textClass: "text-[#1f6b3f]", label: "Approved" }
  if (s.includes("REJECTED")) return { bgClass: "bg-[#fdecec]", textClass: "text-[#c53030]", label: "Rejected" }
  if (s.includes("CANCEL"))   return { bgClass: "bg-[#f5f5f5]", textClass: "text-[#616161]", label: "Cancelled" }
  if (s.includes("FAILED"))   return { bgClass: "bg-[#fff3e0]", textClass: "text-[#e65100]", label: "Failed" }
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

export default function OtRequestsPopupApplier({
  isOpen, onClose, selectedRequestId, initialSelectedRequest, sourceCollectionName, onActionSuccess,
}: OtRequestsApplierProps) {
  const insets = useSafeAreaInsets()
  const collectionName = sourceCollectionName || "otApplication"

  const [fetchedRequest, setFetchedRequest] = useState<OtRequest | null>(initialSelectedRequest)
  // Always have something to show: the record fetched by _id if it matches, else the card's own data.
  const req: OtRequest | null =
    fetchedRequest && (!selectedRequestId || fetchedRequest._id === selectedRequestId)
      ? fetchedRequest
      : initialSelectedRequest && (!selectedRequestId || initialSelectedRequest._id === selectedRequestId)
        ? initialSelectedRequest
        : null

  const [cancelSheetVisible, setCancelSheetVisible] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [cancelError, setCancelError]   = useState("")
  const [submitSuccess, setSubmitSuccess] = useState(false)

  const { loading: permsLoading } = useRolePermissions()
  const applierPerms = useScreenPermissions("applicationApplier", "overtime")
  const canCancel = !permsLoading && !!applierPerms?.cancel

  const ws = (req?.workflowState || "").toUpperCase()
  const isProcessed = ws === "APPROVED" || ws === "REJECTED" || ws === "CANCELLED" || ws === "FAILED"
  const isPending = !isProcessed
  // Transaction records are read-only
  const allowCancel = canCancel && collectionName !== "otApplicationTransaction"

  useEffect(() => {
    if (!isOpen) {
      setFetchedRequest(initialSelectedRequest)
      setCancelSheetVisible(false)
      setCancelReason("")
      setCancelError("")
      setSubmitSuccess(false)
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

  const { data: res, loading, refetch } = useGetRequest<any>({
    url: `${collectionName}/search`,
    method: "POST",
    data: buildRequestData,
    enabled: Boolean(selectedRequestId),
    onError: () => {},
  })

  useEffect(() => { if (selectedRequestId) refetch() }, [selectedRequestId])

  useEffect(() => {
    const list = Array.isArray(res) ? res : res?.data
    if (Array.isArray(list) && selectedRequestId) {
      const found = list.map(mapBackendToOtRequest).find((r) => r._id === selectedRequestId)
      if (found) setFetchedRequest(found)
    }
  }, [res, selectedRequestId])

  const { post: postCancel, loading: cancelling } = usePostRequest({
    url: "otApplication",
    onSuccess: () => { setCancelSheetVisible(false); setSubmitSuccess(true); onActionSuccess?.() },
    onError:   () => setCancelError("Failed to cancel. Please try again."),
  })

  const handleCancel = () => {
    if (!cancelReason.trim()) { setCancelError("Please add a reason."); return }
    if (!req) return
    const pad = (n: number) => n < 10 ? `0${n}` : `${n}`
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const createdOnIST = `${ist.getFullYear()}-${pad(ist.getMonth()+1)}-${pad(ist.getDate())}T${pad(ist.getHours())}:${pad(ist.getMinutes())}:${pad(ist.getSeconds())}.${String(ist.getMilliseconds()).padStart(3,"0")}+05:30`
    postCancel({
      tenant: req.tenantCode || "",
      action: "cancel",
      id: req._id,
      event: "application",
      collectionName: "otApplication",
      data: {
        _id: req._id,
        tenantCode: req.tenantCode || "",
        workflowName: req.workflowName || "ot Application",
        stateEvent: "CANCEL",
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
        comment: cancelReason,
        approverID: req.approverID || "",
      },
    })
  }

  if (submitSuccess) {
    const successRows = req ? [
      { label: "Date",          value: fmtDate(req.date) },
      { label: "Calculated OT", value: fmtHours(req.calculatedOT) },
      { label: "Approved OT",   value: fmtHours(req.approvedOT) },
      { label: "Status",        value: "Cancelled" },
    ] : undefined
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
        <OtSubmitSuccess variant="cancel" rows={successRows} onDone={onClose} />
      </Modal>
    )
  }

  /* ── Main render ── */

  const sc = req ? statusConfig(req.workflowState) : null
  const headerDate = req?.createdOn || req?.appliedDate

  const detailRows: [string, string | undefined][] = req ? [
    ["Remarks", req.remarks],
    ["Applied on", req.createdOn
      ? formatDateTimeIST(req.createdOn)
      : req.appliedDate ? fmtDate(req.appliedDate) : ""],
    ["Calculated OT", req.calculatedOT ? fmtHours(req.calculatedOT) : ""],
    ["Approved OT", req.approvedOT ? fmtHours(req.approvedOT) : ""],
    ["Employee ID", req.employeeID],
    [ws === "APPROVED" ? "Approved by" : "Approver", req.approverName || req.approverID],
    ["Comment", req.comment],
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
              {!!(req?._id || selectedRequestId) && (
                <Text className="text-[11px] text-[#7fa6ff] mt-0.5" numberOfLines={1}>
                  {req?._id || selectedRequestId}
                </Text>
              )}
              {!!req && (
                <Text className="text-[11px] text-[#aab4c8] mt-0.5" numberOfLines={1}>
                  {["Overtime", req.employeeID, headerDate ? `Applied ${fmtShort(headerDate)}` : ""].filter(Boolean).join(" · ")}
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
          {req ? (
            <View className="px-4">

              {/* Summary card (overlaps the navy header) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] mb-5"
                style={{ shadowColor: "#14213a", shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 }}>
                <View className="flex-row items-start gap-3 p-4">
                  <View className="w-10 h-10 rounded-[10px] bg-[#fff8e1] items-center justify-center flex-shrink-0">
                    <Ionicons name="time-outline" size={19} color="#f57c00" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[15px] font-bold text-[#1b2333]">Overtime</Text>
                    <Text className="text-xs text-[#7a8499] mt-0.5" numberOfLines={1}>{fmtDate(req.date)}</Text>
                  </View>
                  {sc && (
                    <View className={`rounded-[20px] px-[10px] py-1 flex-shrink-0 ${sc.bgClass}`}>
                      <Text className={`text-[11px] font-semibold ${sc.textClass}`}>{sc.label}</Text>
                    </View>
                  )}
                </View>
                <View className="flex-row border-t border-[#e7eaf0] px-4 py-3">
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Date</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtShort(req.date)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Calculated</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtHours(req.calculatedOT)}</Text>
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] text-[#7a8499]">Approved</Text>
                    <Text className="text-sm font-bold text-[#1b2333] mt-0.5">{fmtHours(req.approvedOT)}</Text>
                  </View>
                </View>
              </View>

              {/* Status timeline (live, from AutoStatusUpdate) */}
              <View className="bg-white rounded-[14px] border border-[#e7eaf0] px-4 py-2 mb-5">
                <AutoStatusUpdate
                  fileId={req._id}
                  onContinue={() => { onActionSuccess?.(); onClose() }}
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
              {loading ? (
                <ActivityIndicator size="large" color="#14213a" />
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
        {req && isPending && (
          <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0] flex-row gap-3"
            style={{ paddingBottom: insets.bottom + 12, paddingTop: 12, paddingHorizontal: 16 }}>
            {allowCancel && (
              <Pressable
                onPress={() => { setCancelReason(""); setCancelError(""); setCancelSheetVisible(true) }}
                className="flex-1 py-[14px] rounded-xl items-center border"
                style={{ borderColor: "#f1c0c0" }}
              >
                <Text className="text-sm font-semibold text-[#c53030]">Cancel request</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => { if (req.approverPhone) Linking.openURL(`tel:${req.approverPhone}`) }}
              disabled={!req.approverPhone}
              className="flex-1 py-[14px] rounded-xl items-center bg-[#1f6b3f]"
              style={{ opacity: req.approverPhone ? 1 : 0.5 }}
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
                  Your overtime request for {fmtDate(req?.date)} will be withdrawn. You can apply again later.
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
                    disabled={cancelling}
                    className="flex-1 py-[14px] rounded-xl items-center bg-[#c53030]"
                    style={{ opacity: cancelling ? 0.5 : 1 }}
                  >
                    {cancelling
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
