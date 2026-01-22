import {
  organizations, organizationMembers, organizationInvites,
  projects, tasks, comments, users,
  type Organization, type InsertOrganization,
  type OrganizationMember, type InsertOrganizationMember,
  type OrganizationInvite, type InsertOrganizationInvite,
  type Project, type InsertProject,
  type Task, type InsertTask,
  type Comment, type InsertComment,
  type User,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, or, sql } from "drizzle-orm";
import { randomBytes } from "crypto";

export interface IStorage {
  getOrganization(id: string): Promise<Organization | undefined>;
  getOrganizationsByUser(userId: string): Promise<Organization[]>;
  createOrganization(org: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | undefined>;
  deleteOrganization(id: string): Promise<void>;

  getOrganizationMember(orgId: string, userId: string): Promise<OrganizationMember | undefined>;
  getOrganizationMembers(orgId: string): Promise<(OrganizationMember & { user: User | null })[]>;
  addOrganizationMember(member: InsertOrganizationMember): Promise<OrganizationMember>;
  updateMemberRole(orgId: string, userId: string, role: string): Promise<OrganizationMember | undefined>;
  removeOrganizationMember(orgId: string, userId: string): Promise<void>;

  getOrganizationInvites(orgId: string): Promise<OrganizationInvite[]>;
  getInviteByToken(token: string): Promise<OrganizationInvite | undefined>;
  createInvite(invite: InsertOrganizationInvite): Promise<OrganizationInvite>;
  updateInviteStatus(id: string, status: string): Promise<OrganizationInvite | undefined>;

  getProject(id: string): Promise<Project | undefined>;
  getProjectsByOrganization(orgId: string): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, updates: Partial<Project>): Promise<Project | undefined>;
  deleteProject(id: string): Promise<void>;

  getTask(id: string): Promise<Task | undefined>;
  getTasksByProject(projectId: string): Promise<Task[]>;
  getRecentTasksByUser(userId: string, limit?: number): Promise<Task[]>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined>;
  deleteTask(id: string): Promise<void>;

  getComment(id: string): Promise<Comment | undefined>;
  getCommentsByTask(taskId: string): Promise<(Comment & { author: User | null })[]>;
  createComment(comment: InsertComment): Promise<Comment>;
  deleteComment(id: string): Promise<void>;

  getUserStats(userId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    totalProjects: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org;
  }

