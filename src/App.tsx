import { useEffect } from "react";
import { observer } from "mobx-react-lite";
import { ReactFlowProvider } from "@xyflow/react";
import { App as AntdApp, ConfigProvider, theme } from "antd";
import { Toaster } from "react-hot-toast";
import Header from "./components/Header/Header";
import Sidebar from "./components/Sidebar/Sidebar";
import Canvas from "./components/Canvas/Canvas";
import CommandPalette from "./components/CommandPalette/CommandPalette";
import { WorkspacePanels } from "./components/Workspace/WorkspacePanels";
import { FullscreenEditor } from "./components/Workspace/FullscreenEditor";
import { ImageEditor } from "./components/Workspace/ImageEditor";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { useAutoSave } from "./hooks/useAutoSave";
import { canvasStore } from "./stores/canvasStore";
import { uiStore } from "./stores/uiStore";
const App = observer(() => {
  useKeyboardShortcuts();
  useAutoSave();
  useEffect(() => {
    void canvasStore.loadFromStorage();
  }, []);
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: "#bdb1f3",
          colorBgElevated: "#242528",
          borderRadius: 12,
          fontFamily: "inherit",
        },
      }}
    >
      <AntdApp>
        <ReactFlowProvider>
          <div className="workspace-shell">
            <Header />
            <div className="workspace-body">
              <Sidebar />
              {canvasStore.isReady ? (
                <Canvas />
              ) : (
                <div className="workspace-loading">
                  <span className="spin">◌</span>正在恢复本地画布…
                </div>
              )}
            </div>
            <WorkspacePanels key={uiStore.panel} />
            <CommandPalette />
            <FullscreenEditor />
            {uiStore.imageEditorId && (
              <ImageEditor key={uiStore.imageEditorId} />
            )}
          </div>
          <Toaster
            position="top-center"
            toastOptions={{
              style: {
                background: "#303136",
                color: "#f1f1f3",
                border: "1px solid #45464c",
                fontSize: 13,
              },
              duration: 2600,
            }}
          />
        </ReactFlowProvider>
      </AntdApp>
    </ConfigProvider>
  );
});
export default App;
