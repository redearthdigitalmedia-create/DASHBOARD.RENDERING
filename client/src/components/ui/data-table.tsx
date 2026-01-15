import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Edit2, Trash2, Search, Filter, Check, X, Pencil, FileText, Mail, FileSignature, ChevronDown, ChevronRight } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Project } from "@shared/schema";
import { useState } from "react";

interface DataTableProps {
  projects: Project[];
  onEdit: (project: Project) => void;
  onDelete: (id: string) => void;
}

const statusColors = {
  QUOTE: "bg-yellow-100 text-yellow-800",
  SERVICE_AGREEMENT: "bg-white text-gray-900 border border-gray-300",
  MODELING_WORKING: "bg-cyan-100 text-cyan-800",
  LUMION: "bg-purple-100 text-purple-800",
  INVOICE_SENT: "bg-orange-100 text-orange-800",
  COMPLETE: "bg-green-100 text-green-800",
  COMPLETE_PAID: "bg-emerald-100 text-emerald-800",
  REVISIONS: "bg-red-100 text-red-800",
};

const jobTypeColors = {
  RENDERINGS: "bg-blue-100 text-blue-800",
  FLOORPLANS: "bg-green-100 text-green-800", 
  SITE_PLANS: "bg-purple-100 text-purple-800",
  VIRTUAL_STAGING: "bg-orange-100 text-orange-800",
  MULTIPLE_ASSETS: "bg-indigo-100 text-indigo-800",
};

const formatCurrency = (amount: string | null) => {
  if (!amount) return "-";
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(parseFloat(amount));
};

const calculateProductionPercentage = (productionCost: string | null, quote: string | null) => {
  if (!productionCost || !quote || parseFloat(productionCost) === 0 || parseFloat(quote) === 0) {
    return "0%";
  }
  const percentage = (parseFloat(productionCost) / parseFloat(quote)) * 100;
  return `${Math.round(percentage)}%`;
};

const formatDate = (dateString: string | null) => {
  if (!dateString) return '';
  // Parse date string in local timezone to prevent one-day-behind issue
  const [year, month, day] = dateString.split('-');
  const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
  return date.toLocaleDateString();
};

const formatJobType = (jobType: string | null | undefined) => {
  if (!jobType) return '';
  return jobType.replace('_', ' ');
};

const formatJobTypeOption = (option: string | null | undefined) => {
  if (!option) return '';
  return option.replace('_', ' ');
};

const formatJobTypeOptionDetail = (detail: string | null | undefined) => {
  if (!detail) return '';
  return detail.replace('_', ' ');
};

const formatStatus = (status: string | null | undefined) => {
  if (!status) return '';
  return status.replace('_', ' ');
};

const getJobTypeBadgeColor = (jobType: string) => {
  return jobTypeColors[jobType as keyof typeof jobTypeColors] || "bg-gray-100 text-gray-800";
};

const getStatusBadgeColor = (status: string) => {
  return statusColors[status as keyof typeof statusColors] || "bg-gray-100 text-gray-800";
};

const projectManagerEmails: Record<string, string> = {
  MEGAN: "megan@redearthmarketing.com",
  SELENA: "selena@redearthmarketing.com",
  JOHN: "john@redearthmarketing.com",
  GREG: "greg@redearthmarketing.com",
};

