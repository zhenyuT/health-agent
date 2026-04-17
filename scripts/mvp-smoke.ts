import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dbPath = join(tmpdir(), "health-agent-mvp-smoke.sqlite");
rmSync(dbPath, { force: true });
process.env.HEALTH_AGENT_DB_PATH = dbPath;
process.env.OPENAI_API_KEY = "smoke-test-key";
process.env.OPENAI_BASE_URL = "https://yz-api-xai.yingzi.com";

const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

  if (url.startsWith("https://yz-api-xai.yingzi.com/v1/responses")) {
    return new Response(
      JSON.stringify({
        output_text: "今天的主要问题是今日纤维偏低。",
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  return originalFetch(input, init);
};

async function jsonOf(response: Response) {
  return response.json();
}

async function main() {
  const { POST: agentMessagePost } = await import("@/app/api/agent/message/route");
  const { POST: mealAnalyzePost } = await import("@/app/api/meal/analyze/route");
  const { POST: mealLogPost } = await import("@/app/api/meal/log/route");
  const { POST: planGeneratePost } = await import("@/app/api/plan/generate/route");
  const { GET: profileGet, POST: profilePost } = await import("@/app/api/profile/route");
  const { GET: reportDailyGet } = await import("@/app/api/report/daily/route");
  const profileUpdate = await jsonOf(
    await profilePost(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "mvp_smoke_user",
          age: 30,
          sex: "female",
          height_cm: 165,
          weight_kg: 58,
          goal: "fat_loss",
          activity_level: "light",
          diet_preference: "balanced",
          health_tags: ["high_blood_pressure"],
        }),
      }),
    ),
  );

  const profile = await jsonOf(
    await profileGet(new Request("http://localhost/api/profile?user_id=mvp_smoke_user")),
  );

  const analysis = await jsonOf(
    await mealAnalyzePost(
      new Request("http://localhost/api/meal/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "mvp_smoke_user",
          meal_text: "午餐吃了麻辣烫、牛肉、青菜、粉丝，还有一杯可乐",
          meal_type: "lunch",
          goal: "fat_loss",
          health_tags: ["high_blood_pressure"],
        }),
      }),
    ),
  );

  const mealLog = await jsonOf(
    await mealLogPost(
      new Request("http://localhost/api/meal/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "mvp_smoke_user",
          date: "2026-04-11",
          meal_type: "lunch",
          meal_text: "午餐吃了麻辣烫、牛肉、青菜、粉丝，还有一杯可乐",
          parsed_items: analysis.data.parsed_items,
          analysis_result: {
            ...analysis.data.nutrition_summary,
            analysis_confidence: analysis.data.analysis_confidence,
          },
        }),
      }),
    ),
  );

  const report = await jsonOf(
    await reportDailyGet(
      new Request("http://localhost/api/report/daily?user_id=mvp_smoke_user&date=2026-04-11"),
    ),
  );

  const plan = await jsonOf(
    await planGeneratePost(
      new Request("http://localhost/api/plan/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "mvp_smoke_user",
          plan_type: "weekly",
          start_date: "2026-04-14",
          profile: { goal: "fat_loss" },
        }),
      }),
    ),
  );

  const agent = await jsonOf(
    await agentMessagePost(
      new Request("http://localhost/api/agent/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: "mvp_smoke_user",
          message: "帮我总结一下今天吃得怎么样",
        }),
      }),
    ),
  );

  console.log(
    JSON.stringify(
      {
        profile_update: profileUpdate,
        profile,
        analysis,
        meal_log: mealLog,
        report,
        plan,
        agent,
      },
      null,
      2,
    ),
  );
}

void main();
