import React, { useEffect, useMemo, useRef, useState } from "react"
import { Pressable, Text, TextInput, View } from "react-native"
import EncashmentFormPopup from "./encashment-form-popup"

export type EncashmentTabKey = "all" | "pending" | "failed" | "approved" | "rejected" | "cancelled"

const TABS: { key: EncashmentTabKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "failed", label: "Failed" },
  { key: "approved", label: "Approval" },
  { key: "rejected", label: "Reject" },
  { key: "cancelled", label: "Cancel" },
]

const SEARCH_FIELDS = [
  { value: "employeeID", label: "Employee ID" },
  { value: "leaveCode", label: "Leave Code" },
  { value: "appliedDate", label: "Applied Date" },
  { value: "remarks", label: "Remarks" },
  { value: "uploadedBy", label: "Applied By" },
]

interface Props {
  activeTab: EncashmentTabKey
  onTabChange: (tab: EncashmentTabKey) => void
  onApply: (opts: { field: string; value: string }) => void
  otRefetch: () => void
  hideApplicationsTab?: boolean
  hideApplyButton?: boolean
  onActionSuccess?: () => void
}

export default function EncashmentFilters({ activeTab, onTabChange, onApply, otRefetch, hideApplicationsTab = false, hideApplyButton = false, onActionSuccess }: Props) {
  const [field, setField] = useState("employeeID")
  const [value, setValue] = useState("")
  const [isPopupOpen, setIsPopupOpen] = useState(false)
  const [showFieldPicker, setShowFieldPicker] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const visibleTabs = useMemo(() =>
    hideApplicationsTab ? TABS.filter(t => t.key !== "all") : TABS,
    [hideApplicationsTab]
  )

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => { onApply({ field, value: value.trim() }) }, 350)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [field, value])

  const fieldLabel = useMemo(() => SEARCH_FIELDS.find(f => f.value === field)?.label || "Field", [field])

  return (
    <View>
      {/* Tabs */}
      <View className="flex-row flex-wrap gap-[6px] mb-[10px]">
        {visibleTabs.map(t => {
          const active = activeTab === t.key
          return (
            <Pressable
              key={t.key}
              onPress={() => onTabChange(t.key)}
              className={`px-[14px] py-[6px] rounded-[20px] border ${active ? "bg-[#059669] border-[#059669]" : "bg-[#f1f5f9] border-[#e2e8f0]"}`}
            >
              <Text className={`text-[13px] font-semibold ${active ? "text-white" : "text-[#64748b]"}`}>{t.label}</Text>
            </Pressable>
          )
        })}
      </View>

      {/* Search + Apply */}
      <View className="flex-row items-center gap-2">
        <Pressable
          onPress={() => setShowFieldPicker(v => !v)}
          className="flex-row items-center bg-white border border-[#e2e8f0] rounded-[10px] px-[10px] py-2 gap-1"
        >
          <Text className="text-[12px] text-[#374151] font-medium">{fieldLabel}</Text>
          <Text className="text-[10px] text-[#9ca3af]">▼</Text>
        </Pressable>

        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder={`Search by ${fieldLabel.toLowerCase()}...`}
          placeholderTextColor="#9ca3af"
          className="flex-1 bg-white border border-[#e2e8f0] rounded-[10px] px-3 py-2 text-[13px] text-[#111827]"
        />

        {!hideApplyButton && (
          <Pressable
            onPress={() => setIsPopupOpen(true)}
            className="bg-[#059669] px-4 py-2 rounded-[10px]"
          >
            <Text className="text-[13px] font-semibold text-white">Apply</Text>
          </Pressable>
        )}
      </View>

      {/* Field picker dropdown */}
      {showFieldPicker && (
        <View className="bg-white border border-[#e2e8f0] rounded-[10px] mt-1 overflow-hidden z-10">
          {SEARCH_FIELDS.map(f => (
            <Pressable
              key={f.value}
              onPress={() => { setField(f.value); setShowFieldPicker(false) }}
              className={`px-[14px] py-[10px] border-b border-[#f1f5f9] ${field === f.value ? "bg-[#f0fdf4]" : ""} active:bg-[#f0fdf4]`}
            >
              <Text className={`text-[13px] ${field === f.value ? "text-[#059669] font-semibold" : "text-[#374151]"}`}>{f.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <EncashmentFormPopup
        isOpen={isPopupOpen}
        onClose={() => setIsPopupOpen(false)}
        onSubmit={() => { otRefetch(); onActionSuccess?.(); setIsPopupOpen(false) }}
      />
    </View>
  )
}
