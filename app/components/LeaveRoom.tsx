"use client";

import React, { useEffect, useState } from "react";
import { CalendarOff, Plus, Trash2 } from "lucide-react";
import type { LeaveRecord, Member, UserSession } from "../lib/storage";

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

export function LeaveRoom({
  members,
  setMembers,
  leaveLogs,
  setLeaveLogs,
  session,
  onNotify,
}: {
  members: Member[];
  setMembers: React.Dispatch<React.SetStateAction<Member[]>>;
  leaveLogs: LeaveRecord[];
  setLeaveLogs: React.Dispatch<React.SetStateAction<LeaveRecord[]>>;
  session: UserSession;
  onNotify: (msg: { type: "success" | "error"; text: string }) => void;
}) {
  const isAdmin = session.role === "Admin";
  const lockedMember = !isAdmin
    ? members.find((m) => m.id === session.memberId) ??
      members.find((m) => m.name.toLowerCase() === session.displayName.toLowerCase())
    : undefined;

  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [memberName, setMemberName] = useState(lockedMember?.name ?? session.displayName);
  const [days, setDays] = useState(1);
  const [note, setNote] = useState("");
  const [startDate, setStartDate] = useState(todayStr());

  useEffect(() => {
    if (!isAdmin) {
      setSelectedMemberId(lockedMember ? String(lockedMember.id) : "");
      setMemberName(lockedMember?.name ?? session.displayName);
    }
  }, [isAdmin, lockedMember, session.displayName]);

  const handleSelectMember = (val: string) => {
    if (!isAdmin) return;
    setSelectedMemberId(val);
    if (!val) return;
    const found = members.find((m) => String(m.id) === val);
    if (found) setMemberName(found.name);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = isAdmin
      ? memberName.trim()
      : (lockedMember?.name ?? session.displayName).trim();

    if (!cleanName) {
      onNotify({ type: "error", text: "กรุณากรอกชื่อผู้แจ้งลาก่อนครับ" });
      return;
    }

    const parsedDays = Math.max(1, Number(days) || 1);
    const matchedMember = isAdmin
      ? members.find((m) => String(m.id) === selectedMemberId) ??
        members.find((m) => m.name.toLowerCase() === cleanName.toLowerCase())
      : lockedMember;

    const record: LeaveRecord = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      memberId: matchedMember?.id,
      memberName: cleanName,
      days: parsedDays,
      note: note.trim() || "-",
      startDate,
      createdAt: new Date().toISOString(),
    };

    setLeaveLogs((prev) => [record, ...prev]);

    if (matchedMember) {
      setMembers((prev) =>
        prev.map((m) => (m.id === matchedMember.id ? { ...m, status: "Leave" } : m))
      );
    }

    if (isAdmin) {
      setSelectedMemberId("");
      setMemberName("");
    }
    setDays(1);
    setNote("");
    onNotify({ type: "success", text: `บันทึกใบลาของ ${cleanName} (${parsedDays} วัน) แล้ว` });
  };

  const canDeleteRecord = (item: LeaveRecord) => {
    if (isAdmin) return true;
    if (lockedMember && item.memberId === lockedMember.id) return true;
    return item.memberName.toLowerCase() === session.displayName.toLowerCase();
  };

  const handleDelete = (item: LeaveRecord) => {
    if (!canDeleteRecord(item)) {
      onNotify({ type: "error", text: "User ลบได้เฉพาะใบลาของตัวเองครับ" });
      return;
    }
    setLeaveLogs((prev) => prev.filter((x) => x.id !== item.id));
  };

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          โหมด User: แจ้งลาและลบได้เฉพาะชื่อตัวเอง (<strong>{lockedMember?.name ?? session.displayName}</strong>) รายการคนอื่นดูได้อย่างเดียว
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 gap-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 md:grid-cols-12"
      >
        <div className="md:col-span-3">
          <label className="mb-1 block text-xs text-zinc-400">เลือกจากรายชื่อ</label>
          <select
            disabled={!isAdmin}
            value={isAdmin ? selectedMemberId : lockedMember ? String(lockedMember.id) : ""}
            onChange={(e) => handleSelectMember(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          >
            {isAdmin ? (
              <>
                <option value="">-- พิมพ์ชื่อเอง --</option>
                {members.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </>
            ) : (
              <option value={lockedMember ? String(lockedMember.id) : ""}>
                {lockedMember?.name ?? session.displayName}
              </option>
            )}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="mb-1 block text-xs text-zinc-400">ชื่อ *</label>
          <input
            type="text"
            required
            disabled={!isAdmin}
            placeholder="ชื่อผู้แจ้งลา"
            value={isAdmin ? memberName : lockedMember?.name ?? session.displayName}
            onChange={(e) => setMemberName(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs text-zinc-400">จำนวนวัน *</label>
          <input
            type="number"
            min={1}
            required
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <label className="mb-1 block text-xs text-zinc-400">เริ่มวันที่</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
          />
        </div>

        <div className="flex items-end md:col-span-2">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500"
          >
            <Plus className="h-4 w-4" />
            <span>เพิ่มใบลา</span>
          </button>
        </div>

        <div className="md:col-span-12">
          <label className="mb-1 block text-xs text-zinc-400">หมายเหตุ</label>
          <input
            type="text"
            placeholder="เหตุผลในการลา เช่น ติดธุระ / ซ่อมคอม / สอบ"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-none"
          />
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
        <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-6 py-4">
          <div className="flex items-center gap-2">
            <CalendarOff className="h-5 w-5 text-amber-400" />
            <h3 className="text-lg font-bold text-white">รายการแจ้งลา ({leaveLogs.length})</h3>
          </div>
        </div>

        {leaveLogs.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-zinc-500">
            ยังไม่มีรายการแจ้งลา กดเพิ่มด้านบนได้เลยครับ
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950/60 text-xs uppercase text-zinc-400">
                <tr>
                  <th className="px-6 py-3">ชื่อ</th>
                  <th className="px-6 py-3">หมายเหตุ</th>
                  <th className="px-6 py-3 text-center">จำนวนวัน</th>
                  <th className="px-6 py-3 text-center">เริ่มวันที่</th>
                  <th className="px-6 py-3 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {leaveLogs.map((item) => {
                  const deletable = canDeleteRecord(item);
                  return (
                    <tr key={item.id} className="hover:bg-zinc-800/40">
                      <td className="px-6 py-3.5 font-medium text-white">{item.memberName}</td>
                      <td className="px-6 py-3.5 text-zinc-300">{item.note}</td>
                      <td className="px-6 py-3.5 text-center font-semibold text-amber-300">
                        {item.days} วัน
                      </td>
                      <td className="px-6 py-3.5 text-center text-zinc-400">{item.startDate}</td>
                      <td className="px-6 py-3.5 text-center">
                        {deletable ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="rounded-md p-1.5 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                            title="ลบใบลา"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : (
                          <span className="text-xs text-zinc-600">ดูอย่างเดียว</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}