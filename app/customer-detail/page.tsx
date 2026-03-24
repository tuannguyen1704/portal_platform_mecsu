"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Chart } from "react-chartjs-2";
import Sidebar from "@/components/Sidebar";
import { commonOptions } from "@/components/Charts";
import { useDashboardData } from "@/hooks/useDashboardData";
import { formatPeriodLabel, numericShort, toPeriodKey } from "@/lib/utils";
import { ArrowLeft, ImagePlus, NotebookPen, Save, MessageCircle, Send } from "lucide-react";

type TaskType = "onetime" | "monthly";
type TaskOwner = "CS" | "BD" | "MGR";
type TaskItem = { id: string; owner: TaskOwner; text: string; type: TaskType };
type NoteItem = { id: string; text: string; createdAt: number; imageUrl?: string };

const taskCatalog: TaskItem[] = [
  { id: "CS-1", owner: "CS", text: "Gửi đề xuất hàng MRO + Catalog", type: "onetime" },
  { id: "CS-2", owner: "CS", text: "Gửi voucher khách hàng mới", type: "onetime" },
  { id: "CS-3", owner: "CS", text: "Gửi voucher tri ân", type: "onetime" },
  { id: "CS-4", owner: "CS", text: "Gửi hướng dẫn sử dụng Varin", type: "onetime" },
  { id: "CS-5", owner: "CS", text: "Gửi link mới vào nhóm zalo MRO", type: "onetime" },
  { id: "CS-6", owner: "CS", text: "Gửi link kho bau dealer", type: "onetime" },
  { id: "CS-7", owner: "CS", text: "Gửi chính sách thành viên", type: "onetime" },
  { id: "CS-8", owner: "CS", text: "Giới thiệu MAI và cách dùng", type: "onetime" },
  { id: "CS-9", owner: "CS", text: "Chúc mừng ngày thành lập + quà", type: "onetime" },
  { id: "CS-10", owner: "CS", text: "Gọi điện hỏi thăm mức độ hài lòng", type: "onetime" },
  { id: "CS-11", owner: "CS", text: "Gửi chương trình khuyến mãi trong tháng", type: "monthly" },
  { id: "CS-12", owner: "CS", text: "Gọi điện 1 tháng 2 lần", type: "monthly" },
  { id: "CS-13", owner: "CS", text: "Nhắn tin zalo 4 lần/tháng", type: "monthly" },
  { id: "CS-14", owner: "CS", text: "Gửi mail 4 lần/tháng", type: "monthly" },
  { id: "BD-1", owner: "BD", text: "Có thông tin liên hệ của ông chủ", type: "onetime" },
  { id: "BD-2", owner: "BD", text: "Meeting với ông chủ offline lần 1", type: "onetime" },
  { id: "BD-3", owner: "BD", text: "Gặp lần 2", type: "onetime" },
  { id: "BD-4", owner: "BD", text: "Gặp lần 3", type: "onetime" },
  { id: "BD-5", owner: "BD", text: "Gọi điện 1 tháng 1 lần", type: "onetime" },
  { id: "BD-6", owner: "BD", text: "Chat zalo 2 lần 1 tháng", type: "onetime" },
  { id: "BD-7", owner: "BD", text: "Gửi thư cảm ơn sau 1 tháng", type: "onetime" },
  { id: "MGR-1", owner: "MGR", text: "Kiểm tra tiến độ và đẩy nhanh tương tác", type: "monthly" },
];

