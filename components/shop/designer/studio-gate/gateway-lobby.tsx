"use client";

import Image from "next/image";
import { gatewayLobby } from "./gateway-portals";
import styles from "./studio-gate.module.css";

export function GatewayLobby() {
  return <div className={styles.lobby} data-lobby>
    <Image alt="" src={gatewayLobby} width={1920} height={1080} unoptimized preload className={styles.media} />
    <div aria-hidden className={styles.arrivalShade} data-gateway-shade />
  </div>;
}
