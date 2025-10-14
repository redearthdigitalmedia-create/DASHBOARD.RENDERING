import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, TrendingUp, DollarSign, Clock, CheckCircle, FileText, Download, Upload, Play, AlertCircle, FileX, Activity, Calendar, Percent, ArrowRight } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, ComposedChart, Line } from 'recharts';
import type { Project, StatusChange } from "@shared/schema";
import { AppHeader } from "@/components/AppHeader";

export default function Reports() {
  const [reportType, setReportType] = useState("daily");
  const [dateRange, setDateRange] = useState(new Date().toISOString().split('T')[0]);
  const [statusChangeDate, setStatusChangeDate] = useState(new Date().toISOString().split('T')[0]);
  const [statusChanges, setStatusChanges] = useState<StatusChange[]>([]);
  const [isLoadingStatusChanges, setIsLoadingStatusChanges] = useState(false);

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Calculate financial metrics
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const currentMonthName = new Date().toLocaleString('default', { month: 'long' });
  
  const completedProjects = projects.filter(p => p.projectStatus === "COMPLETE_PAID");
  

  
  // Overall Revenue calculations - using monthly graph data (Jan-Aug) + actual volume from September onwards
  const monthlyHistoricalData = [31160, 24309, 24079, 36671, 26630, 27716, 31629, 25140]; // Jan-Aug
  const janToAugTotal = monthlyHistoricalData.reduce((sum, value) => sum + value, 0);
  
  // Calculate actual revenue from September onwards (months 8, 9, 10, 11 = Sep, Oct, Nov, Dec)
  const septemberOnwardsRevenue = completedProjects
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      if (!dateToUse) return false;
      const projectDate = new Date(dateToUse);
      return projectDate.getFullYear() === currentYear && projectDate.getMonth() >= 8; // September onwards
    })
    .reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  
  const ytdRevenue = janToAugTotal + septemberOnwardsRevenue;
  
  const mtdRevenue = completedProjects
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      if (!dateToUse) return false;
      const deliveryDate = new Date(dateToUse);
      return deliveryDate.getFullYear() === currentYear && deliveryDate.getMonth() === currentMonth;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      return sum + quote;
    }, 0);

  // MEGAN Revenue calculations
  const completedProjectsMegan = completedProjects.filter(p => p.projectManager === "MEGAN");
  
  const ytdRevenueMegan = completedProjectsMegan
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      return dateToUse && new Date(dateToUse).getFullYear() === currentYear;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      return sum + quote;
    }, 0);
  
  const mtdRevenueMegan = completedProjectsMegan
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      if (!dateToUse) return false;
      const deliveryDate = new Date(dateToUse);
      return deliveryDate.getFullYear() === currentYear && deliveryDate.getMonth() === currentMonth;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      return sum + quote;
    }, 0);

  // Revenue calculations completed

  // JOBS IN PRODUCTION calculations (LUMION or MODELING_WORKING status)
  const jobsInProduction = projects.filter(p => ["LUMION", "MODELING_WORKING"].includes(p.projectStatus));
  const jobsInProductionMeganProjects = jobsInProduction.filter(p => p.projectManager === "MEGAN");
  
  const jobsInProductionMegan = jobsInProductionMeganProjects.length;
  const jobsInProductionTotal = jobsInProduction.length;
  
  const jobsInProductionVolumeMegan = jobsInProductionMeganProjects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  const jobsInProductionVolumeTotal = jobsInProduction.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);

  // JOBS ABOUT TO START calculations (QUOTE or SERVICE_AGREEMENT status)
  const jobsAboutToStart = projects.filter(p => ["QUOTE", "SERVICE_AGREEMENT"].includes(p.projectStatus));
  const jobsAboutToStartMeganProjects = jobsAboutToStart.filter(p => p.projectManager === "MEGAN");
  
  const jobsAboutToStartMegan = jobsAboutToStartMeganProjects.length;
  const jobsAboutToStartTotal = jobsAboutToStart.length;
  
  const jobsAboutToStartVolumeMegan = jobsAboutToStartMeganProjects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  const jobsAboutToStartVolumeTotal = jobsAboutToStart.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);

  // OUTSTANDING INVOICES calculations (INVOICE_SENT status)
  const outstandingInvoices = projects.filter(p => p.projectStatus === "INVOICE_SENT");
  const outstandingInvoicesMegan = outstandingInvoices.filter(p => p.projectManager === "MEGAN");
  
  const outstandingInvoicesCountMegan = outstandingInvoicesMegan.length;
  const outstandingInvoicesCountTotal = outstandingInvoices.length;
  
  const outstandingInvoicesQuoteMegan = outstandingInvoicesMegan.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  const outstandingInvoicesQuoteTotal = outstandingInvoices.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);

  // STATUS PROGRESS - DAY (projects updated today)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  
  const statusProgressToday = projects.filter(p => {
    if (!p.updatedAt) return false;
    const updatedDate = new Date(p.updatedAt);
    return updatedDate >= today && updatedDate < tomorrow;
  });
  
  const statusProgressTodayMegan = statusProgressToday.filter(p => p.projectManager === "MEGAN").length;
  const statusProgressTodayTotal = statusProgressToday.length;

  // STATUS PROGRESS - LAST 7 DAYS (projects updated in last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  
  const statusProgressLast7Days = projects.filter(p => {
    if (!p.updatedAt) return false;
    const updatedDate = new Date(p.updatedAt);
    return updatedDate >= sevenDaysAgo;
  });
  
  const statusProgressLast7DaysMegan = statusProgressLast7Days.filter(p => p.projectManager === "MEGAN").length;
  const statusProgressLast7DaysTotal = statusProgressLast7Days.length;

  // PRODUCTION COST PERCENTAGE - YTD (production cost as percentage of quotes)
  const meganProjects = projects.filter(p => p.projectManager === "MEGAN");
  
  const meganTotalQuotes = meganProjects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  const meganTotalProductionCosts = meganProjects.reduce((sum, p) => sum + parseFloat(p.productionCost || "0"), 0);
  const productionCostPercentageMegan = meganTotalQuotes > 0 ? (meganTotalProductionCosts / meganTotalQuotes) * 100 : 0;
  
  const totalQuotes = projects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  const totalProductionCosts = projects.reduce((sum, p) => sum + parseFloat(p.productionCost || "0"), 0);
  const productionCostPercentageTotal = totalQuotes > 0 ? (totalProductionCosts / totalQuotes) * 100 : 0;

  // Monthly Revenue Chart Data
  const monthlyGoals = [
    { month: 'Jan', goal: 30000, historical: 31160 },
    { month: 'Feb', goal: 30000, historical: 24309 },
    { month: 'Mar', goal: 30000, historical: 24079 },
    { month: 'Apr', goal: 30000, historical: 36671 },
    { month: 'May', goal: 30000, historical: 26630 },
    { month: 'Jun', goal: 30000, historical: 27716 },
    { month: 'Jul', goal: 30000, historical: 31629 },
    { month: 'Aug', goal: 30000, historical: 25140 },
    { month: 'Sep', goal: 35000, historical: null },
    { month: 'Oct', goal: 35000, historical: null },
    { month: 'Nov', goal: 35000, historical: null },
    { month: 'Dec', goal: 35000, historical: null },
  ];

  // Calculate actual revenue for current year months - ONLY count projects marked COMPLETE using actualDelivery date
  const calculateMonthlyRevenue = (monthIndex: number) => {
    return completedProjects
      .filter(p => {
        // Only use actualDelivery (date marked COMPLETE) for volume counting
        if (!p.actualDelivery) return false;
        const projectDate = new Date(p.actualDelivery);
        return projectDate.getFullYear() === currentYear && projectDate.getMonth() === monthIndex;
      })
      .reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
  };

  // Build chart data combining historical and calculated values
  const chartData = monthlyGoals.map((item, index) => ({
    month: item.month,
    goal: item.goal,
    actual: item.historical !== null ? item.historical : calculateMonthlyRevenue(index),
  }));

  // Job Types Pie Chart Data - BASELINE approach with dynamic calculation
  // Set baseline cutoff date - projects before this are "historical baseline"
  const baselineCutoffDate = new Date('2025-01-17'); // Today's date as baseline
  
  // Split projects into baseline (historical) and new (after cutoff)
  const baselineProjects = projects.filter(p => {
    const dateToUse = new Date(p.actualDelivery || p.entryDate || '1900-01-01');
    return dateToUse <= baselineCutoffDate;
  });

  const newProjects = projects.filter(p => {
    const dateToUse = new Date(p.actualDelivery || p.entryDate || '1900-01-01');
    return dateToUse > baselineCutoffDate;
  });

  // Normalize job type function 
  const normalizeJobType = (jobType: string, jobTypeOption?: string): string => {
    const type = (jobType || "").toUpperCase().trim();
    const option = (jobTypeOption || "").toUpperCase().trim();
    
    if (type.includes("RENDERING") || type === "RENDERINGS") {
      if (option.includes("EXTERIOR") || option.includes("OUTSIDE") || option.includes("ANIMATION")) return "Exterior Renderings";
      if (option.includes("INTERIOR") || option.includes("INSIDE")) return "Interior Renderings";
      return "Exterior Renderings"; // Default
    }
    
    if (type.includes("SITE") && type.includes("PLAN")) return "Site Plans";
    if (type.includes("FLOOR") || type === "FLOORPLANS") return "Floorplans";
    if (type.includes("VIRTUAL") || type.includes("STAGING")) return "Virtual Staging";
    if (type === "MULTIPLE_ASSETS" || type.includes("MULTIPLE")) return "Exterior Renderings";
    
    return "Exterior Renderings"; // Default fallback
  };

  // Calculate baseline revenue from historical projects
  const baselineRevenue: Record<string, number> = {
    'Exterior Renderings': 0,
    'Interior Renderings': 0,
    'Floorplans': 0,
    'Site Plans': 0,
    'Virtual Staging': 0
  };

  baselineProjects.forEach(p => {
    const normalizedType = normalizeJobType(p.jobType, p.jobTypeOption);
    const revenue = parseFloat(p.projectQuote || "0");
    baselineRevenue[normalizedType] += revenue;
  });

  // Calculate additional revenue from new projects
  const additionalRevenue: Record<string, number> = {
    'Exterior Renderings': 0,
    'Interior Renderings': 0,
    'Floorplans': 0,
    'Site Plans': 0,
    'Virtual Staging': 0
  };

  newProjects.forEach(p => {
    const normalizedType = normalizeJobType(p.jobType, p.jobTypeOption);
    const revenue = parseFloat(p.projectQuote || "0");
    additionalRevenue[normalizedType] += revenue;
  });

  // Combine baseline + additional revenue
  const finalRevenue = {
    'Exterior Renderings': baselineRevenue['Exterior Renderings'] + additionalRevenue['Exterior Renderings'],
    'Interior Renderings': baselineRevenue['Interior Renderings'] + additionalRevenue['Interior Renderings'], 
    'Floorplans': baselineRevenue['Floorplans'] + additionalRevenue['Floorplans'],
    'Site Plans': baselineRevenue['Site Plans'] + additionalRevenue['Site Plans'],
    'Virtual Staging': baselineRevenue['Virtual Staging'] + additionalRevenue['Virtual Staging']
  };

  // Build job types data with baseline + new totals
  const canonicalCategories = [
    { name: 'Exterior Renderings', color: '#3b82f6' },
    { name: 'Interior Renderings', color: '#ef4444' },
    { name: 'Floorplans', color: '#10b981' },
    { name: 'Site Plans', color: '#8b5cf6' },
    { name: 'Virtual Staging', color: '#f59e0b' },
  ];

  const jobTypesData = canonicalCategories
    .map(({ name, color }) => ({
      name,
      value: finalRevenue[name as keyof typeof finalRevenue] || 0,
      color,
    }))
    .filter(item => item.value > 0);

  // Debug logging
  if (typeof window !== 'undefined') {
    console.log('YTD Revenue Baseline Approach:', {
      cutoffDate: baselineCutoffDate.toLocaleDateString(),
      baselineProjectCount: baselineProjects.length,
      newProjectCount: newProjects.length,
      totalProjectCount: projects.length,
      baseline: baselineRevenue,
      additional: additionalRevenue,
      final: finalRevenue,
      totalBaseline: Object.values(baselineRevenue).reduce((a, b) => a + b, 0),
      totalNew: Object.values(additionalRevenue).reduce((a, b) => a + b, 0),
      totalFinal: Object.values(finalRevenue).reduce((a, b) => a + b, 0)
    });
  }

  const stats = {
    activeProjects: projects.filter(p => !["COMPLETE_PAID", "REVISIONS"].includes(p.projectStatus)).length,
    totalRevenue: projects.reduce((sum, p) => sum + (parseFloat(p.projectQuote || "0")), 0),
    pendingProjects: projects.filter(p => ["QUOTE", "SERVICE_AGREEMENT"].includes(p.projectStatus)).length,
    completedProjects: completedProjects.length,
    ytdRevenue,
    mtdRevenue,
    ytdRevenueMegan,
    mtdRevenueMegan,
    // New main metrics
    jobsInProductionMegan,
    jobsInProductionTotal,
    jobsInProductionVolumeMegan,
    jobsInProductionVolumeTotal,
    jobsAboutToStartMegan,
    jobsAboutToStartTotal,
    jobsAboutToStartVolumeMegan,
    jobsAboutToStartVolumeTotal,
    outstandingInvoicesCountMegan,
    outstandingInvoicesCountTotal,
    outstandingInvoicesQuoteMegan,
    outstandingInvoicesQuoteTotal,
    // Status Progress metrics
    statusProgressTodayMegan,
    statusProgressTodayTotal,
    statusProgressLast7DaysMegan,
    statusProgressLast7DaysTotal,
    // Production cost percentage metrics
    productionCostPercentageMegan,
    productionCostPercentageTotal,
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const generateReport = () => {
    // Implement report generation logic based on reportType and dateRange
    console.log(`Generating ${reportType} report for ${dateRange}`);
  };

  const exportReport = () => {
    // Generate report data
    const reportData = {
      reportType,
      dateRange,
      generatedAt: new Date().toISOString(),
      summary: stats,
      projects: projects.filter(project => {
        const projectDate = new Date(project.entryDate);
        const targetDate = new Date(dateRange);
        
        switch (reportType) {
          case "daily":
            return projectDate.toDateString() === targetDate.toDateString();
          case "weekly":
            const weekStart = new Date(targetDate);
            weekStart.setDate(targetDate.getDate() - targetDate.getDay());
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);
            return projectDate >= weekStart && projectDate <= weekEnd;
          case "monthly":
            return projectDate.getMonth() === targetDate.getMonth() && 
                   projectDate.getFullYear() === targetDate.getFullYear();
          default:
            return true;
        }
      })
    };

    // Export as JSON
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `rendering_studio_${reportType}_report_${dateRange}.json`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    // Direct download from API endpoint
    const timestamp = new Date().toISOString().split('T')[0];
    const link = document.createElement("a");
    link.href = `/api/export/csv`;
    link.download = `rendering-studio-projects-${timestamp}.csv`;
    link.click();
  };

  const fetchStatusChanges = async () => {
    setIsLoadingStatusChanges(true);
    try {
      const response = await fetch(`/api/status-changes/${statusChangeDate}`);
      if (!response.ok) throw new Error('Failed to fetch status changes');
      const data = await response.json();
      setStatusChanges(data);
    } catch (error) {
      console.error('Error fetching status changes:', error);
      setStatusChanges([]);
    } finally {
      setIsLoadingStatusChanges(false);
    }
  };

  const formatStatusName = (status: string) => {
    return status
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center space-x-3">
        <AppHeader 
          title="Dashboard" 
          subtitle="Live financial metrics and project performance tracking" 
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report Configuration</CardTitle>
          <CardDescription>Configure and generate custom project reports</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Report Type</label>
              <Select value={reportType} onValueChange={setReportType}>
                <SelectTrigger data-testid="select-report-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily Report</SelectItem>
                  <SelectItem value="weekly">Weekly Report</SelectItem>
                  <SelectItem value="monthly">Monthly Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date Range</label>
              <Input
                type="date"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                data-testid="input-date-range"
              />
            </div>
            <div className="flex items-end space-x-2">
              <Button 
                onClick={generateReport}
                className="bg-red-earth hover:bg-red-earth/90"
                data-testid="button-generate-report"
              >
                <BarChart3 className="h-4 w-4 mr-2" />
                Generate Report
              </Button>
              <Button 
                variant="outline" 
                onClick={exportReport}
                data-testid="button-export-report"
              >
                <FileText className="h-4 w-4 mr-2" />
                Export JSON
              </Button>
              <Button 
                variant="outline"
                onClick={exportCsv}
                className="bg-green-600 hover:bg-green-700 text-white"
                data-testid="button-export-csv"
              >
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Status Change Report Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Activity className="h-5 w-5 mr-2 text-purple-600" />
            Status Change Report
          </CardTitle>
          <CardDescription>View all jobs that changed status on a specific date</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Date</label>
              <Input
                type="date"
                value={statusChangeDate}
                onChange={(e) => setStatusChangeDate(e.target.value)}
                data-testid="input-status-change-date"
              />
            </div>
            <div className="flex items-end">
              <Button 
                onClick={fetchStatusChanges}
                className="bg-purple-600 hover:bg-purple-700 text-white"
                disabled={isLoadingStatusChanges}
                data-testid="button-generate-status-report"
              >
                <Calendar className="h-4 w-4 mr-2" />
                {isLoadingStatusChanges ? 'Loading...' : 'Generate Status Report'}
              </Button>
            </div>
          </div>

          {/* Status Changes Results */}
          {statusChanges.length > 0 && (
            <div className="mt-6">
              <h3 className="text-lg font-semibold mb-4">
                Status Changes for {new Date(statusChangeDate).toLocaleDateString()}
              </h3>
              <div className="space-y-3">
                {statusChanges.map((change) => (
                  <div 
                    key={change.id} 
                    className="border border-gray-200 rounded-lg p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                    data-testid={`status-change-${change.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="font-semibold text-gray-900">{change.orderNumber}</span>
                          <span className="text-gray-600">•</span>
                          <span className="text-gray-700">{change.projectName}</span>
                        </div>
                        <div className="flex items-center space-x-3">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                            {formatStatusName(change.oldStatus)}
                          </span>
                          <ArrowRight className="h-4 w-4 text-gray-400" />
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                            {formatStatusName(change.newStatus)}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-gray-500">
                        {new Date(change.changedAt).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusChanges.length === 0 && !isLoadingStatusChanges && statusChangeDate && (
            <div className="mt-6 text-center py-8 text-gray-500">
              <FileX className="h-12 w-12 mx-auto mb-3 text-gray-300" />
              <p>No status changes found for this date.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Revenue Goal vs Actual Chart Section */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Revenue Analytics</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Monthly Goal vs Actual Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <BarChart3 className="h-5 w-5 mr-2 text-blue-600" />
                Monthly Goal vs Actual Revenue
              </CardTitle>
              <CardDescription>
                2025 monthly revenue targets compared to actual performance
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart
                    width={500}
                    height={300}
                    data={chartData}
                    margin={{
                      top: 20,
                      right: 30,
                      left: 20,
                      bottom: 5,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis 
                      domain={[0, 45000]}
                      ticks={[10000, 20000, 25000, 30000, 35000, 40000, 45000]}
                      tickFormatter={(value) => `$${(value / 1000).toFixed(0)}K`}
                    />
                    <Tooltip 
                      formatter={(value, name) => [
                        `$${Number(value).toLocaleString()}`, 
                        name
                      ]}
                      labelFormatter={(label) => `${label} 2025`}
                    />
                    <Legend />
                    <Bar 
                      dataKey="goal" 
                      fill="#6b7280" 
                      name="Goal"
                      opacity={0.7}
                    />
                    <Bar 
                      dataKey="actual" 
                      fill="#3b82f6" 
                      name="Actual"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="actual" 
                      stroke="#ef4444" 
                      strokeWidth={3}
                      dot={{ fill: '#ef4444', strokeWidth: 2, r: 4 }}
                      name="Trend"
                      connectNulls={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Job Types Distribution Pie Chart */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <TrendingUp className="h-5 w-5 mr-2 text-green-600" />
                Job Types Distribution
              </CardTitle>
              <CardDescription>
                Breakdown of project types across all projects
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart width={400} height={400}>
                    <Pie
                      data={jobTypesData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, value, percent }) => 
                        `${name}: $${value.toLocaleString()} (${(percent * 100).toFixed(0)}%)`
                      }
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {jobTypesData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Monthly Goals Thermometer */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Activity className="h-5 w-5 mr-2 text-red-600" />
                {currentMonthName.toUpperCase()} GOALS
              </CardTitle>
              <CardDescription>
                Monthly revenue target vs current progress
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-80 w-full flex flex-col items-center justify-center">
                {/* Thermometer Visual */}
                <div className="relative">
                  {/* Thermometer Container */}
                  <div className="w-16 h-60 bg-gray-200 rounded-full relative border-4 border-gray-300 shadow-lg">
                    {/* Goal markings */}
                    <div className="absolute right-full mr-2 top-0 text-xs text-gray-600 font-medium">
                      ${currentMonth === 7 ? '30K' : '35K'}
                    </div>
                    <div className="absolute right-full mr-2 top-1/2 -translate-y-1/2 text-xs text-gray-600">
                      ${currentMonth === 7 ? '15K' : '17.5K'}
                    </div>
                    <div className="absolute right-full mr-2 bottom-0 text-xs text-gray-600">
                      $0
                    </div>
                    
                    {/* Thermometer Fill */}
                    <div 
                      className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-red-600 via-orange-500 to-green-500 rounded-full transition-all duration-1000 ease-out"
                      style={{ 
                        height: `${Math.min((currentMonth === 7 ? 25140 : mtdRevenue) / (currentMonth === 7 ? 30000 : 35000) * 100, 100)}%` 
                      }}
                    ></div>
                    
                    {/* Current level indicator */}
                    <div 
                      className="absolute left-full ml-2 w-0 h-0 border-l-4 border-r-4 border-b-4 border-l-transparent border-r-transparent border-b-gray-700"
                      style={{ 
                        bottom: `${Math.min((currentMonth === 7 ? 25140 : mtdRevenue) / (currentMonth === 7 ? 30000 : 35000) * 100, 100)}%`,
                        transform: 'translateY(50%)'
                      }}
                    ></div>
                    <div 
                      className="absolute left-full ml-6 text-sm font-bold text-gray-700 whitespace-nowrap"
                      style={{ 
                        bottom: `${Math.min((currentMonth === 7 ? 25140 : mtdRevenue) / (currentMonth === 7 ? 30000 : 35000) * 100, 100)}%`,
                        transform: 'translateY(50%)'
                      }}
                    >
                      {formatCurrency(currentMonth === 7 ? 25140 : mtdRevenue)}
                    </div>
                  </div>
                  
                  {/* Thermometer bulb */}
                  <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-12 h-12 bg-red-600 rounded-full border-4 border-gray-300 shadow-lg"></div>
                </div>
                
                {/* Progress Information */}
                <div className="mt-6 text-center space-y-2">
                  <div className="text-lg font-bold text-gray-900">
                    {Math.round((currentMonth === 7 ? 24541 : mtdRevenue) / (currentMonth === 7 ? 30000 : 35000) * 100)}% Complete
                  </div>
                  <div className="text-sm text-gray-600">
                    Goal: {formatCurrency(currentMonth === 7 ? 30000 : 35000)}
                  </div>
                  <div className="text-sm text-gray-600">
                    Remaining: {formatCurrency((currentMonth === 7 ? 30000 : 35000) - (currentMonth === 7 ? 24541 : mtdRevenue))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      {/* MAIN Dashboard */}
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">MAIN Dashboard</h2>
        
        {/* Consolidated Manager Dashboard Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* MEGAN Card */}
          <Card className="bg-gradient-to-br from-blue-50 via-green-50 to-purple-50 border-blue-200 shadow-lg">
            <CardContent className="p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4 text-center border-b pb-2">MEGAN</h3>
              
              {/* Revenue */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <TrendingUp className="h-5 w-5 text-green-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Quote totals for completed and paid projects this year">YTD Revenue</span>
                  </div>
                  <span className="text-lg font-bold text-green-700" data-testid="stat-ytd-revenue-net-megan">
                    {formatCurrency(stats.ytdRevenueMegan)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <DollarSign className="h-4 w-4 text-blue-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Quote totals for completed and paid projects this month">{currentMonthName} Revenue</span>
                  </div>
                  <span className="text-md font-bold text-blue-700" data-testid="stat-mtd-revenue-net-megan">
                    {formatCurrency(stats.mtdRevenueMegan)}
                  </span>
                </div>
              </div>
              
              {/* Jobs In Production */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <Play className="h-5 w-5 text-blue-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Defined as jobs in Modeling or Lumion status">In Production</span>
                  </div>
                  <span className="text-lg font-bold text-blue-700" data-testid="stat-jobs-production-megan">
                    {stats.jobsInProductionMegan}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600" data-testid="stat-jobs-production-volume-megan">
                    {formatCurrency(stats.jobsInProductionVolumeMegan)}
                  </span>
                </div>
              </div>
              
              {/* Jobs About to Start */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <Clock className="h-5 w-5 text-yellow-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Jobs with Quote or Service Agreement status">About to Start</span>
                  </div>
                  <span className="text-lg font-bold text-yellow-700" data-testid="stat-jobs-about-start-megan">
                    {stats.jobsAboutToStartMegan}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600" data-testid="stat-jobs-about-start-volume-megan">
                    {formatCurrency(stats.jobsAboutToStartVolumeMegan)}
                  </span>
                </div>
              </div>
              
              {/* Outstanding Invoices */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <FileX className="h-5 w-5 text-red-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Jobs with Invoice Sent status awaiting payment">Outstanding</span>
                  </div>
                  <span className="text-lg font-bold text-red-700" data-testid="stat-outstanding-invoices-count-megan">
                    {stats.outstandingInvoicesCountMegan}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600" data-testid="stat-outstanding-invoices-quote-megan">
                    {formatCurrency(stats.outstandingInvoicesQuoteMegan)}
                  </span>
                </div>
              </div>
              
              {/* Production Cost */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Percent className="h-5 w-5 text-purple-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Year to date production costs as percentage of total quotes">Production Cost</span>
                  </div>
                  <span className="text-lg font-bold text-purple-700" data-testid="stat-production-cost-percentage-megan">
                    {stats.productionCostPercentageMegan.toFixed(1)}%
                  </span>
                </div>
              </div>
              
              {/* Status Progress */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2 bg-white rounded-lg shadow-sm text-center">
                  <Activity className="h-4 w-4 text-emerald-600 mx-auto mb-1" />
                  <div className="text-xs text-gray-500 mb-1">Status Changes</div>
                  <div className="text-xs text-gray-600" title="Project updates made today">Today</div>
                  <div className="text-md font-bold text-emerald-700" data-testid="stat-status-progress-today-megan">
                    {stats.statusProgressTodayMegan}
                  </div>
                </div>
                <div className="p-2 bg-white rounded-lg shadow-sm text-center">
                  <Calendar className="h-4 w-4 text-violet-600 mx-auto mb-1" />
                  <div className="text-xs text-gray-500 mb-1">Status Changes</div>
                  <div className="text-xs text-gray-600" title="Project updates made in the last 7 days">7 Days</div>
                  <div className="text-md font-bold text-violet-700" data-testid="stat-status-progress-7days-megan">
                    {stats.statusProgressLast7DaysMegan}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* COMPANY TOTALS Card */}
          <Card className="bg-gradient-to-br from-gray-50 via-slate-50 to-zinc-50 border-gray-300 shadow-lg">
            <CardContent className="p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4 text-center border-b pb-2">COMPANY TOTALS</h3>
              
              {/* Revenue */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <TrendingUp className="h-5 w-5 text-green-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Quote totals for completed and paid projects this year">YTD Revenue</span>
                  </div>
                  <span className="text-lg font-bold text-green-700" data-testid="stat-ytd-revenue-net">
                    {formatCurrency(stats.ytdRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <DollarSign className="h-4 w-4 text-blue-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Quote totals for completed and paid projects this month">{currentMonthName} Revenue</span>
                  </div>
                  <span className="text-md font-bold text-blue-700" data-testid="stat-mtd-revenue-net">
                    {formatCurrency(stats.mtdRevenue)}
                  </span>
                </div>
              </div>
              
              {/* Jobs In Production */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <Play className="h-5 w-5 text-blue-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Defined as jobs in Modeling or Lumion status">In Production</span>
                  </div>
                  <span className="text-lg font-bold text-blue-700" data-testid="stat-jobs-production-total">
                    {stats.jobsInProductionTotal}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600" data-testid="stat-jobs-production-volume-total">
                    {formatCurrency(stats.jobsInProductionVolumeTotal)}
                  </span>
                </div>
              </div>
              
              {/* Jobs About to Start */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <Clock className="h-5 w-5 text-yellow-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Jobs with Quote or Service Agreement status">About to Start</span>
                  </div>
                  <span className="text-lg font-bold text-yellow-700" data-testid="stat-jobs-about-start-total">
                    {stats.jobsAboutToStartTotal}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600" data-testid="stat-jobs-about-start-volume-total">
                    {formatCurrency(stats.jobsAboutToStartVolumeTotal)}
                  </span>
                </div>
              </div>
              
              {/* Outstanding Invoices */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center">
                    <FileX className="h-5 w-5 text-red-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Jobs with Invoice Sent status awaiting payment">Outstanding</span>
                  </div>
                  <span className="text-lg font-bold text-red-700" data-testid="stat-outstanding-invoices-count-total">
                    {stats.outstandingInvoicesCountTotal}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-600" data-testid="stat-outstanding-invoices-quote-total">
                    {formatCurrency(stats.outstandingInvoicesQuoteTotal)}
                  </span>
                </div>
              </div>
              
              {/* Production Cost */}
              <div className="mb-4 p-3 bg-white rounded-lg shadow-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Percent className="h-5 w-5 text-purple-600 mr-2" />
                    <span className="text-sm font-semibold text-gray-700" title="Year to date production costs as percentage of total quotes">Production Cost</span>
                  </div>
                  <span className="text-lg font-bold text-purple-700" data-testid="stat-production-cost-percentage-total">
                    {stats.productionCostPercentageTotal.toFixed(1)}%
                  </span>
                </div>
              </div>
              
              {/* Status Progress */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2 bg-white rounded-lg shadow-sm text-center">
                  <Activity className="h-4 w-4 text-emerald-600 mx-auto mb-1" />
                  <div className="text-xs text-gray-500 mb-1">Status Changes</div>
                  <div className="text-xs text-gray-600" title="Project updates made today">Today</div>
                  <div className="text-md font-bold text-emerald-700" data-testid="stat-status-progress-today-total">
                    {stats.statusProgressTodayTotal}
                  </div>
                </div>
                <div className="p-2 bg-white rounded-lg shadow-sm text-center">
                  <Calendar className="h-4 w-4 text-violet-600 mx-auto mb-1" />
                  <div className="text-xs text-gray-500 mb-1">Status Changes</div>
                  <div className="text-xs text-gray-600" title="Project updates made in the last 7 days">7 Days</div>
                  <div className="text-md font-bold text-violet-700" data-testid="stat-status-progress-7days-total">
                    {stats.statusProgressLast7DaysTotal}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        <div className="mt-4 text-center">
          <p className="text-xs text-gray-500">
            Revenue: 2025 YTD (Quote totals for COMPLETE_PAID projects) | 
            In Production: LUMION/MODELING status | About to Start: QUOTE/SERVICE_AGREEMENT status | 
            Outstanding: INVOICE_SENT status | Progress: Project updates by timeframe
          </p>
        </div>
      </div>

      <h2 className="text-xl font-semibold text-gray-900 mb-4">Secondary Metrics</h2>

      {/* Combined Manager Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* CURRENT PROJECT DISTRIBUTION */}
        <Card>
          <CardContent className="p-6">
            <BarChart3 className="h-12 w-12 text-blue-400 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-900 mb-4 text-center">CURRENT PROJECT DISTRIBUTION</h3>
            <p className="text-gray-500 mb-6 text-center text-sm">Status breakdown by manager</p>
            
            <div className="grid grid-cols-2 gap-4">
              {/* MEGAN Column */}
              <div>
                <h4 className="text-lg font-semibold text-blue-600 mb-3 text-center">MEGAN</h4>
                <div className="space-y-2 text-sm">
                  {Object.entries(
                    projects.filter(p => p.projectManager === "MEGAN").reduce((acc, project) => {
                      acc[project.projectStatus] = (acc[project.projectStatus] || 0) + 1;
                      return acc;
                    }, {} as Record<string, number>)
                  ).map(([status, count]) => (
                    <div key={status} className="flex justify-between">
                      <span className="text-gray-600">{status.replace('_', ' ')}:</span>
                      <span className="font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* TOTAL Column */}
              <div>
                <h4 className="text-lg font-semibold text-gray-600 mb-3 text-center">TOTAL</h4>
                <div className="space-y-2 text-sm">
                  {Object.entries(
                    projects.reduce((acc, project) => {
                      acc[project.projectStatus] = (acc[project.projectStatus] || 0) + 1;
                      return acc;
                    }, {} as Record<string, number>)
                  ).map(([status, count]) => (
                    <div key={status} className="flex justify-between">
                      <span className="text-gray-600">{status.replace('_', ' ')}:</span>
                      <span className="font-medium">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* YTD REVENUE BY JOB TYPE */}
        <Card>
          <CardContent className="p-6">
            <DollarSign className="h-12 w-12 text-green-400 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-gray-900 mb-4 text-center">YTD REVENUE BY JOB TYPE</h3>
            <p className="text-gray-500 mb-6 text-center text-sm">Quote volumes for completed and paid projects (COMPLETE_PAID only)</p>
            
            <div className="grid grid-cols-2 gap-4">
              {/* MEGAN Column */}
              <div>
                <h4 className="text-lg font-semibold text-blue-600 mb-3 text-center">MEGAN</h4>
                <div className="space-y-2 text-sm">
                  {Object.entries(
                    projects.filter(p => 
                      p.projectManager === "MEGAN" && 
                      p.projectStatus === "COMPLETE_PAID" &&
                      p.actualDelivery && 
                      new Date(p.actualDelivery).getFullYear() === new Date().getFullYear()
                    ).reduce((acc, project) => {
                      const revenue = parseFloat(project.projectQuote || "0");
                      acc[project.jobType] = (acc[project.jobType] || 0) + revenue;
                      return acc;
                    }, {} as Record<string, number>)
                  ).map(([jobType, revenue]) => (
                    <div key={jobType} className="flex justify-between">
                      <span className="text-gray-600">{jobType.replace('_', ' ')}:</span>
                      <span className="font-medium">{formatCurrency(revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* TOTAL Column */}
              <div>
                <h4 className="text-lg font-semibold text-gray-600 mb-3 text-center">TOTAL</h4>
                <div className="space-y-2 text-sm">
                  {Object.entries(
                    projects.filter(p => 
                      p.projectStatus === "COMPLETE_PAID" &&
                      p.actualDelivery && 
                      new Date(p.actualDelivery).getFullYear() === new Date().getFullYear()
                    ).reduce((acc, project) => {
                      const revenue = parseFloat(project.projectQuote || "0");
                      acc[project.jobType] = (acc[project.jobType] || 0) + revenue;
                      return acc;
                    }, {} as Record<string, number>)
                  ).map(([jobType, revenue]) => (
                    <div key={jobType} className="flex justify-between">
                      <span className="text-gray-600">{jobType.replace('_', ' ')}:</span>
                      <span className="font-medium">{formatCurrency(revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
