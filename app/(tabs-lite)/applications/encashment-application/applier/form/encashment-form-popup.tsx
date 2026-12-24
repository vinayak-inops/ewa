import { useGetRequest } from "@/hooks/api/useGetRequest"
import { usePostRequest } from "@/hooks/api/usePostRequest"
import { useSelectedEmployeeId } from "@/hooks/selected-employee"
import { RootState } from "@/store"
import { Ionicons } from "@expo/vector-icons"
import { Check, ChevronDown, X } from "lucide-react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import { useSelector } from "react-redux"
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native"
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context"
import EncashmentSubmitSuccess from "../../_components/encashment-submit-success"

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
    <Text className="text-[12px] font-semibold text-[#4b5568] mb-1.5">
      {text}{required && <Text className="text-[#c53030]"> *</Text>}
    </Text>
  )
}

function ErrText({ msg }: { msg?: string }) {
  if (!msg) return null
  return <Text className="mt-1 text-[11px] text-red-700">{msg}</Text>
}

function InputRow({ icon, children, error, filled, disabled }: {
  icon: React.ReactNode; children: React.ReactNode; error?: boolean; filled?: boolean; disabled?: boolean
}) {
  const tone = error ? "border-red-300 bg-red-50"
    : filled ? "border-[#bfe0cc] bg-[#f4faf6]"
    : disabled ? "border-[#eceff4] bg-[#f6f7fa]"
    : "border-[#e1e5ee] bg-[#f9fafc]"
  return (
    <View className={`flex-row items-center gap-2.5 border rounded-xl pl-2 pr-3 h-11 ${tone}`}>
      <View className={`w-7 h-7 rounded-md items-center justify-center ${filled ? "bg-[#dff0e6]" : "bg-[#eef1f6]"}`}>{icon}</View>
      {children}
    </View>
  )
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
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 bg-slate-900/50 justify-end">
        <Pressable className="flex-1" onPress={onClose} />
        <View className="bg-white rounded-t-3xl max-h-[75%]" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
          <View className="w-9 h-1 rounded-sm bg-slate-200 self-center mt-2.5" />
          <View className="flex-row items-center justify-between px-5 pt-3.5 pb-3">
            <View className="flex-1">
              <Text className="text-[17px] font-bold text-[#1b2333]">Select leave code</Text>
              {!loading && <Text className="text-[12px] text-[#7a8499] mt-0.5">{options.length} {options.length === 1 ? "option" : "options"} available</Text>}
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <View className="w-8 h-8 rounded-full bg-slate-100 items-center justify-center">
                <X size={14} color="#64748b" />
              </View>
            </TouchableOpacity>
          </View>
          {loading ? (
            <View className="py-10 items-center">
              <ActivityIndicator color="#1f6b3f" />
              <Text className="text-xs text-slate-400 mt-2">Loading leave balances...</Text>
            </View>
          ) : options.length === 0 ? (
            <View className="py-10 items-center">
              <Text className="text-[13px] text-slate-400">No leave balances available</Text>
            </View>
          ) : (
            <FlatList
              data={options}
              keyExtractor={(item) => item.leaveCode}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}
              ItemSeparatorComponent={() => <View className="h-px bg-[#f0f2f5] ml-1" />}
              renderItem={({ item }) => {
                const sel = item.leaveCode === selected
                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    className={`flex-row items-center gap-3 px-3 py-3 rounded-xl ${sel ? "bg-[#e8f3ec]" : ""}`}
                    onPress={() => { onSelect(item); onClose() }}
                  >
                    <View className={`w-5 h-5 rounded-full border-2 items-center justify-center ${sel ? "border-[#1f6b3f] bg-[#1f6b3f]" : "border-[#cfd5e0]"}`}>
                      {sel && <Check size={11} color="#fff" />}
                    </View>
                    <View className="flex-1">
                      <Text className={`text-[14px] ${sel ? "font-bold text-[#1f6b3f]" : "font-medium text-[#1b2333]"}`} numberOfLines={1}>
                        {item.leaveCode} — {item.leaveTitle}
                      </Text>
                      <Text className="text-[11px] text-[#7a8499] mt-0.5">Balance {item.balance} · Encashable {item.encashable}</Text>
                    </View>
                  </TouchableOpacity>
                )
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function EncashmentFormPopup({ isOpen, onClose, onSubmit }: Props) {
  const insets = useSafeAreaInsets()
  const ownId = useSelector((s: RootState) => s.role.employeeId) ?? ""   // logged-in user
  const employeeId = useSelectedEmployeeId()                              // employee the encashment is for
  const tenantCode = useSelector((s: RootState) => s.role.org) ?? ""

  const { data: profile } = useGetRequest<Record<string, any>>({
    url: "employeeDetails/profile",
    method: "POST",
    attendance: false,
    data: { employeeID: employeeId, tenantCode, organizationCode: tenantCode, isActive: true },
    enabled: !!(tenantCode && employeeId),
    onSuccess: () => {},
    onError: () => {},
  })
  const empName     = [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ")
  const empLocation = profile?.deployment?.location?.locationName || ""
  const empInitials = (empName || employeeId).split(" ").filter(Boolean).slice(0, 2).map((w: string) => w[0]).join("").toUpperCase()

  const [leaveCode, setLeaveCode] = useState("")
  const [balance, setBalance] = useState("")
  const [remarks, setRemarks] = useState("")
  const [leaveCodeOptions, setLeaveCodeOptions] = useState<LeaveOption[]>([])
  const [showLeavePicker, setShowLeavePicker] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successData, setSuccessData] = useState<{ employeeID: string; leaveCode: string; balance: string } | null>(null)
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
    // IST = UTC + 5:30 via UTC getters (parsing toLocaleString output gives NaN on Hermes)
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
    const yy = ist.getUTCFullYear(), mo = pad(ist.getUTCMonth() + 1), dd = pad(ist.getUTCDate())
    const hh = pad(ist.getUTCHours()), mi = pad(ist.getUTCMinutes()), ss = pad(ist.getUTCSeconds())
    const ms = String(ist.getUTCMilliseconds()).padStart(3, "0")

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
        uploadedBy: ownId,
        createdBy: ownId,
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
    return (
      <Modal visible={isOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
        <EncashmentSubmitSuccess
          variant="success"
          rows={[
            { label: "Employee ID", value: successData?.employeeID || "—" },
            { label: "Leave Code",  value: successData?.leaveCode  || "—" },
            { label: "Balance",     value: successData?.balance    || "—" },
          ]}
          onDone={() => { setShowSuccess(false); onSubmit(); handleClose() }}
        />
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
      <View className="flex-1 bg-[#f3f5f9]">
        {/* Header */}
        <View className="bg-[#14213a] flex-row items-center gap-3 px-4 pt-4 pb-5">
          <Pressable onPress={handleClose} hitSlop={8} className="w-7 h-7 items-center justify-center">
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </Pressable>
          <View className="flex-1">
            <Text className="text-[17px] font-bold text-white">New Encashment Request</Text>
            <Text className="text-[11px] text-[#aab4c8] mt-0.5">Leave encashment</Text>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 140 + insets.bottom }}
        >
          {/* Employee card */}
          <View className="bg-white rounded-2xl border border-[#e7eaf0] p-3.5 flex-row items-center gap-3"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            <View className="w-10 h-10 rounded-full bg-[#e8f3ec] items-center justify-center">
              <Text className="text-[#1f6b3f] font-bold text-[13px]">{empInitials}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-bold text-[#1b2333]" numberOfLines={1}>{empName || employeeId || "Loading..."}</Text>
              <Text className="text-xs text-[#7a8499] mt-px" numberOfLines={1}>
                Employee ID {employeeId}{empLocation ? ` · ${empLocation}` : ""}
              </Text>
            </View>
            <View className="flex-row items-center gap-1 border border-[#e7eaf0] rounded-2xl px-2 py-1">
              <Ionicons name="lock-closed-outline" size={11} color="#7a8499" />
              <Text className="text-[11px] font-medium text-[#7a8499]">Auto</Text>
            </View>
          </View>

          {/* Encashment details */}
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Encashment details</Text>
          <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>

            {/* Leave code */}
            <View className="mb-3.5">
              <Label text="Leave code" />
              <TouchableOpacity activeOpacity={0.75} onPress={() => setShowLeavePicker(true)}>
                <InputRow icon={<Ionicons name="layers-outline" size={16} color="#1f6b3f" />} error={!!errors.leaveCode} filled={!!selectedLeaveOpt}>
                  <Text className={`flex-1 text-[13px] font-semibold ${leaveCode ? "text-[#1b2333]" : "text-gray-400"}`} numberOfLines={1}>
                    {selectedLeaveOpt
                      ? `${selectedLeaveOpt.leaveCode} — ${selectedLeaveOpt.leaveTitle}`
                      : loadingLeaveBalances ? "Loading..." : "Select leave code"}
                  </Text>
                  {loadingLeaveBalances
                    ? <ActivityIndicator size="small" color="#14213a" />
                    : <ChevronDown size={14} color="#9ca3af" />}
                </InputRow>
              </TouchableOpacity>
              <ErrText msg={errors.leaveCode} />
            </View>

            {/* Balance */}
            <View>
              <Label text="Balance (days)" />
              <InputRow
                icon={<Ionicons name="calculator-outline" size={16} color={leaveCode ? "#1f6b3f" : "#c8cdd8"} />}
                error={!!errors.balance}
                filled={!!balance && !errors.balance}
                disabled={!leaveCode}
              >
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
                  className="flex-1 text-[13px] font-semibold text-[#1b2333] p-0"
                />
              </InputRow>
              {maxBalance !== undefined && leaveCode ? (
                <Text className="mt-1 text-[11px] text-[#7a8499]">Available balance: {maxBalance}</Text>
              ) : null}
              <ErrText msg={errors.balance} />
            </View>
          </View>

          {/* Remarks */}
          <Text className="text-[11px] font-bold tracking-[0.6px] text-[#7a8499] uppercase mt-5 mb-2.5">Remarks</Text>
          <View className="bg-white border border-[#e7eaf0] rounded-2xl p-3.5"
            style={{ shadowColor: "#14213a", shadowOpacity: 0.05, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }}>
            <Label text="Remarks (optional)" required={false} />
            <TextInput
              value={remarks}
              onChangeText={setRemarks}
              placeholder="Optional remarks..."
              placeholderTextColor="#9ca3af"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              className="min-h-[96px] border border-[#e1e5ee] bg-[#f9fafc] rounded-xl px-3 py-3 text-[13px] text-[#1b2333]"
            />
          </View>

          {/* Error summary */}
          {hasErrors && (
            <View className="mt-4 bg-red-50 border border-red-200 rounded-[10px] p-3">
              <Text className="text-xs font-bold text-red-700 mb-1">Please fix the errors above before submitting.</Text>
              {Object.entries(errors).filter(([, v]) => Boolean(v)).map(([k, v]) => (
                <Text key={k} className="text-[11px] text-red-700 ml-1.5">• {v}</Text>
              ))}
            </View>
          )}

          <Text className="mt-4 mb-4 text-[11px] text-[#7a8499] text-center leading-[14px] px-3">
            Ensure all details are correct before submitting. Once submitted, the request will be sent for approval.
          </Text>
        </ScrollView>

        {/* Fixed footer */}
        <View className="absolute bottom-0 left-0 right-0 bg-white border-t border-[#e7eaf0]" style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={posting}
            className="flex-row items-center justify-center gap-2 bg-[#1f6b3f] rounded-[14px] py-[15px] mx-4 mt-3"
            style={{ shadowColor: "#1f6b3f", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6, opacity: posting ? 0.7 : 1 }}
          >
            {posting
              ? <><ActivityIndicator size="small" color="#fff" /><Text className="text-[15px] font-bold text-white ml-2">Submitting…</Text></>
              : <Text className="text-[15px] font-bold text-white tracking-[0.2px]">Submit Encashment Request</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={handleClose} className="items-center py-2.5">
            <Text className="text-sm text-[#7a8499]">Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
      </Modal>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

