import "server-only";
import { Archivo, Inter, Lato, Merriweather, Montserrat, Source_Sans_3 } from "next/font/google";
import type { BodyFontKey, DisplayFontKey } from "./appearance";

// The six families an admin can choose, loaded in one place so the root layout (the published pair) and the
// appearance form's preview (the draft pair) name the same generated classes. Next.js requires each loader at
// module scope and assigned to its own constant. preload: false keeps every family off the per-page preload
// list: a class only defines that family's custom property, and the browser fetches a family only where an
// element actually uses it. A public page uses just the published pair; the preview uses the draft pair, which
// is why a font can be tried in the admin without putting it on any public page.
const bodyInter = Inter({ subsets: ["latin"], variable: "--font-body-inter", display: "swap", preload: false });
const bodySourceSans = Source_Sans_3({ subsets: ["latin"], variable: "--font-body-sourcesans", display: "swap", preload: false });
const bodyLato = Lato({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-body-lato", display: "swap", preload: false });
const headingArchivo = Archivo({ subsets: ["latin"], variable: "--font-display-archivo", display: "swap", preload: false });
const headingMontserrat = Montserrat({ subsets: ["latin"], variable: "--font-display-montserrat", display: "swap", preload: false });
const headingMerriweather = Merriweather({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--font-display-merriweather", display: "swap", preload: false });

/** Every font key the appearance schema offers, mapped to the class that defines its family. */
export const FONT_CLASS: Record<BodyFontKey | DisplayFontKey, string> = {
  inter: bodyInter.variable,
  sourcesans: bodySourceSans.variable,
  lato: bodyLato.variable,
  archivo: headingArchivo.variable,
  montserrat: headingMontserrat.variable,
  merriweather: headingMerriweather.variable,
};

/** The two classes that make a look's body and heading families available on an element. */
export function fontClassesFor(bodyFont: BodyFontKey, displayFont: DisplayFontKey): string {
  return `${FONT_CLASS[bodyFont]} ${FONT_CLASS[displayFont]}`;
}
