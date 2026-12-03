// How a wrap looks on the car.

// Each "pass" is the painted area drawn on top of the photo with a canvas blend mode:
//   "color"       keeps the car's light and shadow, replaces the colour  (the main pass)
//   "multiply"    darkens, and puts colour into the bright spots         (helps on white cars)
//   "soft-light"  adds gentle depth                                      (optional extra pass)

// A colour wrap
export const WRAP_COLOUR_PASSES = [
    { mode: "color", opacity: 1.0 },
    { mode: "multiply", opacity: 0.35 }
];

// A texture wrap (carbon, brushed metal): the manual says multiply or overlay at about 70%
export const WRAP_TEXTURE_PASSES = [
    { mode: "multiply", opacity: 0.7 }
];

// The size of one texture tile, as a fraction of the mask width (0.05 means 5%)
export const WRAP_TEXTURE_TILE = 0.05;