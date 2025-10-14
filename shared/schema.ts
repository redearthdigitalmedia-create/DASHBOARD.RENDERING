import { sql } from "drizzle-orm";
import { pgTable, text, varchar, decimal, date, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const projectManagerEnum = pgEnum('project_manager', ['MEGAN', 'SELENA']);
export const jobTypeEnum = pgEnum('job_type', ['RENDERINGS', 'FLOORPLANS', 'SITE_PLANS', 'VIRTUAL_STAGING', 'MULTIPLE_ASSETS']);
export const projectStatusEnum = pgEnum('project_status', [
  'QUOTE', 
  'SERVICE_AGREEMENT', 
  'MODELING_WORKING', 
  'LUMION', 
  'INVOICE_SENT', 
  'COMPLETE', 
  'COMPLETE_PAID',
  'REVISIONS'
]);

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  orderNumber: text("order_number").notNull(),
  entryDate: date("entry_date").notNull(),
  clientName: text("client_name").notNull(),
  contactName: text("contact_name").notNull(),
  clientEmail: text("client_email"), // Required in form, optional in DB for existing records
  projectManager: projectManagerEnum("project_manager").notNull(),
  projectName: text("project_name").notNull(),
  jobType: jobTypeEnum("job_type").notNull(),
  jobTypeOption: text("job_type_option"), // Form-required: conditional options like "Exterior", "Black and White", etc.
  jobTypeOptionDetail: text("job_type_option_detail"), // Form-required: detailed options based on job type option selection
  projectQuote: decimal("project_quote", { precision: 12, scale: 2 }),
  projectStatus: projectStatusEnum("project_status").notNull(),
  projectStartDate: date("project_start_date"), // Auto-populated when status = MODELING_WORKING
  vendor: text("vendor"),
  productionCost: decimal("production_cost", { precision: 12, scale: 2 }),
  actualDelivery: date("actual_delivery"), // Auto-populated when status = INVOICE_SENT
  projectDetails: text("project_details"),
  parentOrderId: varchar("parent_order_id"), // For MULTIPLE_ASSETS items to reference the parent order
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
  updatedAt: timestamp("updated_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  orderNumber: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  clientEmail: z.string().email('Invalid email address').min(1, 'Client email is required'),
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const statusChanges = pgTable("status_changes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id, { onDelete: 'cascade' }),
  orderNumber: text("order_number").notNull(),
  projectName: text("project_name").notNull(),
  oldStatus: projectStatusEnum("old_status").notNull(),
  newStatus: projectStatusEnum("new_status").notNull(),
  changedAt: timestamp("changed_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertStatusChangeSchema = createInsertSchema(statusChanges).omit({
  id: true,
  changedAt: true,
});

export type InsertStatusChange = z.infer<typeof insertStatusChangeSchema>;
export type StatusChange = typeof statusChanges.$inferSelect;
