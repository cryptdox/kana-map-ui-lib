import { useEffect, useId, useMemo, useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import { isKanaError, type GeoHit, type KanaClient, type Lang, type LatLng } from "kana-map";
import { useKana } from "./context";
import { makeTranslate, type Translate } from "./i18n";
import { LoaderIcon, PinIcon, SearchIcon, ShapesIcon, XIcon } from "./icons";
import { AREA_KINDS, useAsync } from "./selection";

/** At most this many suggestions. */
export const MAX_SUGGESTIONS = 10;
/** Suggestions are fetched this long after the typing stops (Enter fetches at once). */
export const SEARCH_DELAY_MS = 2000;

/** A search for the box: text → hits. The default is the provider's client (`client.search`). */
export type SearchFn = (q: string, o: { lang: Lang; near?: LatLng; limit: number; signal: AbortSignal }) => Promise<GeoHit[]>;

/** A kana error said for people (429 with the wait, no connection, the message otherwise). */
export function errorText(err: unknown, t: Translate) {
  if (isKanaError(err)) {
    if (err.code === "rate_limited") return err.retryAfter ? t("Too many requests — try again in {s} s.", { s: err.retryAfter }) : t("Too many requests — try again in a minute.");
    if (err.code === "network" || err.code === "timeout") return t("Can't reach the map service — check your connection.");
    if (err.status === 401) return t("Sign in to search the map.");
  }
  return (err as Error)?.message ?? String(err);
}

/** Props of `<SearchBox>`. */
export interface SearchBoxProps {
  /** a result was picked (its point, names, area) */
  onPick: (hit: GeoHit) => void;
  /** Enter with nothing highlighted hands over the text too */
  onSubmit?: (q: string) => void;
  /** your own search (default: the provider's client) */
  search?: SearchFn;
  /** a client other than the provider's */
  client?: KanaClient | null;
  /** rank results near this point */
  near?: LatLng | null;
  /** the language of results (default: the provider's) */
  lang?: Lang;
  placeholder?: string;
  label?: ReactNode;
  /** text set from outside (a point picked on the map, "My location"): the box shows it whenever it changes */
  value?: string;
  /** every change of the text (typed) */
  onTextChange?: (s: string) => void;
  /** text to search at once and open the list for (a shared ?q= link) — whenever it changes */
  query?: string;
  /** the ✕ emptied the box */
  onClear?: () => void;
  /** ms after the last key (default 2000; Enter searches at once) */
  delay?: number;
  /** the fewest characters to search (default 2) */
  minChars?: number;
  /** at most this many suggestions (default 10) */
  limit?: number;
  /** picking keeps the typed text (an address the rider reads) instead of the result's name */
  keepText?: boolean;
  /** a textarea instead of an input (a multi-line address) */
  multiline?: boolean;
  rows?: number;
  /** a line under the suggestions ("Pick one to place the pin") */
  footer?: ReactNode;
  /** how a suggestion reads (default: name, kind · upazila · district) */
  renderItem?: (hit: GeoHit) => ReactNode;
  autoFocus?: boolean;
  required?: boolean;
  name?: string;
  className?: string;
  inputClassName?: string;
  /** more attributes for the input / textarea (minLength, maxLength, aria-*) */
  inputProps?: InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>;
}

const cache = new Map<string, GeoHit[]>();

/**
 * Address search with a dropdown of suggestions (≤ 10) — English or Bangla. Suggestions come `delay` ms after the
 * typing stops, or at once on Enter; an older answer still on the way is cancelled. ↑ / ↓ move, Enter picks (or
 * searches now), Escape closes the list (a second Escape clears the box). No visible scrollbar in the list.
 */
export function SearchBox(props: SearchBoxProps) {
  const { onPick, onSubmit, near, placeholder, label, value, onTextChange, query, onClear, delay = SEARCH_DELAY_MS, minChars = 2, limit = MAX_SUGGESTIONS, keepText, multiline, rows = 2, footer, renderItem, autoFocus, required, name, className, inputClassName, inputProps } = props;
  const kana = useKana();
  const lang = props.lang ?? kana.lang;
  // a box in another language than the provider's (or without a provider) speaks its own
  const t = useMemo(() => (lang === kana.lang ? kana.t : makeTranslate(lang)), [lang, kana.t, kana.lang]);
  const client = props.client ?? kana.client;
  const id = useId();
  const [text, setText] = useState(value ?? "");
  useEffect(() => {
    if (value !== undefined) setText(value);
  }, [value]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [q, setQ] = useState("");
  const [waiting, setWaiting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const type = (s: string) => {
    onTextChange?.(s);
    setText(s);
    setOpen(true);
    setActive(-1);
    clearTimeout(timer.current);
    setWaiting(true);
    timer.current = setTimeout(() => (setQ(s.trim()), setWaiting(false)), delay);
  };
  const now = () => {
    clearTimeout(timer.current);
    setWaiting(false);
    setQ(text.trim());
    setOpen(true);
  };
  useEffect(() => {
    if (!query?.trim()) return;
    clearTimeout(timer.current);
    setWaiting(false);
    setText(query);
    setQ(query.trim());
    setOpen(true);
  }, [query]);

  const nearKey = near ? `${near.lat.toFixed(5)},${near.lng.toFixed(5)}` : "";
  const key = `${client?.who ?? "custom"}|${q}|${lang}|${nearKey}|${limit}`;
  const search: SearchFn | null = props.search ?? (client ? async (s, o) => (await client.search(s, { lang: o.lang, near: o.near, limit: o.limit, signal: o.signal })).items : null);
  const list = useAsync<GeoHit[]>(
    q.length >= minChars && search
      ? async (signal) => {
          if (cache.has(key)) return cache.get(key)!;
          const r = (await search(q, { lang, near: near ?? undefined, limit, signal })).slice(0, limit);
          if (cache.size > 300) cache.clear();
          cache.set(key, r);
          return r;
        }
      : null,
    [key, !!search]
  );
  const items = q.length >= minChars ? list.data ?? [] : [];
  const shown = open && text.trim().length >= minChars && (!!list.data || !!list.error || waiting || list.loading);

  const pick = (h: GeoHit) => {
    clearTimeout(timer.current);
    setWaiting(false);
    onPick(h);
    if (!keepText) setText(h.name);
    setOpen(false);
    setActive(-1);
  };
  const keys = (e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (multiline && !open) return;
      e.preventDefault();
      if (!open) return setOpen(true);
      const n = items.length;
      if (!n) return;
      setActive((a) => {
        const next = a + (e.key === "ArrowDown" ? 1 : -1);
        return next < -1 ? n - 1 : next >= n ? -1 : next;
      });
    } else if (e.key === "Enter") {
      if (multiline && e.shiftKey) return;
      e.preventDefault();
      if (open && active >= 0 && items[active]) return pick(items[active]);
      now();
      if (text.trim().length >= minChars) onSubmit?.(text.trim());
    } else if (e.key === "Escape") {
      if (open && shown) (e.preventDefault(), setOpen(false), setActive(-1));
      else if (text && !keepText) (e.preventDefault(), clearTimeout(timer.current), setWaiting(false), setText(""), setQ(""), onTextChange?.(""));
    }
  };
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [active]);

  const common = {
    id: `${id}-q`,
    value: text,
    onKeyDown: keys,
    onFocus: () => setOpen(true),
    onBlur: () => setTimeout(() => setOpen(false), 200),
    placeholder: placeholder ?? t("Search an address or place"),
    "aria-label": label ? undefined : placeholder ?? t("Search an address or place"),
    role: "combobox",
    "aria-autocomplete": "list" as const,
    "aria-expanded": shown,
    "aria-controls": `${id}-list`,
    "aria-activedescendant": active >= 0 && items[active] ? `${id}-o${active}` : undefined,
    autoComplete: "off",
    autoFocus,
    required,
    name,
    className: `km-search-input${multiline ? " km-search-textarea" : ""} ${inputClassName ?? ""}`,
  };

  return (
    <div className={`km-search ${className ?? ""}`}>
      {label && (
        <label htmlFor={`${id}-q`} className="km-search-label">
          {label}
        </label>
      )}
      <div className="km-search-field">
        {!multiline && <SearchIcon className="km-search-icon" />}
        {multiline ? (
          <textarea {...inputProps} {...common} rows={rows} onChange={(e) => type(e.target.value)} />
        ) : (
          <input {...inputProps} {...common} enterKeyHint="search" onChange={(e) => type(e.target.value)} />
        )}
        {list.loading ? (
          <LoaderIcon className="km-search-spin km-spin" />
        ) : (
          text &&
          !multiline && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => (clearTimeout(timer.current), setWaiting(false), setText(""), setQ(""), setActive(-1), onTextChange?.(""), onClear?.())}
              className="km-search-clear"
              aria-label={t("Clear")}
            >
              <XIcon />
            </button>
          )
        )}
      </div>
      {shown && (
        <ul ref={listRef} id={`${id}-list`} role="listbox" aria-label={t("Places that match")} className={`km-search-list${waiting ? " km-waiting" : ""}`}>
          {list.error ? (
            <li className="km-search-msg km-danger" data-error-status={isKanaError(list.error) ? list.error.status : undefined}>
              {errorText(list.error, t)}
            </li>
          ) : !items.length ? (
            <li className="km-search-msg">{waiting || list.loading ? t("Searching when you stop typing — or press Enter") : t("Nothing found")}</li>
          ) : (
            items.map((h, i) => {
              const Icon = AREA_KINDS.has(h.kind) ? ShapesIcon : PinIcon;
              return (
                <li key={`${h.id}#${i}`} id={`${id}-o${i}`} data-i={i} role="option" aria-selected={i === active}>
                  <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => pick(h)} className={`km-search-item${i === active ? " km-active" : ""}`}>
                    {renderItem ? (
                      renderItem(h)
                    ) : (
                      <>
                        <Icon className="km-search-item-icon" />
                        <span className="km-min0">
                          <span className="km-search-name">
                            {h.name || h.label}
                            {h.verified === false && <span className="km-unverified"> ({t("unverified")})</span>}
                          </span>
                          <span className="km-search-sub">{[h.kind && t(h.kind), h.upazila, h.district].filter((v, k, a) => v && a.indexOf(v) === k).join(" · ")}</span>
                        </span>
                      </>
                    )}
                  </button>
                </li>
              );
            })
          )}
          {footer && items.length > 0 && <li className="km-search-footer">{footer}</li>}
        </ul>
      )}
    </div>
  );
}
