import { NavbarClient } from "./navbar-client";

interface NavbarProps {
  forceFlat?: boolean;
  position?: "fixed" | "absolute" | "relative" | "sticky";
}

export async function Navbar(props: NavbarProps) {
  // 1. Check if user is logged in via HttpOnly cookies

  // 3. Pass clean data to the Client Component
  return (
    <NavbarClient
      {...props}
    />
  );
}
