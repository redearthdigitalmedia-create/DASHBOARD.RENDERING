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
import { Edit2, Trash2, Search, Filter, Check, X } from "lucide-react";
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
  SERVICE_AGREEMENT: "bg-blue-100 text-blue-800",
  MODELING_WORKING: "bg-blue-100 text-blue-800",
  LUMION: "bg-purple-100 text-purple-800",
  INVOICE_SENT: "bg-orange-100 text-orange-800",
  COMPLETE: "bg-green-100 text-green-800",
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
  return `${percentage.toFixed(1)}%`;
};

const formatDate = (date: string | null) => {
  if (!date) return "-";
  return new Date(date).toLocaleDateString();
};

export function DataTable({ projects, onEdit, onDelete }: DataTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterManager, setFilterManager] = useState("");
  const [editingStatus, setEditingStatus] = useState<string | null>(null);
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

  const handleStatusChange = (projectId: string, newStatus: string) => {
    updateStatusMutation.mutate({ id: projectId, status: newStatus });
  };

  const filteredProjects = projects.filter(project => {
    const matchesSearch = 
      project.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.contactName.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === "" || project.projectStatus === filterStatus;
    const matchesManager = filterManager === "" || project.projectManager === filterManager;
    
    return matchesSearch && matchesStatus && matchesManager;
  });

  // Sort projects by order number for grouping
  const sortedProjects = [...filteredProjects].sort((a, b) => 
    a.orderNumber.localeCompare(b.orderNumber)
  );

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
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-red-earth focus:border-red-earth h-8"
              data-testid="select-filter-status"
            >
              <option value="">All Status</option>
              <option value="QUOTE">Quote</option>
              <option value="SERVICE_AGREEMENT">Service Agreement</option>
              <option value="MODELING_WORKING">Modeling / Working</option>
              <option value="LUMION">Lumion</option>
              <option value="INVOICE_SENT">Invoice Sent</option>
              <option value="COMPLETE">Complete</option>
              <option value="REVISIONS">Revisions</option>
            </select>
            <select
              value={filterManager}
              onChange={(e) => setFilterManager(e.target.value)}
              className="px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-red-earth focus:border-red-earth h-8"
              data-testid="select-filter-manager"
            >
              <option value="">All Managers</option>
              <option value="SELENA">Selena</option>
              <option value="MEGAN">Megan</option>
            </select>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto w-full max-h-[70vh] relative">
        <Table className="w-full table-auto text-xs">
          <TableHeader className="sticky top-0 z-10">
            <TableRow className="bg-gray-50 h-8 border-b-2 border-gray-300">
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Order #</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Entry Date</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Client</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Contact</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Mgr</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Project Name</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Job Type</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Option</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Detail</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Quote</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Status</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Start</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Vendor</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Prod Cost</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Prod %</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Delivery</TableHead>
              <TableHead className="whitespace-nowrap text-xs px-2 py-1 bg-gray-50">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedProjects.length === 0 ? (
              <TableRow>
                <TableCell colSpan={17} className="text-center py-4 text-xs">
                  <div className="text-gray-500" data-testid="text-no-projects">
                    No projects found. {searchTerm || filterStatus || filterManager ? "Try adjusting your filters." : "Start by creating your first project."}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              sortedProjects.map((project, index) => {
                const isFirstInGroup = index === 0 || sortedProjects[index - 1].orderNumber !== project.orderNumber;
                const isLastInGroup = index === sortedProjects.length - 1 || sortedProjects[index + 1].orderNumber !== project.orderNumber;
                
                // Check if this is within a group (same order number) but not the first row of that group
                const isBetweenJobTypes = !isFirstInGroup && index > 0 && sortedProjects[index - 1].orderNumber === project.orderNumber;
                
                // Get group index for alternating backgrounds
                let groupIndex = 0;
                for (let i = 0; i < index; i++) {
                  if (i === 0 || sortedProjects[i].orderNumber !== sortedProjects[i - 1].orderNumber) {
                    groupIndex++;
                  }
                }
                const isEvenGroup = groupIndex % 2 === 0;
                
                // Build the className based on position in group
                let borderClasses = '';
                if (isFirstInGroup) {
                  borderClasses += 'border-t-4 border-blue-600 shadow-sm ';
                }
                if (isLastInGroup) {
                  borderClasses += 'border-b-4 border-blue-600 shadow-sm mb-1 ';
                }
                if (isBetweenJobTypes) {
                  borderClasses += 'border-t border-green-200 ';
                }
                
                return (
                <TableRow 
                  key={project.id} 
                  className={`h-8 ${isEvenGroup ? 'bg-blue-50 hover:bg-blue-100' : 'bg-white hover:bg-gray-50'} ${borderClasses}`}
                  data-testid={`row-project-${project.id}`}
                  style={{
                    borderColor: isFirstInGroup ? '#2563eb' : (isBetweenJobTypes ? '#bbf7d0' : 'transparent')
                  }}
                >
                  <TableCell className="whitespace-nowrap font-mono font-semibold text-gray-900 text-xs px-2 py-1">
                    {project.orderNumber}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {formatDate(project.entryDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium text-xs px-2 py-1">
                    {project.clientName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {project.contactName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {project.projectManager}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {project.projectName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    <div className={`text-xs px-1 py-0.5 rounded inline-block font-medium ${jobTypeColors[project.jobType] || "bg-gray-100 text-gray-800"}`}>
                      {project.jobType.replace('_', ' ')}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {project.jobTypeOption ? (
                      <div className="text-xs text-gray-800 bg-gray-100 px-1 py-0.5 rounded inline-block border">
                        {project.jobTypeOption.replace('_', ' ')}
                      </div>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {project.jobTypeOptionDetail ? (
                      <div className="text-xs text-gray-800 bg-white px-1 py-0.5 rounded inline-block border border-gray-300">
                        {project.jobTypeOptionDetail.replace('_', ' ')}
                      </div>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {formatCurrency(project.projectQuote)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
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
                          className={`text-xs px-1 py-0.5 ${statusColors[project.projectStatus] || "bg-gray-100 text-gray-800"} group-hover:opacity-80`}
                          data-testid={`badge-status-${project.projectStatus}`}
                        >
                          {project.projectStatus.replace('_', ' ')}
                        </Badge>
                        <Edit2 className="h-2 w-2 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {formatDate(project.projectStartDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {project.vendor || "-"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {formatCurrency(project.productionCost)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    <span className="font-medium text-gray-700">
                      {calculateProductionPercentage(project.productionCost, project.projectQuote)}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    {formatDate(project.actualDelivery)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs px-2 py-1">
                    <div className="flex space-x-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit(project)}
                        className="h-6 w-6 p-0"
                        data-testid={`button-edit-${project.id}`}
                      >
                        <Edit2 className="h-3 w-3 text-red-earth" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(project.id)}
                        className="h-6 w-6 p-0"
                        data-testid={`button-delete-${project.id}`}
                      >
                        <Trash2 className="h-3 w-3 text-gray-400 hover:text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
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
