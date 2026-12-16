import { formatDateTime } from "@/lib/format";
import type { RequestDetail } from "../queries";
import { STATUS_LABELS } from "../labels";

export function RequestHistory({ events }: { events: RequestDetail["events"] }) {
  return (
    <ol className="relative grid gap-4 border-l pl-6">
      {events.map((event) => (
        <li key={event.id} className="relative">
          <span className="absolute -left-[29px] top-1.5 size-2.5 rounded-full bg-primary" aria-hidden />
          <p className="font-medium">
            {event.fromStatus ? `${STATUS_LABELS[event.fromStatus]} → ` : ""}
            {STATUS_LABELS[event.toStatus]}
          </p>
          <p className="text-sm text-muted-foreground">
            {event.actor.fullName} · {formatDateTime(event.createdAt)}
          </p>
          {event.comment && <p className="text-sm">{event.comment}</p>}
        </li>
      ))}
    </ol>
  );
}
