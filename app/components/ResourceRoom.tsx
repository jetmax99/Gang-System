"use client";

import React, { useMemo, useState , useRef} from "react";
import { createWorker } from "tesseract.js";
import {
  Camera,
  Check,
  Lock,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  type ResourceImportLog,
  type ResourceItem,
  type ResourceWithdrawalRequest,
  type UserSession,
  compressImageFile,
} from "../lib/storage";

type ParsedLine = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  category: ResourceItem["category"];
  selected: boolean;
};

function guessCategory(name: string): ResourceItem["category"] {
  const lower = name.toLowerCase();
  if (lower.includes("เงิน") || lower.includes("cash") || lower.includes("dirty")) {
    return "เงิน";
  }
  if (lower.includes("ยา") || lower.includes("med") || lower.includes("bandage")) {
    return "ยา";
  }
  if (
    lower.includes("ak") ||
    lower.includes("m4") ||
    lower.includes("ปืน") ||
    lower.includes("กระสุน") ||
    lower.includes("ammo")
  ) {
    return "อาวุธ";
  }
  if (lower.includes("ใบ") || lower.includes("แร่") || lower.includes("ฟาร์ม")) {
    return "ของฟาร์ม";
  }
  return "อื่นๆ";
}

function parseOcrLines(rawText: string): ParsedLine[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results: ParsedLine[] = [];

  for (const line of lines) {
    // รองรับรูปแบบเช่น "AK-47 x 12", "เงินแดง 50,000", "Bandage: 30 ชิ้น", "Coca Leaf 100"
    const match = line.match(
      /^(.+?)(?:\s*(?:x|×|\*|:|-)?\s*)([\d,]+(?:\.\d+)?)\s*(ชิ้น|กล่อง|ซอง|ถุง|เม็ด|นัด|บาท|อัน|หน่วย)?$/i
    );
    if (!match) continue;

    const name = match[1].replace(/[|[\]{}]/g, "").trim();
    const quantity = Number(match[2].replace(/,/g, ""));
    if (!name || Number.isNaN(quantity) || quantity <= 0) continue;

    const unit = (match[3] || "ชิ้น").trim();
    results.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      quantity,
      unit: unit === "บาท" ? "บาท" : unit,
      category: unit === "บาท" ? "เงิน" : guessCategory(name),
      selected: true,
    });
  }

  return results;
}

