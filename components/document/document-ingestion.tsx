"use client"
import { useState, useRef, useEffect } from "react"
import type React from "react"
import axios from "axios";
import { RefreshCw, FileText } from "lucide-react"
import { PaperclipIcon, SendIcon, Mic, Plus, MessageSquare, Trash2, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import ESGPerformanceDashboard from "@/components/analysis/esg-performance-dashboard"
import { useUserStore, useEmailStore } from "@/store/data";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useFileStateStore } from "@/store/fileState";

import { SourceInformation } from "@/components/document/SourceInformation";
import { useToast } from "@/hooks/use-toast";
import api from '@/lib/api';

interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  attachments?: string[]
  citations?: string[]
}

interface GenerateTitleResponse {
  title: string;
}

interface ChatSession {
  id: string
  title: string
  lastMessage: Date
}

function extractDocumentContent(documentStr: string): string {
  // Skip extraction if it's not a Document object
  if (!documentStr.includes('Document(page_content=')) {
    return documentStr;
  }

  try {
    // Try to extract the page_content using a more comprehensive regex pattern
    // This pattern tries to capture everything between page_content=' and the next ', Document or end of string
    const contentMatch = documentStr.match(/page_content='([\s\S]+?)(?:',\s*metadata=|\s*',\s*Document|'$)/);

    if (contentMatch && contentMatch[1]) {
      // Clean up the content
      let content = contentMatch[1];

      // Replace escaped newlines with actual spaces
      content = content.replace(/\\n/g, ' ');

      // Replace multiple spaces with a single space
      content = content.replace(/\s+/g, ' ');

      // Remove any remaining escape characters
      content = content.replace(/\\/g, '');

      return content.trim();
    }

    // If extraction failed, return the original string
    return documentStr;
  } catch (error) {
    console.error("Error extracting Document content:", error);
    return documentStr;
  }
}

const formatSourceInformation = (sourceInfo: any): string[] => {
  if (!sourceInfo) {
    return [];
  }

  // If it's already an array, process each item
  if (Array.isArray(sourceInfo)) {
    return sourceInfo
      .map(item => {
        if (!item) return null;

        // Handle object items (expected from backend source_documents)
        if (typeof item === 'object' && item !== null) {
          const name = (item as any).name || "Source";
          const snippet = (item as any).snippet || "No snippet available";
          // Use extractDocumentContent to clean up the snippet if necessary
          return extractDocumentContent(`${name}: ${snippet}`);
        }

        // Convert to string if it's not already (for other cases)
        const str = typeof item === 'string' ? item : String(item);

        // Skip empty strings
        if (!str.trim()) return null;

        return extractDocumentContent(str);
      })
      .filter(Boolean) as string[]; // Remove null/undefined items
  }

  // If it's a string, try to parse as JSON
  if (typeof sourceInfo === 'string') {
    if (!sourceInfo.trim()) {
      return [];
    }

    try {
      // Try to parse as JSON
      const parsed = JSON.parse(sourceInfo);
      if (Array.isArray(parsed)) {
        return formatSourceInformation(parsed);
      } else {
        return [extractDocumentContent(sourceInfo)];
      }
    } catch (e) {
      // Not valid JSON, return as single string
      return [extractDocumentContent(sourceInfo)];
    }
  }

  // If it's any other type, convert to string
  return [String(sourceInfo)];
};
const refreshFileListAfterDelete = async (
  deletedFileName: string,
  maxRetries: number = 3,
  setUserFiles: React.Dispatch<React.SetStateAction<string[]>>,
  api: any,
  toast: any
): Promise<boolean> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Add delay between attempts
      if (attempt > 1) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt - 1) * 1000));
      }

      console.log(`[FRONTEND] Refreshing file list after deletion, attempt ${attempt}`);
      const fetchRes = await api.get('/api/v1/files');
      const fetchedFiles: string[] = fetchRes.data.files || [];

      // Check if the deleted file is no longer in the response
      const fileStillExists = fetchedFiles.includes(deletedFileName);

      if (!fileStillExists) {
        // File successfully deleted, update UI
        setUserFiles(fetchedFiles);
        console.log(`File list refreshed successfully after deletion on attempt ${attempt}`);
        return true;
      } else {
        console.log(`Attempt ${attempt}: File still exists in list, retrying...`);

        if (attempt === maxRetries) {
          // File still exists after max retries, but update list anyway
          toast({
            title: "Refresh Warning",
            description: "File appears to be deleted but may still appear in the list. Please refresh manually if needed.",
            variant: "default",
          });
          setUserFiles(fetchedFiles);
          return false;
        }
      }
    } catch (fetchError) {
      console.error(`File list refresh attempt ${attempt} failed:`, fetchError);

      if (attempt === maxRetries) {
        // Fallback: remove file from local state even if API call failed
        setUserFiles(prev => prev.filter(file => file !== deletedFileName));
        toast({
          title: "Refresh Failed",
          description: "Could not refresh file list from server, but file was removed locally.",
          variant: "default",
        });
        return false;
      }
    }
  }
  return false;
};
// Add this helper function outside your component (before the export default function)
const refreshFileListWithRetry = async (
  expectedFiles: string | string[],
  maxRetries: number = 3,
  setUserFiles: React.Dispatch<React.SetStateAction<string[]>>,
  api: any,
  toast: (options: { title: string; description: string; variant: "default" | "destructive" }) => void
): Promise<boolean> => {
  const expectedFileArray = Array.isArray(expectedFiles) ? expectedFiles : [expectedFiles];

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Add delay between attempts (exponential backoff)
      if (attempt > 1) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt - 1) * 1000));
      }

      const fetchRes = await api.get('/api/v1/files');
      const fetchedFiles: string[] = fetchRes.data.files || [];

      // Check if all expected files are in the response
      const allFilesPresent = expectedFileArray.every((fileName: string) =>
        fetchedFiles.includes(fileName)
      );

      if (allFilesPresent) {
        setUserFiles(fetchedFiles);
        console.log(`File list refreshed successfully on attempt ${attempt}`);
        return true;
      } else {
        console.log(`Attempt ${attempt}: Not all files present yet. Expected: ${expectedFileArray.join(', ')}, Got: ${fetchedFiles.join(', ')}`);

        if (attempt === maxRetries) {
          toast({
            title: "Files Processing",
            description: "Files uploaded successfully but may take a moment to appear. Please refresh if needed.",
            variant: "default",
          });
          setUserFiles(fetchedFiles);
        }
      }
    } catch (fetchError) {
      console.error(`File list fetch attempt ${attempt} failed:`, fetchError);

      if (attempt === maxRetries) {
        toast({
          title: "Warning",
          description: "Files uploaded but could not refresh file list. Please refresh the page.",
          variant: "destructive",
        });
      }
    }
  }
  return false;
};

