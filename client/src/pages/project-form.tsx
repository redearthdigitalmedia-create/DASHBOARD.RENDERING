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
    { value: "SITE_PLAN_JPG", label: "Site plan JPG" },
    { value: "WITH_INTERACTIVE_MAP", label: "With Interactive Map" },
  ],
  VIRTUAL_STAGING: [],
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
    { value: "SINGLE_8_SECOND", label: "Single 8 Second" },
    { value: "STREETSCAPE_ANIMATION", label: "Streetscape animation" },
    { value: "ORBIT_ANIMATION", label: "Orbit animation" },
    { value: "VIRTUAL_WALKTHROUGH_HOTSPOTS", label: "Virtual Walkthrough (hotspots)" },
  ],
  BLACK_AND_WHITE: [
    { value: "BASIC_LAYOUT", label: "Basic Layout" },
    { value: "DETAILED_LAYOUT", label: "Detailed Layout" },
    { value: "ARCHITECTURAL_PLAN", label: "Architectural Plan" },
  ],
  COLORED: [
    { value: "STANDARD_COLOR", label: "Standard Color" },
    { value: "PREMIUM_COLOR", label: "Premium Color" },
    { value: "CUSTOM_PALETTE", label: "Custom Palette" },
  ],
  DOLLHOUSE: [
    { value: "BASIC_3D_VIEW", label: "Basic 3D View" },
    { value: "INTERACTIVE_DOLLHOUSE", label: "Interactive Dollhouse" },
    { value: "VIRTUAL_TOUR", label: "Virtual Tour" },
  ],
  SITE_PLAN_JPG: [
    { value: "STANDARD_RESOLUTION", label: "Standard Resolution" },
    { value: "HIGH_RESOLUTION", label: "High Resolution" },
    { value: "PRINT_READY", label: "Print Ready" },
  ],
  WITH_INTERACTIVE_MAP: [
    { value: "BASIC_INTERACTIVE", label: "Basic Interactive" },
    { value: "ADVANCED_INTERACTIVE", label: "Advanced Interactive" },
    { value: "CUSTOM_FEATURES", label: "Custom Features" },
  ],
};

export default function ProjectForm({ initialData, onCancel, onSuccess }: ProjectFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedJobType, setSelectedJobType] = useState<string>(
    initialData?.jobType || "RENDERINGS"
  );
  const [selectedJobTypeOption, setSelectedJobTypeOption] = useState<string>(
    initialData?.jobTypeOption || ""
  );

  const form = useForm<InsertProject>({
    resolver: zodResolver(insertProjectSchema),
    defaultValues: initialData ? {
      entryDate: initialData.entryDate,
      clientName: initialData.clientName,
      contactName: initialData.contactName,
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
      projectManager: "SELENA",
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
    });
    return () => subscription.unsubscribe();
  }, [form]);

  const createMutation = useMutation({
    mutationFn: async (data: InsertProject) => {
      const response = await apiRequest("POST", "/api/projects", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Success", description: "Project created successfully" });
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

  const onSubmit = (data: InsertProject) => {
    if (initialData) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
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
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                        <SelectItem value="SELENA">Selena</SelectItem>
                        <SelectItem value="MEGAN">Megan</SelectItem>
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

              {selectedJobType && jobTypeOptions[selectedJobType as keyof typeof jobTypeOptions]?.length > 0 && (
                <FormField
                  control={form.control}
                  name="jobTypeOption"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Type Option</FormLabel>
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
            {selectedJobTypeOption && jobTypeOptionDetails[selectedJobTypeOption as keyof typeof jobTypeOptionDetails]?.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="jobTypeOptionDetail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job Type Option Detail</FormLabel>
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
                        <SelectItem value="REVISIONS">Revisions</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
  );
}
