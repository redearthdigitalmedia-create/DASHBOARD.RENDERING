import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { DataTable } from "@/components/ui/data-table";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { Project } from "@shared/schema";
import logoPath from "@assets/REM Social Profile Image-01_1756234997125.png";

interface ProjectListProps {
  onEdit: (project: Project) => void;
}

export default function ProjectList({ onEdit }: ProjectListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: projects = [], isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Success", description: "Project deleted successfully" });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete project",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string) => {
    if (window.confirm("Are you sure you want to delete this project?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleExport = () => {
    // Direct download from API endpoint
    const timestamp = new Date().toISOString().split('T')[0];
    const link = document.createElement("a");
    link.href = `/api/export/csv`;
    link.download = `rendering-studio-projects-${timestamp}.csv`;
    link.click();
  };

  const handleOldExport = () => {
    // Create CSV content (keeping old method as backup)
    const headers = [
      "Entry Date",
      "Client Name", 
      "Contact Name",
      "Project Manager",
      "Project Name",
      "Job Type",
      "Job Type Option",
      "Project Quote",
      "Project Status",
      "Project Start Date",
      "Vendor",
      "Production Cost", 
      "Actual Delivery",
      "Project Details"
    ];

    const csvContent = [
      headers.join(","),
      ...projects.map(project => [
        project.entryDate,
        `"${project.clientName}"`,
        `"${project.contactName}"`,
        project.projectManager,
        `"${project.projectName}"`,
        project.jobType,
        project.jobTypeOption || "",
        project.projectQuote || "",
        project.projectStatus,
        project.projectStartDate || "",
        `"${project.vendor || ""}"`,
        project.productionCost || "",
        project.actualDelivery || "",
        `"${project.projectDetails || ""}"`
      ].join(","))
    ].join("\n");

    // Download CSV
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `red_earth_projects_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);

    toast({ title: "Success", description: "Project data exported successfully" });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-500" data-testid="text-loading">Loading projects...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-lg overflow-hidden flex items-center justify-center">
            <img src={logoPath} alt="Red Earth Marketing" className="w-12 h-12 object-cover" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">RENDERING STUDIO DASHBOARD</h1>
            <p className="text-gray-600 mt-2">Manage and track all Rendering Studio projects</p>
          </div>
        </div>
        <Button 
          onClick={handleExport}
          className="bg-red-earth hover:bg-red-earth/90"
          data-testid="button-export-data"
        >
          <Download className="h-4 w-4 mr-2" />
          Export Data
        </Button>
      </div>

      <DataTable 
        projects={projects} 
        onEdit={onEdit}
        onDelete={handleDelete}
      />
    </div>
  );
}
