import { useCallback, useEffect, useMemo, useState } from "react";
import { BackendGateway, createConfigSaveQueue, tauriBackend } from "../services/backend";
import { AppConfig } from "../types/config";

export function useAppConfig(gateway: BackendGateway = tauriBackend) {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const queue = useMemo(
    () =>
      createConfigSaveQueue((next) =>
        gateway.invoke<AppConfig>("save_app_config", { newConfig: next }),
      ),
    [gateway],
  );

  useEffect(() => {
    let active = true;

    gateway
      .invoke<AppConfig>("get_config")
      .then((cfg) => {
        if (active) {
          setConfig(cfg);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error("Failed to load config:", err);
        if (active) setLoading(false);
      });

    const unlistenPromise = gateway.listen<AppConfig>("config-updated", (payload) => {
      if (active && !queue.isBusy()) {
        setConfig(payload);
      }
    });

    return () => {
      active = false;
      unlistenPromise.then((fn) => fn()).catch(() => {});
    };
  }, [gateway, queue]);

  const saveConfig = useCallback(
    (next: AppConfig) => {
      setConfig(next);
      queue.enqueue(next).catch((err) => {
        console.error("Failed saving config:", err);
      });
    },
    [queue],
  );

  return { config, loading, saveConfig };
}
