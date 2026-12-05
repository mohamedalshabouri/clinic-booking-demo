export type AppointmentStatus = "new" | "confirmed" | "completed" | "cancelled";

export type Doctor = {
  id: string;
  name: string;
  specialty: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
};

export type DoctorSchedule = {
  id: string;
  doctor_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  slot_duration: number;
  is_active: boolean;
  created_at: string;
};

export type Appointment = {
  id: string;
  patient_name: string;
  phone: string;
  doctor_id: string;
  specialty: string;
  appointment_date: string;
  appointment_time: string;
  status: AppointmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  doctors?: {
    name: string;
    specialty: string;
  } | null;
};
