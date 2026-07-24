import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { insertProjectSchema, type InsertProject, type Project } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { Save, X } from "lucide-react";
import { useState, useEffect } from "react";
import { AppHeader } from "@/components/AppHeader";
import { Checkbox } from "@/components/ui/checkbox";

interface ProjectFormProps {
  initialData?: Project;
  onCancel: () => void;
  onSuccess: () => void;
}

const jobTypeOptions = {
  RENDERINGS: [
    { value: "EXTERIOR", label: "Exterior" },
    { value: "INTERIOR", label: "Interior" },
    { value: "ANIMATION", label: "Animation" },
  ],
  FLOORPLANS: [
    { value: "BLACK_AND_WHITE", label: "Black and White" },
    { value: "COLORED", label: "Colored" },
    { value: "DOLLHOUSE", label: "Dollhouse" },
  ],
  SITE_PLANS: [
    { value: "SITE_PLAN_JPG", label: "Site Plan .JPG" },
    { value: "ADD_INTERACTIVE_PROGRAMMING", label: "Add Interactive Programming" },
  ],
  VIRTUAL_STAGING: [
    { value: "ONE_IMAGE", label: "One Image" },
    { value: "TWO_IMAGES", label: "Two Images" },
    { value: "THREE_IMAGES", label: "Three Images" },
    { value: "FOUR_IMAGES", label: "Four Images" },
    { value: "FIVE_IMAGES", label: "Five Images" },
    { value: "SIX_OR_MORE_IMAGES", label: "Six or More Images" },
  ],
};

const jobTypeOptionDetails = {
  EXTERIOR: [
    { value: "FRONT_ONLY", label: "Front Only" },
    { value: "FRONT_AND_ONE_SIDE", label: "Front and One Side" },
    { value: "ALL_SIDES", label: "All Sides" },
  ],
  INTERIOR: [
    { value: "SINGLE_IMAGE_PHOTOREALISTIC", label: "Single Image Photorealistic" },
    { value: "INTERIOR_PORTFOLIO_PLAN_3_IMAGES", label: "Interior Portfolio Plan – 3 Images" },
    { value: "CUSTOM_INTERIOR_ORDER", label: "Custom Interior Order" },
  ],
  ANIMATION: [
    { value: "SINGLE_8_SECOND", label: "Single 8-Second Clip" },
    { value: "ORBIT_ANIMATION", label: "Orbit Animation" },
    { value: "VIRTUAL_WALKTHROUGH_HOTSPOTS", label: "Virtual Walkthrough (Hotspots)" },
    { value: "STREETSCAPE_RENDERING", label: "Streetscape Rendering" },
  ],
  BLACK_AND_WHITE: [
    { value: "CLEAN_MARKETING", label: "Clean Marketing" },
    { value: "ADD_FURNITURE", label: "Add Furniture" },
  ],
  COLORED: [
    { value: "CLEAN_MARKETING", label: "Clean Marketing" },
    { value: "ADD_FURNITURE", label: "Add Furniture" },
  ],
  DOLLHOUSE: [
    { value: "CLEAN_MARKETING", label: "Clean Marketing" },
    { value: "ADD_FURNITURE", label: "Add Furniture" },
  ],
  SITE_PLAN_JPG: [
    { value: "WATERCOLOR", label: "Watercolor" },
    { value: "TRADITIONAL", label: "Traditional" },
    { value: "VINTAGE", label: "Vintage" },
    { value: "CLASSICAL", label: "Classical" },
  ],
  ADD_INTERACTIVE_PROGRAMMING: [
    { value: "WATERCOLOR", label: "Watercolor" },
    { value: "TRADITIONAL", label: "Traditional" },
    { value: "VINTAGE", label: "Vintage" },
    { value: "CLASSICAL", label: "Classical" },
  ],
  ONE_IMAGE: [
    { value: "STANDARD_STAGING", label: "Standard Staging" },
    { value: "PREMIUM_STAGING", label: "Premium Staging" },
    { value: "LUXURY_STAGING", label: "Luxury Staging" },
  ],
  TWO_IMAGES: [
    { value: "STANDARD_STAGING", label: "Standard Staging" },
    { value: "PREMIUM_STAGING", label: "Premium Staging" },
    { value: "LUXURY_STAGING", label: "Luxury Staging" },
  ],
  THREE_IMAGES: [
    { value: "STANDARD_STAGING", label: "Standard Staging" },
    { value: "PREMIUM_STAGING", label: "Premium Staging" },
    { value: "LUXURY_STAGING", label: "Luxury Staging" },
  ],
  FOUR_IMAGES: [
    { value: "STANDARD_STAGING", label: "Standard Staging" },
    { value: "PREMIUM_STAGING", label: "Premium Staging" },
    { value: "LUXURY_STAGING", label: "Luxury Staging" },
  ],
  FIVE_IMAGES: [
    { value: "STANDARD_STAGING", label: "Standard Staging" },
    { value: "PREMIUM_STAGING", label: "Premium Staging" },
    { value: "LUXURY_STAGING", label: "Luxury Staging" },
  ],
  SIX_OR_MORE_IMAGES: [
    { value: "STANDARD_STAGING", label: "Standard Staging" },
    { value: "PREMIUM_STAGING", label: "Premium Staging" },
    { value: "LUXURY_STAGING", label: "Luxury Staging" },
  ],
};