  async getOrganizationsByUser(userId: string): Promise<Organization[]> {
    const memberOrgs = await db
      .select({ organization: organizations })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizationMembers.organizationId, organizations.id))
      .where(eq(organizationMembers.userId, userId));
    
    return memberOrgs.map(r => r.organization);
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [created] = await db.insert(organizations).values(org).returning();
    await db.insert(organizationMembers).values({
      organizationId: created.id,
      userId: org.ownerId,
      role: "admin",
    });
    return created;
  }

  async updateOrganization(id: string, updates: Partial<Organization>): Promise<Organization | undefined> {
    const [updated] = await db
      .update(organizations)
      .set(updates)
      .where(eq(organizations.id, id))
      .returning();
    return updated;
  }

  async deleteOrganization(id: string): Promise<void> {
    await db.delete(organizations).where(eq(organizations.id, id));
  }

  async getOrganizationMember(orgId: string, userId: string): Promise<OrganizationMember | undefined> {
    const [member] = await db
      .select()
      .from(organizationMembers)
      .where(and(
        eq(organizationMembers.organizationId, orgId),
        eq(organizationMembers.userId, userId)
      ));
    return member;
  }

  async getOrganizationMembers(orgId: string): Promise<(OrganizationMember & { user: User | null })[]> {
    const results = await db
      .select({
        member: organizationMembers,
        user: users,
      })
      .from(organizationMembers)
      .leftJoin(users, eq(organizationMembers.userId, users.id))
      .where(eq(organizationMembers.organizationId, orgId));
    
    return results.map(r => ({ ...r.member, user: r.user }));
  }

  async addOrganizationMember(member: InsertOrganizationMember): Promise<OrganizationMember> {
    const [created] = await db.insert(organizationMembers).values(member).returning();
    return created;
  }

  async updateMemberRole(orgId: string, userId: string, role: string): Promise<OrganizationMember | undefined> {
    const [updated] = await db
      .update(organizationMembers)
      .set({ role: role as any })
      .where(and(
        eq(organizationMembers.organizationId, orgId),
        eq(organizationMembers.userId, userId)
      ))
      .returning();
    return updated;
  }

  async removeOrganizationMember(orgId: string, userId: string): Promise<void> {
    await db
      .delete(organizationMembers)
      .where(and(
        eq(organizationMembers.organizationId, orgId),
        eq(organizationMembers.userId, userId)
      ));
  }

  async getOrganizationInvites(orgId: string): Promise<OrganizationInvite[]> {
    return db
      .select()
      .from(organizationInvites)
      .where(eq(organizationInvites.organizationId, orgId))
      .orderBy(desc(organizationInvites.createdAt));
  }

  async getInviteByToken(token: string): Promise<OrganizationInvite | undefined> {
    const [invite] = await db
      .select()
      .from(organizationInvites)
      .where(eq(organizationInvites.token, token));
    return invite;
  }

  async createInvite(invite: InsertOrganizationInvite): Promise<OrganizationInvite> {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const [created] = await db
      .insert(organizationInvites)
      .values({ ...invite, token, expiresAt })
      .returning();
    return created;
  }

  async updateInviteStatus(id: string, status: string): Promise<OrganizationInvite | undefined> {
    const [updated] = await db
      .update(organizationInvites)
      .set({ status: status as any })
      .where(eq(organizationInvites.id, id))
      .returning();
    return updated;
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async getProjectsByOrganization(orgId: string): Promise<Project[]> {
    return db
      .select()
      .from(projects)
      .where(eq(projects.organizationId, orgId))
      .orderBy(desc(projects.createdAt));
  }

  async createProject(project: InsertProject): Promise<Project> {
    const [created] = await db.insert(projects).values(project).returning();
    return created;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project | undefined> {
    const [updated] = await db
      .update(projects)
      .set(updates)
      .where(eq(projects.id, id))
      .returning();
    return updated;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getTask(id: string): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async getTasksByProject(projectId: string): Promise<Task[]> {
    return db
      .select()
      .from(tasks)
      .where(eq(tasks.projectId, projectId))
      .orderBy(desc(tasks.createdAt));
  }

  async getRecentTasksByUser(userId: string, limit = 10): Promise<Task[]> {
    const userOrgs = await this.getOrganizationsByUser(userId);
    if (userOrgs.length === 0) return [];

    const orgIds = userOrgs.map(o => o.id);
    const projectList = await db
      .select()
      .from(projects)
      .where(sql`${projects.organizationId} IN (${sql.join(orgIds.map(id => sql`${id}`), sql`, `)})`);
    
    if (projectList.length === 0) return [];
    
    const projectIds = projectList.map(p => p.id);
    return db
      .select()
      .from(tasks)
      .where(sql`${tasks.projectId} IN (${sql.join(projectIds.map(id => sql`${id}`), sql`, `)})`)
      .orderBy(desc(tasks.createdAt))
      .limit(limit);
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [created] = await db.insert(tasks).values(task).returning();
    return created;
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task | undefined> {
    const [updated] = await db
      .update(tasks)
      .set(updates)
      .where(eq(tasks.id, id))
      .returning();
    return updated;
  }

  async deleteTask(id: string): Promise<void> {
    await db.delete(tasks).where(eq(tasks.id, id));
  }

  async getComment(id: string): Promise<Comment | undefined> {
    const [comment] = await db.select().from(comments).where(eq(comments.id, id));
    return comment;
  }

  async getCommentsByTask(taskId: string): Promise<(Comment & { author: User | null })[]> {
    const results = await db
      .select({
        comment: comments,
        author: users,
      })
      .from(comments)
      .leftJoin(users, eq(comments.authorId, users.id))
      .where(eq(comments.taskId, taskId))
      .orderBy(comments.createdAt);
    
    return results.map(r => ({ ...r.comment, author: r.author }));
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    const [created] = await db.insert(comments).values(comment).returning();
    return created;
  }

  async deleteComment(id: string): Promise<void> {
    await db.delete(comments).where(eq(comments.id, id));
  }

  async getUserStats(userId: string): Promise<{
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    totalProjects: number;
  }> {
    const userOrgs = await this.getOrganizationsByUser(userId);
    if (userOrgs.length === 0) {
      return { totalTasks: 0, completedTasks: 0, pendingTasks: 0, totalProjects: 0 };
    }

    const orgIds = userOrgs.map(o => o.id);
    const projectList = await db
      .select()
      .from(projects)
      .where(sql`${projects.organizationId} IN (${sql.join(orgIds.map(id => sql`${id}`), sql`, `)})`);
    
    const totalProjects = projectList.length;
    
    if (totalProjects === 0) {
      return { totalTasks: 0, completedTasks: 0, pendingTasks: 0, totalProjects: 0 };
    }

    const projectIds = projectList.map(p => p.id);
    const allTasks = await db
      .select()
      .from(tasks)
      .where(sql`${tasks.projectId} IN (${sql.join(projectIds.map(id => sql`${id}`), sql`, `)})`);

    return {
      totalTasks: allTasks.length,
      completedTasks: allTasks.filter(t => t.status === "done").length,
      pendingTasks: allTasks.filter(t => t.status !== "done").length,
      totalProjects,
    };
  }
}

export const storage = new DatabaseStorage();
