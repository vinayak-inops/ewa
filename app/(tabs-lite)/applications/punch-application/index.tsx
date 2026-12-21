import { Redirect } from "expo-router"

export default function PunchApplicationIndex() {
  return <Redirect href={"/(tabs-lite)/applications/punch-application/applier" as any} />
}
