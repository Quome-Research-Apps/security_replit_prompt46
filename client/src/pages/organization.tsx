import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useOrganizationWebSocket } from "@/hooks/use-websocket";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { CreateOrganizationDialog } from "@/components/dialogs/create-organization";
import { CreateProjectDialog } from "@/components/dialogs/create-project";
import { InviteMemberDialog } from "@/components/dialogs/invite-member";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Organization, Project } from "@shared/schema";
import {
  FolderKanban,
  Users,
  Settings,
  Plus,
  Mail,
  Shield,
  ArrowRight,
  Trash2,
} from "lucide-react";

export default function OrganizationPage() {
  const params = useParams<{ orgId: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [inviteMemberOpen, setInviteMemberOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useOrganizationWebSocket(params.orgId);

  const { data: organization, isLoading: orgLoading } = useQuery<Organization>({
    queryKey: ["/api/organizations", params.orgId],
  });

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/organizations", params.orgId, "projects"],
    enabled: !!params.orgId,
  });

  const { data: members, isLoading: membersLoading } = useQuery<any[]>({
    queryKey: ["/api/organizations", params.orgId, "members"],
    enabled: !!params.orgId,
  });

  const { data: invites } = useQuery<any[]>({
    queryKey: ["/api/organizations", params.orgId, "invites"],
    enabled: !!params.orgId,
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      return apiRequest("DELETE", `/api/organizations/${params.orgId}/members/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", params.orgId, "members"] });
      toast({
        title: "Member removed",
        description: "The member has been removed from the organization.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove member. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getRoleColor = (role: string) => {
    switch (role) {
      case "admin": return "bg-primary/10 text-primary";
      case "member": return "bg-chart-2/10 text-chart-2";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "admin": return "Admin";
      case "member": return "Member";
      default: return "Guest";
    }
  };

  const getInitials = (name?: string | null) => {
    if (!name) return "U";
    return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  };

  if (orgLoading) {
    return (
      <SidebarProvider>
        <div className="flex h-screen w-full">
          <AppSidebar
            onCreateOrg={() => setCreateOrgOpen(true)}
            onCreateProject={() => setCreateProjectOpen(true)}
            onOrgSettings={() => setSettingsOpen(true)}
          />
          <div className="flex flex-col flex-1 overflow-hidden">
            <header className="flex items-center justify-between gap-4 p-4 border-b">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <ThemeToggle />
            </header>
            <main className="flex-1 overflow-auto p-6">
              <div className="max-w-6xl mx-auto space-y-6">
                <Skeleton className="h-8 w-48" />
                <div className="grid gap-4 sm:grid-cols-3">
                  <Skeleton className="h-32" />
                  <Skeleton className="h-32" />
                  <Skeleton className="h-32" />
                </div>
              </div>
            </main>
          </div>
        </div>
      </SidebarProvider>
    );
  }

  if (!organization) {
    return (
      <SidebarProvider>
        <div className="flex h-screen w-full">
          <AppSidebar
            onCreateOrg={() => setCreateOrgOpen(true)}
            onCreateProject={() => {}}
            onOrgSettings={() => {}}
          />
          <div className="flex flex-col flex-1 items-center justify-center">
            <p className="text-muted-foreground">Organization not found</p>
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
          onOrgSettings={() => setSettingsOpen(true)}
        />
        <div className="flex flex-col flex-1 overflow-hidden">
          <header className="flex items-center justify-between gap-4 p-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-2">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <div>
                <h1 className="text-lg font-semibold">{organization.name}</h1>
                {organization.description && (
                  <p className="text-sm text-muted-foreground">{organization.description}</p>
                )}
              </div>
            </div>
            <ThemeToggle />
          </header>

          <main className="flex-1 overflow-auto p-6">
            <div className="max-w-6xl mx-auto">
              <Tabs defaultValue="projects" className="space-y-6">
                <TabsList>
                  <TabsTrigger value="projects" data-testid="tab-projects">
                    <FolderKanban className="h-4 w-4 mr-2" />
                    Projects
                  </TabsTrigger>
                  <TabsTrigger value="members" data-testid="tab-members">
                    <Users className="h-4 w-4 mr-2" />
                    Members
                  </TabsTrigger>
                  <TabsTrigger value="settings" data-testid="tab-settings">
                    <Settings className="h-4 w-4 mr-2" />
                    Settings
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="projects" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Projects</h2>
                    <Button
                      onClick={() => setCreateProjectOpen(true)}
                      data-testid="button-create-project-main"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      New Project
                    </Button>
                  </div>

                  {projectsLoading ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Skeleton className="h-32" />
                      <Skeleton className="h-32" />
                      <Skeleton className="h-32" />
                    </div>
                  ) : projects?.length === 0 ? (
                    <Card>
                      <CardContent className="flex flex-col items-center justify-center py-12 space-y-4">
                        <FolderKanban className="h-12 w-12 text-muted-foreground/50" />
                        <div className="text-center space-y-1">
                          <p className="font-medium">No projects yet</p>
                          <p className="text-sm text-muted-foreground">
                            Create your first project to start organizing tasks
                          </p>
                        </div>
                        <Button onClick={() => setCreateProjectOpen(true)}>
                          <Plus className="h-4 w-4 mr-2" />
                          Create Project
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {projects?.map((project) => (
                        <Card
                          key={project.id}
                          className="hover-elevate cursor-pointer"
                          onClick={() => setLocation(`/org/${params.orgId}/project/${project.id}`)}
                          data-testid={`card-project-${project.id}`}
                        >
                          <CardContent className="p-6">
                            <div className="flex items-start justify-between gap-4">
                              <div className="flex-1 min-w-0 space-y-2">
                                <div className="flex items-center gap-2">
                                  <FolderKanban className="h-5 w-5 text-primary" />
                                  <h3 className="font-semibold truncate">{project.name}</h3>
                                </div>
                                {project.description && (
                                  <p className="text-sm text-muted-foreground line-clamp-2">
                                    {project.description}
                                  </p>
                                )}
                              </div>
                              <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="members" className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Team Members</h2>
                    <Button
                      onClick={() => setInviteMemberOpen(true)}
                      data-testid="button-invite-member"
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Invite Member
                    </Button>
                  </div>

                  <Card>
                    <CardContent className="p-0">
                      {membersLoading ? (
                        <div className="p-4 space-y-3">
                          <Skeleton className="h-14 w-full" />
                          <Skeleton className="h-14 w-full" />
                        </div>
                      ) : members?.length === 0 ? (
                        <div className="py-12 text-center">
                          <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                          <p className="text-sm text-muted-foreground">No members yet</p>
                        </div>
                      ) : (
                        <div className="divide-y">
                          {members?.map((member) => (
                            <div
                              key={member.id}
                              className="flex items-center justify-between gap-4 p-4"
                              data-testid={`member-${member.userId}`}
                            >
                              <div className="flex items-center gap-3">
                                <Avatar>
                                  <AvatarImage src={member.user?.profileImageUrl} />
                                  <AvatarFallback>
                                    {getInitials(member.user?.firstName || member.user?.email)}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="font-medium">
                                    {member.user?.firstName && member.user?.lastName
                                      ? `${member.user.firstName} ${member.user.lastName}`
                                      : member.user?.email || "Unknown"}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    {member.user?.email}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant="secondary"
                                  className={getRoleColor(member.role)}
                                >
                                  <Shield className="h-3 w-3 mr-1" />
                                  {getRoleLabel(member.role)}
                                </Badge>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => {
                                    if (confirm("Remove this member from the organization?")) {
                                      removeMemberMutation.mutate(member.userId);
                                    }
                                  }}
                                  data-testid={`button-remove-member-${member.userId}`}
                                >
                                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {invites && invites.filter(i => i.status === "pending").length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Pending Invitations</CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="divide-y">
                          {invites
                            .filter(i => i.status === "pending")
                            .map((invite) => (
                              <div
                                key={invite.id}
                                className="flex items-center justify-between gap-4 p-4"
                                data-testid={`invite-${invite.id}`}
                              >
                                <div className="flex items-center gap-3">
                                  <Avatar>
                                    <AvatarFallback>
                                      {getInitials(invite.email)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div>
                                    <p className="font-medium">{invite.email}</p>
                                    <p className="text-sm text-muted-foreground">Invitation pending</p>
                                  </div>
                                </div>
                                <Badge variant="secondary" className={getRoleColor(invite.role)}>
                                  {getRoleLabel(invite.role)}
                                </Badge>
                              </div>
                            ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>

                <TabsContent value="settings" className="space-y-4">
                  <h2 className="text-lg font-semibold">Organization Settings</h2>
                  <Card>
                    <CardContent className="p-6 space-y-4">
                      <div>
                        <h3 className="font-medium mb-1">Organization Name</h3>
                        <p className="text-muted-foreground">{organization.name}</p>
                      </div>
                      {organization.description && (
                        <div>
                          <h3 className="font-medium mb-1">Description</h3>
                          <p className="text-muted-foreground">{organization.description}</p>
                        </div>
                      )}
                      <div>
                        <h3 className="font-medium mb-1">Created</h3>
                        <p className="text-muted-foreground">
                          {new Date(organization.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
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
      <InviteMemberDialog
        open={inviteMemberOpen}
        onOpenChange={setInviteMemberOpen}
        organizationId={params.orgId}
      />
    </SidebarProvider>
  );
}
