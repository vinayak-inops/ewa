import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { ChevronDown, X } from "lucide-react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { useSelector } from "react-redux"
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"

// ── Types ─────────────────────────────────────────────────────────────────────

interface LeaveOption {
  leaveCode: string
  leaveTitle: string
  balance: number
  encashable: number
}

interface FormErrors {
  leaveCode?: string
  balance?: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  onSubmit: () => void
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function validate(fields: { leaveCode: string; balance: string }, maxBalance?: number): FormErrors {
  const e: FormErrors = {}
  if (!fields.leaveCode) e.leaveCode = "Leave code is required"
  const b = parseFloat(fields.balance)
  if (!fields.balance || isNaN(b) || b <= 0) {
    e.balance = "Enter a valid balance"
  } else if (maxBalance !== undefined && b > maxBalance) {
    e.balance = `Balance cannot exceed available ${maxBalance}`
  }
  return e
}

// ── Reusable field pieces ─────────────────────────────────────────────────────

function Label({ text, required = true }: { text: string; required?: boolean }) {
  return (
    <Text className="text-[10px] text-[#64748b] mb-[6px] font-semibold mt-3">
      {text}{required && <Text className="text-[#ef4444]"> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-[#b91c1c]">{msg}</Text>
}

// ── Leave Code Picker Modal ───────────────────────────────────────────────────

function LeavePickerModal({
  visible,
  options,
  selected,
  loading,
  onSelect,
  onClose,
}: {
  visible: boolean
  options: LeaveOption[]
  selected: string
  loading: boolean
  onSelect: (opt: LeaveOption) => void
  onClose: () => void
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/[0.45] justify-end" onPress={onClose}>
        <Pressable className="bg-white rounded-t-[20px] pb-8" onPress={(e) => e.stopPropagation()}>
          <View className="w-10 h-1 rounded-sm bg-[#d1d5db] self-center mt-[10px] mb-1" />
          <Text className="text-[15px] font-bold text-[#0f172a] text-center py-3 border-b border-[#f1f5f9]">Select Leave Code</Text>
          {loading ? (
            <View className="p-6 items-center">
              <ActivityIndicator color="#13206b" />
              <Text className="mt-2 text-[13px] text-[#94a3b8] text-center py-6">Loading leave balances...</Text>
            </View>
          ) : options.length === 0 ? (
            <Text className="text-[13px] text-[#94a3b8] text-center py-6">No leave balances available</Text>
          ) : (
            <FlatList
              data={options}
              keyExtractor={(item) => item.leaveCode}
              style={{ maxHeight: 320 }}
              renderItem={({ item }) => (
                <Pressable
                  className={`flex-row items-center px-4 py-[13px] border-b border-[#f8fafc] ${item.leaveCode === selected ? "bg-[#eff6ff]" : ""}`}
                  onPress={() => { onSelect(item); onClose() }}
                >
                  <View className="flex-1">
                    <Text className={`text-[14px] mb-[2px] ${item.leaveCode === selected ? "text-[#13206b] font-bold" : "text-[#0f172a]"}`}>
                      {item.leaveCode} — {item.leaveTitle}
                    </Text>
                    <Text className="text-[11px] text-[#64748b]">Balance: {item.balance} · Encashable: {item.encashable}</Text>
                  </View>
                  {item.leaveCode === selected && (
                    <Ionicons name="checkmark-circle" size={18} color="#13206b" />
                  )}
                </Pressable>
              )}
            />
          )}
          <TouchableOpacity className="mx-4 mt-3 h-10 rounded-lg bg-[#f1f5f9] items-center justify-center" onPress={onClose}>
            <Text className="text-[14px] font-semibold text-[#64748b]">Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function EncashmentFormPopup({ isOpen, onClose, onSubmit }: Props) {
  const employeeId = useSelector((s: RootState) => s.role.employeeId) ?? ""
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const [leaveCode, setLeaveCode] = useState("")
  const [balance, setBalance] = useState("")
  const [remarks, setRemarks] = useState("")
  const [leaveCodeOptions, setLeaveCodeOptions] = useState<LeaveOption[]>([])
  const [showLeavePicker, setShowLeavePicker] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successData, setSuccessData] = useState<{ employeeID: string; leaveCode: string; balance: string } | null>(null)
  const pulseAnim = useRef(new Animated.Value(0)).current
  const prevLeaveCodeRef = useRef("")

  // Reset form when opened
  useEffect(() => {
    if (isOpen) {
      setLeaveCode("")
      setBalance("")
      setRemarks("")
      setErrors({})
      setSubmitted(false)
      setShowSuccess(false)
      prevLeaveCodeRef.current = ""
    }
  }, [isOpen])

  // Pulse animation for success
  useEffect(() => {
    if (!showSuccess) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [showSuccess])

  // ── Fetch leave balances (employee-specific) ─────────────────────────────────

  const leaveBalanceRequestData = useMemo(() => {
    if (!employeeId || !tenantCode) return null
    return [
      { field: "tenantCode", operator: "eq", value: tenantCode },
      { field: "employeeID", operator: "eq", value: employeeId },
    ]
  }, [employeeId, tenantCode])

  const { loading: loadingLeaveBalances } = useGetRequest<any[]>({
    url: "leaveBalance/search",
    method: "POST",
    data: leaveBalanceRequestData ?? [],
    enabled: Boolean(leaveBalanceRequestData),
    onSuccess: (data) => {
      if (!Array.isArray(data) || data.length === 0) { setLeaveCodeOptions([]); return }
      const balances: any[] = data[0]?.balances || []
      setLeaveCodeOptions(balances.map((b: any) => ({
        leaveCode: b.leaveCode ?? "",
        leaveTitle: b.leaveTitle ?? b.leaveCode ?? "",
        balance: Number(b.balance) || 0,
        encashable: Number(b.encashable) || 0,
      })))
    },
    onError: () => setLeaveCodeOptions([]),
  })

  // ── maxBalance derived from selected leave code ───────────────────────────────

  const maxBalance = useMemo(() => {
    if (!leaveCode || leaveCodeOptions.length === 0) return undefined
    return leaveCodeOptions.find(o => o.leaveCode === leaveCode)?.balance
  }, [leaveCode, leaveCodeOptions])

  // ── Auto-fill balance when leaveCode changes ──────────────────────────────────

  useEffect(() => {
    if (leaveCode && leaveCodeOptions.length > 0 && prevLeaveCodeRef.current !== leaveCode) {
      const opt = leaveCodeOptions.find(o => o.leaveCode === leaveCode)
      if (opt) setBalance(String(opt.balance))
      prevLeaveCodeRef.current = leaveCode
    } else if (!leaveCode) {
      setBalance("")
      prevLeaveCodeRef.current = ""
    }
  }, [leaveCode, leaveCodeOptions])

  // ── Live re-validate balance when maxBalance changes ──────────────────────────

  useEffect(() => {
    if (!submitted || maxBalance === undefined) return
    const b = parseFloat(balance)
    setErrors(prev => ({
      ...prev,
      balance: !balance || isNaN(b) || b <= 0
        ? "Enter a valid balance"
        : b > maxBalance ? `Balance cannot exceed available ${maxBalance}` : undefined,
    }))
  }, [maxBalance, submitted, balance])

  // ── Post ─────────────────────────────────────────────────────────────────────

  const { post, loading: posting } = usePostRequest<any>({
    url: "leaveEncashmentApplication",
    onSuccess: () => setShowSuccess(true),
    onError: () => setErrors(prev => ({ ...prev, balance: "Submission failed. Please try again." })),
  })

  // ── Submit ────────────────────────────────────────────────────────────────────

  const handleSubmit = () => {
    setSubmitted(true)
    const errs = validate({ leaveCode, balance }, maxBalance)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return

    const b = parseFloat(balance)
    setSuccessData({ employeeID: employeeId, leaveCode, balance: String(b) })

    const pad = (n: number) => String(n).padStart(2, "0")
    const ist = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }))
    const yy = ist.getFullYear(), mo = pad(ist.getMonth() + 1), dd = pad(ist.getDate())
    const hh = pad(ist.getHours()), mi = pad(ist.getMinutes()), ss = pad(ist.getSeconds())
    const ms = String(ist.getMilliseconds()).padStart(3, "0")

    post({
      tenant: tenantCode,
      action: "insert",
      id: "",
      event: "leaveEncashmentApplication",
      collectionName: "leaveEncashmentApplication",
      data: {
        employeeID: employeeId,
        leaveCode,
        balance: b,
        appliedDate: `${yy}-${mo}-${dd}`,
        remarks: remarks.trim() || undefined,
        workflowName: "leaveEncashment Application",
        tenantCode,
        uploadedBy: employeeId,
        createdBy: employeeId,
        createdOn: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}.${ms}+05:30`,
        uploadTime: `${yy}-${mo}-${dd}T${hh}:${mi}:${ss}`,
        organizationCode: tenantCode,
        stateEvent: "NEXT",
        workflowState: "INITIATED",
      },
    })
  }

  const handleClose = () => {
    setErrors({})
    setSubmitted(false)
    onClose()
  }

  // ── Success ─────────────────────────────────────────────────────────────────

  if (showSuccess) {
    const rippleScale = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.28] })
    const rippleOpacity = pulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.03] })
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <View className="flex-1 bg-[#f8fafc]">
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
            <View className="flex-1 px-[14px] pt-[72px] pb-6 items-center justify-center">
              <Animated.View pointerEvents="none" style={{ position: "absolute", width: 220, height: 220, borderRadius: 110, backgroundColor: "#bbf7d0", top: "20%", alignSelf: "center", opacity: rippleOpacity, transform: [{ scale: rippleScale }] }} />
              <View className="w-[110px] h-[110px] rounded-full bg-[#16a34a] items-center justify-center mb-5 elevation-6 overflow-visible">
                <Animated.View pointerEvents="none" style={{ position: "absolute", width: 152, height: 152, borderRadius: 76, backgroundColor: "#86efac", opacity: rippleOpacity, transform: [{ scale: rippleScale }] }} />
                <Ionicons name="checkmark" size={42} color="#fff" />
              </View>
              <Text className="text-[24px] font-extrabold text-[#0f172a] text-center mb-2">Request Submitted</Text>
              <Text className="text-[13px] text-[#64748b] text-center leading-5 px-[22px] mb-1">
                Your leave encashment request has been submitted successfully and is now pending approval.
              </Text>
              <View className="w-full mt-6 rounded-[20px] border border-[#dbeafe] bg-white p-4 elevation-2">
                <View className="flex-row items-center pb-[14px] border-b border-[#e2e8f0]">
                  <View className="w-[34px] h-[34px] rounded-[17px] bg-[#dbeafe] items-center justify-center mr-[10px]">
                    <Ionicons name="document-text-outline" size={16} color="#2563eb" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[11px] font-bold text-[#64748b] uppercase tracking-[0.4px]">Employee ID</Text>
                    <Text className="mt-[2px] text-[14px] font-extrabold text-[#0f172a]">{successData?.employeeID || "—"}</Text>
                  </View>
                </View>
                <View className="flex-row flex-wrap mt-[14px] gap-y-[14px]">
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Leave Code</Text>
                    <Text className="text-[13px] font-bold text-[#0f172a]">{successData?.leaveCode || "—"}</Text>
                  </View>
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Balance</Text>
                    <Text className="text-[13px] font-bold text-[#0f172a]">{successData?.balance || "—"}</Text>
                  </View>
                  <View className="w-1/2 pr-3">
                    <Text className="text-[11px] text-[#94a3b8] mb-1">Status</Text>
                    <Text className="text-[13px] font-bold text-[#2563eb]">Initiated</Text>
                  </View>
                </View>
              </View>
              <TouchableOpacity
                className="mt-5 w-full h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row"
                onPress={() => { setShowSuccess(false); onSubmit(); handleClose() }}
              >
                <Text className="text-white text-[15px] font-bold">Back to Applications</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    )
  }

  // ── Form ────────────────────────────────────────────────────────────────────

  const hasErrors = submitted && Object.values(errors).some(Boolean)
  const selectedLeaveOpt = leaveCodeOptions.find(o => o.leaveCode === leaveCode)

  return (
    <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <LeavePickerModal
        visible={showLeavePicker}
        options={leaveCodeOptions}
        selected={leaveCode}
        loading={loadingLeaveBalances}
        onSelect={(opt) => {
          setLeaveCode(opt.leaveCode)
          if (submitted) setErrors(p => ({ ...p, leaveCode: undefined }))
        }}
        onClose={() => setShowLeavePicker(false)}
      />
      <View className="flex-1 bg-[#f8fafc]">
          <ScrollView
            className="flex-1"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: 32 }}
          >
            <View className="flex-1 px-[14px] pt-[58px] pb-6">

              {/* Top row */}
              <View className="flex-row justify-between items-center">
                <View className="flex-row items-center gap-2">
                  <Pressable onPress={handleClose} hitSlop={8} className="w-[30px] h-[30px] rounded-full items-center justify-center bg-[#e2e8f0]">
                    <X size={16} color="#0f172a" />
                  </Pressable>
                  <Text className="text-[#0f172a] text-[20px] font-bold">Leave Encashment</Text>
                </View>
              </View>

              {/* Title row */}
              <View className="mt-6 flex-row items-center justify-between">
                <Text className="text-[18px] font-semibold text-[#0f172a]">New Application</Text>
                <View className="rounded-[999px] bg-[#13206b] px-[10px] py-[5px]">
                  <Text className="text-[12px] font-bold text-white">Encashment</Text>
                </View>
              </View>

              {/* Main card */}
              <View className="mt-4 rounded-2xl border border-[#e2e8f0] bg-white p-[14px]">
                <Text className="text-[18px] font-bold text-[#0f172a] text-center">Fill in the details below</Text>
                <Text className="mt-[6px] text-[12px] text-[#64748b] text-center leading-4 px-2">Select a leave code and enter balance days to submit your encashment request.</Text>
                <View className="h-px bg-[#e2e8f0] mt-[14px] mb-1" />

                {/* Employee ID (read-only) */}
                <Label text="Employee ID" required={false} />
                <View className="min-h-[38px] border border-[#e2e8f0] rounded-[6px] bg-[#f1f5f9] px-[10px] flex-row items-center">
                  <Text className="flex-1 text-[13px] text-[#64748b] py-[10px]">{employeeId || "Loading..."}</Text>
                </View>

                {/* Leave Code Picker */}
                <Label text="Leave Code" />
                <Pressable
                  className={`min-h-[38px] border rounded-[6px] px-[10px] flex-row items-center justify-between ${errors.leaveCode ? "border-[#fca5a5] bg-[#fff5f5]" : "border-[#e2e8f0] bg-[#f8fafc]"}`}
                  onPress={() => setShowLeavePicker(true)}
                >
                  <Text className={`flex-1 text-[13px] ${leaveCode ? "text-[#0f172a]" : "text-[#9ca3af]"}`}>
                    {selectedLeaveOpt
                      ? `${selectedLeaveOpt.leaveCode} — ${selectedLeaveOpt.leaveTitle}`
                      : loadingLeaveBalances ? "Loading..." : "Select leave code"}
                  </Text>
                  {loadingLeaveBalances
                    ? <ActivityIndicator size="small" color="#13206b" />
                    : <ChevronDown size={16} color="#64748b" />
                  }
                </Pressable>
                <ErrText msg={errors.leaveCode} />

                {/* Balance */}
                <Label text="Balance (Days)" />
                <TextInput
                  value={balance}
                  onChangeText={(v) => {
                    setBalance(v)
                    if (submitted) {
                      const b = parseFloat(v)
                      setErrors(p => ({
                        ...p,
                        balance: !v || isNaN(b) || b <= 0
                          ? "Enter a valid balance"
                          : maxBalance !== undefined && b > maxBalance
                            ? `Balance cannot exceed available ${maxBalance}`
                            : undefined,
                      }))
                    }
                  }}
                  placeholder={
                    leaveCode
                      ? maxBalance !== undefined ? `Max: ${maxBalance}` : "Enter balance"
                      : "Select leave code first"
                  }
                  placeholderTextColor="#9ca3af"
                  keyboardType="decimal-pad"
                  editable={Boolean(leaveCode)}
                  className={`min-h-[38px] border rounded-[6px] px-[10px] text-[13px] text-[#0f172a] py-[10px] ${errors.balance ? "border-[#fca5a5] bg-[#fff5f5]" : !leaveCode ? "border-[#e2e8f0] bg-[#f1f5f9]" : "border-[#e2e8f0] bg-[#f8fafc]"}`}
                />
                {maxBalance !== undefined && leaveCode ? (
                  <Text className="mt-1 text-[11px] text-[#64748b]">Available balance: {maxBalance}</Text>
                ) : null}
                <ErrText msg={errors.balance} />

                {/* Remarks */}
                <Label text="Remarks" required={false} />
                <TextInput
                  value={remarks}
                  onChangeText={setRemarks}
                  placeholder="Optional remarks..."
                  placeholderTextColor="#9ca3af"
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  className="min-h-[96px] border border-[#e2e8f0] rounded-[6px] bg-[#f8fafc] px-[10px] py-[10px] text-[13px] text-[#0f172a]"
                />
              </View>

              {/* Error summary */}
              {hasErrors && (
                <View className="mt-3 bg-[#fff5f5] border border-[#fecaca] rounded-[10px] p-3">
                  <Text className="text-[12px] font-bold text-[#dc2626] mb-1">Please fix the errors above before submitting.</Text>
                  {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
                    <Text key={k} className="text-[11px] text-[#b91c1c] ml-[6px] mb-[2px]">• {v}</Text>
                  ))}
                </View>
              )}

              {/* Note */}
              <Text className="mt-5 text-[10px] text-[#64748b] text-center leading-[14px] px-3">
                Ensure all details are correct before submitting. Once submitted, the request will be sent for approval.
              </Text>

              {/* Submit */}
              <TouchableOpacity
                className={`mt-3 h-11 rounded-[6px] bg-[#13206b] items-center justify-center flex-row ${posting ? "opacity-70" : ""}`}
                onPress={handleSubmit}
                disabled={posting}
              >
                {posting ? (
                  <><ActivityIndicator size="small" color="#fff" className="mr-2" /><Text className="text-white text-[15px] font-bold">Submitting...</Text></>
                ) : (
                  <Text className="text-white text-[15px] font-bold">Submit Encashment Request</Text>
                )}
              </TouchableOpacity>

              {/* Cancel link */}
              <TouchableOpacity onPress={handleClose} className="items-center mt-[14px]">
                <Text className="text-[12px] text-[#64748b]">Cancel</Text>
              </TouchableOpacity>

            </View>
          </ScrollView>
        </View>
      </Modal>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

