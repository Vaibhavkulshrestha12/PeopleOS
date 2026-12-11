import { learningRequest } from "../../../lib/learningService.js";

export const maxDuration = 60;

export async function GET(request) {
  return learningRequest("/learning", request);
}