export default function CustomerDetailPage() {
  const params = useSearchParams();
  const qName = String(params.get("name") || "").trim();
  const qId = String(params.get("id") || "").trim();
  const { data, loading, error, retry } = useDashboardData();
  const [mode, setMode] = useState<"month" | "quarter" | "year">("month");
  const [taskView, setTaskView] = useState<"summary" | "detail">("summary");
  const [doneTasks, setDoneTasks] = useState<string[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [noteInput, setNoteInput] = useState("");
  const [imageInputKey, setImageInputKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const detail = useMemo(() => {
    const rows = data.filter((r) => {
      const name = String(r.organization_name || "").trim();
      const id = String(r.organization_id || "").trim();
      return (qName && name === qName) || (qId && id === qId);
    });
    const fallbackRows = rows.length ? rows : data.filter((r) => String(r.organization_name || "").trim() === qName).slice(0, 1);
    const first = fallbackRows[0] || {};

    const orderSet = new Set<string>();
    const skuSet = new Set<string>();
    const periodMap: Record<string, { rev: number; ords: Set<string> }> = {};
    const productMap: Record<string, number> = {};
    const brandMap: Record<string, number> = {};
    let rev = 0;

    rows.forEach((r) => {
      const amount = Number(r.total || 0);
      rev += amount;
      if (r.order_id) orderSet.add(String(r.order_id));
      if (r.part_number) {
        skuSet.add(r.part_number);
        productMap[r.part_number] = (productMap[r.part_number] || 0) + amount;
      }
      if (r.brand_name) brandMap[r.brand_name] = (brandMap[r.brand_name] || 0) + amount;

      const pk = toPeriodKey(Number(r.order_date) || Date.now(), mode);
      if (!periodMap[pk]) periodMap[pk] = { rev: 0, ords: new Set<string>() };
      periodMap[pk].rev += amount;
      if (r.order_id) periodMap[pk].ords.add(String(r.order_id));
    });

    const labels = Object.keys(periodMap).sort().slice(-12);
    const topProducts = Object.keys(productMap).map((k) => ({ key: k, rev: productMap[k] })).sort((a, b) => b.rev - a.rev).slice(0, 10);
    const topBrands = Object.keys(brandMap).map((k) => ({ key: k, rev: brandMap[k] })).sort((a, b) => b.rev - a.rev).slice(0, 10);

    return {
      name: String(first.organization_name || qName || "Khách hàng"),
      id: String(first.organization_id || qId || "--"),
      rows,
      revenue: rev,
      orders: orderSet.size,
      skus: skuSet.size,
      labels,
      revSeries: labels.map((l) => periodMap[l]?.rev || 0),
      ordSeries: labels.map((l) => periodMap[l]?.ords.size || 0),
      topProducts,
      topBrands,
    };
  }, [data, qName, qId, mode]);

  const storageScope = useMemo(() => {
    const raw = detail.id && detail.id !== "--" ? String(detail.id) : String(detail.name || "");
    return raw.trim().toLowerCase();
  }, [detail.id, detail.name]);
  const taskStorageKey = storageScope ? `customer-task-progress:${storageScope}` : "";
  const noteStorageKey = storageScope ? `customer-notes:${storageScope}` : "";

  useEffect(() => {
    if (!taskStorageKey) return;
    const raw = window.localStorage.getItem(taskStorageKey);
    if (!raw) {
      setDoneTasks([]);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) setDoneTasks(parsed.filter((v) => typeof v === "string"));
    } catch {
      setDoneTasks([]);
    }
  }, [taskStorageKey]);

  useEffect(() => {
    if (!taskStorageKey) return;
    window.localStorage.setItem(taskStorageKey, JSON.stringify(doneTasks));
  }, [doneTasks, taskStorageKey]);

  useEffect(() => {
    if (!noteStorageKey) return;
    window.localStorage.setItem(noteStorageKey, JSON.stringify(notes));
  }, [notes, noteStorageKey]);

  useEffect(() => {
    if (!noteStorageKey) return;
    const raw = window.localStorage.getItem(noteStorageKey);
    if (!raw) {
      setNotes([]);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setNotes(parsed.filter((n) => n && typeof n.text === "string"));
      }
    } catch {
      setNotes([]);
    }
  }, [noteStorageKey]);

  const taskGroups = useMemo(() => {
    const groups = [
      { title: "Nhiệm vụ CS", owner: "CS" as const, color: "bg-blue-50 text-blue-700" },
      { title: "Nhiệm vụ BD", owner: "BD" as const, color: "bg-violet-50 text-violet-700" },
      { title: "Nhiệm vụ Manager", owner: "MGR" as const, color: "bg-amber-50 text-amber-700" },
    ];
    return groups.map((g) => {
      const items = taskCatalog.filter((t) => t.owner === g.owner);
      const done = items.filter((t) => doneTasks.includes(t.id)).length;
      return {
        ...g,
        items,
        count: items.length,
        done,
        onetime: items.filter((t) => t.type === "onetime").length,
        monthly: items.filter((t) => t.type === "monthly").length,
      };
    });
  }, [doneTasks]);

  const completedTaskCount = doneTasks.length;
  const totalTaskCount = taskCatalog.length;
  const completionPct = totalTaskCount > 0 ? Math.round((completedTaskCount / totalTaskCount) * 100) : 0;
  const score = Math.round((completedTaskCount / Math.max(totalTaskCount, 1)) * 1000);

  const toggleTask = (taskId: string) => {
    setDoneTasks((prev) => {
      const next = prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId];
      if (taskStorageKey) {
        window.localStorage.setItem(taskStorageKey, JSON.stringify(next));
      }
      return next;
    });
  };

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2200);
  };

  const saveAll = () => {
    if (!taskStorageKey || !noteStorageKey) return;
    window.localStorage.setItem(taskStorageKey, JSON.stringify(doneTasks));
    window.localStorage.setItem(noteStorageKey, JSON.stringify(notes));
    showToast("Da luu du lieu thanh cong");
  };

  const handleAddImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Chi nhan file anh");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const imageUrl = String(reader.result || "");
      if (!imageUrl) return;
      const next = [
        {
          id: `${Date.now()}`,
          text: file.name,
          createdAt: Date.now(),
          imageUrl,
        },
        ...notes,
      ];
      setNotes(next);
      showToast("Da them anh");
    };
    reader.readAsDataURL(file);
    // reset input so user can re-upload same file if needed
    setImageInputKey((k) => k + 1);
  };

  const addNote = () => {
    const text = noteInput.trim();
    if (!text) return;
    const next = [{ id: `${Date.now()}`, text, createdAt: Date.now() }, ...notes];
    setNotes(next);
    setNoteInput("");
    showToast("Da them ghi chu");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Đang tải chi tiết khách hàng...</div>;
  if (error) return <div className="min-h-screen flex items-center justify-center"><button onClick={retry} className="px-4 py-2 rounded-lg bg-blue-600 text-white">Thử lại</button></div>;

  return (
    <div className="min-h-screen flex bg-sky-50/60">
      <Sidebar />
      <main className="flex-1 min-w-0 p-4 md:p-6 space-y-4">
        <header className="rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-600 text-white px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-blue-100 inline-flex items-center gap-1"><ArrowLeft className="w-3 h-3" /> Quay lại</p>
            <h1 className="text-xl md:text-2xl font-black">{detail.name}</h1>
            <p className="text-xs text-blue-100">ID: {detail.id}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={saveAll}
              className="inline-flex items-center gap-1.5 text-[11px] rounded-md bg-white/15 border border-white/30 px-2.5 py-1.5 hover:bg-white/25"
            >
              <Save className="w-3 h-3" />
              Luu du lieu
            </button>
            <div className="text-[11px] rounded-md bg-white/15 border border-white/30 px-2 py-1">Năm 2026</div>
          </div>
        </header>

        <section className="bg-white rounded-2xl border border-slate-100 p-4">
          <h2 className="text-sm font-bold text-slate-800 mb-3">Tóm Tắt Năm 2026</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-xl border border-cyan-100 bg-cyan-50 p-3"><p className="text-[11px] text-cyan-700">Doanh thu 2026</p><p className="text-xl font-black text-cyan-800">{numericShort(detail.revenue)}</p></div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3"><p className="text-[11px] text-emerald-700">Đơn hàng 2026</p><p className="text-xl font-black text-emerald-800">{detail.orders}</p></div>
            <div className="rounded-xl border border-violet-100 bg-violet-50 p-3"><p className="text-[11px] text-violet-700">Số mã SP 2026</p><p className="text-xl font-black text-violet-800">{detail.skus}</p></div>
            <div className="rounded-xl border border-amber-100 bg-amber-50 p-3"><p className="text-[11px] text-amber-700">TB mỗi đơn</p><p className="text-xl font-black text-amber-800">{detail.orders ? numericShort(detail.revenue / detail.orders) : "0"}</p></div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-800">Biểu Đồ Doanh Số</h2>
            <div className="inline-flex items-center rounded-xl border border-slate-100/80 bg-slate-100/80 p-1">
              <button onClick={() => setMode("month")} className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${mode === "month" ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}>Tháng</button>
              <button onClick={() => setMode("quarter")} className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${mode === "quarter" ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}>Quý</button>
              <button onClick={() => setMode("year")} className={`px-3 py-1.5 text-xs rounded-lg font-semibold transition-colors ${mode === "year" ? "bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] text-indigo-600" : "text-slate-500 hover:bg-white/80 hover:text-slate-800"}`}>Năm</button>
            </div>
          </div>
          <div className="h-[320px]">
            <Chart
              type="bar"
              data={{
                labels: detail.labels.map((l) => formatPeriodLabel(l, mode)),
                datasets: [
                  {
                    type: "line" as const,
                    label: "Số đơn",
                    data: detail.ordSeries,
                    borderColor: "#0d9488",
                    backgroundColor: "transparent",
                    pointBackgroundColor: "#ffffff",
                    pointBorderColor: "#0f766e",
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    borderWidth: 2.5,
                    tension: 0.35,
                    yAxisID: "y1",
                    order: 1,
                  },
                  {
                    type: "bar" as const,
                    label: "Doanh thu",
                    data: detail.revSeries,
                    backgroundColor: "#6366f1",
                    hoverBackgroundColor: "#4f46e5",
                    borderRadius: 8,
                    borderSkipped: false,
                    maxBarThickness: 52,
                    barPercentage: 0.68,
                    categoryPercentage: 0.72,
                    borderColor: "rgba(255,255,255,0.25)",
                    borderWidth: 1,
                    yAxisID: "y",
                    order: 2,
                  },
                ],
              }}
              options={{
                ...commonOptions,
                maintainAspectRatio: false,
                interaction: { mode: "index" as const, intersect: false },
                plugins: {
                  ...commonOptions.plugins,
                  legend: {
                    display: true,
                    position: "bottom" as const,
                    align: "center" as const,
                    labels: {
                      usePointStyle: true,
                      padding: 14,
                      boxWidth: 10,
                      boxHeight: 10,
                      font: { weight: 600, size: 11, family: "Inter" } as any,
                      color: "#64748b",
                    },
                  },
                },
                scales: {
                  x: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: { color: "#64748b", font: { size: 10, weight: 600 } },
                  },
                  y: {
                    type: "linear" as const,
                    position: "left" as const,
                    beginAtZero: true,
                    grid: { color: "rgba(148,163,184,0.12)", lineWidth: 1 },
                    border: { display: false },
                    ticks: { color: "#6366f1", font: { size: 10, weight: 600 }, callback: (v: any) => numericShort(v) },
                  },
                  y1: {
                    type: "linear" as const,
                    position: "right" as const,
                    beginAtZero: true,
                    grid: { drawOnChartArea: false },
                    border: { display: false },
                    ticks: { color: "#0d9488", font: { size: 10, weight: 600 } },
                  },
                },
              }}
            />
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-800">Mức Độ Tương Tác</h2>
            <div className="flex items-center gap-3">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                <button onClick={() => setTaskView("summary")} className={`px-3 py-1 text-xs rounded-md font-semibold ${taskView === "summary" ? "bg-cyan-500 text-white" : "text-slate-600"}`}>Tóm tắt</button>
                <button onClick={() => setTaskView("detail")} className={`px-3 py-1 text-xs rounded-md font-semibold ${taskView === "detail" ? "bg-cyan-500 text-white" : "text-slate-600"}`}>Chi tiết</button>
              </div>
              <span className="text-xs text-slate-500">{completedTaskCount}/{totalTaskCount} hoàn thành</span>
            </div>
          </div>

          {taskView === "summary" ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {taskGroups.map((g) => (
                <div key={`summary-${g.title}`} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold ${g.color}`}>{g.owner}</span>
                      <span className="text-xs font-semibold text-slate-700">{g.title.replace("Nhiệm vụ ", "")}</span>
                    </div>
                    <span className="text-xs text-slate-400">{g.done}/{g.count}</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 mb-2">
                    {g.items.map((task, i) => (
                      <button
                        key={`${task.id}-${i}`}
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        className={`h-5 rounded border text-[10px] flex items-center justify-center transition-colors ${doneTasks.includes(task.id) ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-white text-slate-400 hover:bg-slate-50"}`}
                        title={task.text}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 text-[10px]">
                    <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">One-Time: {g.items.filter((t) => t.type === "onetime" && doneTasks.includes(t.id)).length}/{g.onetime}</span>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">Monthly: {g.items.filter((t) => t.type === "monthly" && doneTasks.includes(t.id)).length}/{g.monthly}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {taskGroups.map((g) => (
                <div key={g.title}>
                  <div className="text-xs font-semibold text-slate-600 mb-2">{g.title} <span className="text-slate-400">{g.done}/{g.count}</span></div>
                  <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-2">
                    {g.items.map((task) => {
                      const done = doneTasks.includes(task.id);
                      return (
                        <div key={task.id} className={`rounded-lg border p-2 min-h-[88px] ${done ? "border-emerald-200 bg-emerald-50/40" : "border-slate-100 bg-white"}`}>
                          <div className="flex items-center justify-between gap-2">
                            <div className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold ${g.color}`}>{task.owner}</div>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${task.type === "monthly" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                              {task.type === "monthly" ? "Monthly" : "OneTime"}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-700 mt-1">{task.text}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className={`text-[10px] ${done ? "text-emerald-600" : "text-slate-400"}`}>{done ? "Đã hoàn thành" : "Chưa hoàn thành"}</span>
                            <input type="checkbox" checked={done} onChange={() => toggleTask(task.id)} className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-500 focus:ring-emerald-300" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-[10px] text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded bg-emerald-400" /> Đã hoàn thành</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded bg-slate-300" /> Chưa hoàn thành</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded bg-amber-300" /> One-Time</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded bg-emerald-300" /> Monthly</span>
            </div>
            <div className="flex items-center gap-2 min-w-[220px]">
              <span className="text-slate-500 whitespace-nowrap">{completedTaskCount}/{totalTaskCount} hoàn thành</span>
              <div className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${completionPct}%` }} />
              </div>
              <span className="text-emerald-600 font-semibold whitespace-nowrap">0/{score} điểm</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-4 py-3 text-sm font-semibold border-b border-slate-100">Đơn Hàng Gần Nhất</div>
            <div className="max-h-[220px] overflow-y-auto">
              <table className="w-full text-xs"><tbody className="divide-y divide-slate-100">
                {detail.rows.slice(0, 10).map((r, i) => <tr key={`${r.order_id}-${i}`}><td className="px-4 py-2 text-blue-700">#{r.order_id || "--"}</td><td className="px-4 py-2 text-right text-slate-700">{numericShort(Number(r.total || 0))}</td></tr>)}
              </tbody></table>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-4 py-3 text-sm font-semibold border-b border-slate-100">Top Sản Phẩm Mua</div>
            <div className="max-h-[220px] overflow-y-auto">
              <table className="w-full text-xs"><tbody className="divide-y divide-slate-100">
                {detail.topProducts.map((p) => <tr key={p.key}><td className="px-4 py-2 text-slate-700">{p.key}</td><td className="px-4 py-2 text-right text-emerald-700">{numericShort(p.rev)}</td></tr>)}
              </tbody></table>
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
            <div className="px-4 py-3 text-sm font-semibold border-b border-slate-100">Top Danh Mục/Thương Hiệu</div>
            <div className="max-h-[220px] overflow-y-auto">
              <table className="w-full text-xs"><tbody className="divide-y divide-slate-100">
                {detail.topBrands.map((b) => <tr key={b.key}><td className="px-4 py-2 text-slate-700">{b.key}</td><td className="px-4 py-2 text-right text-violet-700">{numericShort(b.rev)}</td></tr>)}
              </tbody></table>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="px-4 py-3 bg-gradient-to-r from-blue-700 to-indigo-600 text-white text-sm font-semibold inline-flex items-center gap-2 w-full">
            <NotebookPen className="w-4 h-4" />
            Ghi Chú & Trao Đổi
            <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-white/20">{notes.length}</span>
          </div>
          <div className="h-44 flex flex-col">
            <div className="flex-1 overflow-y-auto p-4">
              {notes.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <MessageCircle className="w-8 h-8 mb-1 opacity-60" />
                  <p className="text-sm">Chua co ghi chu nao</p>
                  <p className="text-xs">Gui tin nhan de bat dau ghi chu ve khach hang</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {notes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <p className="text-sm text-slate-700">{n.text}</p>
                      {n.imageUrl && (
                        <img
                          src={n.imageUrl}
                          alt={n.text}
                          className="mt-2 max-h-40 rounded-lg border border-slate-200 object-contain bg-white"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-3 border-t border-slate-100 flex items-center gap-2">
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addNote();
                }}
                placeholder="Nhap ghi chu ve khach hang..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button
                type="button"
                onClick={addNote}
                className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700"
                aria-label="Gui ghi chu"
              >
                <Send className="w-4 h-4" />
              </button>
              <label className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <input
                  key={imageInputKey}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAddImage}
                />
              </label>
            </div>
          </div>
        </section>
      </main>
      {toast && (
        <div className="fixed right-4 bottom-4 z-50 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
