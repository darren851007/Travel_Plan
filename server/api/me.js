/* ============================================================
   登入的 Google 帳號自己的共編清單（存在 server/inbox.js 的 rooms）
   GET  /api/me/rooms                  這個帳號有哪些共編行程（只有房間代號；內容與權限由網頁再向各房間讀取）
   POST /api/me/rooms/leave { roomId } 「離開共編」：從帳號的清單移除，房間與其他人不受影響
   換裝置用同一個 Google 帳號登入時，網頁用這份清單把共編行程補回「我的旅行」
   ============================================================ */
import { checkPost, errorJson, json, readBody } from "../../lib/http.js";
import { getUser, isGoogleConfigured } from "../../lib/session.js";
import { inboxStub } from "./rooms.js";

const ROOM_ID = /^[A-Za-z0-9_-]{22}$/;

async function start(request, env) {
  if (!env.OWNER_INBOX || !env.TRIP_ROOM) return { error: errorJson("網站尚未開啟共同編輯", 503) };
  if (!isGoogleConfigured(env)) return { error: errorJson("網站尚未設定 Google 登入", 503) };
  const user = await getUser(request, env);
  if (!user) return { error: errorJson("請先用 Google 登入", 401) };
  return { user };
}

export async function listRooms({ request, env }) {
  const { user, error } = await start(request, env);
  if (error) return error;
  const res = await inboxStub(env, user.id).fetch("https://inbox/rooms/list", { method: "POST", body: "{}" });
  const data = await res.json();
  return json({ rooms: (data.rooms || []).map((r) => r.roomId) });
}

export async function leaveRoom({ request, env }) {
  const blocked = checkPost(request);
  if (blocked) return blocked;
  const { user, error } = await start(request, env);
  if (error) return error;
  let body;
  try {
    body = await readBody(request);
  } catch (err) {
    return errorJson(err.message, err.status || 400);
  }
  const roomId = String(body.roomId || "");
  if (!ROOM_ID.test(roomId)) return errorJson("找不到這個共編行程", 400);
  const res = await inboxStub(env, user.id).fetch("https://inbox/rooms/remove", { method: "POST", body: JSON.stringify({ roomId }) });
  return res.ok ? json({ ok: true }) : errorJson("無法離開", res.status);
}
