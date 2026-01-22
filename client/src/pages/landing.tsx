import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";
import { 
  Layers, 
  Users, 
  CheckCircle, 
  Clock, 
  MessageSquare, 
  Shield,
  ArrowRight,
  Sparkles
} from "lucide-react";

export default function LandingPage() {
  const features = [
    {
      icon: Layers,
      title: "Organize Projects",
      description: "Create workspaces and projects to keep your team's work organized and accessible."
    },
    {
      icon: Users,
      title: "Team Collaboration",
      description: "Invite team members, assign roles, and work together seamlessly."
    },
    {
      icon: CheckCircle,
      title: "Task Management",
      description: "Create, assign, and track tasks with status updates and due dates."
    },
    {
      icon: MessageSquare,
      title: "Real-time Comments",
      description: "Discuss tasks with threaded comments and get instant notifications."
    },
    {
      icon: Shield,
      title: "Role-based Access",
      description: "Control who can view, edit, or manage with Admin, Member, and Guest roles."
    },
    {
      icon: Clock,
      title: "Stay on Schedule",
      description: "Set due dates and track progress to deliver projects on time."
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-md bg-background/80 border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
                <Layers className="h-5 w-5 text-primary-foreground" />
              </div>
              <span className="font-semibold text-lg">TeamFlow</span>
            </div>
            
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <Button asChild data-testid="link-login">
                <a href="/api/login">Get Started</a>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="pt-16">
        <section className="py-20 lg:py-32">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
              <div className="space-y-8">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Project Management Made Simple</span>
                </div>
                
                <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold tracking-tight">
                  Manage projects with your{" "}
                  <span className="text-primary">team</span>
                </h1>
                
                <p className="text-lg text-muted-foreground max-w-lg">
                  TeamFlow helps teams organize work, track progress, and collaborate effectively. 
                  Create workspaces, manage tasks, and deliver projects on time.
                </p>
                
                <div className="flex flex-wrap items-center gap-4">
                  <Button size="lg" asChild data-testid="button-get-started">
                    <a href="/api/login" className="gap-2">
                      Start for Free
                      <ArrowRight className="h-4 w-4" />
                    </a>
                  </Button>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle className="h-4 w-4 text-primary" />
                    <span>Free forever plan</span>
                  </div>
                </div>
              </div>
              
              <div className="relative">
                <div className="aspect-[4/3] rounded-lg bg-gradient-to-br from-primary/20 via-primary/10 to-transparent p-8 ring-1 ring-border">
                  <div className="h-full rounded-md bg-card border shadow-lg overflow-hidden">
                    <div className="p-4 border-b bg-muted/30">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-destructive/60" />
                        <div className="w-3 h-3 rounded-full bg-chart-3/60" />
                        <div className="w-3 h-3 rounded-full bg-chart-2/60" />
                      </div>
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-primary/10" />
                        <div className="flex-1 space-y-1">
                          <div className="h-3 w-32 rounded bg-muted" />
                          <div className="h-2 w-20 rounded bg-muted" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-chart-2/10" />
                        <div className="flex-1 space-y-1">
                          <div className="h-3 w-40 rounded bg-muted" />
                          <div className="h-2 w-24 rounded bg-muted" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-chart-3/10" />
                        <div className="flex-1 space-y-1">
                          <div className="h-3 w-28 rounded bg-muted" />
                          <div className="h-2 w-16 rounded bg-muted" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-muted/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center space-y-4 mb-16">
              <h2 className="text-3xl sm:text-4xl font-serif font-bold">
                Everything you need to manage projects
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                From task tracking to team collaboration, TeamFlow provides all the tools 
                your team needs to stay productive.
              </p>
            </div>
            
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature, index) => (
                <Card key={index} className="hover-elevate">
                  <CardContent className="p-6 space-y-4">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                      <feature.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
            <h2 className="text-3xl sm:text-4xl font-serif font-bold">
              Ready to get started?
            </h2>
            <p className="text-lg text-muted-foreground">
              Join teams who use TeamFlow to manage their projects effectively.
            </p>
            <Button size="lg" asChild data-testid="button-cta-bottom">
              <a href="/api/login" className="gap-2">
                Create Your Workspace
                <ArrowRight className="h-4 w-4" />
              </a>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
                <Layers className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-medium">TeamFlow</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Built with care for productive teams.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
