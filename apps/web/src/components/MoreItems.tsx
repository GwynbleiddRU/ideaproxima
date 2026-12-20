import { Button } from "@/ui/Button";
import { useMessage } from "@/locales/react";

export function MoreItems({
  query,
}: {
  query: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => Promise<unknown> };
}) {
  const t = useMessage();
  return query.hasNextPage ? (
    <Button type="button" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
      {t("explore.more")}
    </Button>
  ) : null;
}
