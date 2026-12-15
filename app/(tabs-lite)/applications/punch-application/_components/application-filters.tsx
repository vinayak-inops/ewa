import { Filter, RefreshCw, Search, X } from "lucide-react-native"
import React, { useEffect, useRef, useState } from "react"
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native"
import PunchFormPopup from "./punch-form-popup"

export type TabKey = "applications" | "pending" | "failed" | "approved" | "cancelled" | "rejected"

const TABS: { key: TabKey; label: string }[] = [
  { key: "applications", label: "Applications" },
  { key: "pending",      label: "Pending"       },
  { key: "failed",       label: "Failed"        },
  { key: "approved",     label: "Approved"      },
  { key: "cancelled",    label: "Cancel"        },
  { key: "rejected",     label: "Reject"        },
]

const SEARCH_FIELDS = [
  { value: "employeeID",    label: "Employee ID" },
  { value: "attendanceDate",label: "Att. Date"   },
  { value: "remarks",       label: "Remarks"     },
  { value: "uploadedBy",    label: "Applied By"  },
]

interface ApplicationFiltersProps {
  activeTab: TabKey
  onTabChange: (tab: TabKey) => void
  onApply: (params: { field: string; value: string }) => void
  otRefetch?: () => void
  hideApplicationsTab?: boolean
  hideApplyButton?: boolean
  onActionSuccess?: () => void
}

export default function ApplicationFilters({
  activeTab,
  onTabChange,
  onApply,
  otRefetch,
  hideApplicationsTab = false,
  hideApplyButton = false,
  onActionSuccess,
}: ApplicationFiltersProps) {
  const [searchField, setSearchField] = useState("employeeID")
  const [searchValue, setSearchValue] = useState("")
  const [showFieldPicker, setShowFieldPicker] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [prefillEmployee, setPrefillEmployee] = useState("")
  const [prefillDate, setPrefillDate] = useState("")
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const visibleTabs = hideApplicationsTab
    ? TABS.filter(t => t.key !== "applications")
    : TABS

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      onApply({ field: searchField, value: searchValue.trim() })
    }, 350)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [searchField, searchValue])

  const handleApply = () => {
    const clean = searchValue.trim()
    onApply({ field: searchField, value: clean })
    setPrefillEmployee(searchField === "employeeID" ? clean : "")
    setPrefillDate(searchField === "attendanceDate" ? clean : "")
    setIsFormOpen(true)
  }

  return (
    <View className="gap-2 mb-3">
      {/* Tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-1.5 py-1">
          {visibleTabs.map(tab => {
            const active = activeTab === tab.key
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => onTabChange(tab.key)}
                className={`h-8 px-3 rounded-2xl items-center justify-center border ${
                  active ? "bg-blue-600 border-blue-600" : "bg-white border-gray-200"
                }`}
              >
                <Text className={`text-xs font-medium ${active ? "text-white" : "text-gray-500"}`}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </ScrollView>

      {/* Search row */}
      <View className="flex-row gap-2 items-center">
        {/* Field picker */}
        <TouchableOpacity
          onPress={() => setShowFieldPicker(v => !v)}
          className="flex-row items-center gap-1.5 h-9 px-3 bg-white border border-gray-200 rounded-lg"
        >
          <Filter size={13} color="#6b7280" />
          <Text className="text-xs text-gray-700 font-medium">
            {SEARCH_FIELDS.find(f => f.value === searchField)?.label ?? "Field"}
          </Text>
        </TouchableOpacity>

        {/* Search input */}
        <View className="flex-1 flex-row items-center h-9 bg-white border border-gray-200 rounded-lg px-3 gap-2">
          <Search size={13} color="#9ca3af" />
          <TextInput
            value={searchValue}
            onChangeText={setSearchValue}
            placeholder={`Search by ${SEARCH_FIELDS.find(f => f.value === searchField)?.label.toLowerCase()}...`}
            placeholderTextColor="#9ca3af"
            returnKeyType="search"
            className="flex-1 text-[13px] text-gray-900"
          />
          {searchValue.length > 0 && (
            <TouchableOpacity
              onPress={() => { setSearchValue(""); onApply({ field: searchField, value: "" }) }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X size={13} color="#9ca3af" />
            </TouchableOpacity>
          )}
        </View>

        {/* Refresh */}
        {otRefetch && (
          <TouchableOpacity
            onPress={() => { onApply({ field: searchField, value: searchValue.trim() }); otRefetch() }}
            className="w-9 h-9 bg-white border border-gray-200 rounded-lg items-center justify-center"
          >
            <RefreshCw size={14} color="#6b7280" />
          </TouchableOpacity>
        )}

        {/* Apply = open new punch form */}
        {!hideApplyButton && (
          <TouchableOpacity
            onPress={handleApply}
            className="h-9 px-4 bg-blue-600 rounded-lg items-center justify-center"
          >
            <Text className="text-xs text-white font-semibold">Apply</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Field picker dropdown */}
      {showFieldPicker && (
        <View className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {SEARCH_FIELDS.map(f => (
            <TouchableOpacity
              key={f.value}
              onPress={() => { setSearchField(f.value); setShowFieldPicker(false) }}
              className={`px-4 py-2.5 border-b border-gray-50 ${searchField === f.value ? "bg-blue-50" : "bg-white"}`}
            >
              <Text className={`text-[13px] ${searchField === f.value ? "text-blue-700 font-semibold" : "text-gray-700 font-normal"}`}>
                {f.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* New punch application form */}
      <Modal visible={isFormOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setIsFormOpen(false)}>
        <PunchFormPopup
          onClose={() => setIsFormOpen(false)}
          prefillEmployeeId={prefillEmployee}
          prefillDate={prefillDate}
          onSuccess={() => {
            setIsFormOpen(false)
            onActionSuccess?.()
            otRefetch?.()
          }}
        />
      </Modal>
    </View>
  )
}
