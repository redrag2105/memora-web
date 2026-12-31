import { originalDesignEntryPath } from "@/components/ui/design-from-scratch-link";

const media = "/showcase/studio-gateway";
export const gatewayLobby = `${media}/gateway-lobby.avif`;

export const gatewayPortals = [
  { id: 0, title: "The Collection Gallery", description: "Choose an existing MEMORA design and make it yours.",
    label: "Explore the collection", cursor: "Enter gallery", href: "/collection",
    video: `${media}/collection-passage.mp4`, finalFrame: `${media}/collection-end.avif`, prefetch: true },
  { id: 1, title: "The Design Atelier", description: "Create an entirely new ring, without an existing preset.",
    label: "Design an original ring", cursor: "Enter atelier", href: originalDesignEntryPath,
    video: `${media}/atelier-passage.mp4`, mobileVideo: `${media}/atelier-passage-mobile.mp4`,
    finalFrame: `${media}/atelier-end.avif`, prefetch: false },
] as const;

export type GatewayPortal = (typeof gatewayPortals)[number];
export type PortalIndex = GatewayPortal["id"];
