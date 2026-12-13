import { Link, useSearch } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { FederationProvider, RegistrationPolicy } from "@ideaproxima/contracts";
import { LIMITS, localReturnPath } from "@ideaproxima/domain";
import { http } from "@/api/http";
import { TermsConfirmation } from "@/components/TermsConfirmation";
import forms from "@/components/forms.module.scss";
import { useMessage } from "@/locales/react";
import { activeLocale } from "@/locales/runtime";
import { Button } from "@/ui/Button";
import { control, Field } from "@/ui/Field";
import { FormError } from "@/ui/Feedback";
import { AuthLayout } from "./AuthPage";
import { providerNames, useProviderOptions } from "./ProviderButtons";
import { useRegistrationProof } from "./useRegistrationProof";

export function FederationPage() {
  const t = useMessage();
  const { result } = useSearch({ from: "/federation" });
  const options = useProviderOptions();
  if (!result && options.isPending) return null;
  if (!result && options.data?.pending) return <Registration {...options.data.pending} />;
  const [title, lede] =
    result === "existing"
      ? (["federation.existing", "federation.existingHelp"] as const)
      : result === "mail"
        ? (["auth.checkMail", "federation.mail"] as const)
        : (["federation.retry", "federation.retryHelp"] as const);
  return (
    <AuthLayout title={t(title)} lede={t(lede)}>
      <Link className="link" to="/sign-in">
        {t("auth.signIn")}
      </Link>
    </AuthLayout>
  );
}

function Registration({ provider, needsEmail }: { provider: FederationProvider; needsEmail: boolean }) {
  const t = useMessage();
  const proof = useRegistrationProof();
  const policy = useQuery({
    queryKey: ["registration-policy"],
    queryFn: () => http.get<RegistrationPolicy>("/auth/registration-policy"),
  });
  const register = useMutation({
    mutationFn: async (form: FormData) => {
      const response = await http.post<{ next: string }>("/auth/oauth/register", {
        displayName: form.get("displayName"),
        handle: form.get("handle"),
        locale: activeLocale(),
        ...(needsEmail ? { email: form.get("email") } : {}),
        confirmAge: form.has("confirmAge"),
        acceptTerms: form.has("acceptTerms"),
        minimumAge: policy.data?.minimumAge,
        termsVersion: policy.data?.termsVersion ?? undefined,
        challenge: await proof(),
      });
      window.location.assign(localReturnPath(response.next) ?? "/");
    },
  });
  return (
    <AuthLayout
      title={t("federation.join", { provider: providerNames[provider] })}
      lede={t(needsEmail ? "federation.verify" : "federation.verified")}
    >
      {provider === "orcid" && <p>{t("federation.publicId")}</p>}
      <form
        className={forms.form}
        onSubmit={(event) => {
          event.preventDefault();
          register.mutate(new FormData(event.currentTarget));
        }}
      >
        <Field label={t("auth.name")}>
          {(p) => (
            <input
              {...p}
              className={control}
              name="displayName"
              required
              autoComplete="name"
              maxLength={LIMITS.displayName.max}
            />
          )}
        </Field>
        <Field label={t("auth.handle")} hint={t("auth.handleHint")}>
          {(p) => (
            <input
              {...p}
              className={control}
              name="handle"
              required
              autoComplete="username"
              minLength={LIMITS.handle.min}
              maxLength={LIMITS.handle.max}
            />
          )}
        </Field>
        {needsEmail && (
          <Field label={t("auth.email")}>
            {(p) => (
              <input {...p} className={control} name="email" type="email" autoComplete="email" required />
            )}
          </Field>
        )}
        {policy.data && (
          <div key={JSON.stringify(policy.data)}>
            {policy.data.minimumAge > 0 && (
              <label className={forms.confirmation}>
                <input name="confirmAge" required type="checkbox" />
                {t("auth.confirmAge", { age: policy.data.minimumAge })}
              </label>
            )}
            {policy.data.termsVersion && <TermsConfirmation />}
          </div>
        )}
        <FormError error={policy.error ?? register.error} />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={!policy.data}
          loading={register.isPending}
        >
          {t(needsEmail ? "auth.verify" : "auth.create")}
        </Button>
      </form>
      <Link className="link" to="/sign-in">
        {t("auth.signIn")}
      </Link>
    </AuthLayout>
  );
}
