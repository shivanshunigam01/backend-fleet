import { sendEmail } from "../helpers/email.helper.js";
import * as whatsapp from "../whatsapp/aisensy.service.js";
import { logger } from "../config/logger.js";

export type NotifyChannel = "email" | "whatsapp" | "both";

type TripNotifyInput = {
  tripNumber: string;
  status: string;
  email?: string | null;
  phone?: string | null;
  driverName?: string;
  channels?: NotifyChannel;
};

async function safeEmail(to: string, subject: string, html: string) {
  try {
    await sendEmail({ to, subject, html });
  } catch (err) {
    logger.warn("Notification email failed", { to, subject, error: (err as Error).message });
  }
}

export async function notifyTripAssigned(input: TripNotifyInput) {
  const { tripNumber, email, phone, driverName, channels = "both" } = input;
  if ((channels === "email" || channels === "both") && email) {
    await safeEmail(
      email,
      `Trip assigned — ${tripNumber}`,
      `<p>Hi ${driverName || "Driver"},</p><p>Trip <strong>${tripNumber}</strong> has been assigned to you.</p>`,
    );
  }
  if ((channels === "whatsapp" || channels === "both") && phone) {
    await whatsapp.sendTripNotification(phone, tripNumber, "Assigned");
  }
}

export async function notifyTripStarted(input: TripNotifyInput) {
  const { tripNumber, email, phone, channels = "both" } = input;
  if ((channels === "email" || channels === "both") && email) {
    await safeEmail(email, `Trip started — ${tripNumber}`, `<p>Trip <strong>${tripNumber}</strong> has started.</p>`);
  }
  if ((channels === "whatsapp" || channels === "both") && phone) {
    await whatsapp.sendTripNotification(phone, tripNumber, "Started");
  }
}

export async function notifyTripCompleted(input: TripNotifyInput) {
  const { tripNumber, email, phone, channels = "both" } = input;
  if ((channels === "email" || channels === "both") && email) {
    await safeEmail(
      email,
      `Trip completed — ${tripNumber}`,
      `<p>Trip <strong>${tripNumber}</strong> was marked completed.</p>`,
    );
  }
  if ((channels === "whatsapp" || channels === "both") && phone) {
    await whatsapp.sendTripNotification(phone, tripNumber, "Completed");
  }
}

export async function notifyDriverAssigned(input: {
  email?: string | null;
  phone?: string | null;
  driverName?: string;
  vehicleReg?: string;
  tripNumber?: string;
}) {
  if (input.email) {
    await safeEmail(
      input.email,
      `Driver assignment — ${input.tripNumber || input.vehicleReg || "Fleet"}`,
      `<p>Hi ${input.driverName || "Driver"},</p><p>You have been assigned${
        input.vehicleReg ? ` to vehicle <strong>${input.vehicleReg}</strong>` : ""
      }${input.tripNumber ? ` for trip <strong>${input.tripNumber}</strong>` : ""}.</p>`,
    );
  }
  if (input.phone && input.tripNumber) {
    await whatsapp.sendTripNotification(input.phone, input.tripNumber, "Driver Assigned");
  }
}

export const NotificationService = {
  notifyTripAssigned,
  notifyTripStarted,
  notifyTripCompleted,
  notifyDriverAssigned,
};

export default NotificationService;