interface JobTypeEntry {
  jobType: string;
  projectName?: string;
  jobTypeOption?: string;
  jobTypeOptionDetail?: string;
  projectQuote?: string;
  vendor?: string;
  productionCost?: string;
  projectDetails?: string;
}

export default function ProjectForm({ initialData, onCancel, onSuccess }: ProjectFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedJobType, setSelectedJobType] = useState<string>(
    initialData?.jobType || "RENDERINGS"
  );
  const [selectedJobTypeOption, setSelectedJobTypeOption] = useState<string>(
    initialData?.jobTypeOption || ""
  );
  const [isMultipleAssets, setIsMultipleAssets] = useState<boolean>(
    initialData?.jobType === "MULTIPLE_ASSETS" || false
  );
  const [jobTypeEntries, setJobTypeEntries] = useState<JobTypeEntry[]>([
    { jobType: "RENDERINGS" }
  ]);
  
  // Document preparation checkboxes for QUOTE status
  const [prepareFormalQuote, setPrepareFormalQuote] = useState(false);
  const [prepareServiceAgreement, setPrepareServiceAgreement] = useState(false);
  const [currentProjectStatus, setCurrentProjectStatus] = useState<string>(
    initialData?.projectStatus || "QUOTE"
  );

  const form = useForm<InsertProject>({
    resolver: zodResolver(insertProjectSchema),
    defaultValues: initialData ? {
      entryDate: initialData.entryDate,
      clientName: initialData.clientName,
      contactName: initialData.contactName,
      clientEmail: initialData.clientEmail || undefined,
      projectManager: initialData.projectManager,
      projectName: initialData.projectName,
      jobType: initialData.jobType,
      jobTypeOption: initialData.jobTypeOption || undefined,
      jobTypeOptionDetail: initialData.jobTypeOptionDetail || undefined,
      projectQuote: initialData.projectQuote || undefined,
      projectStatus: initialData.projectStatus,
      projectStartDate: initialData.projectStartDate || undefined,
      vendor: initialData.vendor || undefined,
      productionCost: initialData.productionCost || undefined,
      actualDelivery: initialData.actualDelivery || undefined,
      projectDetails: initialData.projectDetails || undefined,
    } : {
      entryDate: new Date().toISOString().split('T')[0],
      clientName: "",
      contactName: "",
      projectManager: "MEGAN",
      projectName: "",
      jobType: "RENDERINGS",
      projectStatus: "QUOTE",
    },
  });

  useEffect(() => {
    const subscription = form.watch((value, { name }) => {
      if (name === "jobType") {
        setSelectedJobType(value.jobType || "");
        setSelectedJobTypeOption("");
        form.setValue("jobTypeOption", undefined);
        form.setValue("jobTypeOptionDetail", undefined);
        
        // Handle MULTIPLE_ASSETS selection
        if (value.jobType === "MULTIPLE_ASSETS") {
          setIsMultipleAssets(true);
        } else {
          setIsMultipleAssets(false);
          setJobTypeEntries([{ jobType: "RENDERINGS" }]);
        }
      }
      
      if (name === "jobTypeOption") {
        setSelectedJobTypeOption(value.jobTypeOption || "");
        form.setValue("jobTypeOptionDetail", undefined);
      }
      
      // Auto-populate project start date when status changes to MODELING_WORKING
      if (name === "projectStatus" && value.projectStatus === "MODELING_WORKING") {
        const currentStartDate = form.getValues("projectStartDate");
        if (!currentStartDate) {
          form.setValue("projectStartDate", new Date().toISOString().split('T')[0]);
        }
      }
      
      // Track project status changes for document preparation checkboxes
      if (name === "projectStatus") {
        setCurrentProjectStatus(value.projectStatus || "");
        
        // Reset checkboxes when status is not QUOTE
        if (value.projectStatus !== "QUOTE") {
          setPrepareFormalQuote(false);
          setPrepareServiceAgreement(false);
        }
      }
    });
    return () => subscription.unsubscribe();
  }, [form]);

  const addJobTypeEntry = () => {
    setJobTypeEntries(prev => [...prev, { jobType: "RENDERINGS" }]);
  };

  const duplicateJobTypeEntry = () => {
    if (jobTypeEntries.length > 0) {
      const lastEntry = jobTypeEntries[jobTypeEntries.length - 1];
      const duplicatedEntry = {
        ...lastEntry,
        // Optional: Clear some fields that should be unique like projectName
        // projectName: '',
      };
      setJobTypeEntries(prev => [...prev, duplicatedEntry]);
    } else {
      // If no entries exist, add a default one
      setJobTypeEntries(prev => [...prev, { jobType: "RENDERINGS" }]);
    }
  };

  const removeJobTypeEntry = (index: number) => {
    setJobTypeEntries(prev => prev.filter((_, i) => i !== index));
  };

  const updateJobTypeEntry = (index: number, field: keyof JobTypeEntry, value: string) => {
    setJobTypeEntries(prev => prev.map((entry, i) => 
      i === index ? { ...entry, [field]: value } : entry
    ));
  };

  const createMutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      if (isMultipleAssets) {
        // Send multiple assets data to backend
        const response = await apiRequest("POST", "/api/projects", {
          ...data,
          isMultipleAssets: true,
          jobTypeEntries,
        });
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/projects", data);
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      const message = isMultipleAssets 
        ? `Multiple asset project created successfully with ${jobTypeEntries.length} job types`
        : "Project created successfully";
      toast({ title: "Success", description: message });
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create project",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      const response = await apiRequest("PUT", `/api/projects/${initialData?.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Success", description: "Project updated successfully" });
      onSuccess();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update project",
        variant: "destructive",
      });
    },
  });

  const onSubmit = async (data: InsertProject) => {
    try {
      if (initialData) {
        await updateMutation.mutateAsync(data);
      } else {
        await createMutation.mutateAsync(data);
      }
      
      // Generate documents if checkboxes are selected and status is QUOTE
      if (currentProjectStatus === "QUOTE" && (prepareFormalQuote || prepareServiceAgreement)) {
        const projectId = initialData?.id;
        if (projectId) {
          const response = await apiRequest("POST", `/api/projects/${projectId}/generate-documents`, {
            prepareFormalQuote,
            prepareServiceAgreement
          });
          
          if (response.ok) {
            const result = await response.json();
            toast({ 
              title: "Documents Generated", 
              description: result.message 
            });
          }
        }
      }
    } catch (error) {
      // Error handling is already in mutations
    }
  };

  const fieldLabels: Record<string, string> = {
    entryDate: "Entry Date",
    clientName: "Client Name",
    contactName: "Contact Name",
    clientEmail: "Client Email",
    projectManager: "REM Project Manager",
    projectName: "Project Name",
    jobType: "Job Type",
    jobTypeOption: "Job Type Option",
    jobTypeOptionDetail: "Job Type Option Detail",
    projectQuote: "Project Quote",
    projectStatus: "Project Status",
    projectStartDate: "Project Start Date",
    vendor: "Vendor",
    productionCost: "Production Cost",
    actualDelivery: "Actual Delivery",
    projectDetails: "Project Details",
  };

  const onInvalid = (errors: Record<string, any>) => {
    const missing = Object.keys(errors)
      .map((key) => fieldLabels[key] || key)
      .join(", ");
    toast({
      title: "Please complete the highlighted fields",
      description: `Check: ${missing}`,
      variant: "destructive",
    });
    // Scroll to the first field with an error so it's visible
    const firstErrorField = Object.keys(errors)[0];
    const el = document.querySelector(`[name="${firstErrorField}"]`);
    if (el && "scrollIntoView" in el) {
      (el as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
      (el as HTMLElement).focus?.();
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <AppHeader 
          title={initialData ? "Edit Project" : "New Project"} 
          subtitle="Project Data Entry Form" 
        />
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="flex items-center gap-2"
        >
          <X className="h-4 w-4" />
          Cancel
        </Button>
      </div>
      <Card className="max-w-6xl mx-auto">
        <CardHeader>
          <CardTitle className="text-2xl text-gray-900">
            {initialData ? "Edit Project" : "Project Data Entry"}
          </CardTitle>
          <CardDescription>
            {initialData ? "Update project information" : "Enter comprehensive project information for tracking and reporting"}
          </CardDescription>
        </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-6">
            {/* Row 1: Entry Date, Client Name, Contact Name */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <FormField
                control={form.control}
                name="entryDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Entry Date *</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-entry-date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="clientName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter client name" {...field} data-testid="input-client-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contactName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter contact name" {...field} data-testid="input-contact-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Row 1.5: Client Email */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <FormField
                control={form.control}
                name="clientEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Client Email *</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="client@example.com" {...field} value={field.value || ""} data-testid="input-client-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Row 2: REM Project Manager, Project Name */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="projectManager"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>REM Project Manager *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-project-manager">
                          <SelectValue placeholder="Select Manager" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="MEGAN">Megan</SelectItem>
                        <SelectItem value="JOHN">John</SelectItem>
                        <SelectItem value="GREG">Greg</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="projectName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter project name" {...field} data-testid="input-project-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Row 3: Job Type and Conditional Options */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="jobType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Type *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-job-type">
                          <SelectValue placeholder="Select Job Type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="RENDERINGS">Renderings</SelectItem>
                        <SelectItem value="FLOORPLANS">Floor Plans</SelectItem>
                        <SelectItem value="SITE_PLANS">Site Plans</SelectItem>
                        <SelectItem value="VIRTUAL_STAGING">Virtual Staging</SelectItem>
                        <SelectItem value="MULTIPLE_ASSETS">Multiple Assets</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {selectedJobType && selectedJobType !== "MULTIPLE_ASSETS" && jobTypeOptions[selectedJobType as keyof typeof jobTypeOptions]?.length > 0 && (
                <FormField
                  control={form.control}
                  name="jobTypeOption"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Type Option *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value || undefined}>
                        <FormControl>
                          <SelectTrigger data-testid="select-job-type-option">
                            <SelectValue placeholder="Select Option" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {jobTypeOptions[selectedJobType as keyof typeof jobTypeOptions].map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>

            {/* Row 3.5: Job Type Option Detail - Conditional on Job Type Option */}
            {selectedJobType !== "MULTIPLE_ASSETS" && selectedJobTypeOption && jobTypeOptionDetails[selectedJobTypeOption as keyof typeof jobTypeOptionDetails]?.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="jobTypeOptionDetail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Type Option Detail *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value || undefined}>
                        <FormControl>
                          <SelectTrigger data-testid="select-job-type-option-detail">
                            <SelectValue placeholder="Select Detail" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {jobTypeOptionDetails[selectedJobTypeOption as keyof typeof jobTypeOptionDetails].map((detail) => (
                            <SelectItem key={detail.value} value={detail.value}>
                              {detail.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}

            {/* Multiple Assets Section */}
            {isMultipleAssets && (
              <div className="space-y-6">
                <div className="border-t pt-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Job Type Details for Multiple Assets</h3>
                  <p className="text-sm text-gray-600 mb-6">Add all job types that will be included in this order. Each job type can have its own options, details, and pricing.</p>
                  
                  {jobTypeEntries.map((entry, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-6 space-y-4 relative">
                      <div className="flex justify-between items-center">
                        <h4 className="font-medium text-gray-900">Job Type {index + 1}</h4>
                        {jobTypeEntries.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeJobTypeEntry(index)}
                            className="text-red-500 hover:text-red-700"
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Job Type Selection */}
                        <div>
                          <label className="text-sm font-medium text-gray-700">Job Type *</label>
                          <Select
                            value={entry.jobType}
                            onValueChange={(value) => updateJobTypeEntry(index, 'jobType', value)}
                          >
                            <SelectTrigger className="mt-1">
                              <SelectValue placeholder="Select Job Type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="RENDERINGS">Renderings</SelectItem>
                              <SelectItem value="FLOORPLANS">Floor Plans</SelectItem>
                              <SelectItem value="SITE_PLANS">Site Plans</SelectItem>
                              <SelectItem value="VIRTUAL_STAGING">Virtual Staging</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Project Name */}
                        <div>
                          <label className="text-sm font-medium text-gray-700">Project Name *</label>
                          <Input
                            placeholder="Enter project name for this job type"
                            className="mt-1"
                            value={entry.projectName || ""}
                            onChange={(e) => updateJobTypeEntry(index, 'projectName', e.target.value)}
                          />
                        </div>

                        {/* Job Type Option */}
                        {entry.jobType && jobTypeOptions[entry.jobType as keyof typeof jobTypeOptions]?.length > 0 && (
                          <div>
                            <label className="text-sm font-medium text-gray-700">Job Type Option</label>
                            <Select
                              value={entry.jobTypeOption || ""}
                              onValueChange={(value) => updateJobTypeEntry(index, 'jobTypeOption', value)}
                            >
                              <SelectTrigger className="mt-1">
                                <SelectValue placeholder="Select Option" />
                              </SelectTrigger>
                              <SelectContent>
                                {jobTypeOptions[entry.jobType as keyof typeof jobTypeOptions].map((option) => (
                                  <SelectItem key={option.value} value={option.value}>
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}

                        {/* Job Type Option Detail */}
                        {entry.jobTypeOption && jobTypeOptionDetails[entry.jobTypeOption as keyof typeof jobTypeOptionDetails]?.length > 0 && (
                          <div className="md:col-span-2">
                            <label className="text-sm font-medium text-gray-700">Job Type Option Detail</label>
                            <Select
                              value={entry.jobTypeOptionDetail || ""}
                              onValueChange={(value) => updateJobTypeEntry(index, 'jobTypeOptionDetail', value)}
                            >
                              <SelectTrigger className="mt-1">
                                <SelectValue placeholder="Select Detail" />
                              </SelectTrigger>
                              <SelectContent>
                                {jobTypeOptionDetails[entry.jobTypeOption as keyof typeof jobTypeOptionDetails].map((detail) => (
                                  <SelectItem key={detail.value} value={detail.value}>
                                    {detail.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}

                        {/* Individual Quote */}
                        <div>
                          <label className="text-sm font-medium text-gray-700">Quote for this Job Type</label>
                          <div className="relative mt-1">
                            <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0.00"
                              className="pl-8"
                              value={entry.projectQuote || ""}
                              onChange={(e) => updateJobTypeEntry(index, 'projectQuote', e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Vendor */}
                        <div>
                          <label className="text-sm font-medium text-gray-700">Vendor</label>
                          <Input
                            placeholder="Enter vendor name"
                            className="mt-1"
                            value={entry.vendor || ""}
                            onChange={(e) => updateJobTypeEntry(index, 'vendor', e.target.value)}
                          />
                        </div>

                        {/* Production Cost */}
                        <div>
                          <label className="text-sm font-medium text-gray-700">Production Cost</label>
                          <div className="relative mt-1">
                            <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="0.00"
                              className="pl-8"
                              value={entry.productionCost || ""}
                              onChange={(e) => updateJobTypeEntry(index, 'productionCost', e.target.value)}
                            />
                          </div>
                        </div>

                        {/* Project Details */}
                        <div>
                          <label className="text-sm font-medium text-gray-700">Details for this Job Type</label>
                          <Input
                            placeholder="Additional details or notes"
                            className="mt-1"
                            value={entry.projectDetails || ""}
                            onChange={(e) => updateJobTypeEntry(index, 'projectDetails', e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  
                  <div className="flex justify-between items-center pt-4 space-x-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addJobTypeEntry}
                      className="flex items-center space-x-2"
                    >
                      <span>Add Another Job Type</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={duplicateJobTypeEntry}
                      className="flex items-center space-x-2 bg-blue-50 text-blue-700 border-blue-300 hover:bg-blue-100"
                    >
                      <span>Duplicate Job Type</span>
                    </Button>
                  </div>
                  
                  {/* Multiple Assets Summary Footer */}
                  <div className="border-t border-gray-200 pt-4 mt-6">
                    <div className="bg-gray-50 rounded-lg p-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium text-gray-700">Total Job Types:</span>
                          <span className="ml-2 text-gray-900">{jobTypeEntries.length}</span>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">Total Project Value:</span>
                          <span className="ml-2 text-green-600 font-semibold">
                            ${jobTypeEntries.reduce((total, entry) => {
                              const quote = parseFloat(entry.projectQuote || '0');
                              return total + (isNaN(quote) ? 0 : quote);
                            }, 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Row 4: Project Quote, Project Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="projectQuote"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Quote</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="pl-8"
                          {...field}
                          value={field.value || ""}
                          data-testid="input-project-quote"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="projectStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Status *</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-project-status">
                          <SelectValue placeholder="Select Status" />
                        </SelectTrigger>
                      </FormControl>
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
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Document Preparation Checkboxes - Only show when status is QUOTE */}
            {currentProjectStatus === "QUOTE" && (
              <div className="border-t border-gray-200 pt-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Document Preparation</h3>
                <p className="text-sm text-gray-600 mb-4">Select which documents should be prepared for this quote:</p>
                <div className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="prepareFormalQuote"
                      checked={prepareFormalQuote}
                      onCheckedChange={(checked) => setPrepareFormalQuote(checked === true)}
                      data-testid="checkbox-prepare-formal-quote"
                    />
                    <label
                      htmlFor="prepareFormalQuote"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      PREPARE A FORMAL QUOTE DOCUMENT
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="prepareServiceAgreement"
                      checked={prepareServiceAgreement}
                      onCheckedChange={(checked) => setPrepareServiceAgreement(checked === true)}
                      data-testid="checkbox-prepare-service-agreement"
                    />
                    <label
                      htmlFor="prepareServiceAgreement"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      PREPARE A SERVICE AGREEMENT
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Row 5: Project Start Date, Vendor */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="projectStartDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Start Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value || ""} readOnly className="bg-gray-50" data-testid="input-project-start-date" />
                    </FormControl>
                    <p className="text-xs text-gray-500 mt-1">Auto-populated when status changes to "Modeling / Working"</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="vendor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendor</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter vendor name" {...field} value={field.value || ""} data-testid="input-vendor" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Row 6: Production Cost, Actual Delivery */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="productionCost"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Production Cost</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="pl-8"
                          {...field}
                          value={field.value || ""}
                          data-testid="input-production-cost"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="actualDelivery"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Actual Delivery</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} value={field.value || ""} readOnly className="bg-gray-50" data-testid="input-actual-delivery" />
                    </FormControl>
                    <p className="text-xs text-gray-500 mt-1">Auto-populated when status changes to "Invoice Sent"</p>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Row 7: Project Details */}
            <FormField
              control={form.control}
              name="projectDetails"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Project Details</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder="Enter detailed project information, notes, or special requirements..."
                      {...field}
                      value={field.value || ""}
                      data-testid="textarea-project-details"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Submit Buttons */}
            <div className="pt-6 border-t border-gray-200">
              <div className="flex justify-end space-x-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                  disabled={isLoading}
                  data-testid="button-cancel"
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading}
                  className="bg-red-earth hover:bg-red-earth/90"
                  data-testid="button-save-project"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {isLoading ? "Saving..." : initialData ? "Update Project" : "Save Project"}
                </Button>
              </div>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
    </div>
  );
}
