"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PieChart, TableIcon, Download, RefreshCw, Edit } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import ESGChart from "./esg-chart"
import ESGTable from "./esg-table"
import { useUserStore, useEmailStore } from "@/store/data"
import { toast } from "@/components/ui/use-toast"
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import api from '@/lib/api'
import { useFileStateStore } from "@/store/fileState"

// Define the structure of your expected JSON report data
interface ESGReportCategory {
  Category: string;
  "Target/Goal": { text: string; page?: number | null };
  Achievement: { text: string; page?: number | null };
  Trend: string;
}

interface DetailedESGReportData {
  esg_analysis: ESGReportCategory[];
}

interface ESGPerformanceDashboardProps { }

// ========== NEW: PROGRESS TRACKING UTILITY ==========
class ProgressTracker {
  private progressCallback: (progress: number, stage: string) => void;
  private currentProgress: number = 0;
  private intervalId: NodeJS.Timeout | null = null;
  private stages = [
    { name: "Initializing analysis...", baseProgress: 0, duration: 2000 },
    { name: "Processing document content...", baseProgress: 15, duration: 8000 },
    { name: "Analyzing ESG metrics...", baseProgress: 35, duration: 10000 },
    { name: "Generating performance insights...", baseProgress: 60, duration: 8000 },
    { name: "Finalizing report...", baseProgress: 85, duration: 3000 },
    { name: "Complete!", baseProgress: 100, duration: 500 }
  ];
  private currentStageIndex: number = 0;
  private stageStartTime: number = 0;

  constructor(progressCallback: (progress: number, stage: string) => void) {
    this.progressCallback = progressCallback;
  }

  start() {
    this.currentProgress = 0;
    this.currentStageIndex = 0;
    this.stageStartTime = Date.now();
    this.updateProgress();
  }

  private updateProgress() {
    if (this.currentStageIndex >= this.stages.length) {
      this.stop();
      return;
    }

    const currentStage = this.stages[this.currentStageIndex];
    const elapsed = Date.now() - this.stageStartTime;
    const stageProgress = Math.min(elapsed / currentStage.duration, 1);

    // Calculate progress within current stage
    const nextStage = this.stages[this.currentStageIndex + 1];
    const stageRange = nextStage ? nextStage.baseProgress - currentStage.baseProgress : 0;
    this.currentProgress = currentStage.baseProgress + (stageProgress * stageRange);

    this.progressCallback(Math.min(this.currentProgress, 100), currentStage.name);

    // Move to next stage if current stage is complete
    if (stageProgress >= 1 && this.currentStageIndex < this.stages.length - 1) {
      this.currentStageIndex++;
      this.stageStartTime = Date.now();
    }

    this.intervalId = setTimeout(() => this.updateProgress(), 200);
  }

  // Jump to retry stage
  jumpToRetryStage(attempt: number, maxAttempts: number) {
    // Calculate progress based on retry attempt
    const retryProgress = 20 + (attempt - 1) * (60 / maxAttempts);
    this.currentProgress = Math.min(retryProgress, 80);
    this.progressCallback(
      this.currentProgress,
      `Checking report status... (Attempt ${attempt}/${maxAttempts})`
    );
  }

  // Complete the progress
  complete() {
    this.currentProgress = 100;
    this.progressCallback(100, "Report ready!");
    this.stop();
  }

  // Stop progress tracking
  stop() {
    if (this.intervalId) {
      clearTimeout(this.intervalId);
      this.intervalId = null;
    }
  }

  // Reset progress
  reset() {
    this.stop();
    this.currentProgress = 0;
    this.currentStageIndex = 0;
  }
}

