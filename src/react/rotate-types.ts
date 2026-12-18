/* leaflet-rotate 0.2.8 (a plain script that patches the global L): the options and methods it adds. */
import type {} from "leaflet";
export {};

declare module "leaflet" {
  interface MapOptions {
    rotate?: boolean;
    bearing?: number;
    touchRotate?: boolean;
    shiftKeyRotate?: boolean;
    rotateControl?: boolean | { closeOnZeroBearing?: boolean; position?: ControlPosition };
    compassBearing?: boolean;
  }
  interface Map {
    setBearing(deg: number): void;
    getBearing(): number;
    touchRotate?: Handler;
    shiftKeyRotate?: Handler;
    compassBearing?: Handler;
    _rotate?: boolean;
  }
}
