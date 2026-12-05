import { isOwner, type Profile } from "./supabase";

export function canAccessRelicTeam(ready: boolean, userId: string | undefined, profile: Profile | null) {
  return ready && !!profile && userId === profile.id && isOwner(profile.role)
    && (profile.username === "awiny" || profile.username === "fedonko");
}