// ========== ENHANCED: RETRY HELPER FUNCTION WITH PROGRESS ==========
const fetchReportWithRetry = async (
  payload: any,
  maxRetries: number = 6,
  api: any,
  toast: any,
  progressTracker: ProgressTracker
): Promise<any> => {
  // Start progress tracking
  progressTracker.start();

  // First, trigger the generation with the longest timeout
  try {
    console.log("[FRONTEND] Triggering report generation...");

    // Use the enhanced esgApi for initial generation (if available)
    // Otherwise fall back to regular api with extended timeout
    if (typeof window !== 'undefined' && (window as any).esgApi) {
      await (window as any).esgApi.generateReport(payload);
    } else {
      // Use regular API with extended timeout for initial request
      await api.post('/api/v1/esg/generate-detailed-report', payload, {
        timeout: 300000, // 5 minutes for initial generation
      });
    }

    toast({
      title: "Report Generation Started",
      description: "Generating detailed ESG report... This may take 3-5 minutes for complex documents.",
      variant: "default",
    });
  } catch (initError: any) {
    console.error("Failed to initiate report generation:", initError);

    // Handle timeout specifically - don't fail immediately
    if (initError.message.includes('timeout') ||
      initError.message.includes('ESG report generation is taking longer') ||
      initError.code === 'ECONNABORTED') {
      console.log("[FRONTEND] Initial request timed out, but generation may have started. Proceeding with status checks...");
      toast({
        title: "Generation Started",
        description: "Report generation has been initiated. Checking progress...",
        variant: "default",
      });
      // Don't throw error, continue with retry logic as background processing might have started
    } else {
      progressTracker.stop();
      throw initError;
    }
  }

  // Now retry fetching the result with longer delays
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Update progress for retry attempts
      progressTracker.jumpToRetryStage(attempt, maxRetries);

      // Progressive delays: 5s, 10s, 20s, 30s, 45s, 60s
      if (attempt > 1) {
        const delays = [5000, 10000, 20000, 30000, 45000, 60000];
        const delay = delays[Math.min(attempt - 2, delays.length - 1)];
        console.log(`[FRONTEND] Waiting ${delay}ms before attempt ${attempt}`);

        // Show delay message to user
        toast({
          title: "Still Processing",
          description: `Checking report status in ${Math.round(delay / 1000)} seconds... (${attempt}/${maxRetries})`,
          variant: "default",
        });

        await new Promise(resolve => setTimeout(resolve, delay));
      }

      console.log(`[FRONTEND] Status check attempt ${attempt} for report data...`);

      // Use shorter timeout for status checks
      const response = await api.post('/api/v1/esg/generate-detailed-report', {
        ...payload,
        regenerate: false // Try to get cached result
      }, {
        timeout: 60000 // 1 minute for status checks
      });

      // Check if we have valid data
      if (response.data && response.data.json_output) {
        console.log(`[FRONTEND] Report data received on attempt ${attempt}`);
        progressTracker.complete();

        toast({
          title: "Report Generated Successfully",
          description: `ESG report completed after ${attempt} status check${attempt > 1 ? 's' : ''}.`,
          variant: "default",
        });

        return response.data;
      } else {
        console.log(`[FRONTEND] Attempt ${attempt}: No data yet, retrying...`);

        if (attempt === maxRetries) {
          progressTracker.stop();
          toast({
            title: "Generation Taking Too Long",
            description: "Report generation is taking longer than expected. Please try again in a few minutes or contact support if this persists.",
            variant: "destructive",
          });
          throw new Error("Report generation timeout - no data received after maximum retries");
        } else {
          // Show intermediate progress message
          toast({
            title: "Still Generating",
            description: `Report generation in progress... Complex documents may take up to 10 minutes.`,
            variant: "default",
          });
        }
      }
    } catch (fetchError: any) {
      console.error(`[FRONTEND] Status check attempt ${attempt} failed:`, fetchError);

      // Handle timeout errors more gracefully
      if (fetchError.message.includes('timeout') ||
        fetchError.message.includes('ESG report generation is taking longer') ||
        fetchError.code === 'ECONNABORTED') {
        console.log(`[FRONTEND] Timeout on status check attempt ${attempt}, continuing...`);

        if (attempt === maxRetries) {
          progressTracker.stop();
          toast({
            title: "Processing Timeout",
            description: "The report generation is taking longer than expected. This may be due to document complexity or server load. Please try again later or contact support.",
            variant: "destructive",
          });
          throw new Error("Report generation timeout after all retries");
        }
        // Continue to next attempt for timeout errors
        continue;
      }

      // For non-timeout errors, be more specific
      if (fetchError.response?.status === 500) {
        if (attempt === maxRetries) {
          progressTracker.stop();
          toast({
            title: "Server Error",
            description: "There was a server error during report generation. Please try again or contact support.",
            variant: "destructive",
          });
          throw fetchError;
        }
        // Retry server errors with longer delay
        await new Promise(resolve => setTimeout(resolve, 10000)); // 10 second delay for server errors
        continue;
      }

      // For other errors, fail faster
      if (attempt >= Math.floor(maxRetries / 2)) { // Fail after half the attempts for non-timeout errors
        progressTracker.stop();
        toast({
          title: "Generation Failed",
          description: `Could not generate report: ${fetchError.message}. Please try again.`,
          variant: "destructive",
        });
        throw fetchError;
      }
    }
  }

  progressTracker.stop();
  throw new Error("Report generation failed after all retries");
};

