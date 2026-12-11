import { Filter, RefreshCw, Search } from "lucide-react-native"
import React, { useEffect, useRef, useState } from "react"
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native"
import CompoffFormPopup from "./compoff-form-popup"

export type CompoffTabKey = "all" | "pending" | "failed" | "approved" | "rejected" | "cancelled"

const TABS: { key: CompoffTabKey; label: string }[] = [
  { key: "all",       label: "All"       },
  { key: "pending",   label: "Pending"   },
  { key: "failed",    label: "Failed"    },
  { key: "approved",  label: "Approved"  },
  { key: "rejected",  label: "Rejected"  },
  { key: "cancelled", label: "Cancelled" },
]

const SEARCH_FIELDS = [
  { value: "employeeID",    label: "Employee ID"   },
  { value: "fromDate",      label: "From Date"     },
  { value: "toDate",        label: "To Date"       },
  { value: "remarks",       label: "Remarks"       },
  { value: "workflowState", label: "Status"        },
]

interface CompoffFiltersProps {
  activeTab: CompoffTabKey
  onTabChange: (tab: CompoffTabKey) => void
  onApply: (params: { field: string; value: string }) => void
  otRefetch?: () => void
  hideApplicationsTab?: boolean
  hideApplyButton?: boolean
  onActionSuccess?: () => void
}

export default function CompoffFilters({
  activeTab, onTabChange, onApply, otRefetch,
  hideApplicationsTab = false, hideApplyButton = false, onActionSuccess,
}: CompoffFiltersProps) {
  const [searchField, setSearchField] = useState("employeeID")
  const [searchValue, setSearchValue] = useState("")
  const [showFieldPicker, setShowFieldPicker] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const visibleTabs = hideApplicationsTab ? TABS.filter(t => t.key !== "all") : TABS

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      onApply({ field: searchField, value: searchValue.trim() })
    }, 350)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [searchField, searchValue])

  return (
    <View className="gap-2 mb-3">
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-[6px] py-1">
          {visibleTabs.map(tab => {
            const active = activeTab === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => onTabChange(tab.key)}
                className={`px-3 h-8 rounded-2xl items-center justify-center border ${active ? 'bg-[#0d9488] border-[#0d9488]' : 'bg-white border-[#e5e7eb]'}`}
              >
                <Text className={`text-xs font-medium ${active ? 'text-white' : 'text-[#4b5563]'}`}>{tab.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>

      <View className="flex-row gap-2 items-center">
        <TouchableOpacity
          onPress={() => setShowFieldPicker(v => !v)}
          className="flex-row items-center gap-[6px] h-9 px-3 bg-white border border-[#e5e7eb] rounded-lg"
        >
          <Filter size={13} color="#6b7280" />
          <Text className="text-xs text-[#374151] font-medium">
            {SEARCH_FIELDS.find(f => f.value === searchField)?.label ?? "Field"}
          </Text>
        </TouchableOpacity>

        <View className="flex-1 flex-row items-center h-9 bg-white border border-[#e5e7eb] rounded-lg px-3 gap-2">
          <Search size={13} color="#9ca3af" />
          <TextInput
            value={searchValue} onChangeText={setSearchValue}
            placeholder={`Search by ${SEARCH_FIELDS.find(f => f.value === searchField)?.label.toLowerCase()}...`}
            placeholderTextColor="#9ca3af" returnKeyType="search"
            className="flex-1 text-[13px] text-[#111827]"
          />
          {searchValue.length > 0 && (
            <TouchableOpacity onPress={() => { setSearchValue(""); onApply({ field: searchField, value: "" }) }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text className="text-xs text-[#9ca3af]">✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {otRefetch && (
          <TouchableOpacity
            onPress={() => { onApply({ field: searchField, value: searchValue.trim() }); otRefetch() }}
            className="w-9 h-9 bg-white border border-[#e5e7eb] rounded-lg items-center justify-center"
          >
            <RefreshCw size={14} color="#6b7280" />
          </TouchableOpacity>
        )}

        {!hideApplyButton && (
          <TouchableOpacity
            onPress={() => { onApply({ field: searchField, value: searchValue.trim() }); setIsFormOpen(true) }}
            className="h-9 px-[14px] bg-[#0d9488] rounded-lg items-center justify-center"
          >
            <Text className="text-xs text-white font-semibold">New Request</Text>
          </TouchableOpacity>
        )}
      </View>

      {showFieldPicker && (
        <View className="bg-white border border-[#e5e7eb] rounded-[10px] overflow-hidden">
          {SEARCH_FIELDS.map(f => (
            <TouchableOpacity
              key={f.value}
              onPress={() => { setSearchField(f.value); setShowFieldPicker(false) }}
              className={`px-4 py-[10px] border-b border-[#f9fafb] ${searchField === f.value ? 'bg-[#f0fdfa]' : 'bg-white'}`}
            >
              <Text className={`text-[13px] ${searchField === f.value ? 'text-[#0d9488] font-semibold' : 'text-[#374151] font-normal'}`}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <Modal visible={isFormOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIsFormOpen(false)}>
        <CompoffFormPopup
          onClose={() => setIsFormOpen(false)}
          onSuccess={() => { setIsFormOpen(false); onActionSuccess?.(); otRefetch?.() }}
        />
      </Modal>
    </View>
  )
}
