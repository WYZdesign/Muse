/** Portfolio screen: the signed-in user's album manager, lazy loaded by page.tsx. */
"use client";
// Portfolio and albums screen for the signed-in user.


import React, { memo } from "react";
import { FiArrowLeft } from "@/components/icons/muse-icons";
import type { Screen, Match } from "../components/types";
import Nav from "../components/Nav";
import MyAlbumsManager from "../components/MyAlbumsManager";

export interface PortfolioScreenProps {
  screen: Screen;
  showScreen: (s: Screen) => void;
  goBack?: () => void;
  openHamburger: () => void;
  unreadNotificationCount: number;
  matches: Match[];
  getAccessToken: () => string | null;
  uploadImage: (file: File, folder: string) => Promise<string | null>;
  showToast: (msg: string | { msg: string; onTap?: () => void }) => void;
}

export const PortfolioScreen = memo(function PortfolioScreen({
  screen,
  showScreen,
  goBack,
  openHamburger,
  unreadNotificationCount,
  matches,
  getAccessToken,
  uploadImage,
  showToast,
}: PortfolioScreenProps) {
  return (
    <div className={"screen-el" + (screen === "portfolio" ? " active" : "")} data-screen="portfolio">
      <h1 className="sr-only">Portfolio</h1>
      <div className="hdr" style={{ justifyContent: "space-between", alignItems: "center", padding: `calc(12px + env(safe-area-inset-top,0px)) 18px 12px` }}>
        <button className="chat-back" aria-label="Back" onClick={() => (goBack ? goBack() : showScreen("discover"))}><FiArrowLeft size={20} /></button>
        <div className="logo-link" style={{
          fontSize: 37.5,
          backgroundImage: "linear-gradient(90deg,#64B5F6,#98FB98,#D4A5FF,#64B5F6,#98FB98,#64B5F6)",
          backgroundSize: "300% 100%",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          WebkitTextFillColor: "transparent",
          color: "transparent",
          position: "relative",
          margin: 0,
          padding: 0,
          whiteSpace: "nowrap",
        }}>Portfolio</div>
        <div style={{ width: 42 }} />
      </div>
      <div className="portfolio-scroll">
        <MyAlbumsManager
          authToken={getAccessToken() || ""}
          uploadImage={uploadImage}
          showToast={showToast}
          matchOptions={matches.map((m) => ({ id: m.id, name: m.name, avatar: m.img || m.avatar }))}
        />
      </div>
      <Nav active="portfolio" onNavigate={showScreen} onHamburgerToggle={openHamburger} unreadCount={unreadNotificationCount} />
    </div>
  );
});

export default PortfolioScreen;
