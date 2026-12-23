/** Normalised unit codes (never mix with display labels). */
export const QUANTITY_UNITS = ["piece", "pack", "box", "case", "set", "mL", "L", "m", "kg"] as const;
export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export const DIMENSION_UNITS = ["mm", "cm", "m", "in", "ft"] as const;
export type DimensionUnit = (typeof DIMENSION_UNITS)[number];
