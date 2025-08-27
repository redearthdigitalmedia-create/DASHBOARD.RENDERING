import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart3, TrendingUp, DollarSign, Clock, CheckCircle, FileText, Download, Upload } from "lucide-react";
import { ExcelUploader } from "@/components/ExcelUploader";
import type { Project } from "@shared/schema";
import { AppHeader } from "@/components/AppHeader";

export default function Reports() {
  const [reportType, setReportType] = useState("daily");
  const [dateRange, setDateRange] = useState(new Date().toISOString().split('T')[0]);

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Calculate financial metrics
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const currentMonthName = new Date().toLocaleString('default', { month: 'long' });
  
  const completedProjects = projects.filter(p => p.projectStatus === "COMPLETE");
  

  
  // Overall Revenue Net calculations - using entry date if no actual delivery date
  const ytdRevenueNet = completedProjects
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      return dateToUse && new Date(dateToUse).getFullYear() === currentYear;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      const productionCost = parseFloat(p.productionCost || "0");
      return sum + (quote - productionCost);
    }, 0);
  
  const mtdRevenueNet = completedProjects
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      if (!dateToUse) return false;
      const deliveryDate = new Date(dateToUse);
      return deliveryDate.getFullYear() === currentYear && deliveryDate.getMonth() === currentMonth;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      const productionCost = parseFloat(p.productionCost || "0");
      return sum + (quote - productionCost);
    }, 0);

  // MEGAN Revenue Net calculations
  const completedProjectsMegan = completedProjects.filter(p => p.projectManager === "MEGAN");
  
  const ytdRevenueNetMegan = completedProjectsMegan
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      return dateToUse && new Date(dateToUse).getFullYear() === currentYear;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      const productionCost = parseFloat(p.productionCost || "0");
      return sum + (quote - productionCost);
    }, 0);
  
  const mtdRevenueNetMegan = completedProjectsMegan
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      if (!dateToUse) return false;
      const deliveryDate = new Date(dateToUse);
      return deliveryDate.getFullYear() === currentYear && deliveryDate.getMonth() === currentMonth;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      const productionCost = parseFloat(p.productionCost || "0");
      return sum + (quote - productionCost);
    }, 0);

  // SELENA Revenue Net calculations
  const completedProjectsSelena = completedProjects.filter(p => p.projectManager === "SELENA");
  
  const ytdRevenueNetSelena = completedProjectsSelena
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      return dateToUse && new Date(dateToUse).getFullYear() === currentYear;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      const productionCost = parseFloat(p.productionCost || "0");
      return sum + (quote - productionCost);
    }, 0);
  
  const mtdRevenueNetSelena = completedProjectsSelena
    .filter(p => {
      const dateToUse = p.actualDelivery || p.entryDate;
      if (!dateToUse) return false;
      const deliveryDate = new Date(dateToUse);
      return deliveryDate.getFullYear() === currentYear && deliveryDate.getMonth() === currentMonth;
    })
    .reduce((sum, p) => {
      const quote = parseFloat(p.projectQuote || "0");
      const productionCost = parseFloat(p.productionCost || "0");
      return sum + (quote - productionCost);
    }, 0);

  const stats = {
    activeProjects: projects.filter(p => !["COMPLETE", "REVISIONS"].includes(p.projectStatus)).length,
    totalRevenue: projects.reduce((sum, p) => sum + (parseFloat(p.projectQuote || "0")), 0),
    pendingProjects: projects.filter(p => ["QUOTE", "SERVICE_AGREEMENT"].includes(p.projectStatus)).length,
    completedProjects: completedProjects.length,
    ytdRevenueNet,
    mtdRevenueNet,
    ytdRevenueNetMegan,
    mtdRevenueNetMegan,
    ytdRevenueNetSelena,
    mtdRevenueNetSelena,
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

      {/* Excel Upload Section */}
      <ExcelUploader onUploadComplete={() => window.location.reload()} />

      {/* Revenue Net Dashboard - Single Row */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Revenue Net Dashboard</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Overall Revenue Net */}
          <Card className="bg-gradient-to-r from-green-50 to-blue-50 border-green-200">
            <CardContent className="p-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 text-center">Overall</h3>
              <div className="space-y-4">
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <DollarSign className="h-5 w-5 text-green-600 mr-2" />
                    <span className="text-xs text-gray-500">2025 YTD Net</span>
                  </div>
                  <h4 className="text-xl font-bold text-gray-900" data-testid="stat-ytd-revenue-net">
                    {formatCurrency(stats.ytdRevenueNet)}
                  </h4>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <DollarSign className="h-5 w-5 text-blue-600 mr-2" />
                    <span className="text-xs text-gray-500">{currentMonthName} Net</span>
                  </div>
                  <h4 className="text-xl font-bold text-gray-900" data-testid="stat-mtd-revenue-net">
                    {formatCurrency(stats.mtdRevenueNet)}
                  </h4>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* MEGAN Revenue Net */}
          <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200">
            <CardContent className="p-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 text-center">MEGAN</h3>
              <div className="space-y-4">
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <DollarSign className="h-5 w-5 text-purple-600 mr-2" />
                    <span className="text-xs text-gray-500">2025 YTD Net</span>
                  </div>
                  <h4 className="text-xl font-bold text-gray-900" data-testid="stat-ytd-revenue-net-megan">
                    {formatCurrency(stats.ytdRevenueNetMegan)}
                  </h4>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <DollarSign className="h-5 w-5 text-pink-600 mr-2" />
                    <span className="text-xs text-gray-500">{currentMonthName} Net</span>
                  </div>
                  <h4 className="text-xl font-bold text-gray-900" data-testid="stat-mtd-revenue-net-megan">
                    {formatCurrency(stats.mtdRevenueNetMegan)}
                  </h4>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* SELENA Revenue Net */}
          <Card className="bg-gradient-to-r from-orange-50 to-red-50 border-orange-200">
            <CardContent className="p-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 text-center">SELENA</h3>
              <div className="space-y-4">
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <DollarSign className="h-5 w-5 text-orange-600 mr-2" />
                    <span className="text-xs text-gray-500">2025 YTD Net</span>
                  </div>
                  <h4 className="text-xl font-bold text-gray-900" data-testid="stat-ytd-revenue-net-selena">
                    {formatCurrency(stats.ytdRevenueNetSelena)}
                  </h4>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center mb-2">
                    <DollarSign className="h-5 w-5 text-red-600 mr-2" />
                    <span className="text-xs text-gray-500">{currentMonthName} Net</span>
                  </div>
                  <h4 className="text-xl font-bold text-gray-900" data-testid="stat-mtd-revenue-net-selena">
                    {formatCurrency(stats.mtdRevenueNetSelena)}
                  </h4>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        <p className="text-xs text-gray-500 mt-2 text-center">Quote minus Production Cost for COMPLETE projects (using delivery date when available, entry date as fallback)</p>
      </div>

      {/* Excel Import Section */}
      <div className="mb-8">
        <ExcelUploader />
      </div>

      {/* Additional Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 bg-blue-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <h3 className="text-2xl font-bold text-gray-900" data-testid="stat-active-projects">
                  {stats.activeProjects}
                </h3>
                <p className="text-blue-600 font-medium">Active Projects</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-green-50 border-green-200">
          <CardContent className="p-6">
            <div className="flex items-center">
              <div className="p-3 bg-green-100 rounded-lg">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <h3 className="text-2xl font-bold text-gray-900" data-testid="stat-completed-projects">
                  {stats.completedProjects}
                </h3>
                <p className="text-green-600 font-medium">Completed Projects</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Placeholder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardContent className="p-8 text-center">
            <BarChart3 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Project Status Distribution</h3>
            <p className="text-gray-500 mb-4">Visual breakdown of project statuses</p>
            <div className="space-y-2 text-sm text-left">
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
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-8 text-center">
            <DollarSign className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Revenue by Job Type</h3>
            <p className="text-gray-500 mb-4">Financial breakdown by project types</p>
            <div className="space-y-2 text-sm text-left">
              {Object.entries(
                projects.reduce((acc, project) => {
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
