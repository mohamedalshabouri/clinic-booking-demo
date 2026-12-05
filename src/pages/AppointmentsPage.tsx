import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";
import { supabase } from "../lib/supabase";
import type { Appointment, AppointmentStatus } from "../types/database";

const statusLabels: Record<AppointmentStatus, string> = {
  new: "جديد",
  confirmed: "مؤكد",
  completed: "مكتمل",
  cancelled: "ملغي",
};

const statusClasses: Record<AppointmentStatus, string> = {
  new: "bg-amber-100 text-amber-700",
  confirmed: "bg-blue-100 text-blue-700",
  completed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-rose-100 text-rose-700",
};

type StatusFilter = "all" | AppointmentStatus;

function getToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60 * 1000);

  return localDate.toISOString().split("T")[0];
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("ar-EG", {
    weekday: "short",
    year: "numeric",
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

function createWhatsappLink(appointment: Appointment) {
  const cleanPhone = appointment.phone.replace(/\D/g, "");

  const internationalPhone = cleanPhone.startsWith("0")
    ? `2${cleanPhone}`
    : cleanPhone;

  const doctorName = appointment.doctors?.name ?? "الطبيب المختص";

  const message = [
    `أهلًا ${appointment.patient_name}،`,
    `معك عيادة الشفاء.`,
    "",
    `تم استلام طلب حجزك مع ${doctorName}`,
    `التخصص: ${appointment.specialty}`,
    `التاريخ: ${formatDate(appointment.appointment_date)}`,
    `الوقت: ${formatTime(appointment.appointment_time)}`,
    "",
    "برجاء تأكيد أن الموعد مناسب لحضرتك.",
  ].join("\n");

  return `https://wa.me/${internationalPhone}?text=${encodeURIComponent(
    message,
  )}`;
}

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [dateFilter, setDateFilter] = useState("");

  const loadAppointments = async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage("");

    const { data, error } = await supabase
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
      .order("appointment_time", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      setErrorMessage("تعذر تحميل الحجوزات. حاول مرة أخرى.");
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setAppointments((data as Appointment[]) ?? []);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadAppointments();
  }, []);

  const statistics = useMemo(() => {
    const today = getToday();

    return {
      total: appointments.length,
      today: appointments.filter(
        (appointment) =>
          appointment.appointment_date === today &&
          appointment.status !== "cancelled",
      ).length,
      new: appointments.filter((appointment) => appointment.status === "new")
        .length,
      confirmed: appointments.filter(
        (appointment) => appointment.status === "confirmed",
      ).length,
      completed: appointments.filter(
        (appointment) => appointment.status === "completed",
      ).length,
      cancelled: appointments.filter(
        (appointment) => appointment.status === "cancelled",
      ).length,
    };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return appointments.filter((appointment) => {
      const matchesSearch =
        !normalizedSearch ||
        appointment.patient_name.toLowerCase().includes(normalizedSearch) ||
        appointment.phone.includes(normalizedSearch) ||
        appointment.specialty.toLowerCase().includes(normalizedSearch) ||
        appointment.doctors?.name.toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "all" || appointment.status === statusFilter;

      const matchesDate =
        !dateFilter || appointment.appointment_date === dateFilter;

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [appointments, search, statusFilter, dateFilter]);

  const updateStatus = async (
    appointment: Appointment,
    nextStatus: AppointmentStatus,
  ) => {
    if (appointment.status === nextStatus) return;

    if (nextStatus === "cancelled") {
      const confirmed = window.confirm(
        "هل تريد إلغاء هذا الحجز؟ سيصبح الموعد متاحًا للحجز مرة أخرى.",
      );

      if (!confirmed) return;
    }

    setUpdatingId(appointment.id);
    setActionError("");

    const previousStatus = appointment.status;

    setAppointments((current) =>
      current.map((item) =>
        item.id === appointment.id ? { ...item, status: nextStatus } : item,
      ),
    );

    const { error } = await supabase
      .from("appointments")
      .update({
        status: nextStatus,
      })
      .eq("id", appointment.id);

    if (error) {
      console.error(error);

      setAppointments((current) =>
        current.map((item) =>
          item.id === appointment.id
            ? { ...item, status: previousStatus }
            : item,
        ),
      );

      setActionError("تعذر تحديث حالة الحجز. حاول مرة أخرى.");
    }

    setUpdatingId(null);
  };

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setDateFilter("");
  };

  const filtersAreActive =
    search.trim() !== "" || statusFilter !== "all" || dateFilter !== "";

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
              إدارة الحجوزات
            </h1>

            <p className="mt-1 text-slate-500">
              متابعة المواعيد وتأكيدها والتواصل مع المرضى.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => loadAppointments(true)}
              className="rounded-xl bg-blue-50 px-4 py-2 font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? "جارٍ التحديث..." : "تحديث البيانات"}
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
            <span className="font-semibold">{errorMessage}</span>

            <button
              type="button"
              onClick={() => loadAppointments()}
              className="rounded-lg bg-rose-700 px-4 py-2 font-bold text-white"
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl bg-rose-100 p-4 font-semibold text-rose-700"
          >
            {actionError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="كل الحجوزات"
            value={statistics.total}
            color="slate"
          />

          <StatCard
            label="حجوزات اليوم"
            value={statistics.today}
            color="violet"
          />

          <StatCard label="جديد" value={statistics.new} color="amber" />

          <StatCard label="مؤكد" value={statistics.confirmed} color="blue" />

          <StatCard
            label="مكتمل"
            value={statistics.completed}
            color="emerald"
          />

          <StatCard label="ملغي" value={statistics.cancelled} color="rose" />
        </div>

        <section className="mt-6 rounded-3xl bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <label className="block lg:col-span-2">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                البحث
              </span>

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="اسم المريض، الهاتف، الطبيب أو التخصص"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                حالة الحجز
              </span>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as StatusFilter)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              >
                <option value="all">كل الحالات</option>
                <option value="new">جديد</option>
                <option value="confirmed">مؤكد</option>
                <option value="completed">مكتمل</option>
                <option value="cancelled">ملغي</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                تاريخ الموعد
              </span>

              <input
                type="date"
                value={dateFilter}
                onChange={(event) => setDateFilter(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-500">
              عرض{" "}
              <strong className="text-slate-900">
                {filteredAppointments.length}
              </strong>{" "}
              من{" "}
              <strong className="text-slate-900">{appointments.length}</strong>{" "}
              حجز
            </p>

            {filtersAreActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
              >
                مسح الفلاتر
              </button>
            )}
          </div>
        </section>

        {loading ? (
          <LoadingState />
        ) : filteredAppointments.length === 0 ? (
          <EmptyState hasFilters={filtersAreActive} onReset={resetFilters} />
        ) : (
          <>
            <div className="mt-6 hidden overflow-hidden rounded-3xl bg-white shadow-sm lg:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1100px] text-right">
                  <thead className="bg-slate-50 text-sm text-slate-600">
                    <tr>
                      <th className="px-5 py-4">المريض</th>
                      <th className="px-5 py-4">الطبيب</th>
                      <th className="px-5 py-4">الموعد</th>
                      <th className="px-5 py-4">الحالة</th>
                      <th className="px-5 py-4">تاريخ الطلب</th>
                      <th className="px-5 py-4">الإجراءات</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredAppointments.map((appointment) => (
                      <AppointmentRow
                        key={appointment.id}
                        appointment={appointment}
                        updating={updatingId === appointment.id}
                        onStatusChange={updateStatus}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mt-6 grid gap-4 lg:hidden">
              {filteredAppointments.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  updating={updatingId === appointment.id}
                  onStatusChange={updateStatus}
                />
              ))}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

type AppointmentActionsProps = {
  appointment: Appointment;
  updating: boolean;
  onStatusChange: (appointment: Appointment, status: AppointmentStatus) => void;
};

function AppointmentRow({
  appointment,
  updating,
  onStatusChange,
}: AppointmentActionsProps) {
  return (
    <tr className="align-middle hover:bg-slate-50/70">
      <td className="px-5 py-5">
        <strong className="block text-slate-900">
          {appointment.patient_name}
        </strong>

        <a
          href={`tel:${appointment.phone}`}
          dir="ltr"
          className="mt-1 inline-block text-sm text-slate-500 hover:text-blue-700"
        >
          {appointment.phone}
        </a>
      </td>

      <td className="px-5 py-5">
        <strong className="block text-slate-800">
          {appointment.doctors?.name ?? "طبيب غير متاح"}
        </strong>

        <span className="mt-1 block text-sm text-blue-700">
          {appointment.specialty}
        </span>
      </td>

      <td className="px-5 py-5">
        <strong className="block text-slate-800">
          {formatDate(appointment.appointment_date)}
        </strong>

        <span className="mt-1 block text-sm text-slate-500">
          {formatTime(appointment.appointment_time)}
        </span>
      </td>

      <td className="px-5 py-5">
        <StatusBadge status={appointment.status} />
      </td>

      <td className="px-5 py-5 text-sm text-slate-500">
        {new Intl.DateTimeFormat("ar-EG", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(appointment.created_at))}
      </td>

      <td className="px-5 py-5">
        <AppointmentActions
          appointment={appointment}
          updating={updating}
          onStatusChange={onStatusChange}
        />
      </td>
    </tr>
  );
}

function AppointmentCard({
  appointment,
  updating,
  onStatusChange,
}: AppointmentActionsProps) {
  return (
    <article className="rounded-3xl bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {appointment.patient_name}
          </h2>

          <a
            href={`tel:${appointment.phone}`}
            dir="ltr"
            className="mt-1 inline-block text-sm text-slate-500"
          >
            {appointment.phone}
          </a>
        </div>

        <StatusBadge status={appointment.status} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 text-sm">
        <div>
          <span className="block text-slate-500">الطبيب</span>
          <strong className="mt-1 block text-slate-800">
            {appointment.doctors?.name ?? "غير متاح"}
          </strong>
        </div>

        <div>
          <span className="block text-slate-500">التخصص</span>
          <strong className="mt-1 block text-slate-800">
            {appointment.specialty}
          </strong>
        </div>

        <div>
          <span className="block text-slate-500">التاريخ</span>
          <strong className="mt-1 block text-slate-800">
            {formatDate(appointment.appointment_date)}
          </strong>
        </div>

        <div>
          <span className="block text-slate-500">الوقت</span>
          <strong className="mt-1 block text-slate-800">
            {formatTime(appointment.appointment_time)}
          </strong>
        </div>
      </div>

      {appointment.notes && (
        <div className="mt-4 rounded-2xl border border-slate-200 p-4">
          <span className="text-sm text-slate-500">ملاحظات المريض</span>

          <p className="mt-1 text-sm leading-6 text-slate-700">
            {appointment.notes}
          </p>
        </div>
      )}

      <div className="mt-5">
        <AppointmentActions
          appointment={appointment}
          updating={updating}
          onStatusChange={onStatusChange}
        />
      </div>
    </article>
  );
}

function AppointmentActions({
  appointment,
  updating,
  onStatusChange,
}: AppointmentActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <select
        value={appointment.status}
        disabled={updating}
        onChange={(event) =>
          onStatusChange(appointment, event.target.value as AppointmentStatus)
        }
        aria-label={`تغيير حالة حجز ${appointment.patient_name}`}
        className="min-w-28 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value="new">جديد</option>
        <option value="confirmed">مؤكد</option>
        <option value="completed">مكتمل</option>
        <option value="cancelled">ملغي</option>
      </select>

      <a
        href={createWhatsappLink(appointment)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl bg-emerald-600 px-4 py-2 text-center text-sm font-bold text-white transition hover:bg-emerald-700"
      >
        واتساب
      </a>
    </div>
  );
}

function StatusBadge({ status }: { status: AppointmentStatus }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold ${statusClasses[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}

type StatCardProps = {
  label: string;
  value: number;
  color: "slate" | "violet" | "amber" | "blue" | "emerald" | "rose";
};

const statColorClasses: Record<StatCardProps["color"], string> = {
  slate: "bg-slate-100 text-slate-700",
  violet: "bg-violet-100 text-violet-700",
  amber: "bg-amber-100 text-amber-700",
  blue: "bg-blue-100 text-blue-700",
  emerald: "bg-emerald-100 text-emerald-700",
  rose: "bg-rose-100 text-rose-700",
};

function StatCard({ label, value, color }: StatCardProps) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow-sm">
      <div
        className={`mb-4 h-2 w-10 rounded-full ${statColorClasses[color]}`}
      />

      <span className="text-sm text-slate-500">{label}</span>

      <strong className="mt-1 block text-3xl text-slate-900">{value}</strong>
    </article>
  );
}

function LoadingState() {
  return (
    <div className="mt-6 rounded-3xl bg-white p-12 text-center shadow-sm">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />

      <p className="mt-4 text-slate-500">جارٍ تحميل الحجوزات...</p>
    </div>
  );
}

type EmptyStateProps = {
  hasFilters: boolean;
  onReset: () => void;
};

function EmptyState({ hasFilters, onReset }: EmptyStateProps) {
  return (
    <div className="mt-6 rounded-3xl bg-white p-12 text-center shadow-sm">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-2xl text-slate-500">
        0
      </div>

      <h2 className="mt-5 text-xl font-bold text-slate-900">
        {hasFilters ? "لا توجد حجوزات مطابقة" : "لا توجد حجوزات حتى الآن"}
      </h2>

      <p className="mt-2 text-slate-500">
        {hasFilters
          ? "جرّب تغيير البحث أو الفلاتر."
          : "ستظهر الحجوزات هنا بعد تسجيل أول طلب."}
      </p>

      {hasFilters && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 rounded-xl bg-blue-600 px-5 py-3 font-bold text-white"
        >
          مسح الفلاتر
        </button>
      )}
    </div>
  );
}
