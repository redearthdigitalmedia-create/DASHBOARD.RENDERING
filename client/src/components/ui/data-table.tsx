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

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 w-full">
      <div className="px-6 py-6 border-b border-gray-200">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">All Projects</h2>
            <p className="text-gray-600">Comprehensive view of all project data</p>
          </div>
          <div className="flex space-x-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search projects..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-projects"
              />
            </div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-earth focus:border-red-earth"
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
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-earth focus:border-red-earth"
              data-testid="select-filter-manager"
            >
              <option value="">All Managers</option>
              <option value="SELENA">Selena</option>
              <option value="MEGAN">Megan</option>
            </select>
            <Button variant="outline" data-testid="button-filter">
              <Filter className="h-4 w-4 mr-2" />
              Filter
            </Button>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto w-full">
        <Table className="w-full table-auto">
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="whitespace-nowrap">Order Number</TableHead>
              <TableHead className="whitespace-nowrap">Entry Date</TableHead>
              <TableHead className="whitespace-nowrap">Client Name</TableHead>
              <TableHead className="whitespace-nowrap">Contact</TableHead>
              <TableHead className="whitespace-nowrap">Manager</TableHead>
              <TableHead className="whitespace-nowrap">Project Name</TableHead>
              <TableHead className="whitespace-nowrap">Job Type</TableHead>
              <TableHead className="whitespace-nowrap">Job Type Option</TableHead>
              <TableHead className="whitespace-nowrap">Job Type Option Detail</TableHead>
              <TableHead className="whitespace-nowrap">Quote</TableHead>
              <TableHead className="whitespace-nowrap">Status</TableHead>
              <TableHead className="whitespace-nowrap">Start Date</TableHead>
              <TableHead className="whitespace-nowrap">Vendor</TableHead>
              <TableHead className="whitespace-nowrap">Production Cost</TableHead>
              <TableHead className="whitespace-nowrap">Production %</TableHead>
              <TableHead className="whitespace-nowrap">Delivery</TableHead>
              <TableHead className="whitespace-nowrap">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProjects.length === 0 ? (
              <TableRow>
                <TableCell colSpan={17} className="text-center py-8">
                  <div className="text-gray-500" data-testid="text-no-projects">
                    No projects found. {searchTerm || filterStatus || filterManager ? "Try adjusting your filters." : "Start by creating your first project."}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredProjects.map((project) => (
                <TableRow 
                  key={project.id} 
                  className="hover:bg-gray-50"
                  data-testid={`row-project-${project.id}`}
                >
                  <TableCell className="whitespace-nowrap font-mono font-semibold text-gray-900">
                    {project.orderNumber}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(project.entryDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium">
                    {project.clientName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {project.contactName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {project.projectManager}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {project.projectName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className={`text-sm px-2 py-1 rounded inline-block font-medium ${jobTypeColors[project.jobType] || "bg-gray-100 text-gray-800"}`}>
                      {project.jobType.replace('_', ' ')}
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {project.jobTypeOption ? (
                      <div className="text-sm text-gray-800 bg-gray-100 px-2 py-1 rounded inline-block border">
                        {project.jobTypeOption.replace('_', ' ')}
                      </div>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {project.jobTypeOptionDetail ? (
                      <div className="text-sm text-gray-800 bg-white px-2 py-1 rounded inline-block border border-gray-300">
                        {project.jobTypeOptionDetail.replace('_', ' ')}
                      </div>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatCurrency(project.projectQuote)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {editingStatus === project.id ? (
                      <div className="flex items-center space-x-2">
                        <Select 
                          defaultValue={project.projectStatus}
                          onValueChange={(value) => handleStatusChange(project.id, value)}
                        >
                          <SelectTrigger className="w-40">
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
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div 
                        className="flex items-center space-x-2 cursor-pointer group"
                        onClick={() => setEditingStatus(project.id)}
                      >
                        <Badge 
                          className={`${statusColors[project.projectStatus] || "bg-gray-100 text-gray-800"} group-hover:opacity-80`}
                          data-testid={`badge-status-${project.projectStatus}`}
                        >
                          {project.projectStatus.replace('_', ' ')}
                        </Badge>
                        <Edit2 className="h-3 w-3 text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(project.projectStartDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {project.vendor || "-"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatCurrency(project.productionCost)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="font-medium text-gray-700">
                      {calculateProductionPercentage(project.productionCost, project.projectQuote)}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(project.actualDelivery)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onEdit(project)}
                        data-testid={`button-edit-${project.id}`}
                      >
                        <Edit2 className="h-4 w-4 text-red-earth" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => onDelete(project.id)}
                        data-testid={`button-delete-${project.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-gray-400 hover:text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {filteredProjects.length > 0 && (
        <div className="px-8 py-4 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-700" data-testid="text-pagination-info">
              Showing <span className="font-medium">{filteredProjects.length}</span> of{" "}
              <span className="font-medium">{projects.length}</span> projects
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
