const TIME_ZONE = "America/Mexico_City";

const dateTimeFormatter = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: TIME_ZONE,
});

// Las fechas sin hora (como la de factura) se guardan a medianoche UTC: se muestran en UTC para no correr el día.
const dateOnlyFormatter = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" });

export const formatDateTime = (date: Date) => dateTimeFormatter.format(date);
export const formatDateOnly = (date: Date) => dateOnlyFormatter.format(date);
