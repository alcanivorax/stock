// app/api/profiles/route.ts
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const symbols = searchParams.get("symbols")?.split(",") ?? [];

  const profiles = await getStockProfiles(symbols).catch(() => []);
  return Response.json(profiles);
}
