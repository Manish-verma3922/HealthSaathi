import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../context/useAuth";
import { payForAppointment } from "../../utils/razorpayCheckout";

// "Consult now": ask an online doctor for an instant consultation, pay if needed,
// then open the consultation room. Problems are reported through `onMessage`.
export const useInstantConsult = (onMessage) => {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [startingId, setStartingId] = useState("");

  const start = async (doctor, memberId = "") => {
    onMessage("");
    if (!token || user?.role !== "patient") {
      onMessage("Sign in with a patient account to consult a doctor now.");
      return;
    }
    setStartingId(doctor.id);
    try {
      const { appointment, checkout } = await api.post("/appointments/instant", { doctorId: doctor.id, ...(memberId && { memberId }) }, { token });
      // Paid consultations reach the doctor only after the fee is paid.
      if (checkout) await payForAppointment({ appointmentId: appointment._id, checkout, token, isInstant: true });
      navigate(`/consultation/${appointment._id}`);
    } catch (error) {
      // Already waiting for another doctor: take the patient back to that request.
      if (error.data?.appointmentId) navigate(`/consultation/${error.data.appointmentId}`);
      else onMessage(error.message);
    } finally {
      setStartingId("");
    }
  };

  return { start, startingId };
};
