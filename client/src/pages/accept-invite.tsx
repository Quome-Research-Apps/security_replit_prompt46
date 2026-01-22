import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import {
  CheckCircle,
  XCircle,
  Layers,
  Users,
} from "lucide-react";

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const [inviteStatus, setInviteStatus] = useState<"pending" | "accepted" | "declined" | "error">("pending");

  const acceptMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/invites/${params.token}/accept`);
    },
    onSuccess: (data: any) => {
      setInviteStatus("accepted");
      toast({
        title: "Invitation accepted",
        description: "You've joined the organization successfully.",
      });
      setTimeout(() => {
        setLocation(`/org/${data.organizationId}`);
      }, 2000);
    },
    onError: () => {
      setInviteStatus("error");
      toast({
        title: "Error",
        description: "Failed to accept invitation. It may have expired.",
        variant: "destructive",
      });
    },
  });

  const declineMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/invites/${params.token}/decline`);
    },
    onSuccess: () => {
      setInviteStatus("declined");
      toast({
        title: "Invitation declined",
        description: "The invitation has been declined.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to decline invitation.",
        variant: "destructive",
      });
    },
  });

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6">
            <Skeleton className="h-8 w-full mb-4" />
            <Skeleton className="h-4 w-3/4 mb-2" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
              <Layers className="h-6 w-6 text-primary" />
            </div>
            <CardTitle>Join TeamFlow</CardTitle>
            <CardDescription>
              You've been invited to join an organization. Please sign in to accept the invitation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild className="w-full" data-testid="button-login-to-accept">
              <a href="/api/login">Sign in to accept invitation</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          {inviteStatus === "pending" && (
            <>
              <div className="mx-auto w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <Users className="h-6 w-6 text-primary" />
              </div>
              <CardTitle>Organization Invitation</CardTitle>
              <CardDescription>
                You've been invited to join an organization on TeamFlow.
              </CardDescription>
            </>
          )}
          {inviteStatus === "accepted" && (
            <>
              <div className="mx-auto w-12 h-12 rounded-lg bg-chart-2/10 flex items-center justify-center mb-4">
                <CheckCircle className="h-6 w-6 text-chart-2" />
              </div>
              <CardTitle>Invitation Accepted</CardTitle>
              <CardDescription>
                You've successfully joined the organization. Redirecting...
              </CardDescription>
            </>
          )}
          {inviteStatus === "declined" && (
            <>
              <div className="mx-auto w-12 h-12 rounded-lg bg-muted flex items-center justify-center mb-4">
                <XCircle className="h-6 w-6 text-muted-foreground" />
              </div>
              <CardTitle>Invitation Declined</CardTitle>
              <CardDescription>
                You've declined the invitation.
              </CardDescription>
            </>
          )}
          {inviteStatus === "error" && (
            <>
              <div className="mx-auto w-12 h-12 rounded-lg bg-destructive/10 flex items-center justify-center mb-4">
                <XCircle className="h-6 w-6 text-destructive" />
              </div>
              <CardTitle>Invalid Invitation</CardTitle>
              <CardDescription>
                This invitation is invalid or has expired.
              </CardDescription>
            </>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {inviteStatus === "pending" && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => declineMutation.mutate()}
                disabled={declineMutation.isPending || acceptMutation.isPending}
                data-testid="button-decline-invite"
              >
                Decline
              </Button>
              <Button
                className="flex-1"
                onClick={() => acceptMutation.mutate()}
                disabled={declineMutation.isPending || acceptMutation.isPending}
                data-testid="button-accept-invite"
              >
                {acceptMutation.isPending ? "Accepting..." : "Accept"}
              </Button>
            </div>
          )}
          {(inviteStatus === "declined" || inviteStatus === "error") && (
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setLocation("/dashboard")}
              data-testid="button-go-to-dashboard"
            >
              Go to Dashboard
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
