import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MeResponse } from "@ideaproxima/contracts";
import { http } from "@/api/http";
import { keys } from "@/api/keys";
import { useMessage } from "@/locales/react";
import { Button, ButtonLink } from "@/ui/Button";
import { control, Field } from "@/ui/Field";
import { FormError } from "@/ui/Feedback";
import forms from "@/components/forms.module.scss";
import { CodeForm } from "../auth/LeavingPages";
import styles from "./people.module.scss";

function Authenticator({ account }: { account: MeResponse }) {
  const t = useMessage(),
    client = useQueryClient();
  const [removing, setRemoving] = useState(false);
  const setup = useMutation({
    mutationFn: () => http.post<{ secret: string }>("/me/mfa/totp/setup"),
    meta: { inlineErrors: true },
  });
  const refresh = () => client.invalidateQueries({ queryKey: keys.me });
  const confirm = useMutation({
    mutationFn: (code: string) => http.post<{ codes: string[] }>("/me/mfa/totp/confirm", { code }),
    meta: { inlineErrors: true },
    onSuccess: () => {
      setup.reset();
      void refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (code: string) => http.delete("/me/mfa/totp", { code }),
    meta: { inlineErrors: true },
    onSuccess: () => {
      setRemoving(false);
      void refresh();
    },
  });
  return (
    <section className={styles.panel}>
      <h2>{t("factor.twoStep")}</h2>
      {confirm.data ? (
        <>
          <h3>{t("factor.codes")}</h3>
          <p>{t("factor.codesHelp")}</p>
          <ul className={styles.recoveryCodes}>
            {confirm.data.codes.map((code) => (
              <li key={code}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
          <Button variant="primary" onClick={() => confirm.reset()}>
            {t("factor.saved")}
          </Button>
        </>
      ) : setup.data ? (
        <>
          <p>{t("factor.setupHelp")}</p>
          <code className={styles.setupKey}>{setup.data.secret}</code>
          <CodeForm
            confirm
            recoveryAllowed={false}
            submit={(code) => confirm.mutate(code)}
            busy={confirm.isPending}
            error={confirm.error}
          />
          <Button variant="quiet" onClick={() => setup.reset()}>
            {t("common.cancel")}
          </Button>
        </>
      ) : removing ? (
        <>
          <p>{t("factor.removeHelp")}</p>
          <CodeForm submit={(code) => remove.mutate(code)} busy={remove.isPending} error={remove.error} />
          <Button onClick={() => setRemoving(false)}>{t("common.cancel")}</Button>
        </>
      ) : account.authenticatorEnabled ? (
        <>
          <p>{t("factor.connected")}</p>
          <div className={forms.actions}>
            <Button onClick={() => setRemoving(true)}>{t("factor.remove")}</Button>
            {account.person.role !== "member" && (
              <ButtonLink to="/verify-factor">{t("factor.verifyAction")}</ButtonLink>
            )}
          </div>
        </>
      ) : (
        <>
          <p>{t("factor.setupHint")}</p>
          <FormError error={setup.error} />
          <Button variant="primary" loading={setup.isPending} onClick={() => setup.mutate()}>
            {t("factor.setup")}
          </Button>
        </>
      )}
    </section>
  );
}

export function AccountLeaving({ account }: { account: MeResponse }) {
  const t = useMessage();
  const [review, setReview] = useState(false),
    [password, setPassword] = useState("");
  const archive = useMutation({ mutationFn: () => http.post("/me/export"), meta: { inlineErrors: true } });
  const deletion = useMutation({
    mutationFn: () => http.post<{ scheduledFor: string }>("/me/delete", { currentPassword: password }),
    meta: { inlineErrors: true },
    onSuccess: (result) =>
      window.location.replace("/deletion-scheduled?until=" + encodeURIComponent(result.scheduledFor)),
  });
  return (
    <>
      {new URLSearchParams(location.search).get("deletion") === "cancelled" && (
        <p role="status">{t("factor.cancelled")}</p>
      )}
      <Authenticator account={account} />
      <section className={styles.panel}>
        <h2>{t("factor.export")}</h2>
        <p>{t("factor.exportHelp")}</p>
        {archive.isSuccess ? (
          <p role="status">{t("factor.queued")}</p>
        ) : (
          <>
            <Button onClick={() => archive.mutate()} loading={archive.isPending}>
              {t("factor.request")}
            </Button>
            <FormError error={archive.error} />
          </>
        )}
      </section>
      <section className={styles.panel}>
        <h2>{t(review ? "factor.confirmDelete" : "factor.delete")}</h2>
        <p>{t("factor.deleteHint")}</p>
        {!review ? (
          <Button onClick={() => setReview(true)}>{t("factor.review")}</Button>
        ) : (
          <>
            <p>{t("factor.grace")}</p>
            {account.hasPassword ? (
              <form
                className={forms.form}
                onSubmit={(e) => {
                  e.preventDefault();
                  deletion.mutate();
                }}
              >
                <Field label={t("account.currentPassword")}>
                  {(p) => (
                    <input
                      {...p}
                      className={control}
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  )}
                </Field>
                <FormError error={deletion.error} />
                <div className={forms.actions}>
                  <Button variant="danger" type="submit" loading={deletion.isPending}>
                    {t("factor.schedule")}
                  </Button>
                  <Button
                    onClick={() => {
                      setReview(false);
                      setPassword("");
                    }}
                  >
                    {t("factor.keep")}
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <p>{t("factor.passwordless")}</p>
                <ButtonLink to="/forgot-password">{t("federation.setPassword")}</ButtonLink>
                <Button onClick={() => setReview(false)}>{t("factor.keep")}</Button>
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}
