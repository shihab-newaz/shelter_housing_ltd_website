import type { AdminRole } from "@/server/db/schema";

export interface AccountInfo {
  name: string | null;
  email: string;
  role: AdminRole;
}

export const initialsOf = (account: AccountInfo) => {
  const source = (account.name?.trim() || account.email.split("@")[0]).split(/[\s._-]+/).filter(Boolean);
  return ((source[0]?.[0] ?? "") + (source.length > 1 ? source[source.length - 1][0] : "")).toUpperCase() || "?";
};
