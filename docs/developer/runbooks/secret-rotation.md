# Rotate a service secret

**Owner** · Secret-store operator and the owner of the affected dependency.

1. Identify every process that consumes the secret and its restart order from the [rotation procedure](../../../deploy/secret-rotation.md). Confirm independent access to required recovery keys before changing any credential. Use the secret store throughout and record versions and times.
2. Introduce the replacement at the issuer and in the dependent services using the documented sequence. A signing-key change can expire in-flight links or flows. Keep TOTP and erasure journal keys stable unless an approved migration preserves recoverability.
3. Verify readiness and the credential-specific paths with disposable inputs. Revoke the old credential after verification. If verification fails, use the approved recovery sequence for that credential and check service health again.

**Rehearsal** · Rotate between two credentials on an isolated SMTP receiver or CDN bridge stub. The worker must succeed with the replacement and the fixture must reject the old credential.
