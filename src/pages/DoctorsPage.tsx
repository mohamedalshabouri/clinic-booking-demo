import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { Doctor } from "../types/database";

export default function DoctorsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadDoctors() {
      setLoading(true);
      setErrorMessage("");

      const { data, error } = await supabase
        .from("doctors")
        .select("*")
        .order("created_at", { ascending: true });

      if (error) {
        setErrorMessage(error.message);
        setLoading(false);
        return;
      }

      setDoctors(data ?? []);
      setLoading(false);
    }

    loadDoctors();
  }, []);

  return (
    <main dir="rtl" className="min-h-screen bg-slate-100 p-6">
      <section className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-slate-900">الأطباء والمواعيد</h1>

        {loading && (
          <p className="mt-6 text-slate-500">جارٍ تحميل الأطباء...</p>
        )}

        {errorMessage && (
          <div className="mt-6 rounded-2xl bg-rose-100 p-4 text-rose-700">
            حدث خطأ: {errorMessage}
          </div>
        )}

        {!loading && !errorMessage && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doctor) => (
              <article
                key={doctor.id}
                className="rounded-3xl bg-white p-6 shadow-sm"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                  د
                </div>

                <h2 className="text-xl font-bold text-slate-900">
                  {doctor.name}
                </h2>

                <p className="mt-2 text-blue-700">{doctor.specialty}</p>

                <span
                  className={`mt-4 inline-block rounded-full px-3 py-1 text-sm font-bold ${
                    doctor.is_active
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {doctor.is_active ? "متاح للحجز" : "غير متاح"}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
