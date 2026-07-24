import { projects, appSettings, type Project, type InsertProject, type User, type InsertUser } from "@shared/schema";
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

  // App settings (simple key-value store)
  getAppSetting(key: string): Promise<string | undefined>;
  setAppSetting(key: string, value: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getAppSetting(key: string): Promise<string | undefined> {
    const [row] = await db.select().from(appSettings).where(eq(appSettings.key, key));
    return row?.value;
  }

  async setAppSetting(key: string, value: string): Promise<void> {
    await db.insert(appSettings).values({ key, value })
      .onConflictDoUpdate({ target: appSettings.key, set: { value } });
  }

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
    // Use the HIGHEST existing order number (not the most recent row),
    // so new orders never collide with existing/imported order numbers.
    const [result] = await db
      .select({
        maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(${projects.orderNumber} FROM 'ORD-(\\d+)') AS INTEGER)), 0)`,
      })
      .from(projects);

    const nextNumber = (Number(result?.maxNum) || 0) + 1;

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
    const [updatedProject] = await db
      .update(projects)
      .set({
        ...projectData,
        updatedAt: sql`CURRENT_TIMESTAMP`,
      })
      .where(eq(projects.id, id))
      .returning();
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
}

export const storage = new DatabaseStorage();
