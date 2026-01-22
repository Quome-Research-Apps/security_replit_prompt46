import { useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";

interface WebSocketEvent {
  type: string;
  payload?: any;
  message?: string;
  orgId?: string;
}

export function useOrganizationWebSocket(organizationId: string | undefined) {
  const wsRef = useRef<WebSocket | null>(null);
  const queryClient = useQueryClient();

  const handleMessage = useCallback((event: MessageEvent) => {
    try {
      const data: WebSocketEvent = JSON.parse(event.data);
      
      if (data.type === "error") {
        console.error("WebSocket error:", data.message);
        return;
      }

      if (data.type === "subscribed") {
        return;
      }

      switch (data.type) {
        case "project_created":
        case "project_deleted":
          queryClient.invalidateQueries({ queryKey: ["/api/organizations", organizationId, "projects"] });
          queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
          break;
        case "task_created":
        case "task_updated":
        case "task_deleted":
          queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
          queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
          queryClient.invalidateQueries({ queryKey: ["/api/dashboard/recent-tasks"] });
          break;
        case "comment_created":
          queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
          break;
        case "member_added":
        case "member_updated":
        case "member_removed":
          queryClient.invalidateQueries({ queryKey: ["/api/organizations", organizationId, "members"] });
          break;
        case "org_updated":
          queryClient.invalidateQueries({ queryKey: ["/api/organizations", organizationId] });
          queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
          break;
        default:
          break;
      }
    } catch (error) {
      console.error("WebSocket message parse error:", error);
    }
  }, [organizationId, queryClient]);

  useEffect(() => {
    if (!organizationId) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "subscribe", orgId: organizationId }));
    };

    ws.onmessage = handleMessage;

    ws.onerror = (error) => {
      console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
      wsRef.current = null;
    };

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [organizationId, handleMessage]);

  return wsRef.current;
}
