// 給總管看板讀的健康檢查。時間＝每週資料更新最近一次跑完（ops/run-data-update.sh 寫入，沒有新資料也會寫）；
// 更新或部署失敗，線上就停在上一次，看板超過 8 天示警。只放成敗與時間。
import run from '../data-run.json';

export function GET() {
  return new Response(JSON.stringify({
    ok: true, updated: run.last_ok, max_age_hours: 192,
    jobs: [{ name: '每週資料更新', ok: true, last_ok: run.last_ok }],
  }), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
