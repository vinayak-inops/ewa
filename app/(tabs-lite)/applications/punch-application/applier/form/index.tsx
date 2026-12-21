import { useRouter } from "expo-router"
import React from "react"
import PunchFormPopup from "./punch-form-popup"

export default function PunchFormPage() {
  const router = useRouter()

  return (
    <PunchFormPopup
      onClose={() => router.back()}
      prefillEmployeeId=""
      prefillDate=""
      onSuccess={() => router.back()}
    />
  )
}
