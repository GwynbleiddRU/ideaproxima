import { BASE_TOPICS } from "../catalogs/en/topics";
import { PRODUCT_DRAFTS } from "./drafts";
import { LOCALES } from "./locales";

export { BASE_TOPICS };

export const BASE_TOPIC_TRANSLATIONS = LOCALES.flatMap(({ tag }) => {
  const draft = PRODUCT_DRAFTS[tag]?.topics;
  if (!draft) return [];
  return BASE_TOPICS.flatMap(({ slug }) => {
    const name = draft[slug + ".name"];
    const description = draft[slug + ".description"];
    return name && description ? [{ slug, locale: tag, name, description }] : [];
  });
});
