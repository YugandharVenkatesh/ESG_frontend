import { BarChart3, User, LogOut } from "lucide-react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { Button } from "@/components/ui/button"
import { useEmailStore, useUserStore } from "@/store/data"
import { useFileStateStore } from "@/store/fileState"

export default function DashboardHeader() {
  const router = useRouter();
  const { email } = useEmailStore();
  const { logout } = useUserStore();
  const { setActiveDocument} = useFileStateStore();

  const handleLogout = async () => {
    try {
      // Call logout API *before* clearing token from localStorage
      await axios.post(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1/auth/logout`, {}, {
        withCredentials: true,
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      // Now it's safe to clear stores and localStorage
      logout();
      setActiveDocument(null);
      router.push("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      // Still log the user out locally to avoid stuck session
      logout();
      setActiveDocument(null);
      router.push("/login");
    }
  };

  return (
    <div className="flex justify-between items-center p-2 bg-slate-200 shadow-md rounded-md">
      {/* Title section */}
      <div className="flex items-center space-x-2">
        <BarChart3 className="h-10 w-10 text-emerald-600" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sustainability Mapping AI Platform</h1>
          <p className="text-muted-foreground">Powered by Gen AI</p>
        </div>
      </div>

      {/* User info and logout button */}
      <div className="flex items-center space-x-3">
        {email && (
          <div className="flex items-center text-sm text-muted-foreground">
            <User className="h-4 w-4 mr-1" />
            <span>{email}</span>
          </div>
        )}
        <Button variant="outline" size="sm" onClick={handleLogout}>
          <LogOut className="h-4 w-4 mr-1" />
          Logout
        </Button>
      </div>
    </div>
  )
}