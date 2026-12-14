import { useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useSession } from "@/api/session";
import { ApiError, http, isApiError } from "@/api/http";
import { useMessage } from "@/locales/react";
import { Button, ButtonLink } from "@/ui/Button";
import { control, Field } from "@/ui/Field";
import { FormError } from "@/ui/Feedback";
import forms from "@/components/forms.module.scss";
import { formatDateTime } from "@/lib/format";
import type { MeResponse } from "@ideaproxima/contracts";
import { AuthLayout } from "./AuthPage";

export function CodeForm({
  submit,
  busy,
  error,
  recoveryAllowed = true,
  confirm = false,
}: {
  submit: (code: string) => void;
  busy: boolean;
  error: unknown;
  recoveryAllowed?: boolean;
  confirm?: boolean;
}) {
  const t = useMessage();
  const [recovery, setRecovery] = useState(false);
  const [value, setValue] = useState("");
  return (
    <form
      className={forms.form}
      onSubmit={(event) => {
        event.preventDefault();
        submit(value.trim());
      }}
    >
      {recovery && <p>{t("factor.recoveryHelp")}</p>}
      <Field label={t(recovery ? "factor.recoveryLabel" : "factor.code")}>
        {(props) => (
          <input
            {...props}
            className={control}
            required
            autoComplete="one-time-code"
            inputMode={recovery ? "text" : "numeric"}
            pattern={recovery ? undefined : "[0-9]{6}"}
            maxLength={recovery ? 64 : 6}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </Field>
      <FormError error={error} />
      <div className={forms.actions}>
        <Button type="submit" variant="primary" loading={busy} retryError={error}>
          {t(confirm ? "factor.confirm" : "factor.submit")}
        </Button>
        {recoveryAllowed && (
          <Button
            variant="quiet"
            onClick={() => {
              setRecovery(!recovery);
              setValue("");
            }}
          >
            {t(recovery ? "factor.useApp" : "factor.recovery")}
          </Button>
        )}
      </div>
    </form>
  );
}

export function VerifyFactorPage() {
  const t = useMessage();
  const { account, loading } = useSession();
  const { redirect } = useSearch({ from: "/verify-factor" });
  const verify = useMutation({
    mutationFn: (code: string) => http.post<{ deletionCancelled: boolean }>("/auth/mfa", { code }),
    meta: { inlineErrors: true },
    onSuccess: async (result) => {
      const me = await http.get<MeResponse>("/me");
      window.location.replace(
        result.deletionCancelled
          ? "/account?deletion=cancelled"
          : me.termsAcceptanceRequired
            ? "/account"
            : (redirect ?? (account ? "/account" : "/")),
      );
    },
  });
  return (
    <AuthLayout
      title={t(account ? "factor.verify" : "factor.signIn")}
      lede={t(account ? "factor.verifyHelp" : "factor.signInHelp")}
    >
      {account && !account.authenticatorEnabled ? (
        <>
          <p>{t("factor.needsSetup")}</p>
          <ButtonLink to="/account">{t("factor.setup")}</ButtonLink>
        </>
      ) : (
        <CodeForm
          submit={(code) => verify.mutate(code)}
          busy={loading || verify.isPending}
          error={verify.error}
        />
      )}
    </AuthLayout>
  );
}

export function ExportPage() {
  const t = useMessage();
  const [link] = useState(() => window.location.hash.slice(1).split("."));
  const { account, loading } = useSession();
  const download = useMutation({
    mutationFn: async () => {
      const [id, token] = link;
      if (!id || !token) throw new ApiError(404, "not_found", t("factor.used"));
      const response = await fetch("/v1/me/exports/" + encodeURIComponent(id), {
        headers: { "X-Export-Token": token },
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new ApiError(
          response.status,
          detail?.error?.code ?? "http_error",
          detail?.error?.message ?? t("auth.network"),
        );
      }
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "ideaproxima-account.zip";
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      history.replaceState(null, "", location.pathname);
    },
    meta: { inlineErrors: true },
  });
  return (
    <AuthLayout title={t("factor.download")} lede={t("factor.downloadHelp")}>
      {!loading && !account && (
        <>
          <p>{t("factor.downloadSignIn")}</p>
          <ButtonLink to="/sign-in" target="_blank" rel="noopener">
            {t("auth.signIn")}
          </ButtonLink>
        </>
      )}
      {isApiError(download.error, 404) ? (
        <p role="alert">{t("factor.used")}</p>
      ) : (
        <FormError error={download.error} />
      )}
      {download.isSuccess ? (
        <p role="status">{t("factor.downloaded")}</p>
      ) : (
        <Button variant="primary" loading={download.isPending} onClick={() => download.mutate()}>
          {t("factor.zip")}
        </Button>
      )}
    </AuthLayout>
  );
}

export function DeletionScheduledPage() {
  const t = useMessage();
  const until = new URLSearchParams(location.search).get("until");
  return (
    <AuthLayout
      title={t("factor.scheduled")}
      lede={
        until && Number.isFinite(Date.parse(until))
          ? t("factor.scheduledDate", { date: formatDateTime(until) })
          : t("factor.scheduledHelp")
      }
    >
      <ButtonLink to="/sign-in">{t("auth.signIn")}</ButtonLink>
    </AuthLayout>
  );
}
