import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useState, useEffect } from "react"
import { Textarea } from "@/components/ui/textarea"

interface ESGTableProps {
  data: any[]
  isEditing?: boolean
  onSave?: (updatedData: any[]) => void
  onCancel?: () => void
  email?: string
  filename?: string
}

export default function ESGTable({
  data,
  isEditing = false,
  onSave,
  onCancel,
  email,
  filename
}: ESGTableProps) {
  const [editableData, setEditableData] = useState<any[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [pageInputs, setPageInputs] = useState<{ [key: number]: { goal: string; achievement: string } }>({})

  useEffect(() => {
    const filtered = data?.filter(item =>
      item.Category && item["Target/Goal"] && item.Achievement && item.Trend
    )
    setEditableData(filtered ? [...filtered] : [])

    const initialInputs: { [key: number]: { goal: string; achievement: string } } = {}
    filtered?.forEach((item, index) => {
      initialInputs[index] = {
        goal: Array.isArray(item["Target/Goal"].page) ? item["Target/Goal"].page.join(", ") : "",
        achievement: Array.isArray(item.Achievement.page) ? item.Achievement.page.join(", ") : ""
      }
    })
    setPageInputs(initialInputs)
  }, [data])

  const handleInputChange = (index: number, field: string, value: any) => {
    const newData = [...editableData]
    newData[index][field] = value
    setEditableData(newData)
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      if (onSave) {
        await onSave(editableData)
      }
    } catch (error) {
      console.error("Error saving changes:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleCancel = () => {
    const filtered = data?.filter(item =>
      item.Category && item["Target/Goal"] && item.Achievement && item.Trend
    )
    setEditableData(filtered ? JSON.parse(JSON.stringify(filtered)) : [])
    if (onCancel) onCancel()
  }

  const parsePageString = (raw: string) => {
    return raw
      .split(",")
      .map(p => p.trim())
      .filter(p => p !== "")
      .map(p => Number(p))
      .filter(p => !isNaN(p) && p > 0)
  }

  return (
    <div className="space-y-4">
      {isEditing && (
        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={handleCancel} disabled={isSaving}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving}>{isSaving ? "Saving..." : "Save Changes"}</Button>
        </div>
      )}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Category</TableHead>
              <TableHead>Target / Goal</TableHead>
              <TableHead>Achievement</TableHead>
              <TableHead className="text-center">Trend</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {editableData.map((item, index) => (
              <TableRow key={index}>
                <TableCell className="font-medium">
                  {isEditing ? (
                    <Input
                      value={item.Category.trim()}
                      onChange={(e) => handleInputChange(index, "Category", e.target.value)}
                      className="w-[220px]"
                    />
                  ) : (
                    item.Category.trim()
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <Textarea
                        value={item["Target/Goal"].text}
                        onChange={(e) => handleInputChange(index, "Target/Goal", { ...item["Target/Goal"], text: e.target.value })}
                        className="w-full resize-none min-h-[100px]"
                      />
                      <Input
                        type="text"
                        value={pageInputs[index]?.goal || ""}
                        onChange={(e) => {
                          const raw = e.target.value
                          setPageInputs(prev => ({ ...prev, [index]: { ...prev[index], goal: raw } }))
                          handleInputChange(index, "Target/Goal", {
                            ...item["Target/Goal"],
                            page: parsePageString(raw)
                          })
                        }}
                        placeholder="Enter pages e.g. 1, 2, 5"
                        className="w-full sm:w-[300px]"
                      />
                    </div>
                  ) : (
                    <>
                      {item["Target/Goal"].text}
                      {item["Target/Goal"].page && (
                        <span className="page-number"> (pages: {Array.isArray(item["Target/Goal"].page) ? item["Target/Goal"].page.join(", ") : item["Target/Goal"].page})</span>
                      )}
                    </>
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <Textarea
                        value={item.Achievement.text}
                        onChange={(e) => handleInputChange(index, "Achievement", { ...item.Achievement, text: e.target.value })}
                        className="w-full resize-none min-h-[100px]"
                      />
                      <Input
                        type="text"
                        value={pageInputs[index]?.achievement || ""}
                        onChange={(e) => {
                          const raw = e.target.value
                          setPageInputs(prev => ({ ...prev, [index]: { ...prev[index], achievement: raw } }))
                          handleInputChange(index, "Achievement", {
                            ...item.Achievement,
                            page: parsePageString(raw)
                          })
                        }}
                        placeholder="Enter pages e.g. 3, 4, 6"
                        className="w-full sm:w-[300px]"
                      />
                    </div>
                  ) : (
                    <>
                      {item.Achievement.text}
                      {item.Achievement.page && (
                        <span className="page-number"> (pages: {Array.isArray(item.Achievement.page) ? item.Achievement.page.join(", ") : item.Achievement.page})</span>
                      )}
                    </>
                  )}
                </TableCell>
                <TableCell className="text-center">
                  {isEditing ? (
                    <Select
                      value={item.Trend.trim()}
                      onValueChange={(value) => handleInputChange(index, "Trend", value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="IMPROVED">IMPROVED</SelectItem>
                        <SelectItem value="STABLE">STABLE</SelectItem>
                        <SelectItem value="NEEDS ATTENTION">NEEDS ATTENTION</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <StatusBadge status={item.Trend.trim()} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const getStatusProps = (status: string) => {
    const normalized = status.trim().toUpperCase()
    switch (normalized) {
      case "IMPROVED": return { label: "IMPROVED", className: "bg-green-100 text-green-800 hover:bg-green-100" }
      case "STABLE": return { label: "STABLE", className: "bg-amber-100 text-amber-800 hover:bg-amber-100" }
      case "NEEDS ATTENTION": return { label: "NEEDS ATTENTION", className: "bg-red-100 text-red-800 hover:bg-red-100" }
      default: return { label: "Unknown", className: "bg-gray-100 text-gray-800 hover:bg-gray-100" }
    }
  }
  const { label, className } = getStatusProps(status)
  return <Badge variant="outline" className={className}>{label}</Badge>
}

<style jsx global>{`
  .page-number {
    color: #888;
    font-size: 0.9em;
    margin-left: 4px;
  }
`}</style>
