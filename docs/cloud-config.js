// =============================================================================
// Flappy Kiro 雲端（Supabase）連線設定
//
// 兩個欄位都留空時，遊戲以「純訪客模式」運作：不會載入 Supabase、不會連網，
// 所有功能照常使用，進度只存在這台裝置的瀏覽器。
//
// 設定方式見 SUPABASE_SETUP.md。這兩個值可以在
// Supabase Dashboard → Project Settings → API（或 API Keys）找到。
//
// ⚠️ 安全規則
//   * 只能填「anon / public」金鑰（舊版 JWT 格式），或 sb_publishable_ 開頭的金鑰。
//     這種金鑰本來就設計為公開，資料安全由資料庫的 RLS 保護。
//   * 絕對不可以填 service_role 金鑰或 sb_secret_ 開頭的金鑰。
//     那種金鑰會繞過所有 RLS，放在前端等於把整個資料庫交給任何人。
//     cloud.js 偵測到這類金鑰時會拒絕連線。
// =============================================================================
window.FLAPPY_KIRO_CLOUD = {
  // 例如 'https://abcdefghijklmnop.supabase.co'
  supabaseUrl: 'https://kaascgnlhgkjoovujqvh.supabase.co',

  // 例如 'eyJhbGciOi...'（anon public）或 'sb_publishable_...'
  supabaseAnonKey: 'sb_publishable_8OemeEcgXkz4txUevdztyg_n18zbQPs',

  // （選填）同步頻率。預設值已考量資料庫負載，一般不需要修改。
  // sync: { debounceMs: 15000, minGapMs: 20000 },
};
