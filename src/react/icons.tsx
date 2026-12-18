import type { ReactNode, SVGProps } from "react";

/* Small stroke icons (24 × 24, currentColor) so the package needs no icon library. */
type P = SVGProps<SVGSVGElement>;
const svg = (children: ReactNode) =>
  function Icon(p: P) {
    return (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
        {children}
      </svg>
    );
  };

export const SearchIcon = svg(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>
);
export const XIcon = svg(<path d="M18 6 6 18M6 6l12 12" />);
export const PinIcon = svg(
  <>
    <path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </>
);
export const ShapesIcon = svg(
  <>
    <path d="M8.3 10a.7.7 0 0 1-.6-1L11.4 3a.7.7 0 0 1 1.2 0L16.3 9a.7.7 0 0 1-.6 1Z" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <circle cx="17.5" cy="17.5" r="3.5" />
  </>
);
export const LocateIcon = svg(
  <>
    <path d="M2 12h3M19 12h3M12 2v3M12 19v3" />
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="3" />
  </>
);
export const LocateOffIcon = svg(
  <>
    <path d="M2 12h3M19 12h3M12 2v3M12 19v3M7.1 7.1A7 7 0 0 0 16.9 16.9M9.5 5.4A7 7 0 0 1 18.6 14.5M2 2l20 20" />
  </>
);
export const NavigationIcon = svg(<path d="m3 11 19-9-9 19-2-8-8-2Z" />);
export const Navigation2Icon = svg(<path d="m12 2 7 19-7-4-7 4 7-19Z" />);
export const LoaderIcon = svg(<path d="M21 12a9 9 0 1 1-6.2-8.6" />);
export const CrosshairIcon = svg(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M22 12h-4M6 12H2M12 6V2M12 22v-4" />
  </>
);
export const SwapIcon = svg(<path d="m3 16 4 4 4-4M7 20V4M21 8l-4-4-4 4M17 4v16" />);
export const PlusIcon = svg(<path d="M5 12h14M12 5v14" />);
export const ChevronIcon = svg(<path d="m6 9 6 6 6-6" />);
export const FlagIcon = svg(<path d="M4 22V4a1 1 0 0 1 1-1h12l-2 5 2 5H5" />);
export const ArrowIcon = svg(<path d="M12 19V5M5 12l7-7 7 7" />);
export const UturnIcon = svg(<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />);
export const RoundaboutIcon = svg(
  <>
    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
    <path d="M21 3v5h-5" />
  </>
);
export const CarIcon = svg(
  <>
    <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
    <circle cx="7.5" cy="17" r="2" />
    <circle cx="16.5" cy="17" r="2" />
    <path d="M9.5 17h5M3 12h18" />
  </>
);
export const MotorbikeIcon = svg(
  <>
    <circle cx="5" cy="17" r="3" />
    <circle cx="19" cy="17" r="3" />
    <path d="M5 17h4l4-6h4l2 6M13 11l-2-4H8M15 7h3" />
  </>
);
export const BicycleIcon = svg(
  <>
    <circle cx="5.5" cy="17.5" r="3.5" />
    <circle cx="18.5" cy="17.5" r="3.5" />
    <path d="M15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM12 17.5V14l-3-3 4-3 2 3h2" />
  </>
);
export const WalkIcon = svg(
  <>
    <circle cx="13" cy="4" r="2" />
    <path d="m9 21 2-6 3 3v3M7 12l3-4 4 1 2 4M10 8l-1 5" />
  </>
);
