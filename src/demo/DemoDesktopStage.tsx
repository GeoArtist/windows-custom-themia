import React from "react";
import { GroupWindow } from "../components/group/GroupWindow";
import { ViewBarWindow } from "../components/group/ViewBarWindow";

export const DemoDesktopStage: React.FC = () => (
  <div
    style={{
      width: "100vw",
      height: "100vh",
      padding: "28px 34px",
      background: "radial-gradient(circle at 20% 25%, #162236 0%, #090d16 55%, #05070c 100%)",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      overflow: "hidden",
    }}
  >
    <div style={{ display: "flex", alignItems: "flex-start", gap: "24px" }}>
      <GroupWindow monitorId="monitor-0" viewId="home" groupId="group-main" />
      <GroupWindow monitorId="monitor-0" viewId="home" groupId="group-stocks" />
    </div>
    <div style={{ alignSelf: "flex-start" }}>
      <ViewBarWindow monitorId="monitor-0" />
    </div>
  </div>
);
