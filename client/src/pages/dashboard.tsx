import { useState } from "react";
import { Mountain } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import ProjectForm from "./project-form";
import ProjectList from "./project-list";
import Reports from "./reports";
import type { Project } from "@shared/schema";

type ActiveTab = "form" | "list" | "reports";

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("list");
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const handleNewProject = () => {
    setEditingProject(null);
    setActiveTab("form");
  };

  const handleEditProject = (project: Project) => {
    setEditingProject(project);
    setActiveTab("form");
  };

  const handleFormSuccess = () => {
    setEditingProject(null);
    setActiveTab("list");
  };

  const handleFormCancel = () => {
    setEditingProject(null);
    setActiveTab("list");
  };

  return (
    <div className="min-h-screen bg-gray-50 w-full">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 w-full">
        <div className="w-full px-2">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-red-earth rounded-lg flex items-center justify-center">
                  <Mountain className="text-white text-lg" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Red Earth Marketing</h1>
                  <p className="text-xs text-gray-500">Project Management Portal</p>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Button 
                onClick={handleNewProject}
                className="bg-red-earth hover:bg-red-earth/90"
                data-testid="button-new-project"
              >
                New Project
              </Button>
              <div className="w-8 h-8 bg-gray-300 rounded-full"></div>
            </div>
          </div>
        </div>
      </header>

      <div className="w-full py-4" style={{width: '100vw', margin: 0, padding: '1rem 0.25rem'}}>
        {/* Navigation Tabs */}
        <div className="mb-8">
          <nav className="flex space-x-8">
            <button
              onClick={() => setActiveTab("list")}
              className={`pb-4 px-1 font-medium transition-colors ${
                activeTab === "list"
                  ? "text-red-earth border-b-2 border-red-earth"
                  : "text-gray-500 hover:text-gray-700 border-b-2 border-transparent hover:border-gray-300"
              }`}
              data-testid="tab-project-list"
            >
              All Projects
            </button>
            <button
              onClick={() => setActiveTab("form")}
              className={`pb-4 px-1 font-medium transition-colors ${
                activeTab === "form"
                  ? "text-red-earth border-b-2 border-red-earth"
                  : "text-gray-500 hover:text-gray-700 border-b-2 border-transparent hover:border-gray-300"
              }`}
              data-testid="tab-project-form"
            >
              {editingProject ? "Edit Project" : "New Project Entry"}
            </button>
            <button
              onClick={() => setActiveTab("reports")}
              className={`pb-4 px-1 font-medium transition-colors ${
                activeTab === "reports"
                  ? "text-red-earth border-b-2 border-red-earth"
                  : "text-gray-500 hover:text-gray-700 border-b-2 border-transparent hover:border-gray-300"
              }`}
              data-testid="tab-reports"
            >
              Reports
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="tab-content">
          {activeTab === "form" && (
            <ProjectForm
              initialData={editingProject || undefined}
              onCancel={handleFormCancel}
              onSuccess={handleFormSuccess}
            />
          )}
          {activeTab === "list" && (
            <ProjectList onEdit={handleEditProject} />
          )}
          {activeTab === "reports" && <Reports />}
        </div>
      </div>
    </div>
  );
}
