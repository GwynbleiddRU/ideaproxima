import { useMessage } from "@/locales/react";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { ModeratableKind } from "@ideaproxima/contracts";
import { useModerate } from "@/api/catalog";
import { useSession } from "@/api/session";
import { Button } from "@/ui/Button";
import { ReasonDialog } from "./ReasonDialog";
import { ReportButton, type ReportField } from "./ReportButton";

/** Public contributions have a member report action and moderator visibility controls. */
export function ModerateButton({
  kind,
  id,
  hidden,
  fields,
}: {
  kind: ModeratableKind;
  id: string;
  hidden: boolean;
  fields?: readonly ReportField[];
}) {
  return (
    <>
      {!hidden && <ReportButton kind={kind} id={id} fields={fields} />}
      <VisibilityButton kind={kind} id={id} hidden={hidden} />
    </>
  );
}

function VisibilityButton({ kind, id, hidden }: { kind: ModeratableKind; id: string; hidden: boolean }) {
  const t = useMessage();
  const { isModerator } = useSession();
  const moderate = useModerate();
  const [open, setOpen] = useState(false);
  if (!isModerator) return null;
  return (
    <>
      <Button variant="quiet" size="sm" icon={hidden ? <Eye /> : <EyeOff />} onClick={() => setOpen(true)}>
        {hidden ? t("moderation.restore") : t("moderation.hide")}
      </Button>
      <ReasonDialog
        open={open}
        onClose={() => setOpen(false)}
        title={t("moderation.actionTitle", { kind, restore: hidden ? "yes" : "no" })}
        description={hidden ? t("moderation.restoreHelp") : t("moderation.hideHelp")}
        confirmLabel={hidden ? t("moderation.restore") : t("moderation.hide")}
        danger={!hidden}
        onConfirm={(reason) =>
          moderate.mutateAsync({ target: { kind, id }, action: hidden ? "restore" : "hide", reason })
        }
      />
    </>
  );
}
