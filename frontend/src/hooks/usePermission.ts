import { useAuthStore } from "@/store/auth";

export function usePermission(module: string, action: string): boolean {
  const user = useAuthStore((s) => s.user);
  if (!user) return false;
  if (user.role === "admin") return true;
  if (user.permissions?.includes("*")) return true;
  return user.permissions?.includes(`${module}.${action}`) ?? false;
}

export function useModulePermissions(module: string) {
  const canView = usePermission(module, "view");
  const canCreate = usePermission(module, "create");
  const canEdit = usePermission(module, "edit");
  const canDelete = usePermission(module, "delete");
  const canApprove = usePermission(module, "approve");
  const canExport = usePermission(module, "export");
  const canPrint = usePermission(module, "print");
  const canShare = usePermission(module, "share");
  return { canView, canCreate, canEdit, canDelete, canApprove, canExport, canPrint, canShare };
}

export function useIsStaff(): boolean {
  const user = useAuthStore((s) => s.user);
  return !!user && user.role !== "customer";
}
