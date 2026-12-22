import { Suspense, createContext, lazy, use, useState, type MouseEvent, type ReactNode } from "react";
import type { IdeaDetail } from "@ideaproxima/contracts";
import { useAuthGate } from "@/components/auth";
import { loadExtendedEnglish } from "@/locales/runtime";

const IdeaActionDialogs = lazy(async () => {
  const [dialog] = await Promise.all([import("./IdeaActionDialogs"), loadExtendedEnglish()]);
  return dialog;
});

interface IdeaActions {
  /** Open the evaluation dialog (visitors are sent to sign in first). */
  evaluate: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Open "I can help". */
  involve: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Open the stage dialog (stewards). */
  changeStage: (event: MouseEvent<HTMLButtonElement>) => void;
}

const IdeaActionsContext = createContext<IdeaActions | null>(null);

/**
 * The idea's dialogs, mounted once for the whole page: the header, the sticky tabs bar and the sidebar all
 * open the same ones.
 */
export function IdeaActionsProvider({ idea, children }: { idea: IdeaDetail; children: ReactNode }) {
  const gate = useAuthGate();
  // Load on first use, then keep the native dialogs mounted so closing restores focus.
  const [dialog, setDialog] = useState<"evaluate" | "involve" | "stage" | null>();
  const close = () => setDialog(null);
  const open = (trigger: HTMLButtonElement, next: NonNullable<typeof dialog>) => {
    // WebKit does not focus a button when clicked. The dialog restores its prior focus on close.
    trigger.focus({ preventScroll: true });
    setDialog(next);
  };
  const actions: IdeaActions = {
    evaluate: ({ currentTarget }) => gate(() => open(currentTarget, "evaluate")),
    involve: ({ currentTarget }) => gate(() => open(currentTarget, "involve")),
    changeStage: ({ currentTarget }) => open(currentTarget, "stage"),
  };
  return (
    <IdeaActionsContext value={actions}>
      {children}
      {dialog !== undefined && (
        <Suspense fallback={null}>
          <IdeaActionDialogs idea={idea} dialog={dialog} onClose={close} />
        </Suspense>
      )}
    </IdeaActionsContext>
  );
}

export function useIdeaActions(): IdeaActions {
  const actions = use(IdeaActionsContext);
  if (!actions) throw new Error("useIdeaActions needs an IdeaActionsProvider");
  return actions;
}
