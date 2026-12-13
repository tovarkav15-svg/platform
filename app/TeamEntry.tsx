"use client";

import Link from "next/link";
import { useSession } from "@/lib/session";
import { canAccessRelicTeam } from "@/lib/team-access";
import styles from "./TeamEntry.module.css";

export function TeamEntry() {
  const { ready, session, me } = useSession();
  if (!canAccessRelicTeam(ready, session?.user.id, me)) return null;

  return <Link href="/team/" className={styles.entry}>Relic Team <span aria-hidden="true">↗</span></Link>;
}
