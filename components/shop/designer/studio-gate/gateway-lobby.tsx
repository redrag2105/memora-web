"use client";

import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";
import { gatewayLobby, gatewayPortals } from "./gateway-portals";
import styles from "./studio-gate.module.css";

export function GatewayLobby() {
  return <div className={styles.lobby} data-lobby>
    <Image alt="" src={gatewayLobby} width={1920} height={1080} unoptimized preload className={styles.media} />
    <div aria-hidden className={styles.arrivalShade} data-gateway-shade />
  </div>;
}

export function GatewayLoading() {
  return <main className={styles.page} data-route-loading="studio-entry">
    <span role="status" className="sr-only">Opening Studio…</span>
    <div aria-hidden className={styles.stage}><GatewayLobby /></div>
    <div aria-hidden className={styles.portals}>
      {gatewayPortals.map(({ id }) => <div key={id} className={styles.portal}>
        <div className={styles.sign}>
          <Skeleton className="h-8 w-4/5 rounded-full" />
          <Skeleton className="my-1 h-4 w-11/12 rounded-full" />
          <Skeleton className="h-11 w-3/5 rounded-full" />
        </div>
      </div>)}
    </div>
  </main>;
}
