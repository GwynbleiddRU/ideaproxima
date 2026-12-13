import { useMutation, useQuery } from "@tanstack/react-query";
import type { FederationOptions, FederationProvider } from "@ideaproxima/contracts";
import { http } from "@/api/http";
import { useSession } from "@/api/session";
import { useMessage } from "@/locales/react";
import { FormError } from "@/ui/Feedback";
import styles from "./AuthPage.module.scss";

export const providerNames = { orcid: "ORCID", google: "Google", github: "GitHub", yandex: "Yandex" };
export function useProviderOptions() {
  const { me } = useSession();
  return useQuery({
    queryKey: ["federation", me?.id ?? null],
    queryFn: () => http.get<FederationOptions>("/auth/oauth"),
    staleTime: 0,
  });
}
export function ProviderButtons({ linking, redirect }: { linking?: boolean; redirect?: string }) {
  const t = useMessage();
  const { data } = useProviderOptions();
  const link = useMutation({
    mutationFn: (p: FederationProvider) => http.post<{ url: string }>("/me/oauth/" + p + "/link"),
    onSuccess: ({ url }) => window.location.assign(url),
  });
  if (!data?.providers.length) return null;
  return (
    <section
      className={styles.providerSection}
      aria-label={t(linking ? "federation.settings" : "federation.signInWith")}
    >
      {linking ? <h2>{t("federation.settings")}</h2> : <span>{t("federation.signInWith")}</span>}
      <div className={linking ? styles.links : styles.providers}>
        {data.providers.map((p) => {
          const linked = data.linked.includes(p);
          const name = providerNames[p];
          const label = t(
            linking ? (linked ? "federation.linked" : "federation.link") : "federation.signIn",
            { provider: name },
          );
          const icon = (
            <svg aria-hidden="true" width="23" height="23">
              <use href={"/sign-in-providers.svg#" + p} />
            </svg>
          );
          return linking ? (
            <div key={p} className={styles.providers}>
              <button
                type="button"
                className={styles.provider}
                disabled={linked || link.isPending}
                onClick={() => link.mutate(p)}
                aria-label={label}
                title={label}
              >
                {icon}
              </button>
              <span>
                {label}
                {p === "orcid" && !linked && <small>{t("federation.publicId")}</small>}
              </span>
            </div>
          ) : (
            <a
              className={styles.provider}
              key={p}
              title={label}
              aria-label={label}
              href={"/v1/auth/oauth/" + p + "/start?" + new URLSearchParams({ returnTo: redirect ?? "/" })}
            >
              {icon}
            </a>
          );
        })}
      </div>
      <FormError error={link.error} />
    </section>
  );
}
