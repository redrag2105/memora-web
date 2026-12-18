import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const width = 1536;
const height = 1024;
const image = (view, name) => new URL(`../public/image/${view === "hand" ? "on-hand" : "on-model"}/${name}`, import.meta.url);
const paths = (svg) => [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map((path) => path[1].trim().split(/\s+(?=M)/));
const fill = (d) => `<path fill="white" fill-rule="evenodd" d="${d}" />`;

function matte(shapes, sigma = 0) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${shapes.map(fill).join("")}</svg>`;
  const raster = sharp(Buffer.from(svg)).ensureAlpha();
  return (sigma ? raster.blur(sigma) : raster).extractChannel(3).raw().toBuffer();
}

const units = (code) => code / 255;
function smooth(low, high, value) {
  const t = Math.max(0, Math.min(1, (value - low) / (high - low)));
  return t * t * (3 - 2 * t);
}

// Traced extents include a margin over dark hair so the sampled strands,
// instead of the vector boundary, determine the final visible hairline.
const hair = {
  female: "M411 477 C434 349 435 180 517 76 C575 3 669 -15 749 -13 C893 -15 976 63 1002 166 C1013 218 1015 268 1041 291 C1069 325 1085 373 1077 413 C1058 449 1037 457 994 470 C954 454 958 397 952 354 C945 310 921 273 902 239 L847 146 Q734 117 620 151 L555 233 C524 294 529 354 505 396 L463 516 Z",
  male: "M401 281 C412 208 423 105 541 46 C625 5 724 -25 831 1 C955 16 1035 132 1061 215 C1070 260 1063 318 1049 355 L1006 421 L953 400 C966 345 961 286 929 228 C900 164 854 128 788 127 C735 123 680 152 650 207 Q605 258 546 284 C518 318 513 403 510 465 L470 448 L421 326 Z",
};
const neck = "M537 585 C554 623 584 648 617 668 C647 685 674 704 706 713 C740 723 767 711 795 689 L813 725 C791 756 770 786 736 794 C710 796 681 769 648 748 C613 728 569 698 548 656 C539 632 535 605 537 585 Z";
const femaleLips = "M596 549 Q623 551 655 549 Q685 541 710 551 Q740 543 771 555 Q797 558 813 547 Q802 578 771 596 Q740 620 706 620 Q667 619 635 590 Z";
const maleLips = "M649 553 Q675 549 704 547 Q723 541 740 545 Q766 539 787 538 Q824 537 854 526 Q839 555 805 573 Q768 593 736 592 Q691 587 649 553 Z";

for (const view of ["hand", "female", "male"]) {
  const hand = view === "hand";
  const [original, svg] = await Promise.all([
    sharp(fileURLToPath(image(view, `${view}-master.webp`))).removeAlpha().raw().toBuffer(),
    readFile(image(view, hand ? "skin-mask.svg" : `${view}-mask.svg`), "utf8"),
  ]);
  const [face, fingers] = paths(svg);
  const [faceOuter, ...faceFeatures] = hand ? [] : face;
  const [handOuter, ...nails] = hand ? face : fingers;
  const skinShapes = [handOuter];
  if (!hand) skinShapes.push(faceOuter, ...(view === "male" ? [neck] : []));
  const [shape, guide, details, hairZone, nailRegion, lipRegion] = await Promise.all([
    matte(skinShapes, .7),
    matte(skinShapes, hand ? 8 : 6),
    matte(faceFeatures.slice(0, -1), 2.1),
    matte(hand ? [] : [hair[view]], 10),
    matte(nails, 2.6),
    matte(hand ? [] : [view === "female" ? femaleLips : maleLips], 3),
  ]);
  const data = Buffer.alloc(width * height * 3);
  for (let pixel = 0; pixel < width * height; pixel++) {
    const offset = pixel * 3;
    const [r, g] = [original[offset], original[offset + 1]];
    const b = original[offset + 2];
    let skin = units(shape[pixel]);
    if (hand && guide[pixel] > 10 && guide[pixel] < 250) {
      // This photographed backdrop has much less red/green separation than
      // the hand. Resolve the silhouette within the traced edge band only.
      skin = smooth(3, 32, guide[pixel]) * smooth(31, 44, r - g);
    }
    if (!hand) {
      // The pose guides bound all color-based edge refinement. This also
      // catches small discrepancies at the wrist, finger gaps and collar.
      const edge = smooth(82, 135, r) * smooth(14, 40, r - b);
      const refined = smooth(7, 71, guide[pixel]) * edge;
      const interior = smooth(163, 251, guide[pixel]);
      skin = refined * (1 - interior) + skin * interior;
      const strand = smooth(81, 136, r) * smooth(10, 32, r - b);
      const hairHere = units(hairZone[pixel]);
      skin = skin * (1 - hairHere) + strand * hairHere;
    }
    skin *= 1 - units(details[pixel]);
    const nailsHere = units(nailRegion[pixel]);
    const lipsHere = units(lipRegion[pixel]) * (1 - nailsHere);
    // R is skin, G nail beds, B lips. Fractional coverage also preserves cuticles.
    data[offset] = Math.round(255 * skin * (1 - nailsHere - lipsHere));
    data[offset + 1] = Math.round(255 * skin * nailsHere);
    data[offset + 2] = Math.round(255 * skin * lipsHere);
  }
  const raster = image(view, `${view}-skin-regions.png`);
  await sharp(data, { raw: { width, height, channels: 3 } }).png({ compressionLevel: 9 }).toFile(fileURLToPath(raster));
}
