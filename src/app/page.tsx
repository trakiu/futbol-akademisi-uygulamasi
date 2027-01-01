"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type GroupItem = {
  id: string;
  name: string;
  monthly_fee: number;
};

type StudentItem = {
  id: string;
  group_id: string | null;
  full_name: string;
  parent_phone: string | null;
  monthly_fee: number;
  status: string;
};

type DueItem = {
  id: string;
  student_id: string;
  period_year: number;
  period_month: number;
  due_date: string;
  amount_due: number;
  amount_paid: number;
  status: string;
  students?: {
    full_name: string;
    parent_phone: string | null;
    group_id: string | null;
  } | null;
};

export default function AkademiPage() {
  const [activeTab, setActiveTab] = useState<"attendance" | "dues" | "students">("attendance");
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [dues, setDues] = useState<DueItem[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [attendanceDate, setAttendanceDate] = useState<string>("");
  const [attendanceMap, setAttendanceMap] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>("");

  // Yeni grup formu
  const [groupName, setGroupName] = useState("");
  const [groupFee, setGroupFee] = useState("1500");

  // Yeni öğrenci formu
  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [studentFee, setStudentFee] = useState("1500");
  const [studentGroupId, setStudentGroupId] = useState("");

  // Öğrenci düzenleme durumu
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editFee, setEditFee] = useState("1500");
  const [editGroupId, setEditGroupId] = useState("");

  // Kısmi ödeme için her aidat satırının girilen tutarı
  const [partialInputs, setPartialInputs] = useState<Record<string, string>>({});

  // Dönem seçimi (aidat için)
  const [periodYear, setPeriodYear] = useState<number>(2027);
  const [periodMonth, setPeriodMonth] = useState<number>(1);

  useEffect(() => {
    const today = new Date();
    setAttendanceDate(today.toISOString().slice(0, 10));
    setPeriodYear(today.getFullYear());
    setPeriodMonth(today.getMonth() + 1);
  }, []);

  async function loadAllData() {
    const [{ data: groupData }, { data: studentData }] = await Promise.all([
      supabase.from("groups").select("id, name, monthly_fee").order("name"),
      supabase
        .from("students")
        .select("id, group_id, full_name, parent_phone, monthly_fee, status")
        .order("full_name"),
    ]);

    const loadedGroups = groupData ?? [];
    const loadedStudents = studentData ?? [];

    setGroups(loadedGroups);
    setStudents(loadedStudents);

    if (!selectedGroupId && loadedGroups.length > 0) {
      setSelectedGroupId(loadedGroups[0].id);
    }
    if (!studentGroupId && loadedGroups.length > 0) {
      setStudentGroupId(loadedGroups[0].id);
    }
  }

  async function loadAttendances() {
    if (!attendanceDate) return;
    const { data } = await supabase
      .from("attendances")
      .select("student_id, status")
      .eq("attendance_date", attendanceDate);

    const map: Record<string, string> = {};
    (data ?? []).forEach((row) => {
      map[row.student_id] = row.status;
    });
    setAttendanceMap(map);
  }

  async function loadDues() {
    if (!periodYear || !periodMonth) return;
    const { data } = await supabase
      .from("dues")
      .select("*, students(full_name, parent_phone, group_id)")
      .eq("period_year", periodYear)
      .eq("period_month", periodMonth)
      .order("created_at", { ascending: false });

    setDues((data as DueItem[]) ?? []);
  }

  useEffect(() => {
    loadAllData();
  }, []);

  useEffect(() => {
    loadAttendances();
  }, [attendanceDate]);

  useEffect(() => {
    loadDues();
  }, [periodYear, periodMonth]);

  async function handleAddGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) return;

    const feeNum = Number(groupFee) || 0;
    const { data, error } = await supabase
      .from("groups")
      .insert({ name: groupName.trim(), monthly_fee: feeNum })
      .select()
      .single();

    if (error) {
      setMessage("Grup eklenirken hata oluştu: " + error.message);
      return;
    }

    setGroupName("");
    setMessage("Grup eklendi.");
    await loadAllData();
    if (data?.id) {
      setSelectedGroupId(data.id);
      setStudentGroupId(data.id);
    }
  }

  async function handleAddStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!studentName.trim()) return;

    const feeNum = Number(studentFee) || 0;
    const { error } = await supabase.from("students").insert({
      full_name: studentName.trim(),
      parent_phone: studentPhone.trim() || null,
      monthly_fee: feeNum,
      group_id: studentGroupId || null,
      status: "active",
    });

    if (error) {
      setMessage("Öğrenci eklenirken hata oluştu: " + error.message);
      return;
    }

    setStudentName("");
    setStudentPhone("");
    setMessage("Öğrenci kaydı oluşturuldu.");
    await loadAllData();
  }

  function startEditStudent(st: StudentItem) {
    setEditingStudentId(st.id);
    setEditName(st.full_name);
    setEditPhone(st.parent_phone ?? "");
    setEditFee(String(st.monthly_fee ?? 0));
    setEditGroupId(st.group_id ?? "");
  }

  async function handleSaveEditStudent(studentId: string) {
    if (!editName.trim()) {
      setMessage("Öğrenci adı boş bırakılamaz.");
      return;
    }

    const feeNum = Math.max(Number(editFee) || 0, 0);
    const { error } = await supabase
      .from("students")
      .update({
        full_name: editName.trim(),
        parent_phone: editPhone.trim() || null,
        monthly_fee: feeNum,
        group_id: editGroupId || null,
      })
      .eq("id", studentId);

    if (error) {
      setMessage("Öğrenci güncellenemedi: " + error.message);
      return;
    }

    setEditingStudentId(null);
    setMessage("Öğrenci bilgileri güncellendi.");
    await loadAllData();
    await loadDues();
  }

  async function handleDeleteStudent(st: StudentItem) {
    const confirmed = window.confirm(
      `${st.full_name} adlı öğrenciyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`
    );
    if (!confirmed) return;

    const { error } = await supabase.from("students").delete().eq("id", st.id);

    if (error) {
      setMessage("Öğrenci silinemedi: " + error.message);
      return;
    }

    if (editingStudentId === st.id) {
      setEditingStudentId(null);
    }

    setMessage(`${st.full_name} silindi.`);
    await loadAllData();
    await loadDues();
  }

  async function handleMarkAttendance(
    student: StudentItem,
    status: "present" | "absent" | "excused" | "injured"
  ) {
    const targetDate = attendanceDate || new Date().toISOString().slice(0, 10);
    const { error } = await supabase.from("attendances").upsert(
      {
        student_id: student.id,
        group_id: student.group_id,
        attendance_date: targetDate,
        status,
      },
      { onConflict: "student_id,attendance_date" }
    );

    if (error) {
      setMessage("Yoklama kaydedilemedi: " + error.message);
      return;
    }

    setAttendanceMap((prev) => ({ ...prev, [student.id]: status }));
    setMessage(`${student.full_name} için yoklama güncellendi.`);
  }

  async function handleGenerateMonthlyDues() {
    const activeStudents = students.filter((s) => s.status === "active");
    if (activeStudents.length === 0) {
      setMessage("Aidat açılacak aktif öğrenci bulunamadı.");
      return;
    }

    const dueDateStr = `${periodYear}-${String(periodMonth).padStart(2, "0")}-15`;
    const rows = activeStudents.map((s) => ({
      student_id: s.id,
      period_year: periodYear,
      period_month: periodMonth,
      due_date: dueDateStr,
      amount_due: s.monthly_fee,
      amount_paid: 0,
      status: "pending",
    }));

    const { error } = await supabase.from("dues").upsert(rows, {
      onConflict: "student_id,period_year,period_month",
      ignoreDuplicates: true,
    });

    if (error) {
      setMessage("Aidatlar oluşturulurken hata: " + error.message);
      return;
    }

    setMessage(`${periodMonth}/${periodYear} dönemi aidat kayıtları oluşturuldu.`);
    await loadDues();
  }

  async function handlePartialPayment(due: DueItem) {
    const rawValue = partialInputs[due.id] ?? "";
    const addAmount = Number(rawValue);
    const remaining = Math.max(Number(due.amount_due) - Number(due.amount_paid), 0);

    if (!rawValue || Number.isNaN(addAmount) || addAmount <= 0) {
      setMessage("Lütfen 0'dan büyük bir ödeme tutarı girin.");
      return;
    }

    if (addAmount > remaining) {
      setMessage(`Girilen tutar kalan borçtan (${remaining.toLocaleString("tr-TR")} TL) fazla olamaz.`);
      return;
    }

    const newPaid = Number(due.amount_paid) + addAmount;
    const isNowPaid = newPaid >= Number(due.amount_due);

    const { error } = await supabase
      .from("dues")
      .update({
        amount_paid: newPaid,
        status: isNowPaid ? "paid" : "pending",
        paid_at: isNowPaid ? new Date().toISOString() : null,
      })
      .eq("id", due.id);

    if (error) {
      setMessage("Kısmi ödeme kaydedilemedi: " + error.message);
      return;
    }

    setPartialInputs((prev) => ({ ...prev, [due.id]: "" }));
    setMessage(
      `${addAmount.toLocaleString("tr-TR")} TL ödeme alındı. ${
        isNowPaid ? "Aidat tamamlandı." : "Kalan borç güncellendi."
      }`
    );
    await loadDues();
  }

  async function handleMarkFullPaid(due: DueItem) {
    const { error } = await supabase
      .from("dues")
      .update({
        amount_paid: due.amount_due,
        status: "paid",
        paid_at: new Date().toISOString(),
      })
      .eq("id", due.id);

    if (error) {
      setMessage("Ödeme güncellenemedi: " + error.message);
      return;
    }

    setPartialInputs((prev) => ({ ...prev, [due.id]: "" }));
    setMessage("Aidat tamamen ödendi olarak işaretlendi.");
    await loadDues();
  }

  const filteredStudents = selectedGroupId
    ? students.filter((s) => s.group_id === selectedGroupId)
    : students;

  const totalExpected = dues.reduce((acc, d) => acc + Number(d.amount_due || 0), 0);
  const totalCollected = dues.reduce((acc, d) => acc + Number(d.amount_paid || 0), 0);
  const totalRemaining = Math.max(totalExpected - totalCollected, 0);

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-emerald-700">
              Futbol Akademisi — Yoklama &amp; Aidat
            </h1>
            <p className="text-sm text-slate-500">
              Grup yoklamalarını alın, sporcu ekleyin ve aylık aidatları takip edin.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setActiveTab("attendance")}
              className={`px-4 py-2 rounded-xl text-sm font-medium ${
                activeTab === "attendance"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Yoklama
            </button>
            <button
              onClick={() => setActiveTab("dues")}
              className={`px-4 py-2 rounded-xl text-sm font-medium ${
                activeTab === "dues"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Aidatlar
            </button>
            <button
              onClick={() => setActiveTab("students")}
              className={`px-4 py-2 rounded-xl text-sm font-medium ${
                activeTab === "students"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Gruplar &amp; Öğrenciler
            </button>
          </div>
        </header>

        {message && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-sm">
            {message}
          </div>
        )}

        {activeTab === "attendance" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 justify-between">
              <div className="flex flex-wrap gap-3 items-center">
                <label className="text-sm font-medium">Grup:</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                >
                  <option value="">Tüm Gruplar</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>

                <label className="text-sm font-medium">Tarih:</label>
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="border border-slate-300 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Bu grupta henüz öğrenci yok. &ldquo;Gruplar &amp; Öğrenciler&rdquo; sekmesinden ekleyebilirsiniz.
                </p>
              ) : (
                filteredStudents.map((st) => {
                  const currentStatus = attendanceMap[st.id];
                  return (
                    <div
                      key={st.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold">{st.full_name}</div>
                        <div className="text-xs text-slate-500">
                          Veli Tel: {st.parent_phone || "Belirtilmemiş"}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => handleMarkAttendance(st, "present")}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            currentStatus === "present"
                              ? "bg-emerald-600 text-white"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          }`}
                        >
                          Geldi
                        </button>
                        <button
                          onClick={() => handleMarkAttendance(st, "absent")}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            currentStatus === "absent"
                              ? "bg-rose-600 text-white"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          Gelmedi
                        </button>
                        <button
                          onClick={() => handleMarkAttendance(st, "excused")}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            currentStatus === "excused"
                              ? "bg-amber-500 text-white"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          İzinli
                        </button>
                        <button
                          onClick={() => handleMarkAttendance(st, "injured")}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                            currentStatus === "injured"
                              ? "bg-sky-600 text-white"
                              : "bg-sky-50 text-sky-700 border border-sky-200"
                          }`}
                        >
                          Sakat
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {activeTab === "dues" && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-xs text-slate-500">Beklenen Aidat</div>
                <div className="text-xl font-bold text-slate-900 mt-1">
                  {totalExpected.toLocaleString("tr-TR")} TL
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-xs text-slate-500">Tahsil Edilen</div>
                <div className="text-xl font-bold text-emerald-600 mt-1">
                  {totalCollected.toLocaleString("tr-TR")} TL
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-slate-200">
                <div className="text-xs text-slate-500">Kalan Alacak</div>
                <div className="text-xl font-bold text-rose-600 mt-1">
                  {totalRemaining.toLocaleString("tr-TR")} TL
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <select
                    value={periodMonth}
                    onChange={(e) => setPeriodMonth(Number(e.target.value))}
                    className="border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                      <option key={m} value={m}>
                        {m}. Ay
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={periodYear}
                    onChange={(e) => setPeriodYear(Number(e.target.value))}
                    className="border border-slate-300 rounded-xl px-3 py-2 text-sm w-24"
                  />
                </div>

                <button
                  onClick={handleGenerateMonthlyDues}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-medium"
                >
                  Bu Ayın Aidatlarını Oluştur
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {dues.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    Bu dönem için aidat kaydı yok. Yukarıdaki butona basarak oluşturabilirsiniz.
                  </p>
                ) : (
                  dues.map((d) => {
                    const remaining = Math.max(Number(d.amount_due) - Number(d.amount_paid), 0);
                    const isPartial = Number(d.amount_paid) > 0 && remaining > 0;
                    return (
                      <div
                        key={d.id}
                        className="py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold">
                            {d.students?.full_name || "Öğrenci"}
                          </div>
                          <div className="text-xs text-slate-500">
                            Borç: {Number(d.amount_due).toLocaleString("tr-TR")} TL • Ödenen:{" "}
                            {Number(d.amount_paid).toLocaleString("tr-TR")} TL • Kalan:{" "}
                            <span className="font-semibold text-slate-700">
                              {remaining.toLocaleString("tr-TR")} TL
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                              d.status === "paid"
                                ? "bg-emerald-100 text-emerald-700"
                                : isPartial
                                  ? "bg-sky-100 text-sky-800"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {d.status === "paid"
                              ? "Ödendi"
                              : isPartial
                                ? "Kısmi Ödendi"
                                : "Bekliyor"}
                          </span>

                          {remaining > 0 && (
                            <>
                              <input
                                type="number"
                                min={1}
                                max={remaining}
                                placeholder="Tutar (TL)"
                                value={partialInputs[d.id] ?? ""}
                                onChange={(e) =>
                                  setPartialInputs((prev) => ({
                                    ...prev,
                                    [d.id]: e.target.value,
                                  }))
                                }
                                className="w-28 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                              />
                              <button
                                onClick={() => handlePartialPayment(d)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium"
                              >
                                Kısmi Ödeme Al
                              </button>
                              <button
                                onClick={() => handleMarkFullPaid(d)}
                                className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-medium"
                              >
                                Tamamını Öde
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === "students" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <form
                onSubmit={handleAddGroup}
                className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3"
              >
                <h2 className="font-bold text-lg">Yeni Yaş / Antrenman Grubu</h2>
                <div>
                  <label className="block text-xs font-medium mb-1">Grup Adı</label>
                  <input
                    type="text"
                    placeholder="Örn: U10"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Varsayılan Aylık Aidat (TL)</label>
                  <input
                    type="number"
                    value={groupFee}
                    onChange={(e) => setGroupFee(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-xl text-sm font-medium"
                >
                  Grubu Kaydet
                </button>

                <div className="pt-3 border-t border-slate-100 space-y-1">
                  <div className="text-xs font-semibold text-slate-500">Mevcut Gruplar</div>
                  {groups.map((g) => (
                    <div key={g.id} className="text-sm flex justify-between py-1">
                      <span>{g.name}</span>
                      <span className="text-slate-500">
                        {Number(g.monthly_fee).toLocaleString("tr-TR")} TL
                      </span>
                    </div>
                  ))}
                </div>
              </form>

              <form
                onSubmit={handleAddStudent}
                className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-3"
              >
                <h2 className="font-bold text-lg">Yeni Sporcu Kaydı</h2>
                <div>
                  <label className="block text-xs font-medium mb-1">Ad Soyad</label>
                  <input
                    type="text"
                    placeholder="Örn: Ali Yılmaz"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Veli Telefonu</label>
                  <input
                    type="text"
                    placeholder="05xx xxx xx xx"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Grup</label>
                  <select
                    value={studentGroupId}
                    onChange={(e) => setStudentGroupId(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm bg-white"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Aylık Aidat (TL)</label>
                  <input
                    type="number"
                    value={studentFee}
                    onChange={(e) => setStudentFee(e.target.value)}
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2 rounded-xl text-sm font-medium"
                >
                  Öğrenciyi Kaydet
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200 space-y-4">
              <h2 className="font-bold text-lg">Kayıtlı Sporcular ({students.length})</h2>
              <div className="divide-y divide-slate-100">
                {students.length === 0 ? (
                  <p className="py-4 text-sm text-slate-500">Henüz kayıtlı sporcu yok.</p>
                ) : (
                  students.map((st) => {
                    const grpName =
                      groups.find((g) => g.id === st.group_id)?.name || "Grupsuz";
                    const isEditing = editingStudentId === st.id;

                    return (
                      <div key={st.id} className="py-3">
                        {isEditing ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-center">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="Ad Soyad"
                              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                            />
                            <input
                              type="text"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              placeholder="Veli Tel"
                              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                            />
                            <select
                              value={editGroupId}
                              onChange={(e) => setEditGroupId(e.target.value)}
                              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm bg-white"
                            >
                              <option value="">Grupsuz</option>
                              {groups.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              value={editFee}
                              onChange={(e) => setEditFee(e.target.value)}
                              placeholder="Aidat TL"
                              className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-sm"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveEditStudent(st.id)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium"
                              >
                                Kaydet
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingStudentId(null)}
                                className="bg-slate-200 hover:bg-slate-300 text-slate-800 px-3 py-1.5 rounded-lg text-xs font-medium"
                              >
                                Vazgeç
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div>
                              <div className="font-semibold">{st.full_name}</div>
                              <div className="text-xs text-slate-500">
                                Grup: {grpName} • Veli Tel: {st.parent_phone || "Belirtilmemiş"} •
                                Aidat: {Number(st.monthly_fee).toLocaleString("tr-TR")} TL
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => startEditStudent(st)}
                                className="bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-3 py-1.5 rounded-lg text-xs font-medium"
                              >
                                Düzenle
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(st)}
                                className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-1.5 rounded-lg text-xs font-medium"
                              >
                                Sil
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}