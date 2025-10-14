import { projects, type Project, type InsertProject, type User, type InsertUser, statusChanges, type StatusChange, type InsertStatusChange } from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql, and, gte, lte } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Project methods
  createProject(project: InsertProject): Promise<Project>;
  createMultipleProjects(baseProject: Omit<InsertProject, 'jobType' | 'jobTypeOption' | 'jobTypeOptionDetail'>, jobTypes: Array<{
    jobType: 'RENDERINGS' | 'FLOORPLANS' | 'SITE_PLANS' | 'VIRTUAL_STAGING';
    jobTypeOption?: string;
    jobTypeOptionDetail?: string;
    projectQuote?: string;
    vendor?: string;
    productionCost?: string;
    projectDetails?: string;
    projectName?: string;
  }>): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  getAllProjects(): Promise<Project[]>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  getProjectsByDateRange(startDate: string, endDate: string): Promise<Project[]>;
  getProjectsByStatus(status: string): Promise<Project[]>;
  
  // Status change tracking methods
  logStatusChange(statusChange: InsertStatusChange): Promise<StatusChange>;
  getStatusChangesByDate(date: string): Promise<StatusChange[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    // Note: This would use a users table in real implementation
    return undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    // Note: This would use a users table in real implementation
    return undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Note: This would use a users table in real implementation
    throw new Error("User creation not implemented");
  }

  async createProject(project: InsertProject): Promise<Project> {
    // Generate order number
    const orderNumber = await this.generateOrderNumber();
    
    const [newProject] = await db
      .insert(projects)
      .values({
        ...project,
        orderNumber,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .returning();
    return newProject;
  }

  async createMultipleProjects(baseProject: Omit<InsertProject, 'jobType' | 'jobTypeOption' | 'jobTypeOptionDetail'>, jobTypes: Array<{
    jobType: 'RENDERINGS' | 'FLOORPLANS' | 'SITE_PLANS' | 'VIRTUAL_STAGING';
    jobTypeOption?: string;
    jobTypeOptionDetail?: string;
    projectQuote?: string;
    vendor?: string;
    productionCost?: string;
    projectDetails?: string;
    projectName?: string;
  }>): Promise<Project[]> {
    // Generate single order number for all related projects
    const orderNumber = await this.generateOrderNumber();
    
    const projectsToCreate = jobTypes.map(jobTypeData => ({
      ...baseProject,
      jobType: jobTypeData.jobType,
      jobTypeOption: jobTypeData.jobTypeOption || null,
      jobTypeOptionDetail: jobTypeData.jobTypeOptionDetail || null,
      projectQuote: jobTypeData.projectQuote || baseProject.projectQuote,
      vendor: jobTypeData.vendor || baseProject.vendor,
      productionCost: jobTypeData.productionCost || baseProject.productionCost,
      projectDetails: jobTypeData.projectDetails || baseProject.projectDetails,
      projectName: jobTypeData.projectName || baseProject.projectName,
      orderNumber,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    }));
    
    const newProjects = await db
      .insert(projects)
      .values(projectsToCreate)
      .returning();
      
    return newProjects;
  }

  private async generateOrderNumber(): Promise<string> {
    // Get the latest order number to increment
    const [lastProject] = await db
      .select({ orderNumber: projects.orderNumber })
      .from(projects)
      .orderBy(desc(projects.createdAt))
      .limit(1);
    
    if (!lastProject) {
      return 'ORD-0001';
    }
    
    // Extract the number from the last order (ORD-0001 -> 1)
    const lastNumber = parseInt(lastProject.orderNumber.split('-')[1]) || 0;
    const nextNumber = lastNumber + 1;
    
    // Format as ORD-0001, ORD-0002, etc.
    return `ORD-${nextNumber.toString().padStart(4, '0')}`;
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project || undefined;
  }

  async getAllProjects(): Promise<Project[]> {
    return await db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async updateProject(id: string, projectData: Partial<InsertProject>): Promise<Project> {
    // Get the current project to check for status changes
    const currentProject = await this.getProject(id);
    
    const [updatedProject] = await db
      .update(projects)
      .set({
        ...projectData,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(eq(projects.id, id))
      .returning();
    
    // Log status change if status was updated
    if (currentProject && projectData.projectStatus && currentProject.projectStatus !== projectData.projectStatus) {
      await this.logStatusChange({
        projectId: id,
        orderNumber: currentProject.orderNumber,
        projectName: currentProject.projectName,
        oldStatus: currentProject.projectStatus as any,
        newStatus: projectData.projectStatus as any,
      });
    }
    
    return updatedProject;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getProjectsByDateRange(startDate: string, endDate: string): Promise<Project[]> {
    return await db
      .select()
      .from(projects)
      .where(
        and(
          gte(projects.entryDate, startDate),
          lte(projects.entryDate, endDate)
        )
      )
      .orderBy(desc(projects.entryDate));
  }

  async getProjectsByStatus(status: string): Promise<Project[]> {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.projectStatus, status as any))
      .orderBy(desc(projects.createdAt));
  }

  async logStatusChange(statusChange: InsertStatusChange): Promise<StatusChange> {
    const [newStatusChange] = await db
      .insert(statusChanges)
      .values(statusChange)
      .returning();
    return newStatusChange;
  }

  async getStatusChangesByDate(date: string): Promise<StatusChange[]> {
    // Convert date string to start and end of day timestamps
    const startOfDay = `${date} 00:00:00`;
    const endOfDay = `${date} 23:59:59`;
    
    return await db
      .select()
      .from(statusChanges)
      .where(
        and(
          gte(statusChanges.changedAt, startOfDay),
          lte(statusChanges.changedAt, endOfDay)
        )
      )
      .orderBy(desc(statusChanges.changedAt));
  }
}

export const storage = new DatabaseStorage();
