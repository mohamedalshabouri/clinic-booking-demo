import { useEffect, useState, type FormEvent } from "react";

type BookingForm = {
  patientName: string;
  phone: string;
  specialty: string;
  appointmentDate: string;
  appointmentTime: string;
};

type AppointmentStatus = "new" | "confirmed" | "completed" | "cancelled";

type Appointment = BookingForm & {
  id: string;
  status: AppointmentStatus;
  createdAt: string;
};

const initialForm: BookingForm = {
  patientName: "",
  phone: "",
  specialty: "",
  appointmentDate: "",
  appointmentTime: "",
};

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

function App() {
  const [form, setForm] = useState<BookingForm>(initialForm);
  const [submitted, setSubmitted] = useState(false);
  const [view, setView] = useState<"booking" | "admin">("booking");
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  useEffect(() => {
    loadAppointments();
  }, []);

  const loadAppointments = () => {
    const savedAppointments = JSON.parse(
      localStorage.getItem("appointments") ?? "[]",
    ) as Appointment[];

    setAppointments(savedAppointments);
  };

  const saveAppointments = (nextAppointments: Appointment[]) => {
    localStorage.setItem("appointments", JSON.stringify(nextAppointments));
    setAppointments(nextAppointments);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const newAppointment: Appointment = {
      id: crypto.randomUUID(),
      ...form,
      status: "new",
      createdAt: new Date().toISOString(),
    };

    const nextAppointments = [newAppointment, ...appointments];
    saveAppointments(nextAppointments);
    setSubmitted(true);
    setForm(initialForm);
  };

  const updateField = (field: keyof BookingForm, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateAppointmentStatus = (id: string, status: AppointmentStatus) => {
    const nextAppointments = appointments.map((appointment) =>
      appointment.id === id ? { ...appointment, status } : appointment,
    );

    saveAppointments(nextAppointments);
  };

  const deleteAppointment = (id: string) => {
    const confirmed = window.confirm("هل تريد حذف هذا الحجز؟");

    if (!confirmed) return;

    const nextAppointments = appointments.filter(
      (appointment) => appointment.id !== id,
    );

    saveAppointments(nextAppointments);
  };

  const createWhatsappLink = (appointment: Appointment) => {
    const phone = appointment.phone.startsWith("2")
      ? appointment.phone
      : `2${appointment.phone}`;

    const message = `أهلاً ${appointment.patientName}، معك عيادة الشفاء. نؤكد استلام طلب حجزك لتخصص ${appointment.specialty} يوم ${appointment.appointmentDate} الساعة ${appointment.appointmentTime}. هل الموعد مناسب؟`;

    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  if (submitted) {
    return (
      <main
        dir="rtl"
        className="flex min-h-screen items-center justify-center bg-slate-50 p-4"
      >
        <section className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
            ✓
          </div>

          <h1 className="mb-3 text-2xl font-bold text-slate-900">
            تم تسجيل طلب الحجز
          </h1>

          <p className="mb-6 leading-7 text-slate-600">
            سيتواصل معك فريق العيادة لتأكيد الموعد.
          </p>

          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setView("booking");
            }}
            className="w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
          >
            حجز موعد آخر
          </button>
        </section>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-blue-700">عيادة الشفاء</h1>
            <p className="mt-1 text-sm text-slate-500">
              نظام حجز ومتابعة المواعيد
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setView("booking")}
              className={`rounded-xl px-4 py-2 font-semibold transition ${
                view === "booking"
                  ? "bg-blue-600 text-white"
                  : "bg-blue-50 text-blue-700"
              }`}
            >
              واجهة الحجز
            </button>

            <button
              type="button"
              onClick={() => {
                loadAppointments();
                setView("admin");
              }}
              className={`rounded-xl px-4 py-2 font-semibold transition ${
                view === "admin"
                  ? "bg-blue-600 text-white"
                  : "bg-blue-50 text-blue-700"
              }`}
            >
              لوحة الإدارة
            </button>
          </div>
        </div>
      </header>

      {view === "booking" ? (
        <BookingView
          form={form}
          updateField={updateField}
          handleSubmit={handleSubmit}
        />
      ) : (
        <AdminView
          appointments={appointments}
          updateAppointmentStatus={updateAppointmentStatus}
          deleteAppointment={deleteAppointment}
          createWhatsappLink={createWhatsappLink}
        />
      )}
    </main>
  );
}

