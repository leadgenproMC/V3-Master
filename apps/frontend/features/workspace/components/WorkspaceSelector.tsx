import Link from "next/link";

import type {
  WorkspaceWithTenant,
  OrganizationWithRole,
  PersonalAccount,
} from "@/types/tenant.types";

const TENANT_LABELS: Record<string, string> = {
  b2b: "Empresarial",
  b2c: "Personal",
};

interface WorkspaceSelectorProps {
  className?: string;
  workspaces: WorkspaceWithTenant[];
  organizations: OrganizationWithRole[];
  personalAccount: PersonalAccount | null;
}

export default function WorkspaceSelector({
  className,
  workspaces,
  organizations,
  personalAccount,
}: WorkspaceSelectorProps) {
  return (
    <div className={className ?? ""}>
      <details
        className="
          inline-block
          relative
        "
      >
        <summary
          className="
            inline-flex
            items-center
            gap-2
            px-3
            py-2
            rounded-lg
            border
            border-white/10
            bg-white/[0.03]
            text-white
            hover:bg-white/[0.06]
            transition-all
            duration-200
            list-none
            cursor-pointer
          "
        >
          <span className="text-sm font-medium">
            Mis espacios de trabajo
          </span>
        </summary>

        <div
          className="
            absolute
            right-0
            mt-2
            w-80
            rounded-xl
            border
            border-white/10
            bg-zinc-950
            p-3
            shadow-2xl
            z-50
            animate-in
            fade-in
            slide-in-from-top-2
            duration-200
          "
        >
          {personalAccount && (
                <section className="mb-3">
                  <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                    Personal
                  </h3>
                  <Link
                    href={`/workspace/${personalAccount.id}/dashboard`}
                    className="
                      flex
                      w-full
                      items-center
                      gap-2
                      px-2
                      py-1.5
                      rounded-lg
                      text-sm
                      text-zinc-300
                      hover:bg-white/[0.05]
                      hover:text-white
                      transition-colors
                      block
                    "
                  >
                    <span className="w-6 h-6 shrink-0 rounded-full bg-[#6000FC] flex items-center justify-center">
                      <span className="text-[10px] text-white">P</span>
                    </span>
                    <span>
                      {personalAccount.displayName ?? "Mi espacio personal"}
                    </span>
                  </Link>
                </section>
              )}

              <section className="mb-3">
                <h3 className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
                  Organizaciones
                </h3>
                {organizations.length === 0 ? (
                  <p className="text-xs text-zinc-500 px-2">
                    Sin organizaciones
                  </p>
                ) : (
                  organizations.map((org) => {
                    const ws = workspaces.find(
                      (w) =>
                        w.ownerType === "organization" &&
                        w.ownerId === org.id,
                    );

                    return (
                      <div key={org.id}>
                        {ws ? (
                          <Link
                            href={`/workspace/${ws.id}/dashboard`}
                            className="
                              flex
                              w-full
                              items-center
                              gap-2
                              px-2
                              py-1.5
                              rounded-lg
                              text-sm
                              text-zinc-300
                              hover:bg-white/[0.05]
                              hover:text-white
                              transition-colors
                              block
                            "
                          >
                            <Building2Icon />
                            <span>
                              {org.name}
                              <span className="ml-auto text-[10px] text-zinc-500">
                                {TENANT_LABELS.b2b}
                              </span>
                              <span className="text-[10px] bg-zinc-800 text-zinc-300 px-1.5 py-0.5 rounded">
                                {org.role}
                              </span>
                            </span>
                          </Link>
                        ) : (
                          <Link
                            href={`/organization/${org.id}/workspace/create`}
                            className="
                              flex
                              w-full
                              items-center
                              gap-2
                              px-2
                              py-1.5
                              rounded-lg
                              text-sm
                              text-zinc-300
                              hover:bg-white/[0.05]
                              hover:text-white
                              transition-colors
                              block
                            "
                          >
                            <Building2Icon />
                            <span>
                              {org.name}
                              <span className="ml-auto text-[10px] text-zinc-500">
                                {TENANT_LABELS.b2b}
                              </span>
                            </span>
                          </Link>
                        )}
                        <button
                          type="button"
                          className="
                            mt-1
                            w-full
                            flex
                            items-center
                            gap-2
                            px-2
                            py-1.5
                            rounded-lg
                            text-sm
                            text-violet-400
                            hover:bg-white/[0.05]
                            hover:text-violet-300
                            transition-colors
                            border
                            border-violet-500/10
                            text-left
                          "
                        >
                          <span className="ml-auto text-[10px] text-zinc-500">
                            Administrar
                          </span>
                        </button>
                      </div>
                    );
                  })
                )}
                <Link
                  href="/organization/create"
                  className="
                    flex
                    w-full
                    items-center
                    gap-2
                    px-2
                    py-1.5
                    rounded-lg
                    text-sm
                    text-violet-400
                    hover:bg-white/[0.05]
                    hover:text-violet-300
                    transition-colors
                    border
                    border-violet-500/10
                    block
                  "
                >
                  <span>Crear organización</span>
                </Link>
              </section>

              <section className="pt-2 border-t border-white/5">
                <Link
                  href="/workspace/create"
                  className="
                    flex
                    w-full
                    items-center
                    gap-2
                    px-2
                    py-1.5
                    rounded-lg
                    text-sm
                    text-violet-400
                    hover:bg-white/[0.05]
                    hover:text-violet-300
                    transition-colors
                    border
                    border-violet-500/10
                    block
                  "
                >
                  <span>Crear espacio personal</span>
                </Link>
              </section>
            </div>
      </details>
    </div>
  );
}

function Building2Icon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M22 10V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2" />
      <path d="M22 7h-3v3h3z" />
      <path d="M14 7h-3v3h3z" />
      <path d="M6 7H3v3h3z" />
      <path d="M22 13h-3v3h3z" />
      <path d="M14 13h-3v3h3z" />
      <path d="M6 13H3v3h3z" />
    </svg>
  );
}
