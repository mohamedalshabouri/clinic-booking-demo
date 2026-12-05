import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import { supabase } from "../lib/supabase";
import type {
  Appointment,
  Doctor,
  DoctorSchedule,
} from "../types/database";

function getLocalDate(date = new Date()) {
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60 * 1000)
    .toISOString()
    .split("T")[0];
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("ar-EG", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00`));
}

function formatTime(time: string) {
  const [hoursString, minutes] = time.split(":");
  const hours = Number(hoursString);
  const period = hours >= 12 ? "م" : "ص";
  const formattedHours = hours % 12 || 12;

  return `${formattedHours}:${minutes} ${period}`;
}

export default function AdminDashboardPage() {
  const [appointments, setAppointments] = useState<Appointment[]>(
    [],
  );

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [schedules, setSchedules] = useState<DoctorSchedule[]>(
    [],
  );

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadDashboardData = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage("");

    const [
      appointmentsResult,
      doctorsResult,
      schedulesResult,
    ] = await Promise.all([
      supabase
        .from("appointments")
        .select(
          `
            *,
            doctors (
              name,
              specialty
            )
          `,
        )
        .order("appointment_date", { ascending: true })
        .order("appointment_time", { ascending: true }),

      supabase
        .from("doctors")
        .select("*")
        .order("created_at", { ascending: true }),

      supabase
        .from("doctor_schedules")
        .select("*"),
    ]);

    if (
      appointmentsResult.error ||
      doctorsResult.error ||
      schedulesResult.error
    ) {
      console.error(
        appointmentsResult.error ??
          doctorsResult.error ??
          schedulesResult.error,
      );

      setErrorMessage(
        "تعذر تحميل بيانات لوحة الإدارة. حاول مرة أخرى.",
      );

      setLoading(false);
      setRefreshing(false);
      return;
    }

    setAppointments(
      (appointmentsResult.data as Appointment[]) ?? [],
    );

    setDoctors((doctorsResult.data as Doctor[]) ?? []);

    setSchedules(
      (schedulesResult.data as DoctorSchedule[]) ?? [],
    );

    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const statistics = useMemo(() => {
    const today = getLocalDate();

    const activeAppointments = appointments.filter(
      (appointment) => appointment.status !== "cancelled",
    );

    return {
      today: activeAppointments.filter(
        (appointment) =>
          appointment.appointment_date === today,
      ).length,

      new: appointments.filter(
        (appointment) => appointment.status === "new",
      ).length,

      confirmed: appointments.filter(
        (appointment) =>
          appointment.status === "confirmed",
      ).length,

      completed: appointments.filter(
        (appointment) =>
          appointment.status === "completed",
      ).length,

      activeDoctors: doctors.filter(
        (doctor) => doctor.is_active,
      ).length,

      activeSchedules: schedules.filter(
        (schedule) => schedule.is_active,
      ).length,
    };
  }, [appointments, doctors, schedules]);

  const upcomingAppointments = useMemo(() => {
    const today = getLocalDate();

    return appointments
      .filter(
        (appointment) =>
          appointment.appointment_date >= today &&
          appointment.status !== "cancelled" &&
          appointment.status !== "completed",
      )
      .slice(0, 5);
  }, [appointments]);

  return (
    <main dir="rtl" className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-700">
              عيادة الشفاء
            </p>

            <h1 className="mt-1 text-3xl font-bold text-slate-900">
              لوحة الإدارة
            </h1>

            <p className="mt-1 text-slate-500">
              نظرة سريعة على الحجوزات والأطباء.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/"
              target="_blank"
              className="rounded-xl bg-blue-50 px-4 py-2 font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              فتح صفحة الحجز
            </Link>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadDashboardData(true)}
              className="rounded-xl bg-slate-100 px-4 py-2 font-semibold text-slate-700 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? "جارٍ التحديث..." : "تحديث"}
            </button>

            <LogoutButton />
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-8">
        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex flex-col gap-3 rounded-2xl bg-rose-100 p-4 text-rose-700 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="font-semibold">
              {errorMessage}
            </span>

            <button
              type="button"
              onClick={() => loadDashboardData()}
              className="rounded-xl bg-rose-700 px-4 py-2 font-bold text-white"
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {loading ? (
          <LoadingState />
        ) : (
          <>
            <section>
              <div className="mb-4">
                <h2 className="text-xl font-bold text-slate-900">
                  ملخص اليوم
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  الأرقام تتحدث تلقائيًا عند إضافة أو تعديل
                  الحجوزات.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <StatCard
                  label="حجوزات اليوم"
                  value={statistics.today}
                  color="violet"
                />

                <StatCard
                  label="طلبات جديدة"
                  value={statistics.new}
                  color="amber"
                />

                <StatCard
                  label="حجوزات مؤكدة"
                  value={statistics.confirmed}
                  color="blue"
                />

                <StatCard
                  label="حجوزات مكتملة"
                  value={statistics.completed}
                  color="emerald"
                />

                <StatCard
                  label="أطباء نشطون"
                  value={statistics.activeDoctors}
                  color="cyan"
                />

                <StatCard
                  label="فترات عمل نشطة"
                  value={statistics.activeSchedules}
                  color="slate"
                />
              </div>
            </section>

            <section className="mt-8 grid gap-6 lg:grid-cols-[1.45fr_0.55fr]">
              <UpcomingAppointments
                appointments={upcomingAppointments}
              />

              <QuickActions />
            </section>
          </>
        )}
      </section>
    </main>
  );
}

function UpcomingAppointments({
  appointments,
}: {
  appointments: Appointment[];
}) {
  return (
    <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
      <header className="flex flex-col gap-3 border-b border-slate-100 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            المواعيد القادمة
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            أقرب خمسة مواعيد غير ملغية.
          </p>
        </div>

        <Link
          to="/admin/appointments"
          className="self-start rounded-xl bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
        >
          عرض كل الحجوزات
        </Link>
      </header>

      {appointments.length === 0 ? (
        <div className="p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 font-bold text-slate-500">
            0
          </div>

          <h3 className="mt-4 font-bold text-slate-900">
            لا توجد مواعيد قادمة
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            ستظهر المواعيد هنا بعد تسجيل طلبات الحجز.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {appointments.map((appointment) => (
            <article
              key={appointment.id}
              className="flex flex-col gap-4 p-5 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-12 min-w-12 flex-col items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                  <strong className="text-sm">
                    {new Date(
                      `${appointment.appointment_date}T00:00:00`,
                    ).getDate()}
                  </strong>

                  <span className="text-[10px]">
                    {new Intl.DateTimeFormat("ar-EG", {
                      month: "short",
                    }).format(
                      new Date(
                        `${appointment.appointment_date}T00:00:00`,
                      ),
                    )}
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">
                    {appointment.patient_name}
                  </h3>

                  <p className="mt-1 text-sm text-slate-600">
                    {appointment.doctors?.name ?? "طبيب غير متاح"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {appointment.specialty}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:block sm:text-left">
                <strong className="block text-sm text-slate-800">
                  {formatTime(appointment.appointment_time)}
                </strong>

                <span className="mt-1 block text-xs text-slate-500">
                  {formatDate(appointment.appointment_date)}
                </span>

                <StatusBadge status={appointment.status} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function QuickActions() {
  return (
    <section className="rounded-3xl bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">
        الوصول السريع
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        أهم أقسام إدارة العيادة.
      </p>

      <div className="mt-6 space-y-3">
        <Link
          to="/admin/appointments"
          className="block rounded-2xl border border-slate-200 p-4 transition hover:border-blue-300 hover:bg-blue-50"
        >
          <strong className="block text-blue-700">
            إدارة الحجوزات
          </strong>

          <span className="mt-1 block text-sm text-slate-500">
            البحث والتصفية وتحديث حالة الحجز
          </span>
        </Link>

        <Link
          to="/admin/doctors"
          className="block rounded-2xl border border-slate-200 p-4 transition hover:border-blue-300 hover:bg-blue-50"
        >
          <strong className="block text-blue-700">
            الأطباء وجداول العمل
          </strong>

          <span className="mt-1 block text-sm text-slate-500">
            إضافة الأطباء وتحديد المواعيد
          </span>
        </Link>

        <Link
          to="/"
          target="_blank"
          className="block rounded-2xl border border-slate-200 p-4 transition hover:border-emerald-300 hover:bg-emerald-50"
        >
          <strong className="block text-emerald-700">
            تجربة حجز جديد
          </strong>

          <span className="mt-1 block text-sm text-slate-500">
            فتح واجهة المريض في تبويب جديد
          </span>
        </Link>
      </div>

      <div className="mt-6 rounded-2xl bg-amber-50 p-4">
        <strong className="text-sm text-amber-800">
          تذكير
        </strong>

        <p className="mt-1 text-sm leading-6 text-amber-700">
          راجع الطلبات الجديدة يوميًا وحوّلها إلى مؤكدة
          بعد التواصل مع المرضى.
        </p>
      </div>
    </section>
  );
}

type StatColor =
  | "violet"
  | "amber"
  | "blue"
  | "emerald"
  | "cyan"
  | "slate";

const statColors: Record<StatColor, string> = {
  violet: "bg-violet-100 text-violet-700",
  amber: "bg-amber-100 text-amber-700",
  blue: "bg-blue-100 text-blue-700",
  emerald: "bg-emerald-100 text-emerald-700",
  cyan: "bg-cyan-100 text-cyan-700",
  slate: "bg-slate-200 text-slate-700",
};

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: StatColor;
}) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow-sm">
      <span
        className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${statColors[color]}`}
      >
        {label}
      </span>

      <strong className="mt-4 block text-3xl text-slate-900">
        {value}
      </strong>
    </article>
  );
}

function StatusBadge({
  status,
}: {
  status: Appointment["status"];
}) {
  const settings = {
    new: {
      label: "جديد",
      classes: "bg-amber-100 text-amber-700",
    },
    confirmed: {
      label: "مؤكد",
      classes: "bg-blue-100 text-blue-700",
    },
    completed: {
      label: "مكتمل",
      classes: "bg-emerald-100 text-emerald-700",
    },
    cancelled: {
      label: "ملغي",
      classes: "bg-rose-100 text-rose-700",
    },
  };

  const current = settings[status];

  return (
    <span
      className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-bold ${current.classes}`}
    >
      {current.label}
    </span>
  );
}

function LoadingState() {
  return (
    <div className="rounded-3xl bg-white p-14 text-center shadow-sm">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />

      <p className="mt-4 text-slate-500">
        جارٍ تحميل لوحة الإدارة...
      </p>
    </div>
  );
}