type BookingViewProps = {
  form: BookingForm;
  updateField: (field: keyof BookingForm, value: string) => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

function BookingView({ form, updateField, handleSubmit }: BookingViewProps) {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-4 py-12 lg:grid-cols-2 lg:items-center">
      <div>
        <span className="inline-block rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
          الحجز متاح طوال الأسبوع
        </span>

        <h2 className="mt-5 text-4xl font-bold leading-tight text-slate-900">
          احجز موعدك بسهولة
          <span className="block text-blue-600">ومن غير انتظار</span>
        </h2>

        <p className="mt-5 max-w-lg text-lg leading-8 text-slate-600">
          اختر التخصص والموعد المناسب، وسيتواصل معك فريق العيادة لتأكيد الحجز.
        </p>

        <div className="mt-8 grid max-w-lg grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <strong className="block text-blue-700">+10</strong>
            <span className="text-sm text-slate-500">أطباء</span>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <strong className="block text-blue-700">6</strong>
            <span className="text-sm text-slate-500">تخصصات</span>
          </div>

          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <strong className="block text-blue-700">يوميًا</strong>
            <span className="text-sm text-slate-500">متاحون</span>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-3xl bg-white p-6 shadow-xl sm:p-8"
      >
        <h3 className="text-2xl font-bold text-slate-900">بيانات الحجز</h3>
        <p className="mt-2 text-slate-500">املأ البيانات وسنتواصل معك.</p>

        <div className="mt-7 space-y-5">
          <label className="block">
            <span className="mb-2 block font-semibold text-slate-700">
              اسم المريض
            </span>
            <input
              required
              type="text"
              value={form.patientName}
              onChange={(event) =>
                updateField("patientName", event.target.value)
              }
              placeholder="اكتب الاسم بالكامل"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="mb-2 block font-semibold text-slate-700">
              رقم الهاتف
            </span>
            <input
              required
              type="tel"
              inputMode="numeric"
              value={form.phone}
              onChange={(event) => updateField("phone", event.target.value)}
              placeholder="01xxxxxxxxx"
              pattern="01[0125][0-9]{8}"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-right outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="mb-2 block font-semibold text-slate-700">
              التخصص
            </span>
            <select
              required
              value={form.specialty}
              onChange={(event) => updateField("specialty", event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            >
              <option value="">اختر التخصص</option>
              <option value="باطنة">باطنة</option>
              <option value="أطفال">أطفال</option>
              <option value="جلدية">جلدية</option>
              <option value="أسنان">أسنان</option>
              <option value="عظام">عظام</option>
              <option value="أنف وأذن">أنف وأذن</option>
            </select>
          </label>

          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-2 block font-semibold text-slate-700">
                التاريخ
              </span>
              <input
                required
                type="date"
                min={new Date().toISOString().split("T")[0]}
                value={form.appointmentDate}
                onChange={(event) =>
                  updateField("appointmentDate", event.target.value)
                }
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="mb-2 block font-semibold text-slate-700">
                الوقت
              </span>
              <select
                required
                value={form.appointmentTime}
                onChange={(event) =>
                  updateField("appointmentTime", event.target.value)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              >
                <option value="">اختر الوقت</option>
                <option value="10:00">10:00 صباحًا</option>
                <option value="11:00">11:00 صباحًا</option>
                <option value="12:00">12:00 ظهرًا</option>
                <option value="17:00">5:00 مساءً</option>
                <option value="18:00">6:00 مساءً</option>
                <option value="19:00">7:00 مساءً</option>
              </select>
            </label>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-blue-600 px-5 py-4 text-lg font-bold text-white transition hover:bg-blue-700 active:scale-[0.99]"
          >
            تأكيد طلب الحجز
          </button>

          <p className="text-center text-sm text-slate-500">
            لن يتم تأكيد الموعد إلا بعد تواصل العيادة معك.
          </p>
        </div>
      </form>
    </section>
  );
}

type AdminViewProps = {
  appointments: Appointment[];
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  deleteAppointment: (id: string) => void;
  createWhatsappLink: (appointment: Appointment) => string;
};

function AdminView({
  appointments,
  updateAppointmentStatus,
  deleteAppointment,
  createWhatsappLink,
}: AdminViewProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">لوحة الإدارة</h2>
          <p className="mt-2 text-slate-500">
            تابع الحجوزات الجديدة وغيّر حالة كل حجز.
          </p>
        </div>

        <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
          <span className="text-sm text-slate-500">عدد الحجوزات</span>
          <strong className="block text-2xl text-blue-700">
            {appointments.length}
          </strong>
        </div>
      </div>

      {appointments.length === 0 ? (
        <div className="rounded-3xl bg-white p-10 text-center shadow-sm">
          <h3 className="text-xl font-bold text-slate-900">
            لا توجد حجوزات بعد
          </h3>
          <p className="mt-2 text-slate-500">
            جرّب تسجيل حجز من واجهة الحجز أولًا.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-right">
              <thead className="bg-slate-100 text-sm text-slate-600">
                <tr>
                  <th className="px-4 py-4">المريض</th>
                  <th className="px-4 py-4">الهاتف</th>
                  <th className="px-4 py-4">التخصص</th>
                  <th className="px-4 py-4">الموعد</th>
                  <th className="px-4 py-4">الحالة</th>
                  <th className="px-4 py-4">إجراءات</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {appointments.map((appointment) => (
                  <tr key={appointment.id} className="align-middle">
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {appointment.patientName}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {appointment.phone}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {appointment.specialty}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {appointment.appointmentDate} -{" "}
                      {appointment.appointmentTime}
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-sm font-bold ${
                          statusClasses[appointment.status]
                        }`}
                      >
                        {statusLabels[appointment.status]}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={appointment.status}
                          onChange={(event) =>
                            updateAppointmentStatus(
                              appointment.id,
                              event.target.value as AppointmentStatus,
                            )
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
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
                          className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
                        >
                          واتساب
                        </a>

                        <button
                          type="button"
                          onClick={() => deleteAppointment(appointment.id)}
                          className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

export default App;
