import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { Doctor } from "../types/database";

type BookingForm = {
  patientName: string;
  phone: string;
  doctorId: string;
  appointmentDate: string;
  appointmentTime: string;
  notes: string;
};

type AvailableSlot = {
  slot_time: string;
};

const initialForm: BookingForm = {
  patientName: "",
  phone: "",
  doctorId: "",
  appointmentDate: "",
  appointmentTime: "",
  notes: "",
};

function getToday() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - offset * 60 * 1000);

  return localDate.toISOString().split("T")[0];
}

function formatTime(time: string) {
  const [hoursString, minutes] = time.split(":");
  const hours = Number(hoursString);
  const period = hours >= 12 ? "مساءً" : "صباحًا";
  const formattedHours = hours % 12 || 12;

  return `${formattedHours}:${minutes} ${period}`;
}

export default function BookingPage() {
  const navigate = useNavigate();

  const [form, setForm] = useState<BookingForm>(initialForm);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [availableSlots, setAvailableSlots] = useState<string[]>([]);

  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [doctorsError, setDoctorsError] = useState("");
  const [slotsError, setSlotsError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const selectedDoctor = useMemo(
    () => doctors.find((doctor) => doctor.id === form.doctorId),
    [doctors, form.doctorId],
  );

  useEffect(() => {
    async function loadDoctors() {
      setLoadingDoctors(true);
      setDoctorsError("");

      const { data, error } = await supabase
        .from("doctors")
        .select("*")
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (error) {
        setDoctorsError("تعذر تحميل الأطباء. حاول مرة أخرى.");
        setLoadingDoctors(false);
        return;
      }

      setDoctors((data as Doctor[]) ?? []);
      setLoadingDoctors(false);
    }

    loadDoctors();
  }, []);

  useEffect(() => {
    if (!form.doctorId || !form.appointmentDate) {
      setAvailableSlots([]);
      return;
    }

    async function loadAvailableSlots() {
      setLoadingSlots(true);
      setSlotsError("");
      setAvailableSlots([]);

      setForm((current) => ({
        ...current,
        appointmentTime: "",
      }));

      const { data, error } = await supabase.rpc("get_available_slots", {
        p_doctor_id: form.doctorId,
        p_date: form.appointmentDate,
      });

      if (error) {
        console.error(error);
        setSlotsError("تعذر تحميل المواعيد المتاحة.");
        setLoadingSlots(false);
        return;
      }

      const slots = (data as AvailableSlot[] | null) ?? [];

      setAvailableSlots(slots.map((slot) => slot.slot_time.slice(0, 5)));

      setLoadingSlots(false);
    }

    loadAvailableSlots();
  }, [form.doctorId, form.appointmentDate]);

  const updateField = (field: keyof BookingForm, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setSubmitError("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.appointmentTime) {
      setSubmitError("اختر موعدًا متاحًا أولًا.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");

    const { error } = await supabase.rpc("create_appointment", {
      p_patient_name: form.patientName.trim(),
      p_phone: form.phone.trim(),
      p_doctor_id: form.doctorId,
      p_appointment_date: form.appointmentDate,
      p_appointment_time: form.appointmentTime,
      p_notes: form.notes.trim() || null,
    });

    if (error) {
      console.error(error);

      if (error.message.includes("SLOT_ALREADY_BOOKED")) {
        setSubmitError("هذا الموعد حُجز بالفعل. اختر موعدًا آخر.");

        setAvailableSlots((current) =>
          current.filter((slot) => slot !== form.appointmentTime),
        );

        setForm((current) => ({
          ...current,
          appointmentTime: "",
        }));
      } else if (error.message.includes("INVALID_PHONE")) {
        setSubmitError("رقم الهاتف غير صحيح.");
      } else if (error.message.includes("INVALID_APPOINTMENT_SLOT")) {
        setSubmitError("الموعد المختار غير متاح. اختر موعدًا آخر.");
      } else {
        setSubmitError("تعذر تسجيل الحجز. حاول مرة أخرى.");
      }

      setSubmitting(false);
      return;
    }

    navigate("/booking-success", {
      replace: true,
      state: {
        patientName: form.patientName,
        doctorName: selectedDoctor?.name,
        specialty: selectedDoctor?.specialty,
        appointmentDate: form.appointmentDate,
        appointmentTime: form.appointmentTime,
      },
    });
  };

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
          <div>
            <h1 className="text-xl font-bold text-blue-700">عيادة الشفاء</h1>

            <p className="mt-1 text-sm text-slate-500">نظام حجز المواعيد</p>
          </div>

          <a
            href="tel:01000000000"
            className="rounded-xl bg-blue-50 px-4 py-2 font-semibold text-blue-700"
          >
            اتصل بنا
          </a>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-10 lg:grid-cols-2 lg:items-start lg:py-16">
        <div className="lg:sticky lg:top-8">
          <span className="inline-block rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
            حجز إلكتروني سريع
          </span>

          <h2 className="mt-5 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
            احجز موعدك بسهولة
            <span className="block text-blue-600">واختر طبيبك بنفسك</span>
          </h2>

          <p className="mt-5 max-w-lg text-lg leading-8 text-slate-600">
            اختر الطبيب واليوم المناسب، وستظهر لك المواعيد المتاحة للحجز مباشرة.
          </p>

          <div className="mt-8 grid max-w-lg grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <strong className="block text-xl text-blue-700">
                {doctors.length}
              </strong>
              <span className="text-sm text-slate-500">أطباء</span>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <strong className="block text-xl text-blue-700">30</strong>
              <span className="text-sm text-slate-500">دقيقة للموعد</span>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <strong className="block text-xl text-blue-700">فوري</strong>
              <span className="text-sm text-slate-500">تسجيل الطلب</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl bg-white p-6 shadow-xl sm:p-8"
        >
          <h3 className="text-2xl font-bold text-slate-900">بيانات الحجز</h3>

          <p className="mt-2 text-slate-500">
            أدخل بيانات المريض واختر الموعد المتاح.
          </p>

          {submitError && (
            <div
              role="alert"
              className="mt-6 rounded-xl bg-rose-50 p-4 font-semibold text-rose-700"
            >
              {submitError}
            </div>
          )}

          <div className="mt-7 space-y-5">
            <label className="block">
              <span className="mb-2 block font-semibold text-slate-700">
                اسم المريض
              </span>

              <input
                required
                type="text"
                minLength={2}
                maxLength={100}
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
                dir="ltr"
                pattern="01[0125][0-9]{8}"
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-left outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>

            <label className="block">
              <span className="mb-2 block font-semibold text-slate-700">
                الطبيب
              </span>

              <select
                required
                disabled={loadingDoctors}
                value={form.doctorId}
                onChange={(event) =>
                  updateField("doctorId", event.target.value)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100"
              >
                <option value="">
                  {loadingDoctors ? "جارٍ تحميل الأطباء..." : "اختر الطبيب"}
                </option>

                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.name} - {doctor.specialty}
                  </option>
                ))}
              </select>

              {doctorsError && (
                <p className="mt-2 text-sm text-rose-600">{doctorsError}</p>
              )}
            </label>

            {selectedDoctor && (
              <div className="rounded-2xl bg-blue-50 p-4">
                <span className="text-sm text-slate-500">التخصص</span>

                <strong className="mt-1 block text-blue-700">
                  {selectedDoctor.specialty}
                </strong>
              </div>
            )}

            <label className="block">
              <span className="mb-2 block font-semibold text-slate-700">
                تاريخ الموعد
              </span>

              <input
                required
                type="date"
                min={getToday()}
                disabled={!form.doctorId}
                value={form.appointmentDate}
                onChange={(event) =>
                  updateField("appointmentDate", event.target.value)
                }
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-100"
              />
            </label>

            {form.doctorId && form.appointmentDate && (
              <fieldset>
                <legend className="mb-3 font-semibold text-slate-700">
                  المواعيد المتاحة
                </legend>

                {loadingSlots && (
                  <div className="rounded-xl bg-slate-50 p-4 text-center text-slate-500">
                    جارٍ تحميل المواعيد...
                  </div>
                )}

                {slotsError && (
                  <div className="rounded-xl bg-rose-50 p-4 text-rose-700">
                    {slotsError}
                  </div>
                )}

                {!loadingSlots &&
                  !slotsError &&
                  availableSlots.length === 0 && (
                    <div className="rounded-xl bg-amber-50 p-4 text-amber-700">
                      لا توجد مواعيد متاحة في هذا اليوم. جرّب الأحد أو الثلاثاء
                      أو الخميس.
                    </div>
                  )}

                {!loadingSlots && availableSlots.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {availableSlots.map((slot) => (
                      <label
                        key={slot}
                        className={`cursor-pointer rounded-xl border px-3 py-3 text-center font-semibold transition ${
                          form.appointmentTime === slot
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:border-blue-400"
                        }`}
                      >
                        <input
                          required
                          type="radio"
                          name="appointmentTime"
                          value={slot}
                          checked={form.appointmentTime === slot}
                          onChange={(event) =>
                            updateField("appointmentTime", event.target.value)
                          }
                          className="sr-only"
                        />

                        {formatTime(slot)}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            )}

            <label className="block">
              <span className="mb-2 block font-semibold text-slate-700">
                ملاحظات
                <span className="mr-2 text-sm font-normal text-slate-400">
                  اختياري
                </span>
              </span>

              <textarea
                rows={3}
                maxLength={500}
                value={form.notes}
                onChange={(event) => updateField("notes", event.target.value)}
                placeholder="أي ملاحظات متعلقة بالحجز"
                className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </label>

            <button
              type="submit"
              disabled={
                submitting ||
                loadingDoctors ||
                loadingSlots ||
                !form.appointmentTime
              }
              className="w-full rounded-xl bg-blue-600 px-5 py-4 text-lg font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
            >
              {submitting ? "جارٍ تسجيل الحجز..." : "تأكيد طلب الحجز"}
            </button>

            <p className="text-center text-sm text-slate-500">
              لن يتم تأكيد الموعد نهائيًا إلا بعد تواصل العيادة.
            </p>
          </div>
        </form>
      </section>
    </main>
  );
}
