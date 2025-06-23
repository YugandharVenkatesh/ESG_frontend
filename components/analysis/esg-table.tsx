import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useState, useEffect } from "react"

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

  useEffect(() => {
    // Filter and initialize editable data
    const filtered = data?.filter(item =>
      item.Category && item["Target/Goal"] && item.Achievement && item.Trend
    )
    setEditableData(filtered ? [...filtered] : [])
  }, [data])

  const handleInputChange = (index: number, field: string, value: string) => {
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
    // Reset to original data
    const filtered = data?.filter(item =>
      item.Category && item["Target/Goal"] && item.Achievement && item.Trend
    );
    setEditableData(filtered ? JSON.parse(JSON.stringify(filtered)) : []);

    // Notify parent component
    if (onCancel) {
      onCancel();
    }
  };

  // Only display rows that have all required fields
  const displayData = editableData

  return (
    <div className="space-y-4">
      {isEditing && (
        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={handleCancel} disabled={isSaving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Changes"}
          </Button>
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
            {displayData.map((item, index) => (
              <TableRow key={index}>
                <TableCell className="font-medium">
                  {isEditing ? (
                    <Input
                      value={item.Category.trim()}
                      onChange={(e) => handleInputChange(index, "Category", e.target.value)}
                    />
                  ) : (
                    item.Category.trim()
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <Input
                          value={item["Target/Goal"].text}
                          onChange={(e) => handleInputChange(index, "Target/Goal", { ...item["Target/Goal"], text: e.target.value })}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const pages = Array.isArray(item["Target/Goal"].page) ? [...item["Target/Goal"].page] : (item["Target/Goal"].page != null ? [item["Target/Goal"].page] : [])
                            pages.push("")
                            handleInputChange(index, "Target/Goal", { ...item["Target/Goal"], page: pages })
                          }}
                        >+
                        </Button>
                      </div>
                      <div className="flex flex-row flex-wrap gap-2 items-center">
                        {Array.isArray(item["Target/Goal"].page) && item["Target/Goal"].page.map((p: any, pi: number) => (
                          <div key={pi} className="flex gap-2 items-center">
                            <Input
                              type="number"
                              min={1}
                              placeholder="Page"
                              className="w-20"
                              value={p ?? ''}
                              onChange={(e) => {
                                const pages = [...item["Target/Goal"].page]
                                pages[pi] = e.target.value === '' ? '' : Number(e.target.value)
                                handleInputChange(index, "Target/Goal", { ...item["Target/Goal"], page: pages })
                              }}
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                const pages = [...item["Target/Goal"].page]
                                pages.splice(pi, 1)
                                handleInputChange(index, "Target/Goal", { ...item["Target/Goal"], page: pages })
                              }}
                              aria-label="Remove page"
                            >
                              ×
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      {item["Target/Goal"].text}
                      {item["Target/Goal"].page && Array.isArray(item["Target/Goal"].page) && item["Target/Goal"].page.length > 0 && (
                        <span className="page-number"> (p.{item["Target/Goal"].page.filter((p: any) => p !== '' && p != null).join(', ')})</span>
                      )}
                      {item["Target/Goal"].page && !Array.isArray(item["Target/Goal"].page) && item["Target/Goal"].page != null && (
                        <span className="page-number"> (p.{item["Target/Goal"].page})</span>
                      )}
                    </>
                  )}
                </TableCell>
                <TableCell>
                  {isEditing ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex gap-2">
                        <Input
                          value={item.Achievement.text}
                          onChange={(e) => handleInputChange(index, "Achievement", { ...item.Achievement, text: e.target.value })}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const pages = Array.isArray(item.Achievement.page) ? [...item.Achievement.page] : (item.Achievement.page != null ? [item.Achievement.page] : [])
                            pages.push("")
                            handleInputChange(index, "Achievement", { ...item.Achievement, page: pages })
                          }}
                        >+
                        </Button>
                      </div>
                      <div className="flex flex-row flex-wrap gap-2 items-center">
                        {Array.isArray(item.Achievement.page) && item.Achievement.page.map((p: any, pi: number) => (
                          <div key={pi} className="flex gap-2 items-center">
                            <Input
                              type="number"
                              min={1}
                              placeholder="Page"
                              className="w-20"
                              value={p ?? ''}
                              onChange={(e) => {
                                const pages = [...item.Achievement.page]
                                pages[pi] = e.target.value === '' ? '' : Number(e.target.value)
                                handleInputChange(index, "Achievement", { ...item.Achievement, page: pages })
                              }}
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                const pages = [...item.Achievement.page]
                                pages.splice(pi, 1)
                                handleInputChange(index, "Achievement", { ...item.Achievement, page: pages })
                              }}
                              aria-label="Remove page"
                            >
                              ×
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <>
                      {item.Achievement.text}
                      {item.Achievement.page && Array.isArray(item.Achievement.page) && item.Achievement.page.length > 0 && (
                        <span className="page-number"> (p.{item.Achievement.page.filter((p: any) => p !== '' && p != null).join(', ')})</span>
                      )}
                      {item.Achievement.page && !Array.isArray(item.Achievement.page) && item.Achievement.page != null && (
                        <span className="page-number"> (p.{item.Achievement.page})</span>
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
    // Trim and uppercase for more reliable comparison
    const normalizedStatus = status.trim().toUpperCase();

    switch (normalizedStatus) {
      case "IMPROVED":
        return {
          label: "IMPROVED",
          className: "bg-green-100 text-green-800 hover:bg-green-100",
        }
      case "STABLE":
        return {
          label: "STABLE",
          className: "bg-amber-100 text-amber-800 hover:bg-amber-100",
        }
      case "NEEDS ATTENTION":
        return {
          label: "NEEDS ATTENTION",
          className: "bg-red-100 text-red-800 hover:bg-red-100",
        }
      default:
        return {
          label: "Unknown",
          className: "bg-gray-100 text-gray-800 hover:bg-gray-100",
        }
    }
  }

  const { label, className } = getStatusProps(status)

  return (
    <Badge variant="outline" className={className}>
      {label}
    </Badge>
  )
}

<style jsx global>{`
  .page-number {
    color: #888;
    font-size: 0.9em;
    margin-left: 4px;
  }
`}</style>