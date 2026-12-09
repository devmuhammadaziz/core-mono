import { AdminAlertModel } from "../../models/AdminAlert";
import { IncidentModel } from "../../models/Incident";
import { HEALTH_LABELS } from "./health.constants";
import { alertSeverity, clipLine, incidentAction, incidentSeverity } from "./health.rules";
import type { ServiceSample } from "./health.types";

export async function applyServiceTransition(sample: ServiceSample): Promise<void> {
  const open = await IncidentModel.findOne({
    source: sample.service,
    status: { $in: ["open", "acknowledged"] },
  });
  const openSeverity = open?.severity === "critical" ? "critical" : open ? "medium" : null;
  const action = incidentAction(sample.status, openSeverity);
  if (action === "none") return;

  const now = new Date();
  const label = HEALTH_LABELS[sample.service];
  const title = clipLine(`${label} is ${sample.status === "down" ? "down" : sample.status === "degraded" ? "degraded" : "operational"}`, 160);
  const summary = clipLine(sample.detail, 500) || title;

  if (action === "resolve" && open) {
    await IncidentModel.updateOne(
      { _id: open._id, status: { $in: ["open", "acknowledged"] } },
      { $set: { status: "resolved", resolvedAt: now, updatedAt: now, summary, title } },
    );
    await AdminAlertModel.updateMany(
      { incidentId: open._id, status: { $in: ["open", "acknowledged"] } },
      { $set: { status: "resolved", resolvedAt: now } },
    );
    console.log(`[health] ${sample.service} recovered`);
    return;
  }

  if (action === "open") {
    const incident = await IncidentModel.create({
      title,
      summary,
      severity: incidentSeverity(sample.status),
      status: "open",
      source: sample.service,
      openedAt: now,
      updatedAt: now,
    });
    await AdminAlertModel.create({
      title,
      message: summary,
      severity: alertSeverity(sample.status),
      status: "open",
      source: `health:${sample.service}`,
      incidentId: incident._id,
      createdAt: now,
    });
    console.log(`[health] ${sample.service} ${sample.status}`);
    return;
  }

  if (action === "update" && open) {
    await IncidentModel.updateOne(
      { _id: open._id },
      {
        $set: {
          title,
          summary,
          severity: incidentSeverity(sample.status),
          updatedAt: now,
        },
      },
    );
    await AdminAlertModel.create({
      title,
      message: summary,
      severity: alertSeverity(sample.status),
      status: "open",
      source: `health:${sample.service}`,
      incidentId: open._id,
      createdAt: now,
    });
    console.log(`[health] ${sample.service} ${sample.status}`);
  }
}

export async function applyTransitions(samples: readonly ServiceSample[]): Promise<void> {
  await Promise.all(
    samples.map(async (sample) => {
      try {
        await applyServiceTransition(sample);
      } catch (error) {
        const name = error instanceof Error ? error.name : "Error";
        console.error(`[health] transition failed for ${sample.service}: ${name}`);
      }
    }),
  );
}
