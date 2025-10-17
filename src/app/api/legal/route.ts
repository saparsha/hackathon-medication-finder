import { NextResponse } from "next/server";
import { withSentry } from "../../../services/sentry";
import { countryLegalMap } from "../../../data/legal";

export const GET = withSentry(async () => {
  return NextResponse.json(countryLegalMap);
});
