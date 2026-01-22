import { useState } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useOrganizationWebSocket } from "@/hooks/use-websocket";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateOrganizationDialog } from "@/components/dialogs/create-organization";
import { CreateProjectDialog } from "@/components/dialogs/create-project";
import { CreateTaskDialog } from "@/components/dialogs/create-task";
import { TaskDetailSheet } from "@/components/task-detail-sheet";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Organization, Project, Task } from "@shared/schema";
import {
  FolderKanban,
  Plus,
  Calendar,
  User,
  CheckCircle,
  Clock,
  Circle,
  GripVertical,
  MessageSquare,
} from "lucide-react";

export default function ProjectPage() {
  const params = useParams<{ orgId: string; projectId: string }>();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskSheetOpen, setTaskSheetOpen] = useState(false);

  useOrganizationWebSocket(params.orgId);

  const { data: organization } = useQuery<Organization>({
    queryKey: ["/api/organizations", params.orgId],
  });

  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", params.projectId],
    enabled: !!params.projectId,
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ["/api/projects", params.projectId, "tasks"],
    enabled: !!params.projectId,
  });

  const { data: members } = useQuery<any[]>({
    queryKey: ["/api/organizations", params.orgId, "members"],
    enabled: !!params.orgId,
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: string }) => {
      return apiRequest("PATCH", `/api/tasks/${taskId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", params.projectId, "tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
    },
  });

  const todoTasks = tasks?.filter((t) => t.status === "todo") || [];
  const inProgressTasks = tasks?.filter((t) => t.status === "in_progress") || [];
  const doneTasks = tasks?.filter((t) => t.status === "done") || [];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "done":
        return <CheckCircle className="h-4 w-4 text-chart-2" />;
      case "in_progress":
        return <Clock className="h-4 w-4 text-chart-3" />;
      default:
        return <Circle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const getColumnColor = (status: string) => {
    switch (status) {
      case "done":
        return "bg-chart-2/10 border-chart-2/30";
      case "in_progress":
        return "bg-chart-3/10 border-chart-3/30";
      default:
        return "bg-muted/50 border-border";
    }
  };

  const getMemberById = (userId: string | null) => {
    if (!userId || !members) return null;
    return members.find((m) => m.userId === userId)?.user;
  };

  const getInitials = (name?: string | null) => {
    if (!name) return "U";
    return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
  };

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setTaskSheetOpen(true);
  };

  const TaskCard = ({ task }: { task: Task }) => {
    const assignee = getMemberById(task.assigneeId);
    const isOverdue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done";

    return (
      <Card
        className="hover-elevate cursor-pointer group"
        onClick={() => handleTaskClick(task)}
        data-testid={`task-card-${task.id}`}
      >
        <CardContent className="p-4 space-y-3">
          <div className="flex items-start gap-2">
            <GripVertical className="h-4 w-4 text-muted-foreground/50 mt-0.5 opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-sm leading-snug">{task.title}</h4>
              {task.description && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                  {task.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {task.dueDate && (
                <div
                  className={`flex items-center gap-1 text-xs ${
                    isOverdue ? "text-destructive" : "text-muted-foreground"
                  }`}
                >
                  <Calendar className="h-3 w-3" />
                  <span>{format(new Date(task.dueDate), "MMM d")}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {assignee ? (
                <Avatar className="h-6 w-6">
                  <AvatarImage src={assignee.profileImageUrl} />
                  <AvatarFallback className="text-xs">
                    {getInitials(assignee.firstName || assignee.email)}
                  </AvatarFallback>
                </Avatar>
              ) : (
                <div className="h-6 w-6 rounded-full border-2 border-dashed border-muted-foreground/30 flex items-center justify-center">
                  <User className="h-3 w-3 text-muted-foreground/50" />
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  const TaskColumn = ({
    title,
    status,
    tasks,
    count,
  }: {
    title: string;
    status: string;
    tasks: Task[];
    count: number;
  }) => (
    <div className="flex flex-col min-w-[300px] max-w-[360px] flex-1">
      <div
        className={`flex items-center gap-2 p-3 rounded-t-lg border-t border-x ${getColumnColor(
          status
        )}`}
      >
        {getStatusIcon(status)}
        <h3 className="font-medium text-sm">{title}</h3>
        <Badge variant="secondary" className="ml-auto">
          {count}
        </Badge>
      </div>
      <div
        className={`flex-1 p-2 space-y-2 rounded-b-lg border overflow-y-auto max-h-[calc(100vh-280px)] ${getColumnColor(
          status
        )}`}
      >
        {tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <p className="text-sm text-muted-foreground">No tasks</p>
          </div>
        ) : (
          tasks.map((task) => <TaskCard key={task.id} task={task} />)
        )}
      </div>
    </div>
  );

  if (projectLoading) {
    return (
      <SidebarProvider>
        <div className="flex h-screen w-full">
          <AppSidebar
            currentOrg={organization}
            onCreateOrg={() => setCreateOrgOpen(true)}
            onCreateProject={() => setCreateProjectOpen(true)}
            onOrgSettings={() => {}}
          />
          <div className="flex flex-col flex-1 overflow-hidden">
            <header className="flex items-center justify-between gap-4 p-4 border-b">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <ThemeToggle />
            </header>
            <main className="flex-1 overflow-auto p-6">
              <div className="max-w-6xl mx-auto space-y-6">
                <Skeleton className="h-8 w-48" />
                <div className="flex gap-4">
                  <Skeleton className="h-96 w-80" />
                  <Skeleton className="h-96 w-80" />
                  <Skeleton className="h-96 w-80" />
                </div>
              </div>
            </main>
          </div>
        </div>
      </SidebarProvider>
    );
  }

  if (!project) {
    return (
      <SidebarProvider>
        <div className="flex h-screen w-full">
          <AppSidebar
            currentOrg={organization}
            onCreateOrg={() => setCreateOrgOpen(true)}
            onCreateProject={() => setCreateProjectOpen(true)}
            onOrgSettings={() => {}}
          />
          <div className="flex flex-col flex-1 items-center justify-center">
            <p className="text-muted-foreground">Project not found</p>
          </div>
        </div>
      </SidebarProvider>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <AppSidebar
          currentOrg={organization}
          onCreateOrg={() => setCreateOrgOpen(true)}
          onCreateProject={() => setCreateProjectOpen(true)}
          onOrgSettings={() => {}}
        />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between gap-4 p-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-2">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <div className="flex items-center gap-2">
                <FolderKanban className="h-5 w-5 text-primary" />
                <div>
                  <h1 className="text-lg font-semibold">{project.name}</h1>
                  {project.description && (
                    <p className="text-sm text-muted-foreground">{project.description}</p>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={() => setCreateTaskOpen(true)} data-testid="button-create-task">
                <Plus className="h-4 w-4 mr-2" />
                Add Task
              </Button>
              <ThemeToggle />
            </div>
          </header>

          <main className="flex-1 overflow-auto p-6">
            {tasksLoading ? (
              <div className="flex gap-4">
                <Skeleton className="h-96 w-80" />
                <Skeleton className="h-96 w-80" />
                <Skeleton className="h-96 w-80" />
              </div>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-4">
                <TaskColumn
                  title="To Do"
                  status="todo"
                  tasks={todoTasks}
                  count={todoTasks.length}
                />
                <TaskColumn
                  title="In Progress"
                  status="in_progress"
                  tasks={inProgressTasks}
                  count={inProgressTasks.length}
                />
                <TaskColumn
                  title="Done"
                  status="done"
                  tasks={doneTasks}
                  count={doneTasks.length}
                />
              </div>
            )}
          </main>
        </div>
      </div>

      <CreateOrganizationDialog
        open={createOrgOpen}
        onOpenChange={setCreateOrgOpen}
      />
      <CreateProjectDialog
        open={createProjectOpen}
        onOpenChange={setCreateProjectOpen}
        organizationId={params.orgId}
      />
      <CreateTaskDialog
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        projectId={params.projectId}
        organizationId={params.orgId}
      />
      <TaskDetailSheet
        open={taskSheetOpen}
        onOpenChange={setTaskSheetOpen}
        task={selectedTask}
        organizationId={params.orgId}
        projectId={params.projectId}
      />
    </SidebarProvider>
  );
}
