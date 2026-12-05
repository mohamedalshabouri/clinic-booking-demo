import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import { supabase } from "../lib/supabase";
import type { Doctor, DoctorSchedule } from "../types/database";

const dayLabels: Record<number, string> = {
  0: "الأحد",
  1: "الاثنين",
  2: "الثلاثاء",
  3: "الأربعاء",
  4: "الخميس",
  5: "الجمعة",
  6: "السبت",
};

type DoctorForm = {
  name: string;
  specialty: string;
  phone: string;
};

type ScheduleForm = {
  doctorId: string;
  weekday: string;
  startTime: string;
  endTime: string;
  slotDuration: string;
};

const initialDoctorForm: DoctorForm = {
  name: "",
  specialty: "",
  phone: "",
};

const initialScheduleForm: ScheduleForm = {
  doctorId: "",
  weekday: "0",
  startTime: "17:00",
  endTime: "21:00",
  slotDuration: "30",
};

function formatTime(time: string) {
  const [hoursString, minutes] = time.split(":");
  const hours = Number(hoursString);
  const period = hours >= 12 ? "م" : "ص";
  const displayHours = hours % 12 || 12;

  return `${displayHours}:${minutes} ${period}`;
}

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>([]);

  const [doctorForm, setDoctorForm] = useState<DoctorForm>(initialDoctorForm);

  const [scheduleForm, setScheduleForm] =
    useState<ScheduleForm>(initialScheduleForm);

  const [editingDoctorId, setEditingDoctorId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [submittingDoctor, setSubmittingDoctor] = useState(false);
  const [submittingSchedule, setSubmittingSchedule] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const schedulesByDoctor = useMemo(() => {
    return schedules.reduce<Record<string, DoctorSchedule[]>>(
      (groups, schedule) => {
        if (!groups[schedule.doctor_id]) {
          groups[schedule.doctor_id] = [];
        }

        groups[schedule.doctor_id].push(schedule);
        return groups;
      },
      {},
    );
  }, [schedules]);

  const loadData = async () => {
    setLoading(true);
    setErrorMessage("");

    const [doctorsResult, schedulesResult] = await Promise.all([
      supabase
        .from("doctors")
        .select("*")
        .order("created_at", { ascending: true }),

      supabase
        .from("doctor_schedules")
        .select("*")
        .order("weekday", { ascending: true })
        .order("start_time", { ascending: true }),
    ]);

    if (doctorsResult.error || schedulesResult.error) {
      console.error(doctorsResult.error ?? schedulesResult.error);

      setErrorMessage("تعذر تحميل بيانات الأطباء وجداول العمل.");

      setLoading(false);
      return;
    }

    setDoctors((doctorsResult.data as Doctor[]) ?? []);

    setSchedules((schedulesResult.data as DoctorSchedule[]) ?? []);

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const showSuccess = (message: string) => {
    setSuccessMessage(message);

    window.setTimeout(() => {
      setSuccessMessage("");
    }, 3500);
  };

  const resetDoctorForm = () => {
    setDoctorForm(initialDoctorForm);
    setEditingDoctorId(null);
  };

  const handleDoctorSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSubmittingDoctor(true);
    setErrorMessage("");
    setSuccessMessage("");

    const values = {
      name: doctorForm.name.trim(),
      specialty: doctorForm.specialty.trim(),
      phone: doctorForm.phone.trim() || null,
    };

    if (editingDoctorId) {
      const { error } = await supabase
        .from("doctors")
        .update(values)
        .eq("id", editingDoctorId);

      if (error) {
        console.error(error);
        setErrorMessage("تعذر تعديل بيانات الطبيب.");
        setSubmittingDoctor(false);
        return;
      }

      showSuccess("تم تعديل بيانات الطبيب.");
    } else {
      const { error } = await supabase.from("doctors").insert(values);

      if (error) {
        console.error(error);
        setErrorMessage("تعذر إضافة الطبيب.");
        setSubmittingDoctor(false);
        return;
      }

      showSuccess("تمت إضافة الطبيب بنجاح.");
    }

    resetDoctorForm();
    setSubmittingDoctor(false);
    await loadData();
  };

  const startEditingDoctor = (doctor: Doctor) => {
    setEditingDoctorId(doctor.id);

    setDoctorForm({
      name: doctor.name,
      specialty: doctor.specialty,
      phone: doctor.phone ?? "",
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const toggleDoctorStatus = async (doctor: Doctor) => {
    const nextStatus = !doctor.is_active;

    const confirmed = window.confirm(
      nextStatus
        ? `هل تريد تفعيل الحجز مع ${doctor.name}؟`
        : `هل تريد إيقاف الحجز مع ${doctor.name}؟`,
    );

    if (!confirmed) return;

    setUpdatingId(doctor.id);
    setErrorMessage("");

    const { error } = await supabase
      .from("doctors")
      .update({
        is_active: nextStatus,
      })
      .eq("id", doctor.id);

    if (error) {
      console.error(error);
      setErrorMessage("تعذر تغيير حالة الطبيب.");
      setUpdatingId(null);
      return;
    }

    setDoctors((current) =>
      current.map((item) =>
        item.id === doctor.id
          ? {
              ...item,
              is_active: nextStatus,
            }
          : item,
      ),
    );

    setUpdatingId(null);

    showSuccess(nextStatus ? "تم تفعيل الطبيب." : "تم إيقاف الحجز مع الطبيب.");
  };

  const handleScheduleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (scheduleForm.startTime >= scheduleForm.endTime) {
      setErrorMessage("وقت نهاية العمل يجب أن يكون بعد وقت البداية.");
      return;
    }

    setSubmittingSchedule(true);
    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase.from("doctor_schedules").insert({
      doctor_id: scheduleForm.doctorId,
      weekday: Number(scheduleForm.weekday),
      start_time: scheduleForm.startTime,
      end_time: scheduleForm.endTime,
      slot_duration: Number(scheduleForm.slotDuration),
      is_active: true,
    });

    if (error) {
      console.error(error);

      if (error.message.includes("SCHEDULE_OVERLAP")) {
        setErrorMessage(
          "الفترة الجديدة متداخلة مع فترة عمل موجودة للطبيب في اليوم نفسه.",
        );
      } else if (error.message.includes("unique_doctor_schedule")) {
        setErrorMessage("جدول العمل نفسه مضاف بالفعل.");
      } else {
        setErrorMessage("تعذر إضافة جدول العمل.");
      }

      setSubmittingSchedule(false);
      return;
    }

    setScheduleForm((current) => ({
      ...initialScheduleForm,
      doctorId: current.doctorId,
    }));

    setSubmittingSchedule(false);
    showSuccess("تمت إضافة فترة العمل.");
    await loadData();
  };

  const toggleScheduleStatus = async (schedule: DoctorSchedule) => {
    const nextStatus = !schedule.is_active;

    setUpdatingId(schedule.id);
    setErrorMessage("");

    const { error } = await supabase
      .from("doctor_schedules")
      .update({
        is_active: nextStatus,
      })
      .eq("id", schedule.id);

    if (error) {
      console.error(error);

      if (error.message.includes("SCHEDULE_OVERLAP")) {
        setErrorMessage("لا يمكن تفعيل هذه الفترة لأنها متداخلة مع فترة أخرى.");
      } else {
        setErrorMessage("تعذر تغيير حالة فترة العمل.");
      }

      setUpdatingId(null);
      return;
    }

    setSchedules((current) =>
      current.map((item) =>
        item.id === schedule.id
          ? {
              ...item,
              is_active: nextStatus,
            }
          : item,
      ),
    );

    setUpdatingId(null);

    showSuccess(nextStatus ? "تم تفعيل فترة العمل." : "تم إيقاف فترة العمل.");
  };

  const deleteSchedule = async (schedule: DoctorSchedule) => {
    const confirmed = window.confirm(
      `هل تريد حذف فترة يوم ${dayLabels[schedule.weekday]}؟`,
    );

    if (!confirmed) return;

    setUpdatingId(schedule.id);
    setErrorMessage("");

    const { error } = await supabase
      .from("doctor_schedules")
      .delete()
      .eq("id", schedule.id);

    if (error) {
      console.error(error);
      setErrorMessage("تعذر حذف فترة العمل.");
      setUpdatingId(null);
      return;
    }

    setSchedules((current) =>
      current.filter((item) => item.id !== schedule.id),
    );

    setUpdatingId(null);
    showSuccess("تم حذف فترة العمل.");
  };

  return (
    <main dir="rtl" className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              to="/admin"
              className="text-sm font-semibold text-blue-700 hover:text-blue-800"
            >
              ← العودة إلى لوحة الإدارة
            </Link>

            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              الأطباء وجداول العمل
            </h1>

            <p className="mt-1 text-slate-500">
              إضافة الأطباء وتحديد الأيام والمواعيد المتاحة للحجز.
            </p>
          </div>

          <LogoutButton />
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-rose-100 p-4 font-semibold text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="mb-6 rounded-2xl bg-emerald-100 p-4 font-semibold text-emerald-700"
          >
            {successMessage}
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-2">
          <DoctorFormSection
            form={doctorForm}
            editing={editingDoctorId !== null}
            submitting={submittingDoctor}
            onChange={setDoctorForm}
            onSubmit={handleDoctorSubmit}
            onCancel={resetDoctorForm}
          />

          <ScheduleFormSection
            doctors={doctors.filter((doctor) => doctor.is_active)}
            form={scheduleForm}
            submitting={submittingSchedule}
            onChange={setScheduleForm}
            onSubmit={handleScheduleSubmit}
          />
        </div>

        <section className="mt-8">
          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                قائمة الأطباء
              </h2>

              <p className="mt-1 text-slate-500">
                يوجد {doctors.length} طبيبًا في النظام.
              </p>
            </div>

            <button
              type="button"
              onClick={loadData}
              className="rounded-xl bg-white px-4 py-2 font-semibold text-blue-700 shadow-sm hover:bg-blue-50"
            >
              تحديث البيانات
            </button>
          </div>

          {loading ? (
            <LoadingState />
          ) : doctors.length === 0 ? (
            <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
              <h3 className="text-xl font-bold text-slate-900">
                لا يوجد أطباء
              </h3>

              <p className="mt-2 text-slate-500">
                أضف أول طبيب من النموذج الموجود بالأعلى.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {doctors.map((doctor) => (
                <DoctorCard
                  key={doctor.id}
                  doctor={doctor}
                  schedules={schedulesByDoctor[doctor.id] ?? []}
                  updatingId={updatingId}
                  onEdit={startEditingDoctor}
                  onToggleDoctor={toggleDoctorStatus}
                  onToggleSchedule={toggleScheduleStatus}
                  onDeleteSchedule={deleteSchedule}
                />
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

type DoctorFormSectionProps = {
  form: DoctorForm;
  editing: boolean;
  submitting: boolean;
  onChange: (form: DoctorForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
};

function DoctorFormSection({
  form,
  editing,
  submitting,
  onChange,
  onSubmit,
  onCancel,
}: DoctorFormSectionProps) {
  return (
    <form onSubmit={onSubmit} className="rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">
        {editing ? "تعديل بيانات الطبيب" : "إضافة طبيب"}
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        أدخل اسم الطبيب وتخصصه ورقم التواصل.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-2 block font-semibold text-slate-700">
            اسم الطبيب
          </span>

          <input
            required
            type="text"
            minLength={3}
            maxLength={100}
            value={form.name}
            onChange={(event) =>
              onChange({
                ...form,
                name: event.target.value,
              })
            }
            placeholder="مثال: د. أحمد محمد"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>

        <label className="block">
          <span className="mb-2 block font-semibold text-slate-700">
            التخصص
          </span>

          <input
            required
            type="text"
            minLength={2}
            maxLength={100}
            value={form.specialty}
            onChange={(event) =>
              onChange({
                ...form,
                specialty: event.target.value,
              })
            }
            placeholder="مثال: باطنة"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>

        <label className="block">
          <span className="mb-2 block font-semibold text-slate-700">
            رقم الهاتف
          </span>

          <input
            type="tel"
            inputMode="numeric"
            dir="ltr"
            value={form.phone}
            onChange={(event) =>
              onChange({
                ...form,
                phone: event.target.value,
              })
            }
            placeholder="01xxxxxxxxx"
            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-left outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
        >
          {submitting
            ? "جارٍ الحفظ..."
            : editing
              ? "حفظ التعديلات"
              : "إضافة الطبيب"}
        </button>

        {editing && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl bg-slate-100 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-200"
          >
            إلغاء التعديل
          </button>
        )}
      </div>
    </form>
  );
}

type ScheduleFormSectionProps = {
  doctors: Doctor[];
  form: ScheduleForm;
  submitting: boolean;
  onChange: (form: ScheduleForm) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

function ScheduleFormSection({
  doctors,
  form,
  submitting,
  onChange,
  onSubmit,
}: ScheduleFormSectionProps) {
  return (
    <form onSubmit={onSubmit} className="rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">إضافة فترة عمل</h2>

      <p className="mt-1 text-sm text-slate-500">
        حدد الطبيب واليوم وساعات العمل ومدة الموعد.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-2 block font-semibold text-slate-700">
            الطبيب
          </span>

          <select
            required
            value={form.doctorId}
            onChange={(event) =>
              onChange({
                ...form,
                doctorId: event.target.value,
              })
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          >
            <option value="">اختر الطبيب</option>

            {doctors.map((doctor) => (
              <option key={doctor.id} value={doctor.id}>
                {doctor.name} - {doctor.specialty}
              </option>
            ))}
          </select>

          {doctors.length === 0 && (
            <p className="mt-2 text-sm text-amber-700">
              أضف طبيبًا نشطًا أولًا.
            </p>
          )}
        </label>

        <label className="block">
          <span className="mb-2 block font-semibold text-slate-700">اليوم</span>

          <select
            required
            value={form.weekday}
            onChange={(event) =>
              onChange({
                ...form,
                weekday: event.target.value,
              })
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          >
            {Object.entries(dayLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-2 block font-semibold text-slate-700">
            مدة الموعد
          </span>

          <select
            required
            value={form.slotDuration}
            onChange={(event) =>
              onChange({
                ...form,
                slotDuration: event.target.value,
              })
            }
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          >
            <option value="15">15 دقيقة</option>
            <option value="20">20 دقيقة</option>
            <option value="30">30 دقيقة</option>
            <option value="45">45 دقيقة</option>
            <option value="60">60 دقيقة</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-2 block font-semibold text-slate-700">
            بداية العمل
          </span>

          <input
            required
            type="time"
            value={form.startTime}
            onChange={(event) =>
              onChange({
                ...form,
                startTime: event.target.value,
              })
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>

        <label className="block">
          <span className="mb-2 block font-semibold text-slate-700">
            نهاية العمل
          </span>

          <input
            required
            type="time"
            value={form.endTime}
            onChange={(event) =>
              onChange({
                ...form,
                endTime: event.target.value,
              })
            }
            className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
          />
        </label>
      </div>

      <button
        type="submit"
        disabled={submitting || doctors.length === 0}
        className="mt-6 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
      >
        {submitting ? "جارٍ إضافة الفترة..." : "إضافة فترة العمل"}
      </button>
    </form>
  );
}

type DoctorCardProps = {
  doctor: Doctor;
  schedules: DoctorSchedule[];
  updatingId: string | null;
  onEdit: (doctor: Doctor) => void;
  onToggleDoctor: (doctor: Doctor) => void;
  onToggleSchedule: (schedule: DoctorSchedule) => void;
  onDeleteSchedule: (schedule: DoctorSchedule) => void;
};

function DoctorCard({
  doctor,
  schedules,
  updatingId,
  onEdit,
  onToggleDoctor,
  onToggleSchedule,
  onDeleteSchedule,
}: DoctorCardProps) {
  return (
    <article
      className={`rounded-3xl bg-white p-6 shadow-sm ${
        doctor.is_active ? "" : "opacity-75"
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 font-bold text-blue-700">
            د
          </div>

          <div>
            <h3 className="text-xl font-bold text-slate-900">{doctor.name}</h3>

            <p className="mt-1 font-semibold text-blue-700">
              {doctor.specialty}
            </p>

            {doctor.phone && (
              <a
                href={`tel:${doctor.phone}`}
                dir="ltr"
                className="mt-2 inline-block text-sm text-slate-500 hover:text-blue-700"
              >
                {doctor.phone}
              </a>
            )}
          </div>
        </div>

        <span
          className={`self-start rounded-full px-3 py-1 text-sm font-bold ${
            doctor.is_active
              ? "bg-emerald-100 text-emerald-700"
              : "bg-slate-200 text-slate-600"
          }`}
        >
          {doctor.is_active ? "نشط" : "متوقف"}
        </span>
      </div>

      <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-100 pb-5">
        <button
          type="button"
          onClick={() => onEdit(doctor)}
          className="rounded-xl bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 hover:bg-blue-100"
        >
          تعديل البيانات
        </button>

        <button
          type="button"
          disabled={updatingId === doctor.id}
          onClick={() => onToggleDoctor(doctor)}
          className={`rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-50 ${
            doctor.is_active
              ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
              : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          }`}
        >
          {doctor.is_active ? "إيقاف الحجز" : "تفعيل الطبيب"}
        </button>
      </div>

      <div className="mt-5">
        <h4 className="font-bold text-slate-900">جدول العمل</h4>

        {schedules.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-700">
            لم تتم إضافة فترات عمل لهذا الطبيب.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {schedules.map((schedule) => (
              <div
                key={schedule.id}
                className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <strong className="text-slate-900">
                    {dayLabels[schedule.weekday]}
                  </strong>

                  <p className="mt-1 text-sm text-slate-600">
                    {formatTime(schedule.start_time)} إلى{" "}
                    {formatTime(schedule.end_time)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    مدة الموعد: {schedule.slot_duration} دقيقة
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={updatingId === schedule.id}
                    onClick={() => onToggleSchedule(schedule)}
                    className={`rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 ${
                      schedule.is_active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {schedule.is_active ? "الفترة نشطة" : "الفترة متوقفة"}
                  </button>

                  <button
                    type="button"
                    disabled={updatingId === schedule.id}
                    onClick={() => onDeleteSchedule(schedule)}
                    className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function LoadingState() {
  return (
    <div className="rounded-3xl bg-white p-12 text-center shadow-sm">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />

      <p className="mt-4 text-slate-500">جارٍ تحميل بيانات الأطباء...</p>
    </div>
  );
}
