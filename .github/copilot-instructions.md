# MEMORA - Project Context & Rules

Read `AGENTS.md` and `docs/CURRENT_STATE.md` first. Current customer flows are guest-only; `docs/DECISIONS.md` overrides historical account/login, draft, and source-plan descriptions.

## 1. Project Overview

- [cite_start]**System**: MEMORA is an O2O (Online-to-Offline) E-commerce system with AI assistance and biometric technology for personalized rings (fingerprints, soundwaves, heartbeats)[cite: 1, 3].
- [cite_start]**Core Tech Stack**: NextJS (Frontend Web), NestJS (Backend), React Native (Mobile App)[cite: 4].
- [cite_start]**Product USP**: Custom rings paired with a physical "Memory Card" (accessed via QR code + Secret) containing voice, heartbeat, messages, and dates[cite: 6].

## 2. Platform Constraints (STRICT)

- **Web (NextJS)**: Acts purely as a promotional site and guest design tool. [cite_start]**No login/registration exists for users on the web**[cite: 9]. [cite_start]Users can design a ring and get a "design code" to import into the app[cite: 10]. [cite_start]Contains a Dashboard for Admin/Manager/Staff[cite: 11]. [cite_start]Walk-in customers can track orders here[cite: 14].
- [cite_start]**App (React Native)**: **Mandatory Google Login**[cite: 11]. [cite_start]This is where users import designs, create Memory Cards, pay deposits, and track orders[cite: 11]. [cite_start]Memory card design (voice, text, theme) is ONLY supported on the app[cite: 19].

## 3. Product Packages & Capabilities

- **Package 1 (Online/Soundwave)**: Supports Soundwave engraving only. Design is done online. [cite_start]Deposit can be paid online or in-store[cite: 7].
- **Package 2 (Offline/Biometrics)**: Supports Soundwave + Heartbeat + Fingerprint. [cite_start]**Must be done physically at the store using IoT Devices**[cite: 8]. [cite_start]Deposit must be paid via the app[cite: 8].
- [cite_start]**RULE**: Online flows CANNOT process fingerprints or heartbeats[cite: 281, 282].

## 4. System Actors & Permissions

- [cite_start]**Customer**: Can design, place orders, unlock QR memory, and request post-sales support (warranty, data deletion)[cite: 17, 30].
- **Store Staff**: Checks in customers, operates IoT devices, hands over products. [cite_start]Cannot alter designs without customer consent[cite: 17, 22].
- **Manager**: Crucial bottleneck. [cite_start]Must approve all designs for brand standards and manufacturability BEFORE production starts[cite: 23, 71].
- [cite_start]**Production Staff (Jeweler)**: Receives locked designs, crafts the ring, engraves data, and performs QA[cite: 17, 81].
- [cite_start]**System Admin**: Handles account management, security, and sensitive biometric data deletion requests[cite: 108].
- **AI Agent**: Recommends layouts and checks for design clipping. [cite_start]Does not make final business decisions[cite: 27].

## 5. Critical Business Rules (Always Enforce in Logic)

- [cite_start]**Approval Flow**: `Draft Design -> Customer Submits -> Manager Approves -> Customer Final Confirmation -> Deposit Paid -> Production`[cite: 243, 246, 267, 274, 277].
- [cite_start]**Data Privacy**: Biometric data (fingerprints/heartbeats) are strictly for design, never for identity authentication or medical purposes[cite: 565, 566].
- [cite_start]**Logistics**: The system uses an internal delivery management system, NOT a third-party API[cite: 12].
- [cite_start]**QR Memory Access**: Always requires a physical QR scan + a digital "Secret" code set by the customer[cite: 460, 462]. [cite_start]Multiple wrong Secret attempts will lock the QR temporarily[cite: 477, 485].

## 6. Development Guidelines

- When writing frontend code, always check if the feature belongs to the Web (Guest/Promo/Dashboard) or App (Auth/Full Flow).
- When writing backend API routes, ensure role-based access control (RBAC) correctly checks for `Customer`, `Manager`, or `Store Staff` permissions before mutating data.

## 7. GSAP Animation Rules

- Always use `@gsap/react` and the `useGSAP()` hook for animations in Next.js/React components.
- NEVER use standard `useEffect` or `useLayoutEffect` for GSAP animations.
