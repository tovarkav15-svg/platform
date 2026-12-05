"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { canAccessRelicTeam } from "@/lib/team-access";
import { useRequireMe } from "@/lib/session";
import { WorkspaceView } from "./WorkspaceView";

export default function WorkspacePage() {
  const { ready, me, session } = useRequireMe();
  const router = useRouter();
  const params = useSearchParams();
  const openTeam = params.get("tab") === "team" && canAccessRelicTeam(ready, session?.user.id, me);
  useEffect(() => {
    if (openTeam) router.replace("/team/");
  }, [openTeam, router]);
  return <WorkspaceView me={me} />;
}