export function ResourceRoom({
  resources,
  setResources,
  resourceLogs,
  setResourceLogs,
  session,  resourceRequests = [],
  setResourceRequests,
  onNotify,
}: {
  resources: ResourceItem[];
  setResources: React.Dispatch<React.SetStateAction<ResourceItem[]>>;
  resourceLogs: ResourceImportLog[];
  setResourceLogs: React.Dispatch<React.SetStateAction<ResourceImportLog[]>>;
  session?: UserSession;  resourceRequests?: ResourceWithdrawalRequest[];
  setResourceRequests?: React.Dispatch<React.SetStateAction<ResourceWithdrawalRequest[]>>;
  onNotify: (msg: { type: "success" | "error"; text: string }) => void;
}) {
  const isAdmin = Boolean(session?.authenticated) && session?.role === "Admin";
  const deletedRequestIdsRef = useRef<Set<string>>(new Set());
  const [reqResourceId, setReqResourceId] = useState("");
  const [reqQuantity, setReqQuantity] = useState("1");
  const [reqNote, setReqNote] = useState("");

  const pendingRequests = resourceRequests.filter((r) => r.status === "pending");

  const handleCreateWithdrawalRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setResourceRequests) {
      onNotify({ type: "error", text: "ยังไม่พร้อมบันทึกคำขอเบิก กรุณารีเฟรชหน้าเว็บ" });
      return;
    }
    const target = resources.find((item) => item.id === reqResourceId);
    if (!target) {
      onNotify({ type: "error", text: "กรุณาเลือกรายการของที่ต้องการเบิก" });
      return;
    }
    const qty = Math.floor(Number(reqQuantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotify({ type: "error", text: "จำนวนที่เบิกต้องมากกว่า 0" });
      return;
    }
    if (qty > target.quantity) {
      onNotify({ type: "error", text: `สต็อกไม่พอ (คงเหลือ ${target.quantity} ชิ้น)` });
      return;
    }

    const newReq: ResourceWithdrawalRequest = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      resourceId: target.id,
      resourceName: target.name,
      category: target.category,
      quantity: qty,
      note: reqNote.trim() || undefined,
      requestedBy: session?.displayName || "Guest",
      requestedAt: new Date().toISOString(),
      status: "pending",
    };

    setResourceRequests((prev) => [newReq, ...prev]);
    setReqQuantity("1");
    setReqNote("");
    onNotify({ type: "success", text: `ส่งคำขอเบิก ${target.name} x${qty} แล้ว (รอแอดมินอนุมัติ)` });
  };

  const handleApproveWithdrawal = (req: ResourceWithdrawalRequest) => {
    if (!isAdmin || !setResourceRequests) return;
    const stockItem = resources.find((item) => item.id === req.resourceId);
    if (!stockItem) {
      onNotify({ type: "error", text: `ไม่พบรายการ ${req.resourceName} ในคลังแล้ว` });
      return;
    }
    if (stockItem.quantity < req.quantity) {
      onNotify({
        type: "error",
        text: `สต็อก ${req.resourceName} ไม่พอ (คงเหลือ ${stockItem.quantity}, ขอเบิก ${req.quantity})`,
      });
      return;
    }

    setResources((prev) =>
      prev.map((item) =>
        item.id === req.resourceId
          ? { ...item, quantity: Math.max(0, item.quantity - req.quantity) }
          : item
      )
    );
    setResourceRequests((prev) =>
      prev.map((item) =>
        item.id === req.id
          ? {
              ...item,
              status: "approved",
              reviewedBy: session?.displayName || "Admin",
              reviewedAt: new Date().toISOString(),
            }
          : item
      )
    );
    onNotify({
      type: "success",
      text: `อนุมัติให้เบิก ${req.resourceName} x${req.quantity} แก่ ${req.requestedBy} และหักสต็อกแล้ว`,
    });
  };

  const handleRejectWithdrawal = (req: ResourceWithdrawalRequest) => {
    if (!isAdmin || !setResourceRequests) return;
    setResourceRequests((prev) =>
      prev.map((item) =>
        item.id === req.id
          ? {
              ...item,
              status: "rejected",
              reviewedBy: session?.displayName || "Admin",
              reviewedAt: new Date().toISOString(),
            }
          : item
      )
    );
    onNotify({ type: "success", text: `ปฏิเสธคำขอเบิก ${req.resourceName} x${req.quantity} แล้ว` });
  };

  const persistRequestsNow = async (nextRequests: ResourceWithdrawalRequest[]) => {
    try {
      const rawLocal = window.localStorage.getItem("gang_dashboard_state_v1");
      if (rawLocal) {
        const parsed = JSON.parse(rawLocal) as Record<string, unknown>;
        parsed.resourceRequests = nextRequests;
        window.localStorage.setItem("gang_dashboard_state_v1", JSON.stringify(parsed));
      }
    } catch {
      // ignore storage errors
    }
    const cfg = (session as unknown as { supabaseConfig?: { enabled?: boolean; url?: string; anonKey?: string; roomId?: string } })?.supabaseConfig;
    if (cfg?.enabled && cfg.url && cfg.anonKey) {
      try {
        const { pullFromSupabase, pushToSupabase } = await import("@/app/lib/supabaseSync");
        const current = await pullFromSupabase(cfg as never);
        await pushToSupabase(
          cfg as never,
          current?.account ?? (((session as unknown as { account?: unknown })?.account ?? {}) as never),
          current?.members && current.members.length > 0 ? current.members : (((session as unknown as { members?: unknown[] })?.members ?? []) as never),
          current?.checkIns ?? [],
          current?.raidLogs ?? [],
          current?.leaveLogs ?? [],
          current?.resources ?? resources,
          current?.resourceLogs ?? resourceLogs,
          nextRequests
        );
      } catch {
        // ignore background sync error; polling will retry
      }
    }
  };

  const handleDeleteWithdrawal = (req: ResourceWithdrawalRequest) => {
    if (!isAdmin || !setResourceRequests) return;
    deletedRequestIdsRef.current.add(String(req.id));
    let nextRequests: ResourceWithdrawalRequest[] = [];
    setResourceRequests((prev) => {
      nextRequests = prev.filter((item) => item.id !== req.id);
      return nextRequests;
    });
    void persistRequestsNow(nextRequests);
    onNotify({ type: "success", text: `ลบประวัติคำขอเบิก ${req.resourceName} x${req.quantity} แล้ว` });
  };

  const handleClearFinishedWithdrawals = () => {
    if (!isAdmin || !setResourceRequests) return;
    const finished = resourceRequests.filter((item) => item.status !== "pending");
    if (finished.length === 0) {
      onNotify({ type: "error", text: "ไม่มีประวัติที่อนุมัติหรือปฏิเสธแล้วให้ล้าง" });
      return;
    }
    finished.forEach((item) => deletedRequestIdsRef.current.add(String(item.id)));
    const nextRequests = resourceRequests.filter((item) => item.status === "pending");
    setResourceRequests(nextRequests);
    void persistRequestsNow(nextRequests);
    onNotify({ type: "success", text: `ล้างประวัติคำขอเบิกที่จบแล้ว ${finished.length} รายการ` });
  };

  const [preview, setPreview] = useState<{ dataUrl: string; name: string } | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [draftRows, setDraftRows] = useState<ParsedLine[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [autoAddMode, setAutoAddMode] = useState(false);
  const [search, setSearch] = useState("");

  // แถวเพิ่มมือแบบ Excel
  const [manualName, setManualName] = useState("");
  const [manualQty, setManualQty] = useState(1);
  const [manualUnit, setManualUnit] = useState("ชิ้น");
  const [manualCategory, setManualCategory] =
    useState<ResourceItem["category"]>("อื่นๆ");

  const guardAdmin = (actionText: string) => {
    if (isAdmin) return true;
    onNotify({
      type: "error",
      text: `เฉพาะ Admin เท่านั้นที่${actionText}ได้ครับ (User ดูได้อย่างเดียว)`,
    });
    return false;
  };

  const mergeItemsIntoStock = (
    items: Array<{
      name: string;
      quantity: number;
      unit: string;
      category: ResourceItem["category"];
    }>
  ) => {
    setResources((prev) => {
      const next = [...prev];
      for (const item of items) {
        const key = item.name.trim().toLowerCase();
        const idx = next.findIndex((r) => r.name.trim().toLowerCase() === key);
        if (idx >= 0) {
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + item.quantity,
            updatedAt: new Date().toISOString(),
          };
        } else {
          next.unshift({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: item.name.trim(),
            category: item.category,
            quantity: item.quantity,
            unit: item.unit || "ชิ้น",
            updatedAt: new Date().toISOString(),
          });
        }
      }
      return next;
    });
  };

  const runOcr = async (dataUrl: string, fileName: string) => {
    if (!guardAdmin("อ่านรูป OCR เข้าคลัง")) return;
    setIsScanning(true);
    try {
      const worker = await createWorker("eng+tha");
      const { data } = await worker.recognize(dataUrl);
      await worker.terminate();

      const text = data.text || "";
      setOcrText(text);
      const parsed = parseOcrLines(text);
      setDraftRows(parsed);

      if (autoAddMode && parsed.length > 0) {
        mergeItemsIntoStock(parsed);
        setResourceLogs((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            sourceName: fileName,
            rawText: text,
            addedCount: parsed.length,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        setDraftRows([]);
        onNotify({
          type: "success",
          text: `อ่านรูปและบวกเข้าคลังอัตโนมัติ ${parsed.length} รายการแล้ว`,
        });
      } else {
        onNotify({
          type: "success",
          text:
            parsed.length > 0
              ? `อ่านรูปสำเร็จ เจอ ${parsed.length} รายการ — ตรวจแล้วกด "ยืนยันบวกเข้าคลัง"`
              : "อ่านรูปแล้ว แต่ยังไม่จับคู่ตัวเลขได้ ลองแก้ข้อความ OCR ด้านล่างแล้วกดแยกบรรทัด",
        });
      }
    } catch (err) {
      onNotify({
        type: "error",
        text: err instanceof Error ? err.message : "อ่านข้อความจากรูปไม่สำเร็จ",
      });
    } finally {
      setIsScanning(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!guardAdmin("อัปโหลดรูป OCR เข้าคลัง")) return;

    try {
      const compressed = await compressImageFile(file, 1280, 0.85);
      setPreview({ dataUrl: compressed.dataUrl, name: compressed.fileName });
      await runOcr(compressed.dataUrl, compressed.fileName);
    } catch (err) {
      onNotify({
        type: "error",
        text: err instanceof Error ? err.message : "โหลดรูปไม่สำเร็จ",
      });
    }
  };

  const handleApplyDrafts = () => {
    if (!guardAdmin("ยืนยันบวกของเข้าคลัง")) return;
    const chosen = draftRows.filter(
      (d) => d.selected && d.name.trim() && d.quantity > 0
    );
    if (chosen.length === 0) {
      onNotify({ type: "error", text: "ไม่มีรายการที่เลือกสำหรับบวกเข้าคลังครับ" });
      return;
    }

    mergeItemsIntoStock(chosen);
    setResourceLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sourceName: preview?.name || "OCR Text",
        rawText: ocrText,
        addedCount: chosen.length,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setDraftRows([]);
    onNotify({
      type: "success",
      text: `บวกของเข้าคลังเรียบร้อย ${chosen.length} รายการ`,
    });
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardAdmin("เพิ่มของเข้าคลัง")) return;
    if (!manualName.trim()) return;
    mergeItemsIntoStock([
      {
        name: manualName.trim(),
        quantity: Math.max(1, Number(manualQty) || 1),
        unit: manualUnit.trim() || "ชิ้น",
        category: manualCategory,
      },
    ]);
    setManualName("");
    setManualQty(1);
    onNotify({ type: "success", text: "บวกของเข้าคลังแล้ว" });
  };

  const adjustQuantity = (id: string, delta: number) => {
    if (!guardAdmin("ปรับยอดคลัง")) return;
    setResources((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              quantity: Math.max(0, r.quantity + delta),
              updatedAt: new Date().toISOString(),
            }
          : r
      )
    );
  };

  const handleDelete = (id: string) => {
    if (!guardAdmin("ลบรายการในคลัง")) return;
    setResources((prev) => prev.filter((r) => r.id !== id));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return resources;
    return resources.filter(
      (r) =>
        r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)
    );
  }, [resources, search]);

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            โหมดดูอย่างเดียว (User): เฉพาะ Admin เท่านั้นที่สแกน OCR บวกของ ปรับยอด (-1/+1) หรือลบรายการในคลังได้
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-lg font-bold text-white">
              <Sparkles className="h-5 w-5 text-red-400" />
              <span>แคปรูป → อ่าน Text → บวกคลัง</span>
            </h3>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={autoAddMode}
                onChange={(e) => setAutoAddMode(e.target.checked)}
                className="accent-red-600 disabled:opacity-50"
              />
              <span>บวกอัตโนมัติทันที</span>
            </label>
          </div>

          <label
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors ${
              isAdmin && !isScanning
                ? "cursor-pointer border-zinc-700 bg-zinc-950 hover:border-red-500"
                : "cursor-not-allowed border-zinc-800 bg-zinc-950/60 opacity-60"
            }`}
          >
            <Camera className="h-7 w-7 text-red-400" />
            <span className="text-sm font-medium text-white">
              {isScanning
                ? "กำลังอ่านข้อความจากรูป..."
                : isAdmin
                  ? "เลือกรูปหรือวางภาพที่แคปมา"
                  : "ล็อกอยู่ (เฉพาะ Admin)"}
            </span>
            <span className="text-xs text-zinc-500">
              รองรับรูปแบบ เช่น AK-47 x 10, เงินแดง 50000
            </span>
            <input
              type="file"
              accept="image/*"
              disabled={!isAdmin || isScanning}
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          {preview && (
            <img
              src={preview.dataUrl}
              alt="ocr preview"
              className="max-h-48 w-full rounded-lg border border-zinc-800 bg-zinc-950 object-contain"
            />
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs text-zinc-400">Text ที่อ่านได้จากรูป</label>
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => setDraftRows(parseOcrLines(ocrText))}
                className="text-xs text-red-400 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
              >
                แยกบรรทัดใหม่
              </button>
            </div>
            <textarea
              rows={4}
              disabled={!isAdmin}
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              placeholder="ข้อความ OCR จะขึ้นที่นี่..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-200 focus:border-red-500 focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">
              รายการรอตรวจสอบก่อนบวก ({draftRows.length})
            </h3>
            {draftRows.length > 0 && (
              <button
                type="button"
                disabled={!isAdmin}
                onClick={handleApplyDrafts}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
              >
                <Check className="h-4 w-4" />
                <span>ยืนยันบวกเข้าคลัง</span>
              </button>
            )}
          </div>

          {draftRows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-800 bg-zinc-950/60 p-8 text-center text-sm text-zinc-500">
              ยังไม่มีรายการจากรูป — อัปโหลดรูปด้านซ้ายเพื่อแยกชื่อและจำนวนของอัตโนมัติ
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-zinc-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-950 text-xs text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">เลือก</th>
                    <th className="px-3 py-2">ชื่อของ</th>
                    <th className="px-3 py-2">หมวด</th>
                    <th className="px-3 py-2 text-right">บวกเพิ่ม</th>
                    <th className="px-3 py-2">หน่วย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {draftRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          disabled={!isAdmin}
                          checked={row.selected}
                          onChange={(e) =>
                            setDraftRows((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, selected: e.target.checked } : x
                              )
                            )
                          }
                          className="accent-red-600 disabled:opacity-50"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          disabled={!isAdmin}
                          value={row.name}
                          onChange={(e) =>
                            setDraftRows((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-white disabled:opacity-60"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          disabled={!isAdmin}
                          value={row.category}
                          onChange={(e) =>
                            setDraftRows((prev) =>
                              prev.map((x) =>
                                x.id === row.id
                                  ? {
                                      ...x,
                                      category: e.target.value as ResourceItem["category"],
                                    }
                                  : x
                              )
                            )
                          }
                          className="rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-white disabled:opacity-60"
                        >
                          <option value="อาวุธ">อาวุธ</option>
                          <option value="ยา">ยา</option>
                          <option value="เงิน">เงิน</option>
                          <option value="ของฟาร์ม">ของฟาร์ม</option>
                          <option value="อื่นๆ">อื่นๆ</option>
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={1}
                          disabled={!isAdmin}
                          value={row.quantity}
                          onChange={(e) =>
                            setDraftRows((prev) =>
                              prev.map((x) =>
                                x.id === row.id
                                  ? {
                                      ...x,
                                      quantity: Math.max(1, Number(e.target.value) || 1),
                                    }
                                  : x
                              )
                            )
                          }
                          className="w-24 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-right text-white disabled:opacity-60"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          disabled={!isAdmin}
                          value={row.unit}
                          onChange={(e) =>
                            setDraftRows((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, unit: e.target.value } : x
                              )
                            )
                          }
                          className="w-20 rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-white disabled:opacity-60"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <form
            onSubmit={handleManualAdd}
            className="grid grid-cols-1 gap-2 border-t border-zinc-800 pt-4 sm:grid-cols-12"
          >
            <input
              type="text"
              disabled={!isAdmin}
              placeholder="เพิ่มแถวเอง เช่น เงินแดง"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-4"
            />
            <select
              disabled={!isAdmin}
              value={manualCategory}
              onChange={(e) =>
                setManualCategory(e.target.value as ResourceItem["category"])
              }
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2"
            >
              <option value="อาวุธ">อาวุธ</option>
              <option value="ยา">ยา</option>
              <option value="เงิน">เงิน</option>
              <option value="ของฟาร์ม">ของฟาร์ม</option>
              <option value="อื่นๆ">อื่นๆ</option>
            </select>
            <input
              type="number"
              min={1}
              disabled={!isAdmin}
              value={manualQty}
              onChange={(e) => setManualQty(Number(e.target.value))}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2"
            />
            <input
              type="text"
              disabled={!isAdmin}
              value={manualUnit}
              onChange={(e) => setManualUnit(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white disabled:opacity-50 sm:col-span-2"
            />
            <button
              type="submit"
              disabled={!isAdmin}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500 sm:col-span-2"
            >
              <Plus className="h-4 w-4" />
              <span>บวก</span>
            </button>
          </form>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900 px-6 py-4">
          <div className="flex items-center gap-2">
            <Package className="h-5 w-5 text-red-400" />
            <h3 className="text-lg font-bold text-white">
              ตารางคลังทรัพยากร ({filtered.length} รายการ)
            </h3>
          </div>

          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              placeholder="ค้นหาชื่อของ / หมวด..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-1.5 pl-9 pr-3 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-950/60 text-xs uppercase text-zinc-400">
              <tr>
                <th className="px-6 py-3">ชื่อของ</th>
                <th className="px-6 py-3">หมวด</th>
                <th className="px-6 py-3 text-right">ยอดรวม</th>
                <th className="px-6 py-3">หน่วย</th>
                <th className="px-6 py-3 text-center">ปรับไว</th>
                <th className="px-6 py-3 text-center">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-zinc-800/40">
                  <td className="px-6 py-3.5 font-medium text-white">{item.name}</td>
                  <td className="px-6 py-3.5 text-zinc-400">{item.category}</td>
                  <td className="px-6 py-3.5 text-right font-bold text-emerald-300">
                    {item.quantity.toLocaleString()}
                  </td>
                  <td className="px-6 py-3.5 text-zinc-400">{item.unit}</td>
                  <td className="px-6 py-3.5 text-center">
                    <div className="inline-flex gap-1">
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => adjustQuantity(item.id, -1)}
                        className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-xs hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => adjustQuantity(item.id, 1)}
                        className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-xs hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        +1
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-3.5 text-center">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => handleDelete(item.id)}
                      className="rounded p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ===== ระบบเบิกของแก๊ง ===== */}
      <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-white">เบิกของแก๊ง</h3>
            <p className="text-xs text-zinc-400">
              ส่งคำขอเบิกเพื่อรอแอดมินส่งมอบของและกดอนุมัติ (หักสต็อกอัตโนมัติเมื่ออนุมัติเท่านั้น)
            </p>
          </div>
          {pendingRequests.length > 0 && (
            <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300">
              รออนุมัติ {pendingRequests.length} รายการ
            </span>
          )}
        </div>

        {/* 1. ฟอร์มขอเบิกของแก๊ง */}
        <form
          onSubmit={handleCreateWithdrawalRequest}
          className="grid grid-cols-1 gap-3 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 md:grid-cols-12"
        >
          <div className="md:col-span-5">
            <label className="mb-1 block text-xs font-medium text-zinc-400">รายการของ</label>
            <select
              value={reqResourceId}
              onChange={(e) => setReqResourceId(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
            >
              <option value="">-- เลือกของที่ต้องการเบิก --</option>
              {resources.map((item) => (
                <option key={item.id} value={item.id} disabled={item.quantity <= 0}>
                  {item.name} ({item.category}) - คงเหลือ {item.quantity}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-zinc-400">จำนวน</label>
            <input
              type="number"
              min={1}
              value={reqQuantity}
              onChange={(e) => setReqQuantity(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium text-zinc-400">หมายเหตุ</label>
            <input
              type="text"
              placeholder="เช่น เอาไปลงแอร์ดรอป"
              value={reqNote}
              onChange={(e) => setReqNote(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              className="w-full rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-500"
            >
              ขอเบิกของ
            </button>
          </div>
        </form>

        {/* 2. กล่องคิวรออนุมัติ (เฉพาะแอดมิน) */}
        {isAdmin && (
          <div className="space-y-2 rounded-lg border border-amber-500/30 bg-amber-950/15 p-4">
            <h4 className="text-sm font-bold text-amber-300">
              คิวรออนุมัติ ({pendingRequests.length})
            </h4>
            {pendingRequests.length === 0 ? (
              <p className="text-xs text-zinc-400">ไม่มีคำขอเบิกที่รออนุมัติ</p>
            ) : (
              <div className="space-y-2">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-sm"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-white">
                        {req.resourceName}{" "}
                        <span className="text-amber-300">x{req.quantity}</span>
                        <span className="ml-2 text-xs font-normal text-zinc-400">
                          โดย {req.requestedBy}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400">
                        {new Date(req.requestedAt).toLocaleString("th-TH")}
                        {req.note ? ` · หมายเหตุ: ${req.note}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproveWithdrawal(req)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                      >
                        อนุมัติ (ให้ของแล้ว)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectWithdrawal(req)}
                        className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-red-600 hover:text-white"
                      >
                        ปฏิเสธ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. ตารางประวัติคำขอเบิกทั้งหมด */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-zinc-200">
              ประวัติคำขอเบิก ({resourceRequests.length})
            </h4>
            {isAdmin && resourceRequests.some((r) => r.status !== "pending") && (
              <button
                type="button"
                onClick={handleClearFinishedWithdrawals}
                className="rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-1 text-xs font-semibold text-red-300 transition-colors hover:bg-red-600 hover:text-white"
              >
                ล้างประวัติที่จบแล้ว
              </button>
            )}
          </div>
          <div className="overflow-x-auto rounded-lg border border-zinc-800">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-zinc-950/80 text-zinc-400">
              <tr>
                <th className="px-4 py-2.5 font-medium">เวลา</th>
                <th className="px-4 py-2.5 font-medium">ผู้ขอ</th>
                <th className="px-4 py-2.5 font-medium">รายการ</th>
                <th className="px-4 py-2.5 font-medium">จำนวน</th>
                <th className="px-4 py-2.5 font-medium">หมายเหตุ</th>
                <th className="px-4 py-2.5 font-medium">สถานะ</th>
                <th className="px-4 py-2.5 font-medium">ผู้อนุมัติ</th>
                {isAdmin && <th className="px-4 py-2.5 text-right font-medium">จัดการ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800 bg-zinc-900/40 text-zinc-200">
              {resourceRequests.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="px-4 py-6 text-center text-zinc-500">
                    ยังไม่มีประวัติคำขอเบิกของ
                  </td>
                </tr>
              ) : (
                resourceRequests.map((req) => (
                  <tr key={req.id}>
                    <td className="px-4 py-2.5 text-zinc-400">
                      {new Date(req.requestedAt).toLocaleString("th-TH")}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-white">{req.requestedBy}</td>
                    <td className="px-4 py-2.5">{req.resourceName}</td>
                    <td className="px-4 py-2.5 font-semibold">{req.quantity}</td>
                    <td className="px-4 py-2.5 text-zinc-400">{req.note || "-"}</td>
                    <td className="px-4 py-2.5">
                      {req.status === "pending" && (
                        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-300">
                          รออนุมัติ
                        </span>
                      )}
                      {req.status === "approved" && (
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-300">
                          อนุมัติแล้ว
                        </span>
                      )}
                      {req.status === "rejected" && (
                        <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 font-semibold text-red-300">
                          ปฏิเสธ
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-zinc-400">{req.reviewedBy || "-"}</td>
                    {isAdmin && (
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteWithdrawal(req)}
                          className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs font-medium text-red-300 transition-colors hover:border-red-500 hover:bg-red-600 hover:text-white"
                        >
                          ลบ
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </div>
      </div>

      {resourceLogs.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs text-zinc-400">
          นำเข้ารูป/OCR ล่าสุด: {resourceLogs[0].sourceName} (+{resourceLogs[0].addedCount} รายการ)
        </div>
      )}
    </div>
  );
}
