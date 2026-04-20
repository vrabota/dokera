import { Link } from "@tanstack/react-router";

import UserMenu from "./user-menu";

export default function Header() {
  const links = [
    { to: "/", label: "Home" },
    { to: "/dashboard", label: "Dashboard" },
    { to: "/jobs", label: "Job Posts" },
  ] as const;

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/85 px-7 py-3.5 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1180px] items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="grid size-[26px] place-items-center rounded-md bg-gradient-to-br from-[#774BE3] to-[#A78BFA] text-xs font-bold text-white">
            D
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            Dokera
          </span>
          <span className="ml-1 border-l border-border pl-2.5 text-xs text-muted-foreground">
            Admin
          </span>
          <nav className="ml-4 flex items-center gap-1">
            {links.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className="rounded px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3.5">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
