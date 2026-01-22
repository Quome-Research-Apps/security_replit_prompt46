import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateOrganizationDialog } from "@/components/dialogs/create-organization";
import type { Organization, Task } from "@shared/schema";
import {
  Building2,
  FolderKanban,
  CheckCircle,
  Clock,
  Users,
  Plus,
  ArrowRight,
} from "lucide-react";

export default function DashboardPage() {
  const [, setLocation] = useLocation();
  const [createOrgOpen, setCreateOrgOpen] = useState(false);

  const { data: organizations, isLoading: orgsLoading } = useQuery<Organization[]>({
    queryKey: ["/api/organizations"],
  });

  const { data: stats } = useQuery<{
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    totalProjects: number;
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: recentTasks, isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ["/api/dashboard/recent-tasks"],
  });

  const statCards = [
    {
      title: "Organizations",
      value: organizations?.length || 0,
      icon: Building2,
      color: "text-primary",
    },
    {
      title: "Projects",
      value: stats?.totalProjects || 0,
      icon: FolderKanban,
      color: "text-chart-2",
    },
    {
      title: "Completed",
      value: stats?.completedTasks || 0,
      icon: CheckCircle,
      color: "text-chart-2",
    },
    {
      title: "Pending",
      value: stats?.pendingTasks || 0,
      icon: Clock,
      color: "text-chart-3",
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "done": return "bg-chart-2/10 text-chart-2";
      case "in_progress": return "bg-chart-3/10 text-chart-3";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const formatStatus = (status: string) => {
    switch (status) {
      case "done": return "Done";
      case "in_progress": return "In Progress";
      default: return "To Do";
    }
  };

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full">
        <AppSidebar
          onCreateOrg={() => setCreateOrgOpen(true)}
          onCreateProject={() => {}}
          onOrgSettings={() => {}}
        />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between gap-4 p-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-2">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <h1 className="text-lg font-semibold">Dashboard</h1>
            </div>
            <ThemeToggle />
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-6xl mx-auto space-y-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {statCards.map((stat) => (
                  <Card key={stat.title}>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <p className="text-sm text-muted-foreground">{stat.title}</p>
                          {orgsLoading ? (
                            <Skeleton className="h-8 w-12" />
                          ) : (
                            <p className="text-3xl font-bold">{stat.value}</p>
                          )}
                        </div>
                        <div className={`p-3 rounded-lg bg-muted ${stat.color}`}>
                          <stat.icon className="h-5 w-5" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-4">
                    <CardTitle className="text-base font-semibold">
                      Your Organizations
                    </CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCreateOrgOpen(true)}
                      data-testid="button-create-org-dashboard"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Create
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {orgsLoading ? (
                      <div className="space-y-3">
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-16 w-full" />
                      </div>
                    ) : organizations?.length === 0 ? (
                      <div className="text-center py-8 space-y-3">
                        <Building2 className="h-12 w-12 mx-auto text-muted-foreground/50" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium">No organizations yet</p>
                          <p className="text-xs text-muted-foreground">
                            Create your first organization to get started
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => setCreateOrgOpen(true)}
                          data-testid="button-create-first-org"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Create Organization
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {organizations?.map((org) => (
                          <button
                            key={org.id}
                            onClick={() => setLocation(`/org/${org.id}`)}
                            className="w-full flex items-center gap-3 p-3 rounded-lg hover-elevate text-left"
                            data-testid={`card-org-${org.id}`}
                          >
                            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                              <Building2 className="h-5 w-5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{org.name}</p>
                              {org.description && (
                                <p className="text-xs text-muted-foreground truncate">
                                  {org.description}
                                </p>
                              )}
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          </button>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base font-semibold">
                      Recent Tasks
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {tasksLoading ? (
                      <div className="space-y-3">
                        <Skeleton className="h-14 w-full" />
                        <Skeleton className="h-14 w-full" />
                        <Skeleton className="h-14 w-full" />
                      </div>
                    ) : recentTasks?.length === 0 ? (
                      <div className="text-center py-8 space-y-3">
                        <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground/50" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium">No tasks yet</p>
                          <p className="text-xs text-muted-foreground">
                            Create a project to start adding tasks
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {recentTasks?.slice(0, 5).map((task) => (
                          <div
                            key={task.id}
                            className="flex items-center gap-3 p-3 rounded-lg bg-muted/30"
                            data-testid={`task-item-${task.id}`}
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{task.title}</p>
                              {task.dueDate && (
                                <p className="text-xs text-muted-foreground">
                                  Due {new Date(task.dueDate).toLocaleDateString()}
                                </p>
                              )}
                            </div>
                            <Badge
                              variant="secondary"
                              className={getStatusColor(task.status)}
                            >
                              {formatStatus(task.status)}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </main>
        </div>
      </div>

      <CreateOrganizationDialog
        open={createOrgOpen}
        onOpenChange={setCreateOrgOpen}
      />
    </SidebarProvider>
  );
}
