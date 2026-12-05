"use client";

import Link from "next/link";
import { canAccessRelicTeam } from "@/lib/team-access";
import { useSession } from "@/lib/session";
import { TeamStudio } from "./TeamStudio";

export default function TeamPage() {
  const { ready, session, me } = useSession();

  if (!ready) return <main className="page" aria-busy="true"><div className="skeleton list-skeleton" /></main>;
  if (!canAccessRelicTeam(ready, session?.user.id, me) || !me) {
    return <main className="page"><div className="pf-empty"><p>Страница недоступна.</p>
      <Link href={session ? "/" : "/login/"} className="btn">{session ? "На главную" : "Войти в Relic"}</Link>
    </div></main>;
  }

  return <TeamStudio key={me.id} profile={me} />;
}