export function DataTable({ projects, onEdit, onDelete }: DataTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  // Default: hide COMPLETE_PAID orders
  const [filterStatus, setFilterStatus] = useState<string[]>([
    'QUOTE',
    'SERVICE_AGREEMENT',
    'MODELING_WORKING',
    'LUMION',
    'INVOICE_SENT',
    'COMPLETE',
    'REVISIONS'
  ]);
  const [filterManager, setFilterManager] = useState("");
  const [filterJobType, setFilterJobType] = useState("");
  const [editingStatus, setEditingStatus] = useState<string | null>(null);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());
  const [editingProductionCost, setEditingProductionCost] = useState<string | null>(null);
  const [productionCostValue, setProductionCostValue] = useState<string>("");
  const [editingQuote, setEditingQuote] = useState<string | null>(null);
  const [quoteValue, setQuoteValue] = useState<string>("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PUT", `/api/projects/${id}`, { projectStatus: status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Success", description: "Project status updated successfully" });
      setEditingStatus(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update project status",
        variant: "destructive",
      });
      setEditingStatus(null);
    },
  });

  const updateProductionCostMutation = useMutation({
    mutationFn: async ({ id, productionCost }: { id: string; productionCost: string }) => {
      await apiRequest("PUT", `/api/projects/${id}`, { productionCost });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Success", description: "Production cost updated" });
      setEditingProductionCost(null);
      setProductionCostValue("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update production cost",
        variant: "destructive",
      });
      setEditingProductionCost(null);
      setProductionCostValue("");
    },
  });

  const updateQuoteMutation = useMutation({
    mutationFn: async ({ id, projectQuote }: { id: string; projectQuote: string }) => {
      await apiRequest("PUT", `/api/projects/${id}`, { projectQuote });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Success", description: "Quote updated" });
      setEditingQuote(null);
      setQuoteValue("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update quote",
        variant: "destructive",
      });
      setEditingQuote(null);
      setQuoteValue("");
    },
  });

  const sendQuoteMutation = useMutation({
    mutationFn: async ({ id, emailTo }: { id: string; emailTo: string }) => {
      return await apiRequest("POST", `/api/send-pdf-quote/${id}`, { emailTo });
    },
    onSuccess: (data: any) => {
      toast({ 
        title: "Success", 
        description: `Quote sent successfully to ${data.emailTo || 'project manager'}` 
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send quote",
        variant: "destructive",
      });
    },
  });

  const sendServiceAgreementMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("POST", `/api/send-service-agreement/${id}`, {});
    },
    onSuccess: (data: any) => {
      toast({ 
        title: "Success", 
        description: `Service Agreement sent successfully to ${data.clientEmail || 'client'}` 
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send Service Agreement",
        variant: "destructive",
      });
    },
  });

  const handleStatusChange = (projectId: string, newStatus: string) => {
    updateStatusMutation.mutate({ id: projectId, status: newStatus });
  };

  const handleProductionCostEdit = (project: Project) => {
    setEditingProductionCost(project.id);
    setProductionCostValue(project.productionCost || "");
  };

  const handleProductionCostSave = (projectId: string) => {
    const cleanedValue = productionCostValue.replace(/[^0-9.]/g, '');
    updateProductionCostMutation.mutate({ id: projectId, productionCost: cleanedValue || "0" });
  };

  const handleProductionCostKeyDown = (e: React.KeyboardEvent, projectId: string) => {
    if (e.key === 'Enter') {
      handleProductionCostSave(projectId);
    } else if (e.key === 'Escape') {
      setEditingProductionCost(null);
      setProductionCostValue("");
    }
  };

  const handleQuoteEdit = (project: Project) => {
    setEditingQuote(project.id);
    setQuoteValue(project.projectQuote || "");
  };

  const handleQuoteSave = (projectId: string) => {
    const cleanedValue = quoteValue.replace(/[^0-9.]/g, '');
    updateQuoteMutation.mutate({ id: projectId, projectQuote: cleanedValue || "0" });
  };

  const handleQuoteKeyDown = (e: React.KeyboardEvent, projectId: string) => {
    if (e.key === 'Enter') {
      handleQuoteSave(projectId);
    } else if (e.key === 'Escape') {
      setEditingQuote(null);
      setQuoteValue("");
    }
  };

  const handleEdit = (project: Project) => {
    onEdit(project);
  };

  const handleDelete = (id: string) => {
    onDelete(id);
  };

  const handleViewQuote = (project: Project) => {
    // Open quote document in new tab
    window.open(`/api/projects/${project.id}/view-quote`, '_blank');
  };

  const handleSendQuote = (project: Project) => {
    const emailTo = projectManagerEmails[project.projectManager] || projectManagerEmails.MEGAN;
    sendQuoteMutation.mutate({ id: project.id, emailTo });
  };

  const handleSendServiceAgreement = (project: Project) => {
    if (!project.clientEmail) {
      toast({
        title: "Error",
        description: "Client email is required to send Service Agreement",
        variant: "destructive",
      });
      return;
    }
    sendServiceAgreementMutation.mutate(project.id);
  };

  const filteredProjects = projects.filter(project => {
    const matchesSearch = 
      project.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.contactName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus.length === 0 || filterStatus.includes(project.projectStatus);
    const matchesManager = filterManager === "" || project.projectManager === filterManager;
    const matchesJobType = filterJobType === "" || project.jobType === filterJobType;
    
    return matchesSearch && matchesStatus && matchesManager && matchesJobType;
  });

  // Sort projects by order number for grouping
  const sortedProjects = [...filteredProjects].sort((a, b) => 
    a.orderNumber.localeCompare(b.orderNumber)
  );

  // Group projects by order number
  const projectGroups = sortedProjects.reduce((groups, project) => {
    const orderNum = project.orderNumber;
    if (!groups[orderNum]) {
      groups[orderNum] = [];
    }
    groups[orderNum].push(project);
    return groups;
  }, {} as Record<string, Project[]>);

  // Toggle expand/collapse for an order
  const toggleOrderExpansion = (orderNumber: string) => {
    setExpandedOrders(prev => {
      const newSet = new Set(prev);
      if (newSet.has(orderNumber)) {
        newSet.delete(orderNumber);
      } else {
        newSet.add(orderNumber);
      }
      return newSet;
    });
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 w-full">
      <div className="px-4 py-4 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-1">All Projects</h2>
            <p className="text-sm text-gray-600">Comprehensive view of all project data</p>
          </div>
          <div className="flex space-x-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-3 w-3" />
              <Input
                placeholder="Search projects..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-8 text-xs w-48"
                data-testid="input-search-projects"
              />
            </div>
            <div className="relative">
              <button
                onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                className="px-3 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-red-earth focus:border-red-earth h-8 bg-white flex items-center justify-between min-w-[140px]"
                data-testid="select-filter-status"
              >
                <span>
                  {filterStatus.length === 0 ? 'All Status' : 
                   filterStatus.length === 8 ? 'All Status' :
                   filterStatus.length === 7 && !filterStatus.includes('COMPLETE_PAID') ? 'Active Only' :
                   `${filterStatus.length} selected`}
                </span>
                <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              {statusDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setStatusDropdownOpen(false)}
                  />
                  <div className="absolute z-50 mt-1 w-56 bg-white border border-gray-300 rounded shadow-lg max-h-64 overflow-y-auto">
                    {[
                      { value: 'QUOTE', label: 'Quote' },
                      { value: 'SERVICE_AGREEMENT', label: 'Service Agreement' },
                      { value: 'MODELING_WORKING', label: 'Modeling / Working' },
                      { value: 'LUMION', label: 'Lumion' },
                      { value: 'INVOICE_SENT', label: 'Invoice Sent' },
                      { value: 'COMPLETE', label: 'Complete' },
                      { value: 'COMPLETE_PAID', label: 'Complete / Paid' },
                      { value: 'REVISIONS', label: 'Revisions' },
                    ].map((status) => (
                      <label
                        key={status.value}
                        className="flex items-center px-3 py-2 hover:bg-gray-100 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={filterStatus.includes(status.value)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFilterStatus([...filterStatus, status.value]);
                            } else {
                              setFilterStatus(filterStatus.filter(s => s !== status.value));
                            }
                          }}
                          className="mr-2"
                        />
                        {status.label}
                      </label>
                    ))}
                    <div className="border-t border-gray-200 p-2">
                      <button
                        onClick={() => {
                          setFilterStatus([]);
                          setStatusDropdownOpen(false);
                        }}
                        className="text-xs text-red-earth hover:underline w-full text-left"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
            <select
              value={filterJobType}
              onChange={(e) => setFilterJobType(e.target.value)}
              className="px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-red-earth focus:border-red-earth h-8"
              data-testid="select-filter-job-type"
            >
              <option value="">All Job Types</option>
              <option value="RENDERINGS">Renderings</option>
              <option value="FLOORPLANS">Floorplans</option>
              <option value="SITE_PLANS">Site Plans</option>
              <option value="VIRTUAL_STAGING">Virtual Staging</option>
              <option value="MULTIPLE_ASSETS">Multiple Assets</option>
            </select>
            <select
              value={filterManager}
              onChange={(e) => setFilterManager(e.target.value)}
              className="px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-red-earth focus:border-red-earth h-8"
              data-testid="select-filter-manager"
            >
              <option value="">All Managers</option>
              <option value="MEGAN">Megan</option>
              <option value="SELENA">Selena</option>
              <option value="JOHN">John</option>
              <option value="GREG">Greg</option>
            </select>
          </div>
        </div>
      </div>

      <div className="w-full border border-gray-200 rounded-lg">
        <div className="overflow-auto max-h-[70vh]">
          <table className="w-full table-auto text-xs">
            <thead className="bg-gray-50 sticky top-0 z-20">
              <tr className="h-8 border-b-2 border-gray-300">
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Order #</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Entry Date</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Client</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Contact</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Client Email</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Mgr</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Project Name</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Job Type</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Option</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Detail</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Quote</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Status</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Start</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Vendor</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Prod Cost</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Prod %</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Delivery</th>
                <th className="whitespace-nowrap text-xs px-2 py-1 text-left font-medium bg-gray-50 sticky top-0">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedProjects.length === 0 ? (
                <tr>
                  <td colSpan={18} className="text-center py-4 text-xs">
                    <div className="text-gray-500" data-testid="text-no-projects">
                      No projects found. {searchTerm || filterStatus || filterManager ? "Try adjusting your filters." : "Start by creating your first project."}
                    </div>
                  </td>
                </tr>
              ) : (
              Object.entries(projectGroups).flatMap(([orderNumber, orderProjects], groupIdx) => {
                const isMultiJob = orderProjects.length > 1;
                const isExpanded = expandedOrders.has(orderNumber);
                const isEvenGroup = groupIdx % 2 === 0;
                
                // Calculate totals for multi-job orders
                const totalQuote = orderProjects.reduce((sum, p) => sum + parseFloat(p.projectQuote || "0"), 0);
                const totalProdCost = orderProjects.reduce((sum, p) => sum + parseFloat(p.productionCost || "0"), 0);
                
                const rows: JSX.Element[] = [];
                
                // If multi-job, render summary row first
                if (isMultiJob) {
                  const firstProject = orderProjects[0];
                  const borderColor = isExpanded ? '#16a34a' : '#2563eb'; // green-600 : blue-600
                  const bgColor = isExpanded 
                    ? 'bg-green-50 hover:bg-green-100' 
                    : (isEvenGroup ? 'bg-blue-50 hover:bg-blue-100' : 'bg-white hover:bg-gray-50');
                  const fontWeight = isExpanded ? 'font-bold' : 'font-medium';
                  const shadowClass = isExpanded ? 'shadow-md' : 'shadow-sm';
                  
                  // Check if all jobs are COMPLETE PAID
                  const allCompletePaid = orderProjects.every(p => p.projectStatus === 'COMPLETE_PAID');
                  
                  rows.push(
                    <tr 
                      key={`summary-${orderNumber}`}
                      className={`h-8 cursor-pointer ${bgColor} border-t-4 border-b-4 ${shadowClass} ${fontWeight}`}
                      style={{ borderTopColor: borderColor, borderBottomColor: borderColor }}
                      onClick={() => toggleOrderExpansion(orderNumber)}
                      data-testid={`row-summary-${orderNumber}`}
                    >
                      <td className="px-2 py-1 text-xs">
                        <div className="flex items-center gap-1">
                          {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                          {orderNumber}
                        </div>
                      </td>
                      <td className="px-2 py-1 text-xs">{formatDate(firstProject.entryDate)}</td>
                      <td className="px-2 py-1 text-xs">{firstProject.clientName}</td>
                      <td className="px-2 py-1 text-xs">{firstProject.contactName}</td>
                      <td className="px-2 py-1 text-xs">{firstProject.clientEmail || '-'}</td>
                      <td className="px-2 py-1 text-xs">{firstProject.projectManager}</td>
                      <td className="px-2 py-1 text-xs"></td>
                      <td className="px-2 py-1 text-xs">
                        <Badge className="text-xs px-1.5 py-0.5 bg-indigo-100 text-indigo-800">
                          MULTIPLE JOBS
                        </Badge>
                      </td>
                      <td className="px-2 py-1 text-xs"></td>
                      <td className="px-2 py-1 text-xs"></td>
                      <td className="px-2 py-1 text-xs font-semibold text-green-600">${totalQuote.toFixed(2)}</td>
                      <td className="px-2 py-1 text-xs">
                        {!isExpanded && allCompletePaid && (
                          <Badge 
                            className={`text-xs px-1.5 py-0.5 ${getStatusBadgeColor('COMPLETE_PAID')}`}
                            data-testid={`badge-status-summary-${orderNumber}`}
                          >
                            {formatStatus('COMPLETE_PAID')}
                          </Badge>
                        )}
                      </td>
                      <td className="px-2 py-1 text-xs"></td>
                      <td className="px-2 py-1 text-xs"></td>
                      <td className="px-2 py-1 text-xs font-semibold text-green-600">${totalProdCost.toFixed(2)}</td>
                      <td className="px-2 py-1 text-xs font-medium">
                        {totalQuote > 0 ? `${Math.round((totalProdCost / totalQuote) * 100)}%` : ''}
                      </td>
                      <td className="px-2 py-1 text-xs"></td>
                      <td className="px-2 py-1 text-xs"></td>
                    </tr>
                  );
                }
                
                // Render individual project rows (always for single jobs, conditionally for multi-jobs)
                if (!isMultiJob || isExpanded) {
                  orderProjects.forEach((project, projIdx) => {
                const isFirstInGroup = projIdx === 0 && !isMultiJob;
                const isLastInGroup = projIdx === orderProjects.length - 1 && !isMultiJob;
                
                // Choose border color: green for expanded multi-job, blue for single jobs
                const borderColor = (isMultiJob && isExpanded) ? '#16a34a' : '#2563eb'; // green-600 : blue-600
                
                // Build border classes and styles
                let borderClasses = '';
                let borderStyles: React.CSSProperties = {};
                
                if (isFirstInGroup) {
                  borderClasses += 'border-t-4 shadow-sm ';
                  borderStyles.borderTopColor = borderColor;
                }
                if (isLastInGroup) {
                  borderClasses += 'border-b-4 shadow-sm ';
                  borderStyles.borderBottomColor = borderColor;
                }
                if (isMultiJob && projIdx === orderProjects.length - 1) {
                  borderClasses += 'border-b-4 shadow-sm ';
                  borderStyles.borderBottomColor = borderColor;
                }
                
                // When part of expanded multi-job, use green background; otherwise use normal alternating
                const rowBgClass = (isMultiJob && isExpanded) 
                  ? 'bg-green-100 hover:bg-green-200' 
                  : (isEvenGroup ? 'bg-blue-50 hover:bg-blue-100' : 'bg-white hover:bg-gray-50');
                const fontWeightClass = (isMultiJob && isExpanded) ? 'font-bold' : '';
                
                rows.push(
                <tr 
                  key={project.id} 
                  className={`h-8 ${rowBgClass} ${borderClasses} ${fontWeightClass}`}
                  style={borderStyles}
                  data-testid={`row-project-${project.id}`}
                >
                  <td className="px-2 py-1 text-xs">{project.orderNumber}</td>
                  <td className="px-2 py-1 text-xs">{formatDate(project.entryDate)}</td>
                  <td className="px-2 py-1 text-xs">{project.clientName}</td>
                  <td className="px-2 py-1 text-xs">{project.contactName}</td>
                  <td className="px-2 py-1 text-xs">{project.clientEmail || '-'}</td>
                  <td className="px-2 py-1 text-xs">{project.projectManager}</td>
                  <td className="px-2 py-1 text-xs max-w-[200px] truncate">{project.projectName}</td>
                  <td className="px-2 py-1 text-xs">
                    <Badge 
                      className={`text-xs px-1.5 py-0.5 ${getJobTypeBadgeColor(project.jobType)}`}
                      data-testid={`badge-job-type-${project.id}`}
                    >
                      {formatJobType(project.jobType)}
                    </Badge>
                  </td>
                  <td className="px-2 py-1 text-xs">
                    {project.jobTypeOption && (
                      <span className="bg-gray-200 text-black px-1.5 py-0.5 rounded text-xs" data-testid={`text-job-option-${project.id}`}>
                        {formatJobTypeOption(project.jobTypeOption)}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1 text-xs">
                    {project.jobTypeOptionDetail && (
                      <span className="bg-white text-black px-1.5 py-0.5 rounded border border-gray-300 text-xs" data-testid={`text-job-detail-${project.id}`}>
                        {formatJobTypeOptionDetail(project.jobTypeOptionDetail)}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-1 text-xs">
                    {editingQuote === project.id ? (
                      <div className="flex items-center space-x-1">
                        <Input
                          type="text"
                          value={quoteValue}
                          onChange={(e) => setQuoteValue(e.target.value)}
                          onKeyDown={(e) => handleQuoteKeyDown(e, project.id)}
                          onBlur={() => handleQuoteSave(project.id)}
                          className="w-20 h-6 text-xs px-1"
                          autoFocus
                          placeholder="0.00"
                          data-testid={`input-quote-${project.id}`}
                        />
                      </div>
                    ) : (
                      <div 
                        className="flex items-center space-x-1 cursor-pointer group hover:bg-gray-100 rounded px-1 -mx-1"
                        onClick={() => handleQuoteEdit(project)}
                        data-testid={`text-quote-${project.id}`}
                      >
                        <span>{project.projectQuote ? `$${project.projectQuote}` : '-'}</span>
                        <Edit2 className="h-2 w-2 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-1 text-xs">
                    {editingStatus === project.id ? (
                      <div className="flex items-center space-x-1">
                        <Select 
                          defaultValue={project.projectStatus}
                          onValueChange={(value) => handleStatusChange(project.id, value)}
                        >
                          <SelectTrigger className="w-32 h-6 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="QUOTE">Quote</SelectItem>
                            <SelectItem value="SERVICE_AGREEMENT">Service Agreement</SelectItem>
                            <SelectItem value="MODELING_WORKING">Modeling / Working</SelectItem>
                            <SelectItem value="LUMION">Lumion</SelectItem>
                            <SelectItem value="INVOICE_SENT">Invoice Sent</SelectItem>
                            <SelectItem value="COMPLETE">Complete</SelectItem>
                            <SelectItem value="COMPLETE_PAID">Complete / Paid</SelectItem>
                            <SelectItem value="REVISIONS">Revisions</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingStatus(null)}
                          disabled={updateStatusMutation.isPending}
                          className="h-6 w-6 p-0"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <div 
                        className="flex items-center space-x-2 cursor-pointer group"
                        onClick={() => setEditingStatus(project.id)}
                      >
                        <Badge 
                          className={`text-xs px-1.5 py-0.5 ${getStatusBadgeColor(project.projectStatus)} group-hover:opacity-80`}
                          data-testid={`badge-status-${project.id}`}
                        >
                          {formatStatus(project.projectStatus)}
                        </Badge>
                        <Edit2 className="h-2 w-2 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-1 text-xs">{project.projectStartDate ? formatDate(project.projectStartDate) : ''}</td>
                  <td className="px-2 py-1 text-xs">{project.vendor || ''}</td>
                  <td className="px-2 py-1 text-xs">
                    {editingProductionCost === project.id ? (
                      <div className="flex items-center space-x-1">
                        <Input
                          type="text"
                          value={productionCostValue}
                          onChange={(e) => setProductionCostValue(e.target.value)}
                          onKeyDown={(e) => handleProductionCostKeyDown(e, project.id)}
                          onBlur={() => handleProductionCostSave(project.id)}
                          className="w-20 h-6 text-xs px-1"
                          autoFocus
                          placeholder="0.00"
                          data-testid={`input-production-cost-${project.id}`}
                        />
                      </div>
                    ) : (
                      <div 
                        className="flex items-center space-x-1 cursor-pointer group hover:bg-gray-100 rounded px-1 -mx-1"
                        onClick={() => handleProductionCostEdit(project)}
                        data-testid={`text-production-cost-${project.id}`}
                      >
                        <span>{project.productionCost ? `$${project.productionCost}` : '$0.00'}</span>
                        <Edit2 className="h-2 w-2 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    )}
                  </td>
                  <td className="px-2 py-1 text-xs font-medium">
                    {project.projectQuote && project.productionCost 
                      ? `${Math.round((Number(project.productionCost) / Number(project.projectQuote)) * 100)}%`
                      : ''
                    }
                  </td>
                  <td className="px-2 py-1 text-xs">{project.actualDelivery ? formatDate(project.actualDelivery) : ''}</td>
                  <td className="px-2 py-1 text-xs">
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-blue-100 hover:text-blue-600"
                        onClick={() => handleViewQuote(project)}
                        data-testid={`button-view-quote-${project.id}`}
                        title="View Quote"
                      >
                        <FileText className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-green-100 hover:text-green-600"
                        onClick={() => handleSendQuote(project)}
                        disabled={sendQuoteMutation.isPending}
                        data-testid={`button-send-quote-${project.id}`}
                        title="Send Quote to Project Manager"
                      >
                        <Mail className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-purple-100 hover:text-purple-600"
                        onClick={() => handleSendServiceAgreement(project)}
                        disabled={sendServiceAgreementMutation.isPending}
                        data-testid={`button-send-service-agreement-${project.id}`}
                        title="Send Service Agreement to Project Manager"
                      >
                        <FileSignature className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-gray-200"
                        onClick={() => handleEdit(project)}
                        data-testid={`button-edit-${project.id}`}
                        title="Edit Project"
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600"
                        onClick={() => handleDelete(project.id)}
                        data-testid={`button-delete-${project.id}`}
                        title="Delete Project"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </td>
                </tr>
                  );
                  });
                }
                
                return rows;
              })
            )}
            </tbody>
          </table>
        </div>
      </div>

      {sortedProjects.length > 0 && (
        <div className="px-4 py-3 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-700" data-testid="text-pagination-info">
              Showing <span className="font-medium">{sortedProjects.length}</span> of{" "}
              <span className="font-medium">{projects.length}</span> projects
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
