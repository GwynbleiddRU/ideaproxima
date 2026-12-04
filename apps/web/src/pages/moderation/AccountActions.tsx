import { useState } from "react";
import { useMessage } from "@/locales/react";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { DecisionForm } from "./DecisionForm";

export function AccountActions({ handle }: { handle: string }) {
  const t = useMessage();
  const [open, setOpen] = useState(false);
  const title = t("review.accountActions", { handle });
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        {title}
      </Button>
      {open && (
        <Dialog open title={title} onClose={() => setOpen(false)}>
          <DecisionForm handle={handle} onDone={() => setOpen(false)} />
        </Dialog>
      )}
    </>
  );
}