export default function ESGPerformanceDashboard(props: ESGPerformanceDashboardProps) {
  const { email } = useEmailStore()
  const { user } = useUserStore()
  const { activeDocument: currentActiveDocument } = useFileStateStore()

  // State for the detailed report data fetched from the new endpoint
  const [detailedReportData, setDetailedReportData] = useState<DetailedESGReportData | null>(null)

  // States from your original component
  const [viewType, setViewType] = useState<"chart" | "table">("table")
  const [isLoading, setIsLoading] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [chartDimensions, setChartDimensions] = useState({ width: 0, height: 0 })
  const [error, setError] = useState<string | null>(null)
  const [isMounted, setIsMounted] = useState(false)
  const [lastFetchedDocument, setLastFetchedDocument] = useState<string | null>(null)

  // ========== NEW: PROGRESS STATES ==========
  const [generationProgress, setGenerationProgress] = useState(0)
  const [progressStage, setProgressStage] = useState("")
  const [showProgress, setShowProgress] = useState(false)

  const chartRef = useRef(null)
  const hiddenChartRef = useRef(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const hiddenContainerRef = useRef<HTMLDivElement>(null)
  const isFetchingDetailedReportRef = useRef(false)
  const progressTrackerRef = useRef<ProgressTracker | null>(null)

  // Initialize progress tracker
  useEffect(() => {
    progressTrackerRef.current = new ProgressTracker((progress, stage) => {
      setGenerationProgress(progress);
      setProgressStage(stage);
    });

    return () => {
      if (progressTrackerRef.current) {
        progressTrackerRef.current.stop();
      }
    };
  }, []);

  // Utility function to normalize data structure
  const normalizeESGData = (data: any): DetailedESGReportData | null => {
    if (!data) return null;

    // Helper to normalize a single row
    const normalizeRow = (row: any) => {
      // If already in new format, return as is
      if (row && typeof row["Target/Goal"] === 'object' && row["Target/Goal"] !== null && 'text' in row["Target/Goal"]) {
        return row;
      }
      // Otherwise, wrap as object
      return {
        ...row,
        "Target/Goal": { text: row["Target/Goal"] ?? '', page: null },
        Achievement: { text: row.Achievement ?? '', page: null },
      };
    };

    if (Array.isArray(data)) {
      return { esg_analysis: data.map(normalizeRow) };
    }

    if (data.esg_analysis && Array.isArray(data.esg_analysis)) {
      return { esg_analysis: data.esg_analysis.map(normalizeRow) };
    }

    if (typeof data === 'string') {
      try {
        const parsed = JSON.parse(data);
        return normalizeESGData(parsed);
      } catch (e) {
        return null;
      }
    }

    return null;
  };

  useEffect(() => {
    setIsMounted(true)
  }, [])

  // Update chart dimensions when container size changes
  useEffect(() => {
    if (viewType === "chart" && containerRef.current) {
      const updateDimensions = () => {
        const containerWidth = containerRef.current?.clientWidth || 800
        const containerHeight = Math.round(containerWidth * 0.75)
        const minHeight = 450
        const calculatedHeight = Math.max(containerHeight, minHeight)
        setChartDimensions({
          width: containerWidth,
          height: calculatedHeight
        })
      }
      updateDimensions()
      const resizeObserver = new ResizeObserver(updateDimensions)
      resizeObserver.observe(containerRef.current)
      return () => {
        if (containerRef.current) {
          resizeObserver.unobserve(containerRef.current)
        }
      }
    }
  }, [viewType, containerRef.current])

  // ========== ENHANCED: DATA FETCHING WITH PROGRESS ==========
  const fetchDetailedReport = useCallback(async (documentToFetch: string | null, forceRegenerate: boolean) => {
    if (isFetchingDetailedReportRef.current) {
      console.log("fetchDetailedReport already in progress for", documentToFetch, "Skipping.");
      return;
    }

    if (!documentToFetch || !email) {
      setDetailedReportData(null)
      setError(null)
      return;
    }

    isFetchingDetailedReportRef.current = true;
    setIsLoading(true)
    setShowProgress(true) // Show progress bar
    setError(null)
    setGenerationProgress(0)
    setProgressStage("Initializing...")

    if (documentToFetch !== lastFetchedDocument || forceRegenerate) {
      setDetailedReportData(null)
    }

    try {
      const payload = {
        filename: documentToFetch,
        email: email,
        userprompt: "",
        regenerate: forceRegenerate
      }

      let responseData;

      if (forceRegenerate) {
        // Use retry mechanism with progress for force regenerate
        responseData = await fetchReportWithRetry(payload, 5, api, toast, progressTrackerRef.current!);
      } else {
        // For non-regenerate, try once first, then use retry with progress if needed
        console.log("[FRONTEND ESGPerformanceDashboard] Attempting to fetch existing report...");
        try {
          setProgressStage("Checking for existing report...");
          setGenerationProgress(10);

          const response = await api.post('/api/v1/esg/generate-detailed-report', payload);
          if (response.data && response.data.json_output) {
            setProgressStage("Report found!");
            setGenerationProgress(100);
            responseData = response.data;
          } else {
            // No existing data, generate new one with progress
            console.log("[FRONTEND] No existing report found, generating new one...");
            responseData = await fetchReportWithRetry({ ...payload, regenerate: true }, 5, api, toast, progressTrackerRef.current!);
          }
        } catch (initialError) {
          // Fallback to generation with progress
          console.log("[FRONTEND] Initial fetch failed, trying generation...");
          responseData = await fetchReportWithRetry({ ...payload, regenerate: true }, 5, api, toast, progressTrackerRef.current!);
        }
      }

      if (responseData && responseData.json_output) {
        let parsedJsonOutput: DetailedESGReportData | null = null
        try {
          console.log("json_output received:", responseData.json_output);
          let parsed = responseData.json_output;
          if (typeof parsed === 'string') {
            try {
              parsed = JSON.parse(parsed);
            } catch (e) {
              setError("Failed to parse json_output string.");
              toast({ title: "Parsing Error", description: "Could not parse detailed report data (invalid JSON).", variant: "destructive" });
              return;
            }
          }

          // Handle various possible structures
          if (Array.isArray(parsed)) {
            parsedJsonOutput = { esg_analysis: parsed };
          } else if (parsed && Array.isArray(parsed.esg_analysis)) {
            parsedJsonOutput = parsed;
          } else if (parsed && parsed.data && Array.isArray(parsed.data.esg_analysis)) {
            // Sometimes backend may wrap in a 'data' property
            parsedJsonOutput = parsed.data;
          } else if (
            parsed && typeof parsed === 'object' &&
            (Object.keys(parsed).length === 0 || (parsed.status && !parsed.esg_analysis))
          ) {
            // Treat as 'no data yet' (status or empty object)
            setDetailedReportData(null);
            setLastFetchedDocument(documentToFetch);
            setShowProgress(false);
            return;
          } else {
            setError("Unexpected data structure in detailed report: " + JSON.stringify(parsed));
            toast({ title: "Data Error", description: "Received unexpected data structure for detailed report. See console for details.", variant: "destructive" });
            console.error("Unexpected data structure in detailed report:", parsed);
            return;
          }
        } catch (e) {
          console.error("Error parsing json_output:", e)
          setError("Failed to parse report data.")
          toast({ title: "Parsing Error", description: "Could not parse detailed report data.", variant: "destructive" })
          return
        }

        if (parsedJsonOutput && parsedJsonOutput.esg_analysis && Array.isArray(parsedJsonOutput.esg_analysis)) {
          setDetailedReportData(parsedJsonOutput)
          setLastFetchedDocument(documentToFetch)
          setGenerationProgress(100)
          setProgressStage("Report ready!")

          const message = responseData.cached ?
            `Cached detailed report for ${documentToFetch} loaded.` :
            `Detailed analysis for ${documentToFetch} has been generated successfully.`
          toast({ title: "ESG Report Ready", description: message, variant: "default" })

          // Hide progress after a short delay
          setTimeout(() => {
            setShowProgress(false)
          }, 2000)
        } else {
          setError("Unexpected data structure in detailed report.")
          toast({ title: "Data Error", description: "Received unexpected data structure for detailed report.", variant: "destructive" })
        }
      } else {
        setError("No detailed report data received after generation.")
        toast({ title: "ESG Report Error", description: "Failed to generate detailed analysis.", variant: "destructive" })
      }
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || err.message || "Unknown error fetching detailed report."
      setError(errorMessage)
      toast({ title: "Generation Error", description: `Could not generate detailed report: ${errorMessage}`, variant: "destructive" })
    } finally {
      setIsLoading(false)
      isFetchingDetailedReportRef.current = false;
      // Hide progress on error as well
      setTimeout(() => {
        setShowProgress(false)
      }, 1000)
    }
  }, [email, lastFetchedDocument, detailedReportData])

  useEffect(() => {
    if (isMounted && currentActiveDocument && email) {
      if (currentActiveDocument !== lastFetchedDocument || !detailedReportData) {
        fetchDetailedReport(currentActiveDocument, false)
      }
    } else if (isMounted) {
      setDetailedReportData(null)
      setError(null)
      setLastFetchedDocument(null)
      setShowProgress(false)
    }
  }, [isMounted, currentActiveDocument, email, fetchDetailedReport, detailedReportData, lastFetchedDocument])

  const handleForceRegenerateReport = () => {
    if (currentActiveDocument) {
      fetchDetailedReport(currentActiveDocument, true)
    } else {
      toast({ title: "Action Required", description: "Please select a document first.", variant: "default" })
    }
  }

  const handleExport = async () => {
    if (!detailedReportData || !detailedReportData.esg_analysis || detailedReportData.esg_analysis.length === 0) {
      toast({ title: "Export Error", description: "No data available to export", variant: "destructive" })
      return
    }
    setIsExporting(true)
    try {
      const fileNameBase = currentActiveDocument ? currentActiveDocument.replace(/\.[^/.]+$/, "") : "ESG_Report"
      const fullFileName = `${fileNameBase}_ESG_Analysis.pdf`
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      const title = currentActiveDocument ? `ESG Performance Report - ${currentActiveDocument}` : "ESG Performance Report"
      pdf.setFontSize(18)
      pdf.text(title, 14, 15)
      pdf.setFontSize(14)
      pdf.text("ESG Performance Data", 14, 25)

      // Updated header to include page numbers
      const exportData = detailedReportData.esg_analysis.filter(item =>
        item.Category && item["Target/Goal"] && item.Achievement && item.Trend
      )
      const rows = exportData.map(row => [
        row.Category?.trim() || '',
        row["Target/Goal"].text?.trim() || '',
        row["Target/Goal"].page != null ? row["Target/Goal"].page : '',
        row.Achievement.text?.trim() || '',
        row.Achievement.page != null ? row.Achievement.page : '',
        row.Trend?.trim() || ''
      ])

      autoTable(pdf, {
        head: [["Category", "Target/Goal", "Target/Goal Page", "Achievement", "Achievement Page", "Trend"]],
        body: rows,
        startY: 30,
        theme: 'grid',
        styles: { fontSize: 8 },
        headStyles: { fillColor: [51, 51, 51], textColor: [255, 255, 255] },
        didParseCell: function (data) {
          if (data.section === 'body') {
            try {
              const rowVal = data.row.raw as string[]
              if (!Array.isArray(rowVal) || rowVal.length < 6) return
              const trendValue = rowVal[5]
              if (typeof trendValue !== 'string') return
              const trend = trendValue.toUpperCase().trim()
              if (trend.includes('IMPROVED')) data.cell.styles.fillColor = [220, 255, 220]
              else if (trend.includes('STABLE')) data.cell.styles.fillColor = [255, 255, 220]
              else if (trend.includes('NEEDS ATTENTION')) data.cell.styles.fillColor = [255, 220, 220]
              else data.cell.styles.fillColor = [240, 240, 240]
            } catch (e) { console.error('Error in didParseCell:', e) }
          }
        }
      })

      if (viewType === 'chart' && chartRef.current && hiddenContainerRef.current) {
        const chartElement = hiddenContainerRef.current?.querySelector('.hidden-chart-container')
        if (chartElement) {
          pdf.addPage()
          pdf.setFontSize(14)
          pdf.text("ESG Performance Chart", 14, 15)
          const canvas = await html2canvas(chartElement as HTMLElement, { backgroundColor: '#ffffff', scale: 2, logging: false, useCORS: true, allowTaint: true })
          const imgData = canvas.toDataURL('image/png')
          const imgWidth = 260
          const imgHeight = (canvas.height * imgWidth) / canvas.width
          pdf.addImage(imgData, 'PNG', 14, 25, imgWidth, imgHeight)
        }
      }
      pdf.save(fullFileName)
      toast({ title: "Export Successful", description: `Report exported as ${fullFileName}`, variant: "default" })
    } catch (error) {
      console.error("Failed to export report:", error)
      toast({ title: "Export Error", description: `Failed to export: ${error instanceof Error ? error.message : "Unknown error"}`, variant: "destructive" })
    } finally {
      setIsExporting(false)
    }
  }

  const handleEditReport = () => setIsEditing(true);

  const handleCancelEdit = () => {
    setIsEditing(false);
    // Revert to the last fetched data
    if (currentActiveDocument && !isLoading) {
      fetchDetailedReport(currentActiveDocument, false);
    }
  };

  const handleSaveReport = async (updatedTableData: ESGReportCategory[]) => {
    if (!currentActiveDocument || !email) {
      toast({ title: "Error", description: "Missing document or user information for save.", variant: "destructive" })
      return
    }
    setIsLoading(true)
    try {
      const payload = {
        email: email,
        filename: currentActiveDocument,
        data: { esg_analysis: updatedTableData }
      }
      const response = await api.post(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1/esg/update`, payload)

      if (response.data && response.data.json_output) {
        let parsedUpdatedJson = typeof response.data.json_output === 'string' ? JSON.parse(response.data.json_output) : response.data.json_output
        if (Array.isArray(parsedUpdatedJson)) {
          parsedUpdatedJson = { esg_analysis: parsedUpdatedJson }
        }
        setDetailedReportData(parsedUpdatedJson)
        setIsEditing(false)
        toast({ title: "Success", description: "ESG report updated successfully", variant: "default" })
      } else {
        toast({ title: "Update Error", description: "Failed to save changes or server response was unexpected.", variant: "destructive" })
      }
    } catch (error) {
      console.error("Failed to update ESG data:", error)
      toast({ title: "Save Error", description: "Failed to update ESG report.", variant: "destructive" })
    } finally {
      setIsLoading(false)
    }
  }

  // ========== ENHANCED: MAIN CONTENT WITH PROGRESS DISPLAY ==========
  const mainContent = () => {
    if (isLoading && !detailedReportData) {
      return (
        <div className="flex flex-col justify-center items-center h-64 space-y-6">
          {showProgress && (
            <div className="w-full max-w-md space-y-4">
              <div className="text-center space-y-2">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
                <p className="text-sm font-medium text-muted-foreground">
                  Generating ESG Report
                </p>
                <p className="text-xs text-muted-foreground">
                  {progressStage}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Progress</span>
                  <span>{Math.round(generationProgress)}%</span>
                </div>
                <Progress
                  value={generationProgress}
                  className="w-full h-2"
                />
              </div>

              <p className="text-xs text-center text-muted-foreground">
                This may take up to 30 seconds for complex documents
              </p>
            </div>
          )}

          {!showProgress && (
            <div className="text-center space-y-2">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto"></div>
              <p className="text-sm text-muted-foreground">
                Loading...
              </p>
            </div>
          )}
        </div>
      )
    }

    // Show Generate Report button only if not loading and there was an error or no data after auto-fetch
    if (!isLoading && (!detailedReportData || !detailedReportData.esg_analysis || !Array.isArray(detailedReportData?.esg_analysis) || detailedReportData?.esg_analysis.length === 0)) {
      return (
        <div className="p-4 text-center text-muted-foreground space-y-4">
          <p>No detailed ESG report data available for {currentActiveDocument}.</p>
          <Button
            onClick={() => fetchDetailedReport(currentActiveDocument, true)}
            disabled={isLoading}
            className="mt-4"
          >
            Generate Report
          </Button>
        </div>
      )
    }

    return (
      <>
        {viewType === "chart" ? (
          <div className="chart-container" style={{ height: `${chartDimensions.height}px` }} ref={containerRef}>
            <ESGChart data={detailedReportData?.esg_analysis ?? []} ref={chartRef} />
          </div>
        ) : (
          <ESGTable
            data={detailedReportData?.esg_analysis ?? []}
            isEditing={isEditing}
            onSave={handleSaveReport}
            onCancel={handleCancelEdit}
            email={email ?? undefined}
            filename={currentActiveDocument ?? undefined}
          />
        )}
        {viewType === 'chart' && (
          <div ref={hiddenContainerRef} style={{ position: 'absolute', left: '-9999px', top: '-9999px', width: `${chartDimensions.width}px`, height: `${chartDimensions.height}px`, overflow: 'hidden' }}>
            <div className="hidden-chart-container" style={{ width: '100%', height: '100%' }}>
              <ESGChart data={detailedReportData?.esg_analysis ?? []} ref={hiddenChartRef} />
            </div>
          </div>
        )}
      </>
    )
  }

  if (!isMounted) return null

  if (!currentActiveDocument) {
    return <div className="p-4 text-center text-muted-foreground">Please select a document to view its ESG report.</div>
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
          <div>
            <CardTitle>ESG Performance Dashboard</CardTitle>
            <CardDescription>
              Comprehensive analysis of ESG performance across all parameters
              {currentActiveDocument && (
                <span className="ml-1 font-medium">
                  for <span className="text-primary">{currentActiveDocument}</span>
                </span>
              )}
            </CardDescription>
          </div>
          <div className="flex items-center space-x-2">
            <Tabs value={viewType} onValueChange={(v) => setViewType(v as "chart" | "table")} className="w-auto sm:w-[200px]">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="chart"><PieChart className="h-4 w-4 sm:mr-2" /> <span className="hidden sm:inline">Chart</span></TabsTrigger>
                <TabsTrigger value="table"><TableIcon className="h-4 w-4 sm:mr-2" /> <span className="hidden sm:inline">Table</span></TabsTrigger>
              </TabsList>
            </Tabs>

            {viewType === "table" && !isEditing && (
              <Button variant="outline" size="sm" onClick={handleEditReport} disabled={isLoading || !currentActiveDocument || !detailedReportData} className="whitespace-nowrap">
                <Edit className="h-4 w-4 mr-2" /> Edit Report
              </Button>
            )}

            <Button variant="outline" size="sm" onClick={handleForceRegenerateReport} disabled={isLoading || !currentActiveDocument || isEditing} className="whitespace-nowrap">
              {isLoading && !isEditing ? (
                <><div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent"></div> Generating...</>
              ) : (
                <><RefreshCw className="h-4 w-4 mr-2" /> Regenerate</>
              )}
            </Button>

            <Button variant="outline" size="icon" onClick={handleExport} disabled={isExporting || isEditing || !currentActiveDocument || !detailedReportData} title="Export Report">
              {isExporting ? <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></div> : <Download className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent ref={viewType === 'chart' ? containerRef : null}>
        {mainContent()}
      </CardContent>
    </Card>
  )
}