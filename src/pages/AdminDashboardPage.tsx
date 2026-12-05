import { Link } from "react-router-dom";
import LogoutButton from "../components/LogoutButton";

export default function AdminDashboardPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-slate-100 p-6">
      <section className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              لوحة الإدارة
            </h1>

            <p className="mt-2 text-slate-500">
              إدارة الحجوزات والأطباء ومواعيد العمل.
            </p>
          </div>

          <LogoutButton />
        </header>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            to="/admin/appointments"
            className="rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-bold text-blue-700">
              إدارة الحجوزات
            </h2>

            <p className="mt-2 text-slate-500">
              عرض الحجوزات والبحث فيها وتحديث حالتها.
            </p>
          </Link>

          <Link
            to="/admin/doctors"
            className="rounded-3xl bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
          >
            <h2 className="text-xl font-bold text-blue-700">
              إدارة الأطباء
            </h2>

            <p className="mt-2 text-slate-500">
              إضافة الأطباء وتحديد أوقات العمل.
            </p>
          </Link>
        </div>
      </section>
    </main>
  );
}