import Image from "next/image";
import { cn } from "@/lib/utils";
import styles from "./consultation-chat.module.css";

const expressions = {
  welcome: "top-left",
  listening: "top-center",
  thinking: "top-right",
  guiding: "bottom-left",
  celebrating: "bottom-center",
  recovery: "bottom-right",
} as const;

export function ConciergeMascot({ expression, className, sizes = "216px" }: {
  expression: keyof typeof expressions; className?: string; sizes?: string;
}) {
  return <span aria-hidden="true" data-pose={expressions[expression]} className={cn(styles.mascot, className)}>
    <Image src="/showcase/atelier/memora-ring-mascot.png" alt="" width={432} height={288} sizes={sizes} />
  </span>;
}
