import { useRouter } from "expo-router"
import React from "react"
import NewTimeAwayFormModal from "./NewTimeAwayFormModal"

export default function LeaveFormPage() {
  const router = useRouter()

  return (
    <NewTimeAwayFormModal
      isOpen={true}
      onClose={() => router.back()}
      onSuccess={() => router.back()}
    />
  )
}
