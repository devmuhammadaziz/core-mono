import type { BotJobDTO } from "@core/shared-types";
import { ApiError } from "../../lib/api-error";
import { BotJobModel, type BotJobDocument } from "../../models/BotJob";
import { JOB_LEASE_MS, clampClaimMax, isWorkerId, retryDelayMs, shouldRetry } from "./jobs.policy";

const JOB_TYPE = /^[a-z][a-z0-9_]{0,63}$/;

export type JobPayload = Record<string, string | number | boolean | null>;

function definedPayload(input: Record<string, unknown>): JobPayload {
  const clean: JobPayload = {};
  for (const [key, value] of Object.entries(input)) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,40}$/.test(key)) continue;
    if (typeof value === "string") clean[key] = value.slice(0, 500);
    else if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
    else if (typeof value === "boolean") clean[key] = value;
    else if (value === null) clean[key] = null;
  }
  return clean;
}

function readPayload(value: unknown): JobPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return definedPayload(value as Record<string, unknown>);
}

function iso(value: Date | undefined | null): string | undefined {
  if (!value) return undefined;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function toJobDto(job: BotJobDocument): BotJobDTO {
  const dto: BotJobDTO = {
    id: String(job._id),
    type: job.type,
    status: job.status,
    payload: readPayload(job.payload),
    runAt: iso(job.runAt) ?? new Date().toISOString(),
    attempts: job.attempts,
    maxAttempts: job.maxAttempts,
    createdAt: iso(job.createdAt) ?? new Date().toISOString(),
  };
  if (job.lastError) dto.lastError = job.lastError;
  if (job.workerId) dto.workerId = job.workerId;
  const lockedAt = iso(job.lockedAt);
  const finishedAt = iso(job.finishedAt);
  if (lockedAt) dto.lockedAt = lockedAt;
  if (finishedAt) dto.finishedAt = finishedAt;
  return dto;
}

function requireWorker(workerId: string): string {
  const trimmed = workerId.trim();
  if (!isWorkerId(trimmed)) {
    throw new ApiError(400, "INVALID_WORKER", "workerId is invalid");
  }
  return trimmed;
}

export async function enqueueJob(
  type: string,
  payload: Record<string, string | number | boolean | null | undefined>,
  runAt = new Date(),
): Promise<BotJobDTO> {
  if (!JOB_TYPE.test(type)) {
    throw new ApiError(400, "INVALID_JOB", "Job type is invalid");
  }
  const job = await BotJobModel.create({
    type,
    status: "pending",
    payload: definedPayload(payload),
    runAt,
    attempts: 0,
    maxAttempts: 5,
    createdAt: new Date(),
  });
  return toJobDto(job);
}

export async function claimJobs(workerId: string, max: number | undefined): Promise<BotJobDTO[]> {
  const worker = requireWorker(workerId);
  const limit = clampClaimMax(max);
  const now = new Date();
  const staleBefore = new Date(now.getTime() - JOB_LEASE_MS);
  const exhausted = { $expr: { $gte: ["$attempts", "$maxAttempts"] } };

  await BotJobModel.updateMany(
    { status: "pending", runAt: { $lte: now }, ...exhausted },
    { $set: { status: "failed", finishedAt: now, lastError: "Attempts exhausted" } },
  );
  await BotJobModel.updateMany(
    { status: "running", lockedAt: { $lte: staleBefore }, ...exhausted },
    {
      $set: { status: "failed", finishedAt: now, lastError: "Lease expired" },
      $unset: { lockedAt: 1 },
    },
  );

  const claimed: BotJobDTO[] = [];
  for (let i = 0; i < limit; i += 1) {
    const job = await BotJobModel.findOneAndUpdate(
      {
        $or: [
          {
            status: "pending",
            runAt: { $lte: now },
            $expr: { $lt: ["$attempts", "$maxAttempts"] },
          },
          {
            status: "running",
            lockedAt: { $lte: staleBefore },
            $expr: { $lt: ["$attempts", "$maxAttempts"] },
          },
        ],
      },
      {
        $set: { status: "running", lockedAt: now, workerId: worker },
        $inc: { attempts: 1 },
      },
      { sort: { runAt: 1, createdAt: 1 }, new: true },
    );
    if (!job) break;
    claimed.push(toJobDto(job));
  }
  return claimed;
}

async function ownedRunning(id: string, workerId: string): Promise<BotJobDocument | null> {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_ID", "Job id is invalid");
  }
  const worker = requireWorker(workerId);
  const current = await BotJobModel.findById(id);
  if (!current) {
    throw new ApiError(404, "JOB_NOT_FOUND", "Job not found");
  }
  if (current.status === "succeeded" && current.workerId === worker) {
    return current;
  }
  if (current.status !== "running" || current.workerId !== worker) {
    throw new ApiError(409, "JOB_NOT_RUNNING", "Job is not leased by this worker");
  }
  return current;
}

export async function completeJob(id: string, workerId: string): Promise<BotJobDTO> {
  const current = await ownedRunning(id, workerId);
  if (!current) {
    throw new ApiError(404, "JOB_NOT_FOUND", "Job not found");
  }
  if (current.status === "succeeded") {
    return toJobDto(current);
  }
  const job = await BotJobModel.findOneAndUpdate(
    { _id: current._id, status: "running", workerId: current.workerId },
    { $set: { status: "succeeded", finishedAt: new Date() }, $unset: { lockedAt: 1 } },
    { new: true },
  );
  if (!job) {
    throw new ApiError(409, "JOB_NOT_RUNNING", "Job is not leased by this worker");
  }
  return toJobDto(job);
}

export async function failJob(
  id: string,
  workerId: string,
  errorMessage: string,
  retry: boolean,
): Promise<BotJobDTO> {
  const current = await ownedRunning(id, workerId);
  if (!current) {
    throw new ApiError(404, "JOB_NOT_FOUND", "Job not found");
  }
  if (current.status === "succeeded") {
    throw new ApiError(409, "JOB_NOT_RUNNING", "Job is not leased by this worker");
  }
  const lastError = errorMessage.replace(/[\r\n\0]/g, " ").trim().slice(0, 500);
  if (!lastError) {
    throw new ApiError(422, "INVALID_ERROR", "Error text is required");
  }
  const now = new Date();
  if (shouldRetry(retry, current.attempts, current.maxAttempts)) {
    const job = await BotJobModel.findOneAndUpdate(
      { _id: current._id, status: "running", workerId: current.workerId },
      {
        $set: {
          status: "pending",
          runAt: new Date(now.getTime() + retryDelayMs(current.attempts)),
          lastError,
        },
        $unset: { lockedAt: 1, workerId: 1, finishedAt: 1 },
      },
      { new: true },
    );
    if (!job) {
      throw new ApiError(409, "JOB_NOT_RUNNING", "Job is not leased by this worker");
    }
    return toJobDto(job);
  }

  const job = await BotJobModel.findOneAndUpdate(
    { _id: current._id, status: "running", workerId: current.workerId },
    { $set: { status: "failed", finishedAt: now, lastError }, $unset: { lockedAt: 1 } },
    { new: true },
  );
  if (!job) {
    throw new ApiError(409, "JOB_NOT_RUNNING", "Job is not leased by this worker");
  }
  return toJobDto(job);
}
