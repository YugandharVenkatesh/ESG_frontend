"use client"

import { useEffect, useState, forwardRef, useImperativeHandle, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Doughnut } from 'react-chartjs-2'
import { Chart as ChartJS, ArcElement, Tooltip } from 'chart.js'

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip)

// Define trend types and their corresponding colors
type Trend = "IMPROVED" | "STABLE" | "NEEDS ATTENTION" | "UNKNOWN"

const trendToColor: Record<string, string> = {
  "IMPROVED": "#10b981",  // green
  "STABLE": "#fbbf24",      // amber/yellow
  "NEEDSATTENTION": "#ef4444",  // red
  "UNKNOWN": "#9ca3af",   // gray
}

const ESGChart = forwardRef(({ data }: { data: any[] }, ref) => {
  const chartRef = useRef(null);

  // Expose the chart instance via ref
  useImperativeHandle(ref, () => ({
    getChartInstance: () => chartRef.current,
  }));

  // Function to determine color based on the trend
  const getTrendColor = (trend: string) => {
    const upperCaseTrend = trend?.trim().toUpperCase();
    if (upperCaseTrend?.includes('IMPROVED')) {
      return trendToColor.IMPROVED;
    } else if (upperCaseTrend?.includes('STABLE')) {
      return trendToColor.STABLE;
    } else if (upperCaseTrend?.includes('NEEDS ATTENTION')) {
      return trendToColor.NEEDSATTENTION;
    } else {
      return trendToColor.UNKNOWN;
    }
  };
  // Function to handle both data structures
  const processData = (inputData: any): any[] => {
    // If it's already an array, return it
    if (Array.isArray(inputData)) {
      return inputData;
    }

    // If it has esg_analysis property, extract it
    if (inputData && inputData.esg_analysis && Array.isArray(inputData.esg_analysis)) {
      return inputData.esg_analysis;
    }

    // If it's a string, try to parse it
    if (typeof inputData === 'string') {
      try {
        const parsed = JSON.parse(inputData);
        return processData(parsed); // Recursive call to handle parsed result
      } catch (e) {
        return [];
      }
    }

    return [];
  };

  // Replace the existing safeData logic with:
  const safeData = processData(data);
  // // Defensive: ensure data is always an array
  // let safeData: any[] = [];
  // if (Array.isArray(data)) {
  //   safeData = data;
  // } else if (typeof data === 'string') {
  //   try {
  //     const parsed = JSON.parse(data);
  //     if (Array.isArray(parsed)) safeData = parsed;
  //   } catch (e) {
  //     safeData = [];
  //   }
  // }
  // Process the data for the chart
  const filteredData = safeData.filter(
    item => item.Category && item.Trend
  )

  // Prepare the chart data
  const chartData = {
    labels: filteredData.map(item => item.Trend?.trim()),
    datasets: [
      {
        data: filteredData.map(() => 1), // All segments will be equal
        backgroundColor: filteredData.map(item => getTrendColor(item.Trend)),
        borderColor: '#ffffff',
        borderWidth: 2,
        hoverOffset: 10,
      },
    ],
  };

  // Define the chart options
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false, // Hide default legend
      },
      tooltip: {
        callbacks: {
          label: function (context: any) {
            const index = context.dataIndex;
            const category = filteredData[index].Category;
            const trend = filteredData[index].Trend;
            return `${category}: ${trend}`;
          },
        },
      },
    },
    cutout: '60%', // Adjust the size of the hole in the center
    animation: {
      // Disable animation when we want to export the image
      duration: 0
    }
  };

  // Function to calculate the position of labels
  const calculateLabelPosition = (index: number, total: number, radius: number, offsetAngle = 0) => {
    const angle = (index / total) * 2 * Math.PI - Math.PI / 2 + offsetAngle; // Adjusted to start from the top
    const x = 188 + (radius * Math.cos(angle)); // Adjusted to center
    const y = 216 + (radius * Math.sin(angle)); // Adjusted to center
    return { x, y };
  };

  // Adjust the offset angle and radius as needed
  const offsetAngle = 0.250; // Adjust this value to change the spacing between labels
  const radius = 260;

  return (
    <Card className="w-full">
      <CardContent>
        <div style={{ marginTop: '100px' }}>
          <div className='relative w-[460px] h-[500px] mx-auto'>
            <Doughnut data={chartData} options={options} ref={chartRef} />

            {filteredData.map((item, index) => {
              const { x, y } = calculateLabelPosition(index, filteredData.length, radius, offsetAngle);
              return (
                <div
                  key={index}
                  className='absolute text-center'
                  style={{
                    top: `${y}px`,
                    left: `${x}px`,
                    width: 19,
                    height: 0,
                    transform: 'translate(-50%, -50%)',
                    whiteSpace: 'normal',
                    fontSize: '16px',
                  }}
                >
                  <div className='flex items-center'>
                    <span
                      className='inline-block w-4 h-4 mr-2'
                      style={{ backgroundColor: getTrendColor(item.Trend) }}
                    ></span>
                    <span>{item.Category}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
      <div className="legend-container" style={{
        textAlign: 'center',
        marginBottom: '20px',
        marginTop: '30px',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        padding: '12px',
        backgroundColor: '#f9fafb',
        width: '40%',
        margin: '30px auto 20px'
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: trendToColor.IMPROVED, marginRight: '8px' }}></div>
            <span style={{ fontSize: '16px' }}>Improved</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: trendToColor.STABLE, marginRight: '8px' }}></div>
            <span style={{ fontSize: '16px' }}>Stable</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: trendToColor.NEEDSATTENTION, marginRight: '8px' }}></div>
            <span style={{ fontSize: '16px' }}>Needs attention </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: '20px', height: '20px', backgroundColor: trendToColor.UNKNOWN, marginRight: '8px' }}></div>
            <span style={{ fontSize: '16px' }}>Unknown</span>
          </div>
        </div>
      </div>
    </Card>
  )
});

export default ESGChart;