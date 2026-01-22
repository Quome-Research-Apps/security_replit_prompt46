import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated, getSession } from "./replit_integrations/auth";
import { insertOrganizationSchema, insertProjectSchema, insertTaskSchema, insertCommentSchema } from "@shared/schema";
import { z } from "zod";
import passport from "passport";

const clients = new Map<string, Set<{ ws: WebSocket; userId: string }>>();

function broadcast(orgId: string, event: { type: string; payload: any }) {
  const orgClients = clients.get(orgId);
  if (orgClients) {
    const message = JSON.stringify(event);
    orgClients.forEach(({ ws }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);

  const sessionMiddleware = getSession();
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (request: IncomingMessage, socket, head) => {
    if (request.url === "/ws") {
      const mockRes = {
        writeHead: () => {},
        end: () => {},
        setHeader: () => {},
        getHeader: () => "",
      } as any;

      sessionMiddleware(request as any, mockRes, () => {
        passport.initialize()(request as any, mockRes, () => {
          passport.session()(request as any, mockRes, () => {
            const user = (request as any).user;
            const userId = user?.claims?.sub;

            if (!userId) {
              socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
              socket.destroy();
              return;
            }

            wss.handleUpgrade(request, socket, head, (ws) => {
              (ws as any).userId = userId;
              wss.emit("connection", ws, request);
            });
          });
        });
      });
    } else {
      socket.destroy();
    }
  });

  wss.on("connection", async (ws, req) => {
    let orgId: string = "";
    const userId = (ws as any).userId as string;

    ws.on("message", async (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === "subscribe" && data.orgId) {
          const member = await storage.getOrganizationMember(data.orgId, userId);
          if (!member) {
            ws.send(JSON.stringify({ type: "error", message: "Not a member of this organization" }));
            return;
          }
          
          orgId = data.orgId;
          if (!clients.has(orgId)) {
            clients.set(orgId, new Set());
          }
          clients.get(orgId)!.add({ ws, userId });
          ws.send(JSON.stringify({ type: "subscribed", orgId }));
        }
      } catch (e) {
        console.error("WebSocket message error:", e);
      }
    });

    ws.on("close", () => {
      if (orgId && clients.has(orgId)) {
        const orgClients = clients.get(orgId)!;
        for (const client of orgClients) {
          if (client.ws === ws) {
            orgClients.delete(client);
            break;
          }
        }
        if (orgClients.size === 0) {
          clients.delete(orgId);
        }
      }
    });
  });

  app.get("/api/organizations", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const orgs = await storage.getOrganizationsByUser(userId);
      res.json(orgs);
    } catch (error) {
      console.error("Error fetching organizations:", error);
      res.status(500).json({ message: "Failed to fetch organizations" });
    }
  });

  app.get("/api/organizations/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const org = await storage.getOrganization(req.params.id);
      
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }

      const member = await storage.getOrganizationMember(org.id, userId);
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }

      res.json(org);
    } catch (error) {
      console.error("Error fetching organization:", error);
      res.status(500).json({ message: "Failed to fetch organization" });
    }
  });

  app.post("/api/organizations", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const parsed = insertOrganizationSchema.parse({
        ...req.body,
        ownerId: userId,
      });
      
      const org = await storage.createOrganization(parsed);
      res.status(201).json(org);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating organization:", error);
      res.status(500).json({ message: "Failed to create organization" });
    }
  });

  app.patch("/api/organizations/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const org = await storage.getOrganization(req.params.id);
      
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }

      const member = await storage.getOrganizationMember(org.id, userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Only admins can update the organization" });
      }

      const { name, description } = req.body;
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (description !== undefined) updates.description = description;

      const updated = await storage.updateOrganization(req.params.id, updates);
      broadcast(req.params.id, { type: "org_updated", payload: updated });
      res.json(updated);
    } catch (error) {
      console.error("Error updating organization:", error);
      res.status(500).json({ message: "Failed to update organization" });
    }
  });

  app.delete("/api/organizations/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const org = await storage.getOrganization(req.params.id);
      
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }

      if (org.ownerId !== userId) {
        return res.status(403).json({ message: "Only the owner can delete the organization" });
      }

      await storage.deleteOrganization(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting organization:", error);
      res.status(500).json({ message: "Failed to delete organization" });
    }
  });

  app.get("/api/organizations/:id/members", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const member = await storage.getOrganizationMember(req.params.id, userId);
      
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }

      const members = await storage.getOrganizationMembers(req.params.id);
      res.json(members);
    } catch (error) {
      console.error("Error fetching members:", error);
      res.status(500).json({ message: "Failed to fetch members" });
    }
  });

  app.patch("/api/organizations/:id/members/:userId", isAuthenticated, async (req: any, res) => {
    try {
      const currentUserId = req.user.claims.sub;
      const currentMember = await storage.getOrganizationMember(req.params.id, currentUserId);
      
      if (!currentMember || currentMember.role !== "admin") {
        return res.status(403).json({ message: "Only admins can update member roles" });
      }

      const { role } = req.body;
      if (!role || !["admin", "member", "guest"].includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }

      const org = await storage.getOrganization(req.params.id);
      if (org && org.ownerId === req.params.userId && role !== "admin") {
        return res.status(400).json({ message: "Cannot change the owner's role" });
      }

      const updated = await storage.updateMemberRole(req.params.id, req.params.userId, role);
      if (!updated) {
        return res.status(404).json({ message: "Member not found" });
      }

      broadcast(req.params.id, { type: "member_updated", payload: updated });
      res.json(updated);
    } catch (error) {
      console.error("Error updating member role:", error);
      res.status(500).json({ message: "Failed to update member role" });
    }
  });

  app.delete("/api/organizations/:id/members/:userId", isAuthenticated, async (req: any, res) => {
    try {
      const currentUserId = req.user.claims.sub;
      const member = await storage.getOrganizationMember(req.params.id, currentUserId);
      
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Only admins can remove members" });
      }

      const org = await storage.getOrganization(req.params.id);
      if (org && org.ownerId === req.params.userId) {
        return res.status(400).json({ message: "Cannot remove the organization owner" });
      }

      await storage.removeOrganizationMember(req.params.id, req.params.userId);
      broadcast(req.params.id, { type: "member_removed", payload: { userId: req.params.userId } });
      res.status(204).send();
    } catch (error) {
      console.error("Error removing member:", error);
      res.status(500).json({ message: "Failed to remove member" });
    }
  });

  app.get("/api/organizations/:id/invites", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const member = await storage.getOrganizationMember(req.params.id, userId);
      
      if (!member || member.role === "guest") {
        return res.status(403).json({ message: "Not authorized to view invites" });
      }

      const invites = await storage.getOrganizationInvites(req.params.id);
      res.json(invites);
    } catch (error) {
      console.error("Error fetching invites:", error);
      res.status(500).json({ message: "Failed to fetch invites" });
    }
  });

  app.post("/api/organizations/:id/invites", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const member = await storage.getOrganizationMember(req.params.id, userId);
      
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Only admins can invite members" });
      }

      const { email, role } = req.body;
      if (!email || !role) {
        return res.status(400).json({ message: "Email and role are required" });
      }

      const invite = await storage.createInvite({
        organizationId: req.params.id,
        email,
        role,
        invitedBy: userId,
        status: "pending",
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      res.status(201).json(invite);
    } catch (error) {
      console.error("Error creating invite:", error);
      res.status(500).json({ message: "Failed to create invite" });
    }
  });

  app.post("/api/invites/:token/accept", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const userEmail = req.user.claims.email?.toLowerCase();
      const invite = await storage.getInviteByToken(req.params.token);
      
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }

      if (invite.status !== "pending") {
        return res.status(400).json({ message: "Invite already processed" });
      }

      if (new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ message: "Invite has expired" });
      }

      if (invite.email.toLowerCase() !== userEmail) {
        return res.status(403).json({ message: "This invitation is for a different email address" });
      }

      const existingMember = await storage.getOrganizationMember(invite.organizationId, userId);
      if (existingMember) {
        return res.status(400).json({ message: "Already a member of this organization" });
      }

      await storage.addOrganizationMember({
        organizationId: invite.organizationId,
        userId,
        role: invite.role,
      });

      await storage.updateInviteStatus(invite.id, "accepted");
      broadcast(invite.organizationId, { type: "member_added", payload: { userId } });

      res.json({ organizationId: invite.organizationId });
    } catch (error) {
      console.error("Error accepting invite:", error);
      res.status(500).json({ message: "Failed to accept invite" });
    }
  });

  app.post("/api/invites/:token/decline", isAuthenticated, async (req: any, res) => {
    try {
      const invite = await storage.getInviteByToken(req.params.token);
      
      if (!invite) {
        return res.status(404).json({ message: "Invite not found" });
      }

      await storage.updateInviteStatus(invite.id, "declined");
      res.status(204).send();
    } catch (error) {
      console.error("Error declining invite:", error);
      res.status(500).json({ message: "Failed to decline invite" });
    }
  });

  app.get("/api/organizations/:id/projects", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const member = await storage.getOrganizationMember(req.params.id, userId);
      
      if (!member) {
        return res.status(403).json({ message: "Not a member of this organization" });
      }

      const projectList = await storage.getProjectsByOrganization(req.params.id);
      res.json(projectList);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post("/api/organizations/:id/projects", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const member = await storage.getOrganizationMember(req.params.id, userId);
      
      if (!member || member.role === "guest") {
        return res.status(403).json({ message: "Guests cannot create projects" });
      }

      const parsed = insertProjectSchema.parse({
        ...req.body,
        organizationId: req.params.id,
        createdBy: userId,
      });

      const project = await storage.createProject(parsed);
      broadcast(req.params.id, { type: "project_created", payload: project });
      res.status(201).json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating project:", error);
      res.status(500).json({ message: "Failed to create project" });
    }
  });

  app.get("/api/projects/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const project = await storage.getProject(req.params.id);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member) {
        return res.status(403).json({ message: "Not authorized to view this project" });
      }

      res.json(project);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.delete("/api/projects/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const project = await storage.getProject(req.params.id);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member || member.role !== "admin") {
        return res.status(403).json({ message: "Only admins can delete projects" });
      }

      await storage.deleteProject(req.params.id);
      broadcast(project.organizationId, { type: "project_deleted", payload: { id: req.params.id } });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  app.get("/api/projects/:id/tasks", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const project = await storage.getProject(req.params.id);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member) {
        return res.status(403).json({ message: "Not authorized to view tasks" });
      }

      const taskList = await storage.getTasksByProject(req.params.id);
      res.json(taskList);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.post("/api/projects/:id/tasks", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const project = await storage.getProject(req.params.id);
      
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member || member.role === "guest") {
        return res.status(403).json({ message: "Guests cannot create tasks" });
      }

      const parsed = insertTaskSchema.parse({
        ...req.body,
        projectId: req.params.id,
        createdBy: userId,
      });

      const task = await storage.createTask(parsed);
      broadcast(project.organizationId, { type: "task_created", payload: task });
      res.status(201).json(task);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating task:", error);
      res.status(500).json({ message: "Failed to create task" });
    }
  });

  app.patch("/api/tasks/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const task = await storage.getTask(req.params.id);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member || member.role === "guest") {
        return res.status(403).json({ message: "Guests cannot update tasks" });
      }

      const { title, description, status, assigneeId, dueDate } = req.body;
      const updates: any = {};
      if (title !== undefined) updates.title = title;
      if (description !== undefined) updates.description = description;
      if (status !== undefined) updates.status = status;
      if (assigneeId !== undefined) updates.assigneeId = assigneeId;
      if (dueDate !== undefined) updates.dueDate = dueDate ? new Date(dueDate) : null;

      const updated = await storage.updateTask(req.params.id, updates);
      broadcast(project.organizationId, { type: "task_updated", payload: updated });
      res.json(updated);
    } catch (error) {
      console.error("Error updating task:", error);
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const task = await storage.getTask(req.params.id);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member || member.role === "guest") {
        return res.status(403).json({ message: "Guests cannot delete tasks" });
      }

      await storage.deleteTask(req.params.id);
      broadcast(project.organizationId, { type: "task_deleted", payload: { id: req.params.id } });
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting task:", error);
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  app.get("/api/tasks/:id/comments", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const task = await storage.getTask(req.params.id);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member) {
        return res.status(403).json({ message: "Not authorized to view comments" });
      }

      const commentList = await storage.getCommentsByTask(req.params.id);
      res.json(commentList);
    } catch (error) {
      console.error("Error fetching comments:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post("/api/tasks/:id/comments", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const task = await storage.getTask(req.params.id);
      
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }

      const project = await storage.getProject(task.projectId);
      if (!project) {
        return res.status(404).json({ message: "Project not found" });
      }

      const member = await storage.getOrganizationMember(project.organizationId, userId);
      if (!member) {
        return res.status(403).json({ message: "Not authorized to comment" });
      }

      const parsed = insertCommentSchema.parse({
        content: req.body.content,
        taskId: req.params.id,
        authorId: userId,
        parentId: req.body.parentId || null,
      });

      const comment = await storage.createComment(parsed);
      broadcast(project.organizationId, { type: "comment_created", payload: comment });
      res.status(201).json(comment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      console.error("Error creating comment:", error);
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  app.get("/api/dashboard/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const stats = await storage.getUserStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  app.get("/api/dashboard/recent-tasks", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const taskList = await storage.getRecentTasksByUser(userId, 10);
      res.json(taskList);
    } catch (error) {
      console.error("Error fetching recent tasks:", error);
      res.status(500).json({ message: "Failed to fetch recent tasks" });
    }
  });

  return httpServer;
}
