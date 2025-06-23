"use client"
import { useUserStore } from "@/store/data"
import ESGPerformanceDashboard from "./esg-performance-dashboard"

interface AnalysisOutputProps {
  showFullReport?: boolean

}


export default function AnalysisOutput({ showFullReport = true }: AnalysisOutputProps) {
  const { user } = useUserStore()

  return (
    <div className="space-y-6">
      <ESGPerformanceDashboard jsonData={user} />
    </div>
  )
}
