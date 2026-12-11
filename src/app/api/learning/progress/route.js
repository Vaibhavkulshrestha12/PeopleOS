import { learningRequest } from "../../../../lib/learningService.js";

export async function POST(request) {
  return learningRequest("/learning/progress", request, "POST");
}
