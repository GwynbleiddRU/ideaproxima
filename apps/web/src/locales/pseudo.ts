export const PSEUDO_LOCALE = "en-XA";

const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const accents = "áƀçďéƒğħíĵķľɱñóþɋřšţúṽŵẋýžÁɃÇĎÉƑĞĦÍĴĶĽṀÑÓÞɊŘŠŢÚṼŴẊÝŽ";

export function expandText(text: string): string {
  // Lingui passes rich-text tags through as literal text. Their numeric IDs must survive.
  return text.replace(/<\/?\d+\s*\/?>|[a-z]+/gi, (part) => {
    if (part.startsWith("<")) return part;
    const accented = [...part].map((letter) => accents[letters.indexOf(letter)]).join("");
    return accented + "~".repeat(Math.round(part.length * 0.4));
  });
}