export default function DocumentIngestion() {
  const { email, setEmail } = useEmailStore()
  const { user, update } = useUserStore()
  const { toast } = useToast()
  useEffect(() => {
    // The call `setEmail(email)` previously here was problematic if `email` (from the store)
    // was falsy, as it would call the store's setter with its current falsy value,
    // potentially leading to re-render cycles and triggering other effects (like fetchFiles) unnecessarily.
    // If initialization or specific reactions to email/user changes are needed,
    // they should be handled more explicitly.
  }, [email, user])
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState<Message[]>([])
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([])
  const [currentSession, setCurrentSession] = useState<string | null>(null)
  const [attachments, setAttachments] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [citations, setCitations] = useState<string[]>([])
  const [isValidated, setIsValidated] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [showEstimatePrompt, setShowEstimatePrompt] = useState(false)
  const [isEstimated, setIsEstimated] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [jsonData, setJsonData] = useState<any[]>([]);
  const [userFiles, setUserFiles] = useState<string[]>([])
  const [loadingFiles, setLoadingFiles] = useState(false)
  // const [activeDocument, setActiveDocument] = useState<string | null>(null);
  const { activeDocument, setActiveDocument } = useFileStateStore()
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const isFetchingFilesRef = useRef(false);
  const isFetchingSessionsRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  const getTitleFromMessages = async (messages: { role: string; content: string }[]) => {
    // This function's direct backend counterpart ('/generate_title') is not available in the new backend.
    // Title generation is now primarily handled by ChatService on the backend upon new session/message,
    // or explicitly via /api/v1/chat/sessions/{session_id}/generate-title.
    // Consider removing or refactoring this utility if it's still needed.
    console.warn("getTitleFromMessages called, but its backend endpoint /generate_title is deprecated. Review usage.");
    return "Untitled Session (Review Usage)";
    // try {
    //   const res = await axios.post<GenerateTitleResponse>(`${process.env.NEXT_PUBLIC_BACKEND_URL}/generate_title`, {
    //     messages,
    //   })
    //   return res.data.title || "Untitled Session"
    // } catch (error) {
    //   console.error("Title generation failed:", error)
    //   return "Untitled Session"
    // }
  }

  useEffect(() => {
    if (!email) return

    const fetchFiles = async () => {
      if (isFetchingFilesRef.current) return; // Prevent concurrent execution
      isFetchingFilesRef.current = true;
      setLoadingFiles(true)
      try {
        const res = await api.get('/api/v1/files/')
        setUserFiles(res.data.files || [])
        console.log("User files:", res.data.files)
      } catch (err) {
        console.error("Failed to load user files:", err)
      } finally {
        setLoadingFiles(false)
        isFetchingFilesRef.current = false; // Reset flag
      }
    }

    fetchFiles()
  }, [email])
  const handleDeleteFile = async (fileName: string) => {
    // Add confirmation dialog for better UX
    const confirmDelete = window.confirm(`Are you sure you want to delete "${fileName}"? This action cannot be undone.`);
    if (!confirmDelete) {
      return;
    }

    try {
      // Show deleting toast
      toast({
        title: "Deleting File",
        description: `Deleting ${fileName}...`,
        variant: "default",
      });

      // Delete the file from backend
      await api.delete(`/api/v1/files/${fileName}`);

      // Clear active document if it's the one being deleted
      if (user?.activeDocument === fileName) {
        setActiveDocument(null);
        const currentUser = user || {};
        update({
          ...currentUser,
          activeDocument: null
        });
      }

      // Refresh file list with retry mechanism
      const refreshSuccess = await refreshFileListAfterDelete(
        fileName,
        3,
        setUserFiles,
        api,
        toast
      );

      // Show success message
      toast({
        title: "File Deleted",
        description: `Successfully deleted ${fileName}`,
        variant: "default",
      });

    } catch (error) {
      console.error("Delete failed:", error);
      let errorMessage = "Failed to delete file";

      if (axios.isAxiosError(error)) {
        if (error.response) {
          // Handle specific error codes
          switch (error.response.status) {
            case 404:
              errorMessage = "File not found. It may have been already deleted.";
              // File doesn't exist on server, remove from local state
              setUserFiles(prev => prev.filter(file => file !== fileName));
              if (user?.activeDocument === fileName) {
                setActiveDocument(null);
                const currentUser = user || {};
                update({
                  ...currentUser,
                  activeDocument: null
                });
              }
              break;
            case 403:
              errorMessage = "Permission denied. You don't have access to delete this file.";
              break;
            case 409:
              errorMessage = "File is currently in use and cannot be deleted. Please try again later.";
              break;
            default:
              errorMessage = error.response.data.detail || errorMessage;
          }
        } else if (error.request) {
          errorMessage = "Could not reach the server. Please check your connection.";
        }
      }

      toast({
        title: "Delete Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };



  const handleDocumentSelection = async (fileName: string) => {
    console.log(`[FRONTEND] Document selected: ${fileName}`);

    // If the selected file is already active AND we have its data, do nothing further.
    // user.activeDocument is from useUserStore, activeDocument is from useFileStateStore.
    if (activeDocument === fileName && user?.activeDocument === fileName && user?.data && user.data.length > 0) {
      console.log(`[FRONTEND] Data for ${fileName} is already loaded and active. No API call needed.`);
      // Ensure UI state is updated if it somehow diverged, though setActiveDocument below will also do this.
      if (user?.activeDocument !== fileName) {
          const currentUser = user || {};
          update({ ...currentUser, activeDocument: fileName });
      }
      setActiveDocument(fileName); 
      toast({
        title: "Document Selected",
        description: `Displaying analysis for ${fileName}`,
        variant: "default",
      });
      return; // Exit early
    }

    // If we reach here, we need to load/process the document.
    setActiveDocument(fileName); // Set active document in the local/UI state store

    try {
      setIsLoading(true);
      console.log(`[FRONTEND] Requesting ESG report for ${fileName}`);
      toast({
        title: "Loading ESG Report",
        description: `Retrieving analysis for ${fileName}...`,
        variant: "default",
      });

      const prompt = "";
      const response = await api.post('/api/v1/esg/process', {
        temperature: 0.7,
        max_tokens: 512,
        email: email, 
        userprompt: prompt,
        filename: fileName,
        regenerate: false 
      });

      console.log(`[FRONTEND] ESG Response received for ${fileName}:`, response.data ? "success" : "empty");

      if (response.data) {
        let parsedData: any[] = [];
        if (response.data.json_output) {
            try {
              const rawParsed = JSON.parse(response.data.json_output);
              if (!Array.isArray(rawParsed)) {
                console.error("[FRONTEND ERROR] Parsed json_output is not an array:", rawParsed);
                throw new Error("Unexpected data structure: ESG data is not an array."); 
              }
              parsedData = rawParsed;
              setJsonData(parsedData); 
            } catch (e: any) { 
              console.error(`[FRONTEND ERROR] Error processing JSON for ${fileName}:`, e.message);
              parsedData = []; // Default to empty array on error
              // Re-throw the error to be handled by the outer catch, which will show a toast
              // This ensures that if parsing fails or structure is wrong, user is notified beyond console.
              throw e; 
            }
        } else {
          // If json_output is missing, this could also be an unexpected structure.
          // Depending on requirements, you might want to throw an error here too.
          // For now, it defaults to empty data, which might be acceptable or silently hide an issue.
          console.warn(`[FRONTEND] json_output is missing in response for ${fileName}. Proceeding with empty data.`);
          // To make it an error: throw new Error("Unexpected data structure: json_output is missing.");
        }

        const currentUser = user || {};
        update({ 
            ...currentUser,
            data: parsedData,
            activeDocument: fileName 
        });
        
        const assistantContent = response.data.message || ""; // Content from backend
        const processedSourceInfo = formatSourceInformation(response.data.source_information || []); // Citations from backend
        
        const messagesToAdd: Message[] = [];

        if (typeof prompt === 'string' && prompt.trim() !== "") {
            // Case: Actual user prompt (currently, prompt is always "" in this function during auto-processing)
            const structuredDataNotification = parsedData && parsedData.length > 0 ? "\n\n(Structured data from this report has been processed. You can view the detailed table and charts in the 'ESG Reports' tab.)" : "";
            
            const userMessageExists = messages.some(msg => msg.role === 'user' && msg.content === prompt && msg.attachments?.includes(fileName));
            if (!userMessageExists) {
                const userMessage: Message = {
                    id: Date.now().toString(),
                    role: "user",
                    content: prompt,
                    timestamp: new Date(),
                    attachments: [fileName]
                };
                messagesToAdd.push(userMessage);
            }
            
            const assistantMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: assistantContent + structuredDataNotification,
                timestamp: new Date(),
                ...(processedSourceInfo.length > 0 && { citations: processedSourceInfo })
            };
            messagesToAdd.push(assistantMessage);

            toast({
                title: "ESG Report Ready",
                description: `ESG analysis for ${fileName} is ready to view`,
                variant: "default",
            });
        } else {
            // Case: Automatic document processing (prompt is "")
            // No messages added to chat. Data is updated. Toast confirms processing.
            toast({
                title: "Document Processed",
                description: `${fileName} has been processed and ESG data is available.`,
                variant: "default",
            });
        }
        
        // Update chat UI only if there are messages to add
        if (messagesToAdd.length > 0) {
            setMessages((prev) => [...prev, ...messagesToAdd]);
        }

        // Update states for answer/citations (might feed other UI parts, using raw content from backend)
        setAnswer(assistantContent);
        setCitations(processedSourceInfo);

      } else { // if (!response.data)
         toast({
            title: "ESG Report Issue",
            description: `Could not retrieve analysis for ${fileName}. The server response was empty.`,
            variant: "destructive",
          });
      }
    } catch (error: any) { // Note: changed 'error' to 'error: any' for explicit typing if not already
      console.error(`[FRONTEND ERROR] Failed to load ESG report for ${fileName}:`, error);
      let errorMessage = "Failed to load ESG report"; // Default message
      if (error instanceof Error) { // Check if error is an Error instance
        errorMessage = error.message; // Use the message from the error object directly
      } else if (axios.isAxiosError(error)) { 
        if (error.response && error.response.data && error.response.data.detail) {
          errorMessage = error.response.data.detail;
        } else if (error.request) {
          errorMessage = "Could not reach the server. Please check your connection.";
        } else {
          // Keep default if AxiosError doesn't have more specifics
        }
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      
      toast({ title: "Error Loading ESG Report", description: errorMessage, variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };


  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    if (!email) return; // Ensure email is present before fetching sessions

    const fetchSessions = async () => {
      if (isFetchingSessionsRef.current) return; // Prevent concurrent execution
      isFetchingSessionsRef.current = true;
      try {
        console.log("Current email for fetching sessions:", email) // Changed log for clarity
        const res = await api.get('/api/v1/chat/sessions')
        const sessionObjs = res.data as Array<{ session_id: string; title?: string; created_at?: string }>

        const sessionsWithTitles: ChatSession[] = await Promise.all(
          sessionObjs.map(async (session) => {
            try {
              const chatRes = await api.get(`/api/v1/chat/sessions/${session.session_id}/history`, {
                // params: { email }, // Email might not be needed if backend infers user from token
              })

              const history = chatRes.data

              const simplifiedMessages = history.flatMap((msg: any) => [
                { role: "user", content: msg.message },
                { role: "assistant", content: msg.response },
              ])

              const normalizedTitle = session.title || (await getTitleFromMessages(simplifiedMessages))
              const lastTimestamp = new Date(history.at(-1)?.timestamp || session.created_at || Date.now())

              return {
                id: session.session_id, // Use session_id as unique identifier
                title: normalizedTitle || `Session ${session.session_id}`,
                lastMessage: lastTimestamp,
              }
            } catch (error) {
              console.error(`Failed to fetch history for session ${session.session_id}`, error)
              return {
                id: session.session_id,
                title: session.title || `Session ${session.session_id}`,
                lastMessage: new Date(),
              }
            }
          })
        )

        sessionsWithTitles.sort((a, b) => b.lastMessage.getTime() - a.lastMessage.getTime());
        setChatSessions(sessionsWithTitles)
      } catch (err) {
        console.error("Failed to load chat sessions:", err)
      } finally {
        isFetchingSessionsRef.current = false; // Reset flag
      }
    }

    fetchSessions()
  }, [email]) // Dependency: email. Consider if getTitleFromMessages should be a dependency if its implementation changes.


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const fileArray = Array.from(e.target.files)
      setFiles((prev) => [...prev, ...fileArray])
    }
  }

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleAskQuestion = () => {
    if (!question.trim() || files.length === 0) return

    setIsLoading(true)
    setAnswer("")
    setCitations([])
    setIsValidated(false)
    setIsEstimated(false)

    // Simulate API call
    setTimeout(() => {
      setIsLoading(false)

      // Simulate vague answer detection
      const isVague = Math.random() > 0.5

      if (isVague) {
        setAnswer(
          "Based on the documents, there appears to be some information related to your query, but the exact details are not clearly specified.",
        )
        setCitations(["Document 1, page 23", "Document 2, page 45"])
        setShowEstimatePrompt(true)
      } else {
        setAnswer(
          "The company has reduced carbon emissions by 15% year-over-year through implementation of energy efficiency measures and renewable energy procurement. This exceeds their target of 10% reduction.",
        )
        setCitations(["ESG Report 2023, page 12", "Sustainability Strategy Document, page 8"])
        setShowEstimatePrompt(false)
      }
    }, 2000)
  }

  const handleEstimateAnswer = (shouldEstimate: boolean) => {
    setShowEstimatePrompt(false)

    if (shouldEstimate) {
      setIsEstimated(true)
      setAnswer(
        "Based on the available information and industry benchmarks, we estimate that the company has achieved approximately 12-14% reduction in carbon emissions, which would meet their stated goals.",
      )
    }
  }

  const handleSend = () => {
    if (!input.trim() && attachments.length === 0) return

    // Create a new session if none is selected
    if (!currentSession) {
      const newSessionId = Date.now().toString()
      const newSession = {
        id: newSessionId,
        title: input.slice(0, 30) + (input.length > 30 ? "..." : ""),
        lastMessage: new Date(),
      }
      setChatSessions((prev) => [newSession, ...prev])
      setCurrentSession(newSessionId)
    }

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input,
      timestamp: new Date(),
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    }

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setAttachments([])
    setIsLoading(true)

    // Simulate AI response after a delay
    setTimeout(() => {
      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: generateResponse(input),
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, aiResponse])
      setIsLoading(false)

      // Update session last message time
      if (currentSession) {
        setChatSessions((prev) =>
          prev.map((session) => (session.id === currentSession ? { ...session, lastMessage: new Date() } : session)),
        )
      }
    }, 1500)
  }

  const generateResponse = (query: string): string => {
    // Simple response generation logic
    if (query.toLowerCase().includes("carbon")) {
      return "Based on the uploaded documents, your company has reduced carbon emissions by 15% year-over-year through implementation of energy efficiency measures and renewable energy procurement. This exceeds the target of 10% reduction as stated in your sustainability report (page 12)."
    } else if (query.toLowerCase().includes("diversity")) {
      return "The diversity metrics show 38% women in leadership positions, which is slightly below your target of 40%. However, this represents a 5% improvement from the previous year. The documents indicate several initiatives in place to improve this metric further in the coming year."
    } else {
      return "I've analyzed your ESG documents and found relevant information related to your query. Would you like me to provide specific metrics, recommendations, or extract particular sections from the documents?"
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetFiles = e.target.files;
    if (!targetFiles || targetFiles.length === 0) return;

    const formData = new FormData();
    const fileNames = Array.from(targetFiles).map(file => file.name);
    for (let i = 0; i < targetFiles.length; i++) {
      formData.append('files', targetFiles[i]);
    }

    try {
      setIsLoading(true);

      toast({
        title: "Uploading Files",
        description: `Uploading ${fileNames.join(', ')}...`,
        variant: "default",
      });

      const res = await api.post(`/api/v1/files/upload?email=${email}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout:180000,
      });

      if (res.status === 200 || res.status === 201) {
        const uploadedFileNames = res.data.uploaded_filenames || targetFiles[0].name;

        toast({
          title: "Upload Successful",
          description: `${uploadedFileNames} uploaded successfully.`,
          variant: "default",
        });

        // MODIFIED: Retry mechanism for file list refresh
        await refreshFileListWithRetry(uploadedFileNames, 3, setUserFiles, api, toast);

        // MODIFIED: Select the uploaded file with delay
        // if (targetFiles.length > 0) {
        //   const firstFileName = Array.isArray(uploadedFileNames) ? uploadedFileNames[0] : targetFiles[0].name;

        //   setTimeout(() => {
        //     handleDocumentSelection(firstFileName);
        //   }, 1000);
        // }
      } else {
        toast({
          title: "Upload Warning",
          description: res.data.detail || "File upload may not have completed as expected.",
          variant: "default",
        });
      }
    } catch (error: any) {
      console.error("Upload failed:", error);
      let errorMessage = "Failed to upload file";

      if (error instanceof Error) {
        errorMessage = error.message;
      }

      toast({
        title: "Upload Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }
  const handleSendMessage = async () => {
    if (!input.trim() && attachments.length === 0) return;
    const userMessageContent = input.trim();
    setInput(""); // Clear input after sending

    const newMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: userMessageContent,
      timestamp: new Date(),
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    };
    setMessages((prevMessages) => [...prevMessages, newMessage]);
    setAttachments([]); // Clear attachments after sending
    setIsLoading(true); // Show loading indicator for AI response
    setIsStreaming(false);
    setStreamingMessage("");

    try {
      const chatData = {
        userprompt: userMessageContent,
        session_id: currentSession,
        email: email,
        filename: activeDocument,
      };

      // Use the configured api instance for a regular POST (not streaming)
      const response = await api.post('/api/v1/chat/message', chatData);
      const data = response.data;

      // Backend provides { response: string, source_documents?: Array<{name: string, snippet: string}>, ... }
      // Frontend Message interface wants { content: string, citations?: string[] }
      const assistantMessage: Message = {
        id: Date.now().toString() + "-ai",
        role: "assistant",
        content: data.response || "(No answer returned)", // Use data.response for content
        timestamp: new Date(),
        // Use formatSourceInformation if source_documents exists, otherwise empty array
        citations: data.source_documents ? formatSourceInformation(data.source_documents) : [],
      };
      setMessages((prevMessages) => [...prevMessages, assistantMessage]);

      // Update session information if needed
      if (data.session_id && !currentSession) {
        setCurrentSession(data.session_id);
      }
      if (data.session_id && data.title) {
        setChatSessions(prev => {
          const existing = prev.find(s => s.id === data.session_id);
          if (existing) {
            return prev.map(s => s.id === data.session_id ? { ...s, title: data.title, lastMessage: new Date() } : s);
          } else if (data.session_id) {
            return [{ id: data.session_id, title: data.title, lastMessage: new Date() }, ...prev];
          }
          return prev;
        });
      }
    } catch (error) {
      console.error("Error sending message:", error);
      let errorMessage = "Sorry, something went wrong. Please try again.";
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          errorMessage = "Request was cancelled.";
        } else if (error.message.includes('Network Error')) {
          errorMessage = "Network error. Please check your connection.";
        } else if (error.message.includes('timeout')) {
          errorMessage = "Request timed out. Please try again.";
        } else {
          errorMessage = error.message;
        }
      }
      const errorMessageObj: Message = {
        id: Date.now().toString() + "-error",
        role: "assistant",
        content: errorMessage,
        timestamp: new Date(),
      };
      setMessages((prevMessages) => [...prevMessages, errorMessageObj]);
      if (error instanceof Error) {
        if (error.message.includes('Authentication failed')) {
          toast({
            title: "Authentication Error",
            description: "Please log in again to continue.",
            variant: "destructive",
          });
        } else if (error.message.includes('Network Error')) {
          toast({
            title: "Connection Error",
            description: "Please check your internet connection and try again.",
            variant: "destructive",
          });
        }
      }
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      setStreamingMessage("");
    }
  };

  const startNewChat = () => {
    setCurrentSession(null)
    setMessages([])
    setInput("")
    setAttachments([])
  }

  const selectSession = async (sessionId: string) => {
    setCurrentSession(sessionId)
    setIsLoadingHistory(true)
    try {
      const res = await api.get(`/api/v1/chat/sessions/${sessionId}/history`, {
        withCredentials: true,
      })
      const history = res.data.map((item: any) => [
        {
          id: item.id + "-user", // Assuming item.id is unique for the exchange
          role: "user",
          content: item.message,
          timestamp: new Date(item.timestamp),
        },
        {
          id: item.id + "-assistant",
          role: "assistant",
          content: item.response,
          timestamp: new Date(item.timestamp), // Use same timestamp or make it slightly after user
          citations: formatSourceInformation(item.source_information),
        },
      ]).flat(); // Flatten the array of pairs
      setMessages(history)
    } catch (err) {
      console.error("Failed to load chat history:", err);
      toast({
        title: "Error loading chat history",
        description: "There was a problem with the database. Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingHistory(false) // <-- ADD THIS LINE
    }
  };

  // const deleteSession = (e: React.MouseEvent, sessionId: string) => {
  //   e.stopPropagation()
  //   setChatSessions((prev) => prev.filter((session) => session.id !== sessionId))
  //   if (currentSession === sessionId) {
  //     setCurrentSession(null)
  //     setMessages([])
  //   }
  // }

  const deleteSession = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation(); // Prevent event bubbling if called from within a clickable element
    try {
      await api.delete(`/api/v1/chat/sessions/${sessionId}`);
      setChatSessions(chatSessions.filter((session) => session.id !== sessionId))
      if (currentSession === sessionId) {
        setCurrentSession(null)
        setMessages([])
      }
      toast({
        title: "Session deleted",
        description: `Successfully deleted session ${sessionId}`,
        variant: "default",
      })
    } catch (error) {
      console.error("Failed to delete session from backend:", error)
      toast({
        title: "Error",
        description: "Failed to delete session from server",
        variant: "destructive",
      })
    }
  }
  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date)
  }

  // Auto scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const generateTitleForSession = async (sessionId: string) => {
    if (!sessionId) return;
    try {
      // This assumes the backend endpoint /api/v1/chat/sessions/{session_id}/generate-title
      // is implemented and returns a new title.
      const response = await api.post(
        `/chat/sessions/${sessionId}/generate-title`, 
        {}, // Empty body, session_id is in path
        { withCredentials: true }
      );
      if (response.data && response.data.title) {
        // Update the title in the chatSessions state
        setChatSessions(prevSessions =>
          prevSessions.map(session =>
            session.id === sessionId ? { ...session, title: response.data.title } : session
          )
        );
        toast({
          title: "Title Updated",
          description: `Session title updated to: ${response.data.title}`,
        });
      }
    } catch (error) {
      console.error("Failed to generate title for session:", error);
      toast({
        title: "Error",
        description: "Could not update session title.",
        variant: "destructive",
      });
    }
  };


  return (
    <div className="flex h-[calc(100vh-12rem)] overflow-hidden rounded-lg border relative">
      {/* Loading Overlay */}
      {(isLoading || isLoadingHistory) && (
        <div className="absolute inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white p-4 rounded-lg shadow-lg flex flex-col items-center space-y-2">
            <div className="flex space-x-2">
              <div className="h-3 w-3 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: "0ms" }}></div>
              <div className="h-3 w-3 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: "150ms" }}></div>
              <div className="h-3 w-3 rounded-full bg-blue-600 animate-bounce" style={{ animationDelay: "300ms" }}></div>
            </div>
            <p className="text-sm text-gray-600">
              {isLoadingHistory ? "Loading chat history..." : "Processing document..."}
            </p>
          </div>
        </div>
      )}
      
      {/* Left sidebar - Chat history */}
      {/* <div className="min-w-[200px] max-w-[300px] border-r bg-gray-50 flex flex-col flex-shrink-0"> */}
        <div className="max-w-[300px] border-r bg-gray-50 flex flex-col">
        <div className="p-3 border-b">
          <Button variant="outline" className="w-full justify-start text-left font-normal" onClick={startNewChat}>
            <Plus className="mr-2 h-4 w-4" />
            New chat
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-2">
            {chatSessions.map((session) => (
              <div
                key={session.id}
                className={cn(
                  "flex items-center justify-between p-2 rounded-md cursor-pointer hover:bg-gray-100 group",
                  currentSession === session.id && "bg-gray-100",
                )}
                onClick={() => selectSession(session.id)}
              >
                <div className="flex items-center space-x-2 flex-grow flex-shrink min-w-0 overflow-hidden">
                  <MessageSquare className="shrink-0 h-4 w-4 text-gray-500" />
                  <span className="truncate text-sm" title={session.title}>{session.title}</span>
                  {isLoadingHistory && currentSession === session.id && (
                    <div className="h-3 w-3 rounded-full bg-blue-600 animate-spin border-2 border-transparent border-t-blue-600"></div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0 ml-2"
                  onClick={(e) => deleteSession(e, session.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col">
        {/* Messages area */}
        <ScrollArea className="flex-1 p-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8">
              <h2 className="text-2xl font-semibold mb-2">ESG Document Analysis</h2>
              <p className="text-muted-foreground mb-6 max-w-md">
                Upload ESG documents and ask questions to get AI-powered insights and analysis.
              </p>
              <div className="grid grid-cols-2 gap-3 w-full max-w-md">
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto p-3"
                  onClick={() => setInput("What are our carbon emission targets?")}
                >
                  <div>
                    <p className="font-medium">Carbon emissions</p>
                    <p className="text-xs text-muted-foreground">Analyze carbon reduction progress</p>
                  </div>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto p-3"
                  onClick={() => setInput("How diverse is our leadership team?")}
                >
                  <div>
                    <p className="font-medium">Diversity metrics</p>
                    <p className="text-xs text-muted-foreground">Review diversity & inclusion data</p>
                  </div>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto p-3"
                  onClick={() => setInput("Summarize our governance policies")}
                >
                  <div>
                    <p className="font-medium">Governance</p>
                    <p className="text-xs text-muted-foreground">Evaluate governance structure</p>
                  </div>
                </Button>
                <Button
                  variant="outline"
                  className="justify-start text-left h-auto p-3"
                  onClick={() => setInput("What are our sustainability goals?")}
                >
                  <div>
                    <p className="font-medium">Sustainability</p>
                    <p className="text-xs text-muted-foreground">Review sustainability initiatives</p>
                  </div>
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((message) => (
                <div key={message.id} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}>
                  <div
                    className={cn(
                      "max-w-[80%] rounded-lg p-4",
                      message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted",
                    )}
                  >
                    {message.attachments && message.attachments.length > 0 && (
                      <div className="mb-2 space-y-1">
                        {message.attachments.map((file, index) => (
                          <div key={index} className="text-xs flex items-center">
                            <PaperclipIcon className="h-3 w-3 mr-1" />
                            <span>{file}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{message.content}</p>

                    {/* Display citations if they exist and it's an assistant message */}
                    {message.role === "assistant" && message.citations && (
                      <SourceInformation sources={message.citations} />
                    )}

                    <div
                      className={cn(
                        "text-xs mt-1",
                        message.role === "user" ? "text-primary-foreground/70" : "text-muted-foreground",
                      )}
                    >
                      {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-muted max-w-[80%] rounded-lg p-4">
                    <div className="flex space-x-2">
                      <div
                        className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
                        style={{ animationDelay: "0ms" }}
                      ></div>
                      <div
                        className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
                        style={{ animationDelay: "150ms" }}
                      ></div>
                      <div
                        className="h-2 w-2 rounded-full bg-gray-400 animate-bounce"
                        style={{ animationDelay: "300ms" }}
                      ></div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input area */}
        <div className="p-4 border-t">
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {attachments.map((file, index) => (
                <div key={index} className="bg-muted text-xs py-1 px-2 rounded-full flex items-center">
                  <span className="truncate max-w-[150px]">{file}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-4 ml-1"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== index))}
                  >
                    <span>×</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
          <div className="relative">
            <Textarea
              placeholder="Ask about your ESG documents..."
              className="min-h-[80px] resize-none pr-20 py-3"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div className="absolute right-2 bottom-2 flex items-center space-x-1">
              <input type="file" ref={fileInputRef} className="hidden" multiple onChange={handleFileUpload} />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <PaperclipIcon className="h-5 w-5" />
              </Button>
              {/* <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                <Mic className="h-5 w-5" />
              </Button> */}
              <Button
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={handleSendMessage}
                disabled={!input.trim() && attachments.length === 0}
              >
                <SendIcon className="h-4 w-4" />
              </Button>
            </div>
            <div className="absolute left-2 bottom-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <ChevronDown className="h-4 w-4 mr-4" />
                    {activeDocument ?
                      activeDocument.substring(0, 15) + (activeDocument.length > 15 ? "..." : "") :
                      "Select Document"}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="max-w-[300px]">
                  {/* <DropdownMenuLabel>Available Documents</DropdownMenuLabel> */}
                  <DropdownMenuSeparator />

                  {/* All Documents option */}
                  <DropdownMenuItem
                    onSelect={() => {
                      setActiveDocument(null);
                      const currentUser = user || {};
                      update({ ...currentUser, activeDocument: null });
                    }}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>All Documents</span>
                      {!activeDocument && <span className="text-blue-500 font-bold">•</span>}
                    </div>
                  </DropdownMenuItem>

                  {loadingFiles ? (
                    <DropdownMenuItem disabled>Loading documents...</DropdownMenuItem>
                  ) : userFiles.length === 0 ? (
                    <DropdownMenuItem disabled>No files uploaded yet</DropdownMenuItem>
                  ) : (
                    userFiles.map((file) => (
                      <DropdownMenuItem
                        key={`file-${file}`}
                        onSelect={() => handleDocumentSelection(file)}
                      >
                        <div className="flex justify-between items-center w-full">
                          <span className="truncate max-w-[180px]">
                            {file}
                            {activeDocument === file && (
                              <span className="text-blue-500 font-bold ml-1">•</span>
                            )}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-red-500 hover:text-red-700"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFile(file);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <div className="mt-2 text-xs text-center text-muted-foreground">
            ESG AI may produce inaccurate information about documents or metrics.
          </div>
        </div>
      </div>
    </div>
  )
}