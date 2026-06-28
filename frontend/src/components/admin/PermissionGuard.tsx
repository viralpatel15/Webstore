"use client";

import { usePermission } from "@/hooks/usePermission";
import { ShieldAlert } from "lucide-react";

interface Props {
  module: string;
  action?: string;
  children: React.ReactNode;
}

export default function PermissionGuard({ module, action = "view", children }: Props) {
  const allowed = usePermission(module, action);

  if (!allowed) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
        <ShieldAlert className="w-16 h-16 text-red-300 mb-4" />
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Access Denied</h2>
        <p className="text-gray-500 max-w-md">
          You don&apos;t have permission to access <strong>{module}</strong>. Contact your administrator to request access.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
