"use client";

import Link from "next/link";
import { useWorkspace } from "../hooks/useWorkspace";

export default function Sidebar() {
  const { workspaceId } = useWorkspace();

  const base = `/workspace/${workspaceId}`;

  const items = [
    { label: "Dashboard", href: `${base}/dashboard` },
    { label: "Leads", href: `${base}/leads` },
    { label: "Activity", href: `${base}/activity` },
    { label: "Settings", href: `${base}/settings` },
  ];

  return (
    <aside className="w-64 border-r border-zinc-800 p-4">
      <div className="text-lg font-semibold mb-6">
        LeadGenPro
      </div>

      <nav className="space-y-2 text-sm">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="block text-zinc-400 hover:text-white"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}