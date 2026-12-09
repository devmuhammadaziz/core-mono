import { Types } from "mongoose";
import { ApiError } from "./api-error";

const CURSOR_PATTERN = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\|([a-fA-F0-9]{24})$/;

export function encodeDateCursor(at: Date, id: Types.ObjectId | string): string {
  const hex = typeof id === "string" ? id : id.toHexString();
  return `${at.toISOString()}|${hex}`;
}

export function decodeDateCursor(cursor: string | undefined): { at: Date; id: Types.ObjectId } | undefined {
  if (!cursor) {
    return undefined;
  }
  const match = CURSOR_PATTERN.exec(cursor);
  const atRaw = match?.[1];
  const idRaw = match?.[2];
  if (!atRaw || !idRaw || !Types.ObjectId.isValid(idRaw)) {
    throw new ApiError(400, "INVALID_CURSOR", "Cursor is invalid");
  }
  const at = new Date(atRaw);
  if (Number.isNaN(at.getTime())) {
    throw new ApiError(400, "INVALID_CURSOR", "Cursor is invalid");
  }
  return { at, id: new Types.ObjectId(idRaw) };
}
