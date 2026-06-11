import { useState, useMemo, useCallback, useRef, useEffect, useDeferredValue } from "react";
import { useRouter, usePathname } from "next/navigation";

export type PanelMode = null | "detail" | "edit";

export interface Device {
  id: string;
  model: string;
  firmware: string;
  status: "online" | "offline" | "warning";
  rssi: number;
  lastSeen: string;
  uptime: string;
  cpu: string;
  memory: string;
}

const mockDevices: Device[] = [
  { id: "DEV-8921", model: "IoT Hub Pro", firmware: "v2.1.4", status: "online", rssi: -45, lastSeen: "2 min ago", uptime: "14 days", cpu: "12%", memory: "45%" },
  { id: "DEV-8922", model: "Sensor Kit v3", firmware: "v3.0.1", status: "offline", rssi: -89, lastSeen: "4 hours ago", uptime: "-", cpu: "0%", memory: "0%" },
  { id: "DEV-8923", model: "IoT Hub Starter", firmware: "v1.9.8", status: "warning", rssi: -72, lastSeen: "5 min ago", uptime: "2 days", cpu: "89%", memory: "92%" },
  { id: "DEV-8924", model: "IoT Hub Pro", firmware: "v2.1.4", status: "online", rssi: -50, lastSeen: "1 min ago", uptime: "45 days", cpu: "22%", memory: "51%" },
  { id: "DEV-8925", model: "Sensor Kit v3", firmware: "v3.0.0", status: "online", rssi: -60, lastSeen: "Just now", uptime: "12 hours", cpu: "8%", memory: "30%" },
];

export function useDeviceFleet() {
  const router = useRouter();
  const pathname = usePathname();

  const [devices, setDevices] = useState<Device[]>(mockDevices);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [panelMode, setPanelMode] = useState<PanelMode>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  const [devicePendingDelete, setDevicePendingDelete] = useState<Device | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const deferredSearch = useDeferredValue(searchQuery);

  const filteredDevices = useMemo(() => {
    if (!deferredSearch) return devices;
    const lower = deferredSearch.toLowerCase();
    return devices.filter(
      (d) => d.id.toLowerCase().includes(lower) || d.model.toLowerCase().includes(lower)
    );
  }, [deferredSearch, devices]);

  const selectedDevice = useMemo(
    () => (selectedDeviceId ? (devices.find((d) => d.id === selectedDeviceId) ?? null) : null),
    [selectedDeviceId, devices]
  );

  const itemsPerPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / itemsPerPage));

  const paginatedDevices = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredDevices.slice(start, start + itemsPerPage);
  }, [currentPage, filteredDevices, itemsPerPage]);

  const allRowsSelected =
    paginatedDevices.length > 0 && paginatedDevices.every((item) => selectedRowIds.has(item.id));
  const someRowsSelected =
    paginatedDevices.some((item) => selectedRowIds.has(item.id)) && !allRowsSelected;

  const toggleRow = useCallback((id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAllRows = useCallback(() => {
    if (allRowsSelected) {
      setSelectedRowIds(new Set());
    } else {
      setSelectedRowIds(new Set(paginatedDevices.map((d) => d.id)));
    }
  }, [allRowsSelected, paginatedDevices]);

  const clearSelectedRows = useCallback(() => {
    setSelectedRowIds(new Set());
  }, []);

  const openDetail = useCallback((device: Device) => {
    setSelectedDeviceId(device.id);
    setPanelMode("detail");
  }, []);

  const openEdit = useCallback((device: Device) => {
    setSelectedDeviceId(device.id);
    setPanelMode("edit");
  }, []);

  const closePanel = useCallback(() => {
    setPanelMode(null);
    // Optionally wait for animation before clearing id
    setTimeout(() => setSelectedDeviceId(null), 300);
  }, []);

  const handleDelete = useCallback((device: Device) => {
    setDevicePendingDelete(device);
  }, []);

  const confirmDelete = useCallback(() => {
    if (!devicePendingDelete) return;
    setDevices((prev) => prev.filter((d) => d.id !== devicePendingDelete.id));
    setDevicePendingDelete(null);
    if (selectedDeviceId === devicePendingDelete.id) {
      closePanel();
    }
  }, [devicePendingDelete, selectedDeviceId, closePanel]);

  const handleSave = useCallback(() => {
    setIsSaving(true);
    setTimeout(() => {
      setIsSaving(false);
      setPanelMode("detail");
    }, 600);
  }, []);

  return {
    devices,
    filteredDevices,
    paginatedDevices,
    selectedDevice,
    panelMode,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    totalPages,
    selectedRowIds,
    toggleRow,
    toggleAllRows,
    clearSelectedRows,
    allRowsSelected,
    someRowsSelected,
    openDetail,
    openEdit,
    closePanel,
    handleDelete,
    devicePendingDelete,
    setDevicePendingDelete,
    confirmDelete,
    handleSave,
    isSaving,
    deferredSearch,
  };
}
