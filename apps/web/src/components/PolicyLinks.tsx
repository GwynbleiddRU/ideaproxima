import { policyPages } from "@ideaproxima/contracts/routes";
import { Link } from "@tanstack/react-router";
import { useMessage } from "@/locales/react";

export function PolicyLinks({ className }: { className?: string }) {
  const t = useMessage();
  return (
    <nav aria-label={t("policy.nav")} className={className}>
      {(Object.keys(policyPages) as (keyof typeof policyPages)[]).map((name) => (
        <Link key={name} to={`/${policyPages[name]}`} activeOptions={{ exact: true }}>
          {t(`policy.${name}`)}
        </Link>
      ))}
    </nav>
  );
}
