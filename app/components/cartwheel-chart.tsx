import type React from "react"
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Cell,
  Tooltip,
  Legend,
} from "recharts"

interface CartwheelChartProps {
  data: {
    category: string
    goal: number
    actual: number
    status?: "green" | "red" | "grey"
  }[]
}

const CartwheelChart: React.FC<CartwheelChartProps> = ({ data }) => {
  return (
    <div className="w-full h-[400px]">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="80%" data={data}>
          <PolarGrid />
          <PolarAngleAxis dataKey="category" />
          <PolarRadiusAxis angle={30} domain={[0, 100]} />
          <Tooltip
            formatter={(value, name, props) => {
              const item = props.payload
              return [`${name === "goal" ? "Goal" : "Actual"}: ${value}%`, item.category]
            }}
          />
          <Radar name="Goal" dataKey="goal" stroke="#888888" fill="transparent" strokeWidth={2} strokeDasharray="5 5" />
          <Radar name="Actual" dataKey="actual" stroke="#888888" fill="transparent" strokeWidth={2}>
            {data.map((entry, index) => {
              let fillColor
              switch (entry.status) {
                case "green":
                  fillColor = "#10b981" // Green for on target
                  break
                case "red":
                  fillColor = "#ef4444" // Red for off target
                  break
                default:
                  fillColor = "#9ca3af" // Grey for neutral/no data
              }
              return <Cell key={`cell-${index}`} fill={fillColor} fillOpacity={0.6} stroke={fillColor} />
            })}
          </Radar>
          <Legend
            payload={[
              { value: "Goal", type: "line", color: "#888888" },
              { value: "On Target", type: "circle", color: "#10b981" },
              { value: "Off Target", type: "circle", color: "#ef4444" },
              { value: "No Data", type: "circle", color: "#9ca3af" },
            ]}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}

export default CartwheelChart
