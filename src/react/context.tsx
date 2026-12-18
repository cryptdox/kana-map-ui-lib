import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import type { KanaClient, Lang } from "kana-map";
import { makeTranslate, type Translate } from "./i18n";
import { setGeolocationAdapter, type GeolocationAdapter } from "./location";

/** What every kana-map component reads from `<KanaProvider>`. */
export interface KanaContextValue {
  /** the kana client (search, reverse, feature, route) — optional for maps that only draw */
  client: KanaClient | null;
  /** the UI's language */
  lang: Lang;
  /** the translator (built-in English / Bangla + the app's overrides) */
  t: Translate;
  /** the tile URL template (default: the client's `tilesUrl()`, else "/tiles/{z}/{x}/{y}.png") */
  tilesUrl: string;
  /** fall back to OpenStreetMap's tiles when kana's fail to load (default true) */
  osmFallback: boolean;
}

const fallbackT = makeTranslate("en");
const KanaContext = createContext<KanaContextValue>({ client: null, lang: "en", t: fallbackT, tilesUrl: "/tiles/{z}/{x}/{y}.png", osmFallback: true });

/** Props of `<KanaProvider>`. */
export interface KanaProviderProps {
  /** a client from `createKanaClient` (public mode, an API key on a trusted device, or the app's proxy) */
  client?: KanaClient | null;
  /** "en" (default) or "bn" — the UI's words, digits and kana's answers */
  lang?: Lang;
  /** overrides of the built-in words: `{ bn: { "Show my location": "…" } }` */
  strings?: Partial<Record<Lang, Record<string, string>>>;
  /** the tile URL template (default: the client's tiles, else "/tiles/{z}/{x}/{y}.png" on this origin) */
  tilesUrl?: string;
  /** fall back to OpenStreetMap's tiles when kana's don't load (default true) */
  osmFallback?: boolean;
  /**
   * Where positions come from: the browser's geolocation by default; Capacitor's Geolocation plugin when the app
   * runs natively and the plugin is on `window.Capacitor.Plugins`; or pass one (`capacitorGeolocation(Geolocation)`).
   */
  geolocation?: GeolocationAdapter;
  children?: ReactNode;
}

/**
 * Gives the kana client, the language and the strings to every map, search box and directions panel inside it.
 *
 * ```tsx
 * <KanaProvider client={createKanaClient({ baseUrl: "http://localhost:4040", public: true })} lang="bn">
 *   <KanaMap className="h-96" />
 * </KanaProvider>
 * ```
 */
export function KanaProvider({ client = null, lang = "en", strings, tilesUrl, osmFallback = true, geolocation, children }: KanaProviderProps) {
  useEffect(() => {
    if (geolocation) setGeolocationAdapter(geolocation);
  }, [geolocation]);
  const key = JSON.stringify(strings ?? null);
  const value = useMemo<KanaContextValue>(
    () => ({ client, lang, t: makeTranslate(lang, strings), tilesUrl: tilesUrl ?? client?.tilesUrl() ?? "/tiles/{z}/{x}/{y}.png", osmFallback }),
    [client, lang, key, tilesUrl, osmFallback] // eslint-disable-line react-hooks/exhaustive-deps
  );
  return <KanaContext.Provider value={value}>{children}</KanaContext.Provider>;
}

/** The provider's client, language and translator (defaults when there's no provider: no client, English). */
export const useKana = () => useContext(KanaContext);

/** The client, or an error naming the component that needs it. */
export function useKanaClient(who: string): KanaClient {
  const { client } = useKana();
  if (!client) throw new Error(`${who} needs a kana client: wrap it in <KanaProvider client={createKanaClient(…)}> or pass one`);
  return client;
}
