import Image, { type ImageProps } from "next/image";

/** Local files in /public — skip _next/image (Next 16 requires localPatterns; unoptimized is instant). */
export function LocalImage({ src, unoptimized, ...props }: ImageProps) {
  const isPublicFile =
    typeof src === "string" &&
    src.startsWith("/") &&
    !src.startsWith("//");

  return (
    <Image
      src={src}
      unoptimized={unoptimized ?? isPublicFile}
      {...props}
    />
  );
}
