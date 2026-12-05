import { Link } from "react-router-dom";

export default function BookingSuccessPage() {
  return (
    <main
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-slate-50 p-4"
    >
      <section className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-lg">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
          ✓
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          تم تسجيل طلب الحجز
        </h1>

        <p className="mt-3 leading-7 text-slate-600">
          سيتواصل معك فريق العيادة لتأكيد الموعد.
        </p>

        <Link
          to="/"
          className="mt-6 block rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
        >
          حجز موعد آخر
        </Link>
      </section>
    </main>
  );
}