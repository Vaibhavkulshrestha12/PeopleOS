import { learningRequest } from "../../../../lib/learningService.js";

export const maxDuration = 60;

export async function POST(request) {
  return learningRequest("/learning/paths", request, "POST");
}